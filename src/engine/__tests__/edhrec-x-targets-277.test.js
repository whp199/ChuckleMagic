import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-x-targets-277.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, fixedSpellTargetSpec, modalTargetSpecs } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { fixedTargetSelection } from '../fixedTargets';
import { findPermanent } from '../seats';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_xt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const thirdOf = who => SEATS.filter(s => s !== who && s !== foeOf(who))[0];
const on = (s, id) => findPermanent(s, id);
const pests = (s, seat) => (s[seat + 'Battlefield'] || []).filter(c => c.isToken && /Pest/.test(c.name)).length;

describe('the reads (EDHREC cluster 277)', () => {
  it('reads the X-count targets', () => {
    const first = name => compiledSpellEffects(card(name, 'ai'))[0]?.effects;
    expect(first('Pest Infestation')).toEqual([expect.objectContaining({ kind: 'fixedTargets', action: 'destroy', types: ['artifact', 'enchantment'], min: 0, max: 'X' }),
      expect.objectContaining({ kind: 'token', subtype: 'Pest', per: 2 })]);
    expect(first('Crackle with Power')).toEqual([expect.objectContaining({ kind: 'fixedTargets', action: 'damage', anyTarget: true, min: 0, max: 'X', per: 5 })]);
    expect(first('Doppelgang')).toEqual([expect.objectContaining({ kind: 'fixedTargets', action: 'copyTokens', types: ['permanent'], min: 'X', max: 'X' })]);
    expect(first('Curse of the Swine')).toEqual([expect.objectContaining({ kind: 'fixedTargets', action: 'exile', types: ['creature'], min: 'X', max: 'X' })]);
    // The spell's X resolves the count; unknown, it stays 'X'.
    const pest = card('Pest Infestation', 'ai');
    expect(fixedSpellTargetSpec(pest, null, 'ai')).toMatchObject({ max: 'X', xCount: true });
    expect(fixedSpellTargetSpec({ ...pest, xValue: 3 }, null, 'ai')).toMatchObject({ min: 0, max: 3, rest: [expect.objectContaining({ kind: 'token' })] });
    expect(fixedSpellTargetSpec({ ...card('Doppelgang', 'ai'), xValue: 2 }, null, 'ai')).toMatchObject({ min: 2, max: 2 });
    const heliod = compileAbilities(card("Heliod's Intervention", 'ai'))[0];
    expect(heliod.modes.map(m => m.effects[0])).toEqual([expect.objectContaining({ kind: 'xRemovalTargets', exact: true }),
      expect.objectContaining({ kind: 'life', amount: 'X', who: 'target', multiplier: 2 })]);
    expect(modalTargetSpecs(card("Heliod's Intervention", 'ai'))).toEqual([expect.objectContaining({ min: 'X', max: 'X' }), expect.objectContaining({ zone: 'players' })]);
  });
});

