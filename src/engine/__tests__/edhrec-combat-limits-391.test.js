// EDHREC cluster 391 — attack and block restrictions: Inklings that can't
// attack a player and an Inkling for each attack on one of that player's
// opponents (Combat Calligrapher), a named token that can't attack a player
// and comes each upkeep (Rite of the Raging Storm), creatures enchanted by a
// player's Aura that can't attack them (Eriette of the Charmed Apple), a
// block tax while its source attacks (Archangel of Tithes), a creature that
// must block (Culling Mark), and trample for every creature attacking one of a
// player's opponents with counters on a put artifact (Oviya, Automech
// Artisan). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-limits-391.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, attackTaxFor } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { canAttackSeat } from '../attackers';
import { blockTaxFor } from '../blockCosts';
import { requiredBlockPlan } from '../blockRequirements';
import { confirmBlockPlan } from '../blockChoices';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_cl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const inkling = owner => ({ name: 'Inkling', typeLine: 'Token Creature — Inkling', power: '2', toughness: '1', rulesText: 'Flying', colors: ['W', 'B'], isToken: true,
  instanceId: `${owner}_ink_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
// An opponent that is an engine seat (it pays its own blocking costs).
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
const total = p => ['W', 'U', 'B', 'R', 'G', 'C'].reduce((n, c) => n + (p?.[c] || 0), 0);
const fire = (s, event) => drain(emitEvent(s, event, { forceStackTriggers: true }).state);

describe('attack and block restrictions (EDHREC cluster 391)', () => {
  it.each(ENGINE)("%s: Combat Calligrapher keeps Inklings off its controller and gives an attacker of its opponent an Inkling", who => {
    const [foe, other] = foesOf(who).filter(s => s !== who);
    const ink = inkling(foe), bears = card('Grizzly Bears', foe);
    const s = board(foe, { [who + 'Battlefield']: [card('Combat Calligrapher', who)], [foe + 'Battlefield']: [ink, bears] });
    const statics = computeStatics(s);
    expect(canAttackSeat(ink, who, statics)).toBe(false);
    expect(canAttackSeat(ink, other, statics)).toBe(true);
    expect(canAttackSeat(bears, who, statics)).toBe(true);
    // The foe attacks another of the controller's opponents: the foe makes a tapped Inkling attacking that player.
    const declared = act({ ...s, [foe + 'Battlefield']: [bears], currentPhase: 'declareAttackers' }, foe,
      { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: bears.instanceId, target: other }] });
    const made = (declared[foe + 'Battlefield'] || []).filter(c => c.name === 'Inkling Token' || /Inkling/.test(c.typeLine || ''));
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ tapped: true, attacking: true, attackingPlayer: other });
    // An attack on the Calligrapher's controller makes none.
    const atMe = act({ ...s, [foe + 'Battlefield']: [bears], currentPhase: 'declareAttackers' }, foe,
      { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: bears.instanceId, target: who }] });
    expect((atMe[foe + 'Battlefield'] || []).filter(c => /Inkling/.test(c.typeLine || ''))).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Rite of the Raging Storm gives each upkeep player a Lightning Rager that cannot attack its controller', who => {
    const [foe, other] = foesOf(who);
    const s = board(foe, { currentPhase: 'upkeep', [who + 'Battlefield']: [card('Rite of the Raging Storm', who)] });
    const upkept = fire(s, { type: 'upkeep', controller: foe });
    const rager = (upkept[foe + 'Battlefield'] || []).find(c => c.name === 'Lightning Rager');
    expect(rager).toMatchObject({ power: 5, toughness: 1 });
    const statics = computeStatics(upkept);
    expect(hasKeywordWithStatics(rager, 'trample', statics) && hasKeywordWithStatics(rager, 'haste', statics)).toBe(true);
    expect(canAttackSeat(rager, who, statics)).toBe(false);
    expect(canAttackSeat(rager, other, statics)).toBe(true);
    // At the beginning of the end step, the Rager is sacrificed.
    const ended = fire({ ...upkept, currentPhase: 'end' }, { type: 'endStep', controller: foe });
    expect(live(ended, rager)).toBeUndefined();
  });

  it.each(ENGINE)("%s: Eriette of the Charmed Apple keeps a creature enchanted by its controller's Aura from attacking them", who => {
    const [foe, other] = foesOf(who);
    const bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const s = board(foe, { [who + 'Battlefield']: [card('Eriette of the Charmed Apple', who), card('Holy Strength', who, { attachedTo: bears.instanceId })], [foe + 'Battlefield']: [bears, giant] });
    const statics = computeStatics(s);
    expect(canAttackSeat(bears, who, statics)).toBe(false);
    expect(canAttackSeat(bears, other, statics)).toBe(true);
    expect(canAttackSeat(giant, who, statics)).toBe(true);
  });

  it.each(ENGINE)('%s: Archangel of Tithes taxes attacks while untapped and blocks while it attacks', who => {
    const foe = engineFoe(who);
    const angel = card('Archangel of Tithes', who), giant = card('Hill Giant', who), bears = card('Grizzly Bears', foe);
    expect(attackTaxFor(board(foe, { [who + 'Battlefield']: [angel] }), who)).toBe(1);
    expect(attackTaxFor(board(foe, { [who + 'Battlefield']: [{ ...angel, tapped: true }] }), who)).toBe(0);
    const fight = over => board(who, { currentPhase: 'declareBlockers', attackersDeclared: true,
      [who + 'Battlefield']: [attacking(angel, foe), attacking(giant, foe)], [foe + 'Battlefield']: [bears], ...over });
    expect(blockTaxFor(fight())).toBe(1);
    expect(blockTaxFor(fight({ [who + 'Battlefield']: [angel, giant] }))).toBe(0);
    const plan = [{ blockerId: bears.instanceId, attackerId: giant.instanceId }];
    const paid = confirmBlockPlan(fight({ [foe + 'ManaPool']: pool({ C: 1 }) }), foe, plan);
    expect(live(paid, bears).blocking).toBe(giant.instanceId);
    expect(total(paid[foe + 'ManaPool'])).toBe(0);
    // Without the {1}, the Bears do not block.
    const broke = confirmBlockPlan(fight(), foe, plan);
    expect(live(broke, bears).blocking || null).toBeNull();
  });

  it.each(ENGINE)('%s: Culling Mark makes its target block this turn if able', who => {
    const foe = engineFoe(who);
    const bears = card('Grizzly Bears', foe), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [giant], [foe + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ G: 1, C: 2 }) });
    const marked = cast(s, who, card('Culling Mark', who), { targetCardId: bears.instanceId });
    expect(live(marked, bears).mustBlockThisTurn).toBe(1);
    const fight = { ...marked, currentPhase: 'declareBlockers', attackersDeclared: true, [who + 'Battlefield']: [attacking(live(marked, giant), foe)] };
    expect(requiredBlockPlan(fight, foe).assignments).toEqual([{ blockerId: bears.instanceId, attackerId: giant.instanceId }]);
  });

  it.each(ENGINE)("%s: Oviya gives trample to every creature attacking its controller's opponents and counters to a put artifact", who => {
    const [foe, other] = foesOf(who);
    const oviya = card('Oviya, Automech Artisan', who);
    const mine = card('Grizzly Bears', who), theirs = card('Hill Giant', foe), atMe = card('Grizzly Bears', other);
    const s = board(who, { [who + 'Battlefield']: [oviya, attacking(mine, foe)], [foe + 'Battlefield']: [attacking(theirs, other)], [other + 'Battlefield']: [attacking(atMe, who)] });
    const statics = computeStatics(s);
    expect(hasKeywordWithStatics(live(s, mine), 'trample', statics)).toBe(true);
    expect(hasKeywordWithStatics(live(s, theirs), 'trample', statics)).toBe(true);
    expect(hasKeywordWithStatics(live(s, atMe), 'trample', statics)).toBe(false);
    const put = hand => act(board(who, { [who + 'Battlefield']: [oviya], [who + 'Hand']: hand, [who + 'ManaPool']: pool({ G: 1 }) }), who,
      { type: 'ACTIVATE_ABILITY', cardId: oviya.instanceId, abilityId: activatableAbilities(oviya, computeStatics(board(who, { [who + 'Battlefield']: [oviya] })))[0].id });
    const thopter = card('Ornithopter', who), bears = card('Grizzly Bears', who);
    expect(Number(normalizeCounters(live(put([thopter]), thopter))['+1/+1'] || 0)).toBe(2);
    expect(Number(normalizeCounters(live(put([bears]), bears))['+1/+1'] || 0)).toBe(0);
  });
});
