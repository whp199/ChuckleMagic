import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-equipment-354.json';
import { fourSeatState, SEATS, spellItem } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack, emitEvent } from '../events';
import { beginPhaseTriggers, applyMutations } from '../mutations';
import { computeStatics, effectiveStats, unclaimedStaticRestriction } from '../statics';
import { replaceDamageAmount, effectiveTypeLine } from '../replacements';
import { resolveCombatDamageStep } from '../combatDamage';
import { equipActivationError } from '../equipment';
import { cardColors } from '../colors';
import { creatureTypeNames } from '../creatureTypeEffects';
import { hasKeywordWithStatics } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_eq_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const equipped = (name, who, host, extra = {}) => card(name, who, { attachedTo: host.instanceId, ...extra });
const cast = (s, who, c) => drain(pushSpellToStack(s, spellItem(c, who), { forceStackTriggers: true }).state);
const step = (s, active, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: active, priorityPlayer: active, currentPhase: phase, phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
// `who` attacks `foe` with `attackers` (no blocks unless given).
const combat = (who, foe, attackers, blockers = [], over = {}) => board(who, { currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(s => [s, true])),
  [who + 'Battlefield']: attackers.map(a => a.typeLine?.includes('Equipment') ? a : ({ ...a, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: a.blockedBy || [] })),
  [foe + 'Battlefield']: blockers, ...over });
const equipOf = (name) => compileAbilities(card(name, 'ai')).filter(a => a.keyword === 'equip');

describe('the reads (EDHREC cluster 354)', () => {
  it('reads the typed and worthy equips and serves each attach sentence', () => {
    const [wizard, plain] = equipOf("Wizard's Staff");
    expect(wizard.effects).toMatchObject([{ kind: 'equip', subtype: 'Wizard' }]);
    expect(plain.effects[0].subtype).toBeUndefined();
    expect(equipOf('Mjölnir, Hammer of Thor')[0].effects).toMatchObject([{ kind: 'equip', worthy: true }]);
    for (const name of ["Wizard's Staff", 'Caduceus, Staff of Hermes', "Black Mage's Rod", 'Infantry Shield', 'Nim Deathmantle'])
      expect(unclaimedStaticRestriction(card(name, 'ai')), name).toBeNull();
    const rod = compileAbilities(card("Black Mage's Rod", 'ai')).find(a => a.derived);
    expect(rod).toMatchObject({ scope: 'host', trigger: 'Whenever you cast a noncreature spell', effects: [{ kind: 'damage', amount: 1, target: 'each opponent', sourceIsHost: true }] });
  });
});

describe('damage doubled by Equipment (EDHREC cluster 354)', () => {
  it.each(ENGINE)("%s: Mjölnir doubles all damage its creature deals, combat or not, and nothing once unattached", who => {
    const foe = foeOf(who), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [giant, equipped('Mjölnir, Hammer of Thor', who, giant)] });
    const hit = (state, isCombat) => replaceDamageAmount(state, { amount: 3, isCombat, sourceCard: giant, sourceSide: who, targetKind: 'player', targetSide: foe }).amount;
    expect(hit(s, true)).toBe(6);
    expect(hit(s, false)).toBe(6);
    const loose = board(who, { [who + 'Battlefield']: [giant, card('Mjölnir, Hammer of Thor', who)] });
    expect(hit(loose, true)).toBe(3);
    const done = resolveCombatDamageStep(combat(who, foe, [giant, equipped('Mjölnir, Hammer of Thor', who, giant)]));
    expect(done[foe + 'Life']).toBe(34);
  });

  it.each(ENGINE)("%s: Inquisitor's Flail doubles its creature's combat damage and the combat damage dealt to it", who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), flail = equipped("Inquisitor's Flail", who, giant);
    const open = resolveCombatDamageStep(combat(who, foe, [giant, flail]));
    expect(open[foe + 'Life']).toBe(34);
    const bear = card('Grizzly Bears', foe, { blocking: giant.instanceId });
    const blocked = resolveCombatDamageStep(combat(who, foe, [{ ...giant, blockedBy: [bear.instanceId] }, flail], [bear]));
    // 3 doubled kills the Bears; the Bears' 2 doubled is 4, past the Giant's 3.
    expect(blocked[foe + 'Graveyard'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(blocked[who + 'Graveyard'].some(c => c.name === 'Hill Giant')).toBe(true);
    const s = board(who, { [who + 'Battlefield']: [giant, flail] });
    expect(replaceDamageAmount(s, { amount: 3, isCombat: false, sourceCard: giant, sourceSide: who, targetKind: 'player', targetSide: foe }).amount).toBe(3);
  });
});