describe('Pest Infestation (EDHREC cluster 277)', () => {
  it.each(ENGINE)('%s: up to X artifacts and enchantments destroyed, then twice X Pests; more than X targets refused', who => {
    const foe = foeOf(who), pest = card('Pest Infestation', who);
    const stone = card('Mind Stone', foe), light = card('Banishing Light', foe), ring = card('Sol Ring', thirdOf(who));
    const s = board(who, { [who + 'Hand']: [pest], [who + 'ManaPool']: pool({ G: 1, C: 4 }), [foe + 'Battlefield']: [stone, light], [thirdOf(who) + 'Battlefield']: [ring] });
    expect(fixedTargetSelection(s, { ...pest, xValue: 2 }, who, [stone.instanceId, light.instanceId, ring.instanceId])).toBe(false);
    expect(fixedTargetSelection(s, { ...pest, xValue: 2 }, who, [stone.instanceId, ring.instanceId])).toBe(true);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: pest.instanceId, xValue: 2, targetCardIds: [stone.instanceId, ring.instanceId] }));
    expect(done.stack).toHaveLength(0);
    expect(on(done, stone.instanceId)).toBeFalsy();
    expect(on(done, ring.instanceId)).toBeFalsy();
    expect(on(done, light.instanceId)).toBeTruthy();
    expect(pests(done, who)).toBe(4);
  });

  it('with no targets the Pests still come; with every target gone the spell does nothing', () => {
    const pest = card('Pest Infestation', 'ai');
    const s = board('ai', { aiHand: [pest], aiManaPool: pool({ G: 1, C: 6 }) });
    expect(pests(drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: pest.instanceId, xValue: 3, targetCardIds: [] })), 'ai')).toBe(6);
    const stone = card('Mind Stone', 'ai2'), pest2 = card('Pest Infestation', 'ai');
    const t = board('ai', { aiHand: [pest2], aiManaPool: pool({ G: 1, C: 2 }), ai2Battlefield: [stone] });
    const cast = act(t, 'ai', { type: 'CAST_SPELL', cardId: pest2.instanceId, xValue: 1, targetCardIds: [stone.instanceId] });
    const gone = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: stone.instanceId, to: 'graveyard' }], 'ai2');
    const done = drain(gone);
    expect(pests(done, 'ai')).toBe(0);
    expect(done.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(true);
  });

  it('the practice seat casts it for its largest X at the opponents\' most expensive', () => {
    const pest = card('Pest Infestation', 'ai'), stone = card('Mind Stone', 'ai2'), light = card('Banishing Light', 'ai3'), own = card('Arcane Signet', 'ai');
    const s = board('ai', { aiHand: [pest], aiBattlefield: [own, ...Array.from({ length: 5 }, () => card('Forest', 'ai'))], ai2Battlefield: [stone], ai3Battlefield: [light] });
    const plan = generateDummyActions(viewFor(s, 'ai'));
    const cast = (plan.actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === pest.instanceId);
    expect(cast).toMatchObject({ xValue: 2 });
    expect([...cast.targetCardIds].sort()).toEqual([light.instanceId, stone.instanceId].sort());
  });
});

describe('Crackle with Power (EDHREC cluster 277)', () => {
  it.each(ENGINE)('%s: five times X damage to each of up to X targets, a creature and a face', who => {
    const foe = foeOf(who), crackle = card('Crackle with Power', who), angel = card('Serra Angel', foe);
    const s = board(who, { [who + 'Hand']: [crackle], [who + 'ManaPool']: pool({ R: 2, C: 6 }), [foe + 'Battlefield']: [angel] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: crackle.instanceId, xValue: 2, targetCardIds: [angel.instanceId, thirdOf(who)] }));
    expect(done.stack).toHaveLength(0);
    expect(on(done, angel.instanceId)).toBeFalsy();
    expect(done[thirdOf(who) + 'Life']).toBe(30);
    expect(done[foe + 'Life']).toBe(40);
    // X=1 is one target at most.
    expect(fixedTargetSelection(s, { ...crackle, xValue: 1 }, who, [angel.instanceId, thirdOf(who)])).toBe(false);
  });

  it('the practice seat kills what dies to it, then aims at the lowest face', () => {
    const crackle = card('Crackle with Power', 'ai'), angel = card('Serra Angel', 'ai2');
    const s = { ...board('ai', { aiHand: [crackle], aiBattlefield: Array.from({ length: 8 }, () => card('Mountain', 'ai')), ai2Battlefield: [angel] }), ai3Life: 12 };
    const plan = generateDummyActions(viewFor(s, 'ai'));
    const cast = (plan.actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === crackle.instanceId);
    expect(cast).toMatchObject({ xValue: 2 });
    // The view names the seats from the AI's chair; mapped back, the Angel and ai3's face.
    const back = fromView(applyAiAction(viewFor(s, 'ai'), cast).state, 'ai');
    expect(back.stack.at(-1).targetCardIds).toEqual([angel.instanceId, 'ai3']);
  });
});

describe('Doppelgang (EDHREC cluster 277)', () => {
  it.each(ENGINE)('%s: X token copies of each of X targets', who => {
    const dop = card('Doppelgang', who), angel = card('Serra Angel', who), giant = card('Hill Giant', foeOf(who));
    const s = board(who, { [who + 'Hand']: [dop], [who + 'ManaPool']: pool({ G: 1, U: 1, C: 6 }), [who + 'Battlefield']: [angel], [foeOf(who) + 'Battlefield']: [giant] });
    expect(fixedTargetSelection(s, { ...dop, xValue: 2 }, who, [angel.instanceId])).toBe(false);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: dop.instanceId, xValue: 2, targetCardIds: [angel.instanceId, giant.instanceId] }));
    expect(done.stack).toHaveLength(0);
    const tokens = done[who + 'Battlefield'].filter(c => c.isToken);
    expect(tokens.filter(c => c.name === 'Serra Angel')).toHaveLength(2);
    expect(tokens.filter(c => c.name === 'Hill Giant')).toHaveLength(2);
  });
});

