// EDHREC cluster 509 — Bushwhack and Decisive Denial: "Choose one — …
// • Target creature you control fights target creature you don't control."
// The fight mode's two targets are announced with the mode (CR 700.2,
// 601.2c), each checked in its printed place; one gone, no damage at all
// (CR 701.14b). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bushwhack-509.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleModalClause, modalTargetSpecs } from '../abilities';
import { modalSelectionLegal } from '../modalTargets';
import { resolveScriptedItem } from '../resolution';
import { completeLibraryEntry } from '../libraryEntry';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, chosenModes, targetCardIds) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, chosenModes, targetCardIds }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const table = (who, spell = 'Bushwhack') => {
  const foe = SEATS.find(s => s !== who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', foe), elves = card('Llanowar Elves', who), cast = card(spell, who);
  return { foe, wurm, giant, elves, spell: cast, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [wurm, elves], [who + 'Hand']: [cast], [who + 'ManaPool']: pool({ G: 1, U: 1, C: 1 }), [who + 'Library']: [card('Island', who), card('Forest', who), card('Opt', who)],
    [foe + 'Battlefield']: [giant] } };
};

describe('Bushwhack and Decisive Denial (EDHREC cluster 509)', () => {
  it('reads both as one served modal whose fight mode has two slots', () => {
    for (const name of ['Bushwhack', 'Decisive Denial']) expect(soleModalClause(card(name, 'ai'))).toMatchObject({ kind: 'modal', confidence: 'parsed', choose: 1 });
    const fight = modalTargetSpecs(card('Bushwhack', 'ai'))[1];
    expect([fight.min, fight.max, fight.slots.map(s => [s.ownSideOnly, s.opponentOnly])]).toEqual([2, 2, [[true, false], [false, true]]]);
    expect(compileAbilities(card('Decisive Denial', 'ai'))[0].modes.map(m => m.effects[0].kind)).toEqual(['fightPump', 'counterUnlessPay']);
  });

  it.each(ENGINE)("%s: Bushwhack's fight — Craw Wurm kills the foe's Hill Giant and survives with 3 damage", who => {
    const { s, spell, wurm, giant, foe } = table(who);
    const done = drain(cast(s, who, spell, [1], [wurm.instanceId, giant.instanceId]));
    expect([names(done[foe + 'Battlefield']), done[who + 'Battlefield'].find(c => c.name === 'Craw Wurm').damageMarked, names(done[who + 'Graveyard'])])
      .toEqual([[], 3, ['Bushwhack']]);
    expect(done.logHistory.some(l => /"Craw Wurm" fights "Hill Giant"/.test(l))).toBe(true);
  });

  it.each(ENGINE)("%s: Decisive Denial's fight — Llanowar Elves fights the Hill Giant and dies; the Giant takes 1", who => {
    const { s, spell, elves, giant, foe } = table(who, 'Decisive Denial');
    const done = drain(cast(s, who, spell, [0], [elves.instanceId, giant.instanceId]));
    expect([names(done[who + 'Graveyard']).sort(), done[foe + 'Battlefield'].find(c => c.name === 'Hill Giant').damageMarked])
      .toEqual([['Decisive Denial', 'Llanowar Elves'], 1]);
  });

  it.each(ENGINE)("%s: Bushwhack's search — a basic land by policy, into the hand", who => {
    const { s, spell } = table(who);
    const done = drain(cast(s, who, spell, [0], []));
    expect([names(done[who + 'Hand']).filter(n => n === 'Forest' || n === 'Island').length, done[who + 'Library'].length]).toEqual([1, 2]);
  });

  it('the human picks the land from the search Bushwhack asks for', () => {
    const { s, spell } = table('player');
    const onStack = cast(human(s, 'player'), 'player', spell, [0], []);
    const req = resolveScriptedItem(onStack, onStack.stack.at(-1)).requests?.[0];
    expect(req).toMatchObject({ type: 'search', reveal: true });
    expect(req.cardFilter).toMatchObject({ types: ['land'], basicOnly: true });
    const forest = onStack.playerLibrary.find(c => c.name === 'Forest'), popped = { ...onStack, stack: [] };
    const done = completeLibraryEntry(popped, { controller: 'player', assignments: { hand: [forest] },
      newLibrary: popped.playerLibrary.filter(c => c !== forest), request: { ...req, card: spell, newStack: [] } });
    expect([names(done.playerHand), names(done.playerGraveyard)]).toEqual([['Forest'], ['Bushwhack']]);
  });

  it("the human's fight resolves with no further question", () => {
    const { s, spell, wurm, giant, foe } = table('player');
    const onStack = cast(human(s, 'player'), 'player', spell, [1], [wurm.instanceId, giant.instanceId]);
    const r = resolveScriptedItem(onStack, onStack.stack.at(-1));
    expect(r.requests).toBeUndefined();
    expect(names(r.state[foe + 'Battlefield'])).toEqual([]);
  });

  it('the targets are checked in their printed places: one of yours, then one you do not control, distinct', () => {
    const { s, spell, wurm, giant, elves } = table('ai');
    expect(modalSelectionLegal(s, spell, 'ai', [1], [wurm.instanceId, giant.instanceId])).toBe(true);
    expect(modalSelectionLegal(s, spell, 'ai', [1], [giant.instanceId, wurm.instanceId])).toBe(false);
    expect(modalSelectionLegal(s, spell, 'ai', [1], [wurm.instanceId, elves.instanceId])).toBe(false);
    expect(modalSelectionLegal(s, spell, 'ai', [1], [wurm.instanceId])).toBe(false);
    const refused = cast(s, 'ai', spell, [1], [giant.instanceId, wurm.instanceId]);
    expect([refused.stack.length, names(refused.aiHand)]).toEqual([0, ['Bushwhack']]);
  });

  it('a fighter gone before resolution: no damage at all, and the spell still resolves', () => {
    const { s, spell, wurm, giant, foe } = table('ai');
    const onStack = cast(s, 'ai', spell, [1], [wurm.instanceId, giant.instanceId]);
    const done = drain({ ...onStack, [foe + 'Battlefield']: [], [foe + 'Graveyard']: [giant] });
    expect([done.aiBattlefield.find(c => c.name === 'Craw Wurm').damageMarked || 0, names(done.aiGraveyard)]).toEqual([0, ['Bushwhack']]);
    expect(done.logHistory.some(l => /no longer a legal target — no fight/.test(l))).toBe(true);
  });

  it('its own creature now under another player: illegal in its place, no fight', () => {
    const { s, spell, wurm, giant, foe } = table('ai');
    const onStack = cast(s, 'ai', spell, [1], [wurm.instanceId, giant.instanceId]);
    const moved = { ...onStack, aiBattlefield: onStack.aiBattlefield.filter(c => c.instanceId !== wurm.instanceId), ai3Battlefield: [wurm] };
    const done = drain(moved);
    expect([done.ai3Battlefield[0].damageMarked || 0, names(done[foe + 'Battlefield'])]).toEqual([0, ['Hill Giant']]);
  });

  it('both fighters gone: the spell fizzles', () => {
    const { s, spell, wurm, giant, foe } = table('ai');
    const onStack = cast(s, 'ai', spell, [1], [wurm.instanceId, giant.instanceId]);
    const done = drain({ ...onStack, aiBattlefield: onStack.aiBattlefield.filter(c => c !== wurm && c.instanceId !== wurm.instanceId), [foe + 'Battlefield']: [] });
    expect(done.logHistory.some(l => /Fizzle/.test(l))).toBe(true);
    expect(names(done.aiGraveyard)).toEqual(['Bushwhack']);
  });

  it('the practice seat: the land first in printed order; with none to find, the fight its creature wins; neither, it holds', () => {
    const { s, spell, wurm, giant, elves } = table('ai');
    const pick = st => (generateDummyActions(st).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === spell.instanceId);
    expect(pick(s)?.chosenModes).toEqual([0]);
    const landless = { ...s, aiLibrary: [card('Opt', 'ai')] };
    expect(pick(landless)).toMatchObject({ chosenModes: [1], targetCardIds: [wurm.instanceId, giant.instanceId] });
    expect(pick({ ...landless, aiBattlefield: [elves] })).toBeUndefined();
  });

  it("Decisive Denial's counter mode still taxes: a tapped-out engine seat's Opt is countered", () => {
    const { s, spell } = table('ai', 'Decisive Denial');
    const opt = card('Opt', 'ai2');
    const optItem = { instanceId: 'stack_opt', card: opt, controller: 'ai2', targetCardId: null };
    const withOpt = { ...s, stack: [optItem], priorityPlayer: 'ai' };
    const done = drain(cast(withOpt, 'ai', spell, [1], ['stack_opt']));
    expect([names(done.ai2Graveyard), names(done.aiGraveyard)]).toEqual([['Opt'], ['Decisive Denial']]);
  });
});