describe('granted prowess and its doubled trigger (EDHREC cluster 354)', () => {
  it.each(ENGINE)("%s: Wizard's Staff gives prowess that triggers twice; a printed prowess doubles too", who => {
    const bears = card('Grizzly Bears', who);
    const s = cast(board(who, { [who + 'Battlefield']: [bears, equipped("Wizard's Staff", who, bears)] }), who, card('Opt', who));
    expect(effectiveStats(s, on(s, who, bears))).toMatchObject({ power: 4, toughness: 4 });
    const monk = card('Monastery Swiftspear', who);
    const t = cast(board(who, { [who + 'Battlefield']: [monk, equipped("Wizard's Staff", who, monk)] }), who, card('Opt', who));
    expect(effectiveStats(t, on(t, who, monk))).toMatchObject({ power: 5, toughness: 6 });
    const u = cast(board(who, { [who + 'Battlefield']: [bears, card("Wizard's Staff", who)] }), who, card('Opt', who));
    expect(effectiveStats(u, on(u, who, bears)).power).toBe(2);
    const v = cast(board(who, { [who + 'Battlefield']: [bears, equipped("Wizard's Staff", who, bears)] }), who, card('Grizzly Bears', who));
    expect(effectiveStats(v, on(v, who, bears)).power).toBe(2);
  });

  it.each(ENGINE)("%s: Equip Wizard {1} takes a Wizard and refuses a Bear; worthy takes a legendary white creature only", who => {
    const staff = card("Wizard's Staff", who), mage = card('Snapcaster Mage', who), bears = card('Grizzly Bears', who), thalia = card('Thalia, Guardian of Thraben', who);
    const s = board(who, { [who + 'Battlefield']: [staff, mage, bears, thalia, card('Mjölnir, Hammer of Thor', who)] });
    const [wizardEquip] = compileAbilities(staff).filter(a => a.keyword === 'equip');
    expect(equipActivationError(s, staff, who, mage.instanceId, { ability: wizardEquip, ignoreTiming: true })).toBeNull();
    expect(equipActivationError(s, staff, who, bears.instanceId, { ability: wizardEquip, ignoreTiming: true })).toBeTruthy();
    const map = computeStatics(s), worthy = compileAbilities(s[who + 'Battlefield'][4]).find(a => a.keyword === 'equip');
    expect(triggerTargetSpec(worthy).legal(thalia, map)).toBe(true);
    expect(triggerTargetSpec(worthy).legal(bears, map)).toBe(false);
    expect(triggerTargetSpec(worthy).legal(mage, map)).toBe(false);
  });
});

