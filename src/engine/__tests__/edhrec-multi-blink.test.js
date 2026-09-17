// EDHREC cluster 62 — the multi-target blink and the mass phase-out.
//
// "Exile two target artifacts, creatures, and/or lands you control, then
// return those cards to the battlefield under your control" (Ghostly
// Flicker), "up to two … under their owner's control" (Displace), Brago's
// "any number of target nonland permanents you control" trigger; "Exile any
// number of target creatures you control. Return those cards to the
// battlefield under their owner's control at the beginning of the next end
// step" (Eerie Interlude); "Any number of target nonland permanents you
// control phase out" (Clever Concealment) and Guardian of Faith's "other
// target creatures". All ride the fixed-target session Curse of the Swine
// opened: the count words, the type list, "you control" and "other" are the
// atom's; the rung blinks every target, records a delayed return per card,
// or phases them out together.
//
// Every oracle string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-multi-blink.json';
import { fourSeatState, perm, basic, SEATS } from './deckd.fixture';
import { compileAbilities, parseEffectAtoms, fixedSpellTargetSpec } from '../abilities';
import { fixedTargetLegal, fixedTargetSelection, fixedTargetCandidates } from '../fixedTargets';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { announceZoneTargets, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { departureTriggersFor } from '../delayedDepartures';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';

const card = (name, owner = 'ai2', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}`, enteredAt: 1, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const bear = (owner, id, over = {}) => perm(owner, id, `Bear ${id}`, 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', enteredAt: 1, ...over });
const spell = (name, controller, targetCardIds) => ({ instanceId: `${name}_item`, card: card(name, controller), controller, targetCardIds, targetCardId: targetCardIds[0] ?? null, countered: false });
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
const names = (list) => list.map(c => c.name).sort();
let idn = 0;
const makeId = (p) => `${p}_${++idn}`;

describe('the compiler', () => {
  it('reads the count words, the type list, "you control", "other", and the three forms', () => {
    expect(parseEffectAtoms('Exile two target artifacts, creatures, and/or lands you control, then return those cards to the battlefield under your control.')).toMatchObject([{ kind: 'fixedTargets', action: 'blink', min: 2, max: 2, types: ['artifact', 'creature', 'land'], ownSideOnly: true, returnControl: 'you' }]);
    expect(parseEffectAtoms("Exile up to two target creatures you control, then return those cards to the battlefield under their owner's control.")).toMatchObject([{ kind: 'fixedTargets', action: 'blink', min: 0, max: 2, types: ['creature'], returnControl: 'owner' }]);
    expect(parseEffectAtoms("exile any number of target nonland permanents you control, then return those cards to the battlefield under their owner's control")).toMatchObject([{ kind: 'fixedTargets', action: 'blink', min: 0, max: Number.MAX_SAFE_INTEGER, types: ['nonland permanent'] }]);
    expect(parseEffectAtoms("Exile any number of target creatures you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step.")).toMatchObject([{ kind: 'fixedTargets', action: 'blinkEndStep', min: 0, types: ['creature'], ownSideOnly: true }]);
    expect(parseEffectAtoms('Any number of target nonland permanents you control phase out.')).toMatchObject([{ kind: 'fixedTargets', action: 'phaseOut', min: 0, types: ['nonland permanent'] }]);
    expect(parseEffectAtoms('any number of other target creatures you control phase out')).toMatchObject([{ kind: 'fixedTargets', action: 'phaseOut', types: ['creature'], excludeSelf: true }]);
    expect(parseEffectAtoms('Exile two target Elves you control, then return those cards to the battlefield under your control.')).toMatchObject([{ kind: 'unparsed' }]);
    expect(parseEffectAtoms('Exile two target creatures an opponent controls, then return those cards to the battlefield under your control.')).toMatchObject([{ kind: 'unparsed' }]);
  });
  it('every card in the family compiles whole, spells and triggers alike', () => {
    for (const name of ['Ghostly Flicker', 'Eerie Interlude', 'Clever Concealment', 'Displace']) {
      const spec = fixedSpellTargetSpec(card(name), fourSeatState(), 'ai2');
      expect(spec, name).toBeTruthy();
      expect(spec.ownSideOnly, name).toBe(true);
    }
    expect(compileAbilities(card('Brago, King Eternal')).find(a => a.kind === 'triggered')).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'fixedTargets', action: 'blink', returnControl: 'owner' }] });
    expect(compileAbilities(card('Guardian of Faith')).find(a => a.kind === 'triggered')).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'fixedTargets', action: 'phaseOut', excludeSelf: true }] });
  });
});

describe('the targets', () => {
  it('Ghostly Flicker takes exactly two of its controller’s artifacts, creatures or lands; Displace only creatures, up to two', () => {
    const flicker = card('Ghostly Flicker');
    const displace = card('Displace');
    const s = fourSeatState({ ai2Battlefield: [card('Wall of Omens'), card('Sol Ring'), basic('ai2', 'm', 'Mountain', 'R'), perm('ai2', 'aura', 'Rancor', 'Enchantment — Aura')], ai3Battlefield: [bear('ai3', 'x')] });
    expect(names(fixedTargetCandidates(s, flicker, 'ai2'))).toEqual(['Mountain', 'Sol Ring', 'Wall of Omens']);
    expect(fixedTargetLegal(s, flicker, 'ai2', 'ai3_x')).toBe(false);
    expect(fixedTargetLegal(s, flicker, 'ai2', 'ai2_aura')).toBe(false);
    expect(fixedTargetSelection(s, flicker, 'ai2', ['ai2_WallofOmens'])).toBe(false);
    expect(fixedTargetSelection(s, flicker, 'ai2', ['ai2_WallofOmens', 'ai2_m'])).toBe(true);
    expect(fixedTargetSelection(s, flicker, 'ai2', ['ai2_WallofOmens', 'ai2_m', 'ai2_SolRing'])).toBe(false);
    expect(names(fixedTargetCandidates(s, displace, 'ai2'))).toEqual(['Wall of Omens']);
    expect(fixedTargetSelection(s, displace, 'ai2', [])).toBe(true);
    expect(fixedTargetSelection(s, displace, 'ai2', ['ai2_m'])).toBe(false);
  });
  it('Clever Concealment reaches every nonland permanent of its controller and nothing else', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Wall of Omens'), card('Sol Ring'), basic('ai2', 'm', 'Mountain', 'R'), perm('ai2', 'aura', 'Rancor', 'Enchantment — Aura')], ai3Battlefield: [bear('ai3', 'x')] });
    expect(names(fixedTargetCandidates(s, card('Clever Concealment'), 'ai2'))).toEqual(['Rancor', 'Sol Ring', 'Wall of Omens']);
  });
});

describe('the spells', () => {
  it.each(SEATS)('%s: Ghostly Flicker blinks a creature and a land — both return under the caster, the creature’s entry trigger fires again, the land untapped', (side) => {
    const wall = card('Wall of Omens', side);
    const land = basic(side, 'm', 'Mountain', 'R');
    land.tapped = true;
    let s = fourSeatState({ activePlayer: side, priorityPlayer: side, [`${side}Battlefield`]: [wall, land], [`${side}Library`]: [bear(side, 'lib1'), bear(side, 'lib2')] });
    s.stack = [spell('Ghostly Flicker', side, [wall.instanceId, land.instanceId])];
    s = resolveTop(s);
    expect(s.stack).toHaveLength(0);
    expect(names(s[`${side}Battlefield`])).toEqual(['Mountain', 'Wall of Omens']);
    expect(s[`${side}Battlefield`].find(c => c.name === 'Mountain').tapped).toBe(false);
    expect(s[`${side}Battlefield`].find(c => c.name === 'Wall of Omens').summoningSickness).toBe(true);
    expect(s[`${side}Hand`].map(c => c.name)).toEqual(['Bear lib1']);
    expect(s.logHistory.some(l => /"Ghostly Flicker" blinks "Wall of Omens", "Mountain" — they leave and return\./.test(l))).toBe(true);
  });
  it('Ghostly Flicker keeps a stolen creature; Displace hands it back to its owner', () => {
    const stolen = bear('ai3', 'stolen', { owner: 'ai3' });
    let s = fourSeatState({ ai2Battlefield: [stolen, card('Sol Ring')] });
    s.stack = [spell('Ghostly Flicker', 'ai2', [stolen.instanceId, 'ai2_SolRing'])];
    s = resolveTop(s);
    expect(s.ai2Battlefield.map(c => c.name).sort()).toEqual(['Bear stolen', 'Sol Ring']);
    let t = fourSeatState({ ai2Battlefield: [bear('ai3', 'stolen', { owner: 'ai3' })] });
    t.stack = [spell('Displace', 'ai2', ['ai3_stolen'])];
    t = resolveTop(t);
    expect(t.ai2Battlefield).toHaveLength(0);
    expect(t.ai3Battlefield.map(c => c.name)).toEqual(['Bear stolen']);
  });
  it('a target that left before resolution is skipped; with every target gone the spell fizzles', () => {
    let s = fourSeatState({ ai2Battlefield: [card('Wall of Omens'), card('Sol Ring')], ai2Library: [bear('ai2', 'lib')] });
    s.stack = [spell('Ghostly Flicker', 'ai2', ['ai2_WallofOmens', 'ai2_SolRing'])];
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'ai2_SolRing', to: 'graveyard' }], 'ai2');
    s = resolveTop(s);
    expect(s.ai2Hand).toHaveLength(1);
    expect(s.ai2Graveyard.map(c => c.name)).toContain('Sol Ring');
    let t = fourSeatState({ ai2Battlefield: [card('Wall of Omens')] });
    t.stack = [spell('Displace', 'ai2', ['ai2_WallofOmens'])];
    t = applyMutations(t, [{ type: 'MOVE_CARD', cardId: 'ai2_WallofOmens', to: 'hand' }], 'ai2');
    t = resolveTop(t);
    expect(t.logHistory.some(l => /\[Fizzle\] "Displace" has no legal targets\./.test(l))).toBe(true);
  });
  it('Eerie Interlude exiles its targets and returns each under its owner at the beginning of the next end step, entry triggers firing', () => {
    const wall = card('Wall of Omens');
    const stolen = bear('ai3', 'stolen', { owner: 'ai3' });
    let s = fourSeatState({ currentPhase: 'main1', ai2Battlefield: [wall, stolen], ai2Library: [bear('ai2', 'lib')] });
    s.stack = [spell('Eerie Interlude', 'ai2', [wall.instanceId, stolen.instanceId])];
    s = resolveTop(s);
    expect(s.ai2Battlefield).toHaveLength(0);
    expect(names(s.ai2Exile)).toEqual(['Wall of Omens']);
    expect(names(s.ai3Exile)).toEqual(['Bear stolen']);
    expect(s.delayedDepartures).toEqual([
      { controller: 'ai2', cardId: wall.instanceId, owner: 'ai2', action: 'returnFromExile', sourceName: 'Eerie Interlude', after: null },
      { controller: 'ai2', cardId: stolen.instanceId, owner: 'ai3', action: 'returnFromExile', sourceName: 'Eerie Interlude', after: null }
    ]);
    // The end step: one delayed trigger per card.
    const due = departureTriggersFor({ ...s, currentPhase: 'end' }, { type: 'endStep' }, makeId);
    expect(due.items).toHaveLength(2);
    expect(due.items[0].card.name).toBe('Eerie Interlude Delayed Return');
    expect(due.state.delayedDepartures).toEqual([]);
    let e = { ...due.state, currentPhase: 'end', stack: due.items };
    e = resolveTop(e);
    e = resolveTop(e);
    expect(names(e.ai2Battlefield)).toEqual(['Wall of Omens']);
    expect(names(e.ai3Battlefield)).toEqual(['Bear stolen']);
    expect(e.ai2Hand).toHaveLength(1);
    expect(e.logHistory.some(l => /\[Blink\] "Bear stolen" returns to the battlefield under AI3's control at the beginning of the end step \("Eerie Interlude"\)\./.test(l))).toBe(true);
  });
  it('a card that left exile in between is not returned, and the records survive a capture and a save', async () => {
    const wall = card('Wall of Omens');
    let s = fourSeatState({ currentPhase: 'main1', ai2Battlefield: [wall] });
    s.stack = [spell('Eerie Interlude', 'ai2', [wall.instanceId])];
    s = resolveTop(s);
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]);
    expect(loaded.state.delayedDepartures).toEqual(s.delayedDepartures);
    expect(fromView(viewFor(s, 'ai3'), 'ai3')).toEqual(s);
    const spec = toScenario(s);
    expect(spec.delayedDepartures).toEqual([{ controller: 'ai2', sourceName: 'Eerie Interlude', action: 'returnFromExile', after: null, exileSeat: 'ai2', exileIndex: 0, card: 'Wall of Omens', owner: 'ai2' }]);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: wall.instanceId, to: 'hand' }], 'ai2');
    const due = departureTriggersFor({ ...s, currentPhase: 'end' }, { type: 'endStep' }, makeId);
    const r = resolveScriptedItem({ ...due.state, currentPhase: 'end', stack: due.items }, due.items[0]);
    expect(r.handled).toBe(true);
    expect(r.state.ai2Battlefield).toHaveLength(0);
    expect(r.state.logHistory.at(-1)).toMatch(/cannot find that card in exile/);
  });
  it('Clever Concealment phases its targets out together', () => {
    let s = fourSeatState({ ai2Battlefield: [card('Wall of Omens'), card('Sol Ring'), basic('ai2', 'm', 'Mountain', 'R')] });
    s.stack = [spell('Clever Concealment', 'ai2', ['ai2_WallofOmens', 'ai2_SolRing'])];
    s = resolveTop(s);
    expect(names(s.ai2Battlefield.filter(c => !c.phasedOut))).toEqual(['Mountain']);
    expect(names([...(s.ai2PhasedOut || []), ...s.ai2Battlefield.filter(c => c.phasedOut)])).toEqual(['Sol Ring', 'Wall of Omens']);
  });
});

describe('the triggers', () => {
  it('Brago: the practice seat blinks every nonland permanent it controls when Brago connects', () => {
    const brago = card('Brago, King Eternal', 'ai2', { attacking: true, attackingPlayer: 'ai3' });
    const wall = card('Wall of Omens');
    let s = fourSeatState({ currentPhase: 'combatDamage', ai2Battlefield: [brago, wall, card('Sol Ring'), basic('ai2', 'm', 'Mountain', 'R')], ai2Library: [bear('ai2', 'lib')] });
    s = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'ai2', subject: brago, payload: { damage: 2, defender: 'ai3' } }).state;
    expect(s.stack).toHaveLength(1);
    const spec = announcedTriggerSpec(s.stack[0]);
    expect(spec).toMatchObject({ kind: 'fixedTargets', action: 'blink', beneficialTarget: true });
    expect(names(zoneTargetCandidates(s, spec, 'ai2'))).toEqual(['Brago, King Eternal', 'Sol Ring', 'Wall of Omens']);
    s = announceZoneTargets(s);
    expect(s.stack[0].targetCardIds.length).toBe(3);
    s = resolveTop(s);
    expect(s.ai2Hand).toHaveLength(1);
    const back = s.ai2Battlefield.find(c => c.name === 'Brago, King Eternal');
    expect(back.summoningSickness).toBe(true);
    expect(back.attacking).toBeFalsy();
    expect(back.attackingPlayer).toBeUndefined();
    expect(s.ai2Battlefield.find(c => c.name === 'Mountain')).toBeTruthy();
  });
  it('Guardian of Faith: its entry phases out the practice seat’s other creatures, never itself; a human is asked', () => {
    const guardian = card('Guardian of Faith');
    let s = fourSeatState({ ai2Battlefield: [guardian, bear('ai2', 'a'), bear('ai2', 'b'), card('Sol Ring')] });
    s = emitEvent(s, { type: 'etb', controller: 'ai2', subject: guardian }).state;
    expect(s.stack).toHaveLength(1);
    expect(names(zoneTargetCandidates(s, announcedTriggerSpec(s.stack[0]), 'ai2'))).toEqual(['Bear a', 'Bear b']);
    s = announceZoneTargets(s);
    s = resolveTop(s);
    expect(names(s.ai2Battlefield.filter(c => !c.phasedOut))).toEqual(['Guardian of Faith', 'Sol Ring']);
    let h = fourSeatState({ playerBattlefield: [card('Guardian of Faith', 'player'), bear('player', 'a')] });
    h.seats.player.kind = 'human';
    h = emitEvent(h, { type: 'etb', controller: 'player', subject: h.playerBattlefield[0] }).state;
    h = announceZoneTargets(h);
    expect(h.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Guardian of Faith' });
  });
});