describe("Heliod's Intervention (EDHREC cluster 277)", () => {
  it.each(ENGINE)('%s: exactly X artifacts and enchantments, or twice X life for a target player', who => {
    const foe = foeOf(who), heliod = card("Heliod's Intervention", who);
    const stone = card('Mind Stone', foe), light = card('Banishing Light', foe), ring = card('Sol Ring', thirdOf(who));
    const s = board(who, { [who + 'Hand']: [heliod], [who + 'ManaPool']: pool({ W: 2, C: 2 }), [foe + 'Battlefield']: [stone, light], [thirdOf(who) + 'Battlefield']: [ring] });
    const destroyed = drain(act(s, who, { type: 'CAST_SPELL', cardId: heliod.instanceId, xValue: 2, chosenModes: [0], targetCardIds: [stone.instanceId, ring.instanceId] }));
    expect(on(destroyed, stone.instanceId)).toBeFalsy();
    expect(on(destroyed, ring.instanceId)).toBeFalsy();
    expect(on(destroyed, light.instanceId)).toBeTruthy();
    // Exactly X: one target for X=2 is refused.
    const refused = act(s, who, { type: 'CAST_SPELL', cardId: heliod.instanceId, xValue: 2, chosenModes: [0], targetCardIds: [stone.instanceId] });
    expect(refused.stack).toHaveLength(0);
    const heliod2 = card("Heliod's Intervention", who);
    const t = board(who, { [who + 'Hand']: [heliod2], [who + 'ManaPool']: pool({ W: 2, C: 3 }) });
    const healed = drain(act(t, who, { type: 'CAST_SPELL', cardId: heliod2.instanceId, xValue: 3, chosenModes: [1], targetCardIds: [foe] }));
    expect(healed[foe + 'Life']).toBe(46);
    expect(healed[who + 'Life']).toBe(40);
  });
});

describe('Silkguard (EDHREC cluster 277)', () => {
  it.each(ENGINE)('%s: a counter on each of up to X own creatures; then Auras, Equipment and modified creatures gain hexproof', who => {
    const silk = card('Silkguard', who), bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who), angel = card('Serra Angel', who), giant = card('Hill Giant', who);
    // An Equipment and the creature it equips, an Aura and the creature it
    // enchants (both modified), and a plain creature.
    const splitter = card('Bonesplitter', who, { attachedTo: angel.instanceId }), rancor = card('Rancor', who, { attachedTo: giant.instanceId });
    const plain = card('Grizzly Bears', who), foeBears = card('Grizzly Bears', foeOf(who), { counters: { '+1/+1': 1 } });
    const s = board(who, { [who + 'Hand']: [silk], [who + 'ManaPool']: pool({ G: 1, C: 2 }), [who + 'Battlefield']: [bears, elves, angel, giant, splitter, rancor, plain], [foeOf(who) + 'Battlefield']: [foeBears] });
    // Only the caster's creatures.
    expect(fixedTargetSelection(s, { ...silk, xValue: 2 }, who, [bears.instanceId, foeBears.instanceId])).toBe(false);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: silk.instanceId, xValue: 2, targetCardIds: [bears.instanceId, elves.instanceId] }));
    expect(done.stack).toHaveLength(0);
    const live = id => on(done, id).card;
    expect(live(bears.instanceId).counters['+1/+1']).toBe(1);
    expect(live(elves.instanceId).counters['+1/+1']).toBe(1);
    for (const id of [bears.instanceId, elves.instanceId, angel.instanceId, giant.instanceId, splitter.instanceId, rancor.instanceId]) expect(live(id).tempGrants || []).toContain('hexproof');
    // Unmodified, and an opponent's: no hexproof.
    expect(live(plain.instanceId).tempGrants || []).not.toContain('hexproof');
    expect(live(foeBears.instanceId).tempGrants || []).not.toContain('hexproof');
  });
});
