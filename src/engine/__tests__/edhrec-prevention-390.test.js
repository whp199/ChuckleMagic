// EDHREC cluster 390 — prevention shields: the damage a targeted attacker
// deals (Kor Haven), noncombat damage to a player and their other permanents
// (The Wanderer), combat damage to a player and their planeswalkers with the
// attackers untapped and goaded (Take the Bait), every Human transformed and
// combat damage from all but Werewolves and Wolves (Moonmist), and damage from
// black and red sources to a player's creatures (Surge of Salvation). Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prevention-390.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const valid = (s, who, a) => validateAiAction(viewFor(s, who), swapAction(a, who, 'ai')).ok;
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
// `foe` attacks `who` with `attackers`; `who` holds priority in the declare blockers step.
const combat = (who, foe, attackers, over = {}) => board(foe, { currentPhase: 'declareBlockers', priorityPlayer: who, attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])), ...over,
  [foe + 'Battlefield']: [...(over[foe + 'Battlefield'] || []), ...attackers.map(a => attacking(a, who))] });
const damage = s => drain(resolveCombatDamageStep({ ...s, currentPhase: 'combatDamage' }));

describe('prevention shields (EDHREC cluster 390)', () => {
  it.each(ENGINE)("%s: Kor Haven prevents the combat damage its target attacker would deal", who => {
    const [foe] = foesOf(who);
    const haven = card('Kor Haven', who), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe);
    const s = combat(who, foe, [giant, bears], { [who + 'Battlefield']: [haven], [who + 'ManaPool']: pool({ W: 1, C: 1 }) });
    const ability = activatableAbilities(haven, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'combatShield');
    const shielded = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: haven.instanceId, abilityId: ability.id, targetCardId: giant.instanceId });
    expect(damage(shielded)[who + 'Life']).toBe(38);
    expect(damage(s)[who + 'Life']).toBe(35);
  });

  it.each(ENGINE)("%s: The Wanderer prevents noncombat damage to its controller and their other permanents, not combat damage", who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who);
    const s = board(foe, { [who + 'Battlefield']: [card('The Wanderer', who, { counters: { loyalty: 5 } }), bears], [foe + 'ManaPool']: pool({ R: 2 }) });
    expect(cast(s, foe, card('Lightning Bolt', foe), { targetCardId: who })[who + 'Life']).toBe(40);
    expect(live(cast(s, foe, card('Lightning Bolt', foe), { targetCardId: bears.instanceId }), bears)).toBeTruthy();
    expect(damage(combat(who, foe, [card('Hill Giant', foe)], { [who + 'Battlefield']: s[who + 'Battlefield'] }))[who + 'Life']).toBe(37);
  });

  it.each(ENGINE)('%s: Take the Bait prevents combat damage to its caster and their planeswalkers, and untaps and goads the attackers', who => {
    const [foe] = foesOf(who);
    const giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe);
    const s = combat(who, foe, [giant, bears], { [who + 'ManaPool']: pool({ R: 1, W: 1, C: 2 }) });
    const done = cast(s, who, card('Take the Bait', who));
    expect([giant, bears].map(c => live(done, c).tapped)).toEqual([false, false]);
    expect([giant, bears].every(c => (live(done, c).goads || []).some(g => g.controller === who))).toBe(true);
    expect(done.extraCombats?.length).toBe(1);
    expect(damage(done)[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: Moonmist transforms every Human and prevents combat damage from all but Werewolves and Wolves', who => {
    const [foe] = foesOf(who);
    const shepherd = card('Gatstaf Shepherd // Gatstaf Howler', foe), giant = card('Hill Giant', foe), wolves = card('Timber Wolves', foe);
    const s = combat(who, foe, [shepherd, giant, wolves], { [who + 'ManaPool']: pool({ G: 1, C: 1 }) });
    const done = cast(s, who, card('Moonmist', who));
    expect(live(done, shepherd).name).toBe('Gatstaf Howler');
    // Gatstaf Howler (3) and Timber Wolves (1) still deal theirs; the Giant's is prevented.
    expect(damage(done)[who + 'Life']).toBe(36);
  });

  it.each(ENGINE)('%s: Surge of Salvation shields its caster and their permanents, and prevents black and red damage to their creatures', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ W: 1 }) });
    const done = cast(s, who, card('Surge of Salvation', who));
    expect(hasKeywordWithStatics(live(done, bears), 'hexproof', computeStatics(done))).toBe(true);
    const bolt = card('Lightning Bolt', foe);
    expect(valid({ ...done, activePlayer: foe, priorityPlayer: foe, [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) }, foe,
      { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: who })).toBe(false);
    // The Bears block a black Walking Corpse: its 2 is prevented, the Bears' 2 kills it; an unblocked green Bears connects.
    const corpse = card('Walking Corpse', foe), theirs = card('Grizzly Bears', foe);
    const blocked = combat(who, foe, [], { ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => c.instanceId === bears.instanceId ? { ...c, blocking: corpse.instanceId } : c),
      [foe + 'Battlefield']: [{ ...attacking(corpse, who), blockedBy: [bears.instanceId] }, attacking(theirs, who)] });
    const after = damage(blocked);
    expect(live(after, bears)).toBeTruthy();
    expect(Number(live(after, bears).damageMarked || 0)).toBe(0);
    expect(live(after, corpse)).toBeUndefined();
    expect(after[who + 'Life']).toBe(38);
  });
});