describe('mobilize, life, a quoted trigger and a set type (EDHREC cluster 354)', () => {
  it.each(ENGINE)("%s: Infantry Shield's creature has menace and mobilizes its power in Warriors, sacrificed at the end step", who => {
    const foe = foeOf(who), giant = card('Hill Giant', who, { attacking: true, tapped: true, attackingPlayer: foe });
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [giant, equipped('Infantry Shield', who, giant)] }),
      { type: 'attack', controller: who, subject: giant, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const warriors = s[who + 'Battlefield'].filter(c => c.isToken && /Warrior/.test(c.typeLine || c.name));
    expect(warriors).toHaveLength(3);
    expect(warriors.every(w => w.tapped && w.attacking)).toBe(true);
    expect(hasKeywordWithStatics(on(s, who, giant), 'menace', computeStatics(s))).toBe(true);
    const ended = step(s, who, 'end');
    expect(ended[who + 'Battlefield'].filter(c => c.isToken)).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Caduceus gives lifelink, and +5/+5, indestructible and damage prevention at 30 or more life", who => {
    const bears = card('Grizzly Bears', who), staff = equipped('Caduceus, Staff of Hermes', who, bears);
    const s = board(who, { [who + 'Battlefield']: [bears, staff] });
    const map = computeStatics(s);
    expect(effectiveStats(s, bears)).toMatchObject({ power: 7, toughness: 7 });
    expect(['lifelink', 'indestructible'].every(k => hasKeywordWithStatics(bears, k, map))).toBe(true);
    const foe = foeOf(who);
    const bolted = drain(applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: bears.instanceId, amount: 3, sourceCard: card('Lightning Bolt', foe), sourceSide: foe }], foe));
    expect(on(bolted, who, bears).damage || 0).toBe(0);
    const low = board(who, { [who + 'Life']: 29, [who + 'Battlefield']: [bears, staff] });
    const lowMap = computeStatics(low);
    expect(effectiveStats(low, bears)).toMatchObject({ power: 2, toughness: 2 });
    expect(hasKeywordWithStatics(bears, 'lifelink', lowMap)).toBe(true);
    expect(hasKeywordWithStatics(bears, 'indestructible', lowMap)).toBe(false);
    expect(replaceDamageAmount(low, { amount: 3, sourceCard: card('Lightning Bolt', foe), sourceSide: foe, targetKind: 'permanent', targetSide: who, targetCard: bears }).amount).toBe(3);
  });

  it.each(ENGINE)("%s: Black Mage's Rod's creature deals 1 damage to each opponent for its controller's noncreature spell, with its own lifelink", who => {
    const bears = card('Grizzly Bears', who);
    const s = cast(board(who, { [who + 'Life']: 20, [who + 'Battlefield']: [bears, equipped("Black Mage's Rod", who, bears), equipped('Caduceus, Staff of Hermes', who, bears)] }), who, card('Opt', who));
    SEATS.filter(seat => seat !== who).forEach(seat => expect(s[seat + 'Life']).toBe(39));
    expect(s[who + 'Life']).toBe(23);
    expect(creatureTypeNames(on(s, who, bears), computeStatics(s))).toContain('Wizard');
    const loose = cast(board(who, { [who + 'Battlefield']: [bears, card("Black Mage's Rod", who)] }), who, card('Opt', who));
    SEATS.filter(seat => seat !== who).forEach(seat => expect(loose[seat + 'Life']).toBe(40));
    const foe = foeOf(who);
    const theirs = cast(board(who, { [who + 'Battlefield']: [bears, equipped("Black Mage's Rod", who, bears)] }), foe, card('Opt', foe));
    SEATS.forEach(seat => expect(theirs[seat + 'Life']).toBe(40));
  });

  it.each(ENGINE)("%s: Nim Deathmantle makes its creature a 4/4 black Zombie with intimidate", who => {
    const bears = card('Grizzly Bears', who), foe = foeOf(who);
    const s = board(who, { [who + 'Battlefield']: [bears, equipped('Nim Deathmantle', who, bears)] });
    const map = computeStatics(s);
    expect(effectiveStats(s, bears)).toMatchObject({ power: 4, toughness: 4 });
    expect([...cardColors(bears, map)]).toEqual(['black']);
    expect(creatureTypeNames(bears, map)).toEqual(['Zombie']);
    expect(effectiveTypeLine(bears, map)).toMatch(/^Creature — Zombie$/);
    expect(blockPairError(bears, card('Llanowar Elves', foe), map)).toMatch(/Intimidate/);
    expect(blockPairError(bears, card('Vampire Nighthawk', foe), map)).toBeNull();
    expect(blockPairError(bears, card('Ornithopter', foe), map)).toBeNull();
  });
});
