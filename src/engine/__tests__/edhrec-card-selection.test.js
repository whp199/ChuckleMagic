// EDHREC cluster 66 — the card-selection spells.
//
// Gitaxian Probe's look at a player's hand, Expressive Iteration's three-way
// split with the exiled card's play window, Valakut Awakening's hand-to-bottom
// choice, and Sea Gate Restoration's sized draw with its no-maximum-hand-size
// flag. Every oracle string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-card-selection.json';
import { fourSeatState, twoSeatState, human, eliminated, spellItem, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, soleHandBottomDraw, lookHandSpellShape, librarySelectionShape } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { resumeRequest } from '../requests';
import { maxHandSizeFor, cleanupDiscardCount } from '../handSize';
import { viewFor, fromView } from '../mirror';
import { windowExpiry } from '../phases';
import { toScenario, loadScenario } from '../../services/scenario';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { handBottomPolicy } from '../cardSelectionResolution';

const card = (name, seat = 'ai2', over = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${seat}_${name.replace(/[^A-Za-z]/g, '')}`, owner: seat, ...over });
const plain = (seat, id, name, typeLine, cmc = 0, over = {}) => ({ instanceId: `${seat}_${id}`, owner: seat, name, typeLine, cmc, manaCost: cmc ? `{${cmc}}` : '', rulesText: '', keywords: [], ...over });
const land = (seat, id, name = 'Forest') => plain(seat, id, name, 'Basic Land — Forest', 0, { rulesText: '{T}: Add {G}.' });
const bear = (seat, id) => plain(seat, id, 'Grizzly Bears', 'Creature — Bear', 2, { power: '2', toughness: '2' });
const dragon = (seat, id) => plain(seat, id, 'Shivan Dragon', 'Creature — Dragon', 6, { power: '5', toughness: '5' });
const at = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, ...over });
const resolve = (state, item, ctx = {}) => { const r = resolveScriptedItem({ ...state, stack: [item] }, item, { forceStackTriggers: true, ...ctx }); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };
const names = (cards) => cards.map(c => c.name);
const idsOf = (cards) => cards.map(c => c.instanceId);
const mirrors = (s) => { for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s); };
const capture = async (s) => {
  expect(canRestorePendingRequests(s)).toBe(true);
  const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(r.warnings).toEqual([]);
  return r.state;
};
const spellsOf = (name, over) => compiledSpellEffects(card(name, 'ai2', over));

describe('the compiler', () => {
  it('reads every card in the family', () => {
    expect(spellsOf('Gitaxian Probe')).toHaveLength(2);
    expect(lookHandSpellShape(spellsOf('Gitaxian Probe'))).toEqual({ draw: 1 });
    expect(compiledSpellTargetSpec(card('Gitaxian Probe'))).toMatchObject({ zone: 'players', lookHand: true });
    expect(spellsOf('Expressive Iteration')).toHaveLength(1);
    expect(librarySelectionShape(spellsOf('Expressive Iteration')[0])).toMatchObject({ look: 3, take: 1, to: 'hand', order: 'chosen', optional: false, reveal: false, exile: 1, exilePlay: 'endOfTurn' });
    expect(soleHandBottomDraw(spellsOf('Valakut Awakening // Valakut Stoneforge'))).toMatchObject({ kind: 'handBottomDraw', plus: 1 });
    expect(spellsOf('Sea Gate Restoration // Sea Gate, Reborn')).toHaveLength(1);
    expect(spellsOf('Sea Gate Restoration // Sea Gate, Reborn')[0].effects).toEqual([
      expect.objectContaining({ kind: 'draw', variable: 'handPlusOne' }), expect.objectContaining({ kind: 'noMaxHandSize' })]);
    // A look that leads anywhere but a draw is not this shape (Oildeep
    // Gearhulk's peek-and-pick is a trigger's), and a spell that only draws
    // is the plain draw rung's.
    expect(lookHandSpellShape(spellsOf('Gitaxian Probe', { rulesText: "Look at target player's hand.\nDestroy target creature." }))).toBeNull();
    expect(lookHandSpellShape(compileAbilities(card('Gitaxian Probe', 'ai2', { rulesText: 'Draw a card.' })))).toBeNull();
  });
});

describe('Sea Gate Restoration', () => {
  it.each(SEATS)('%s draws its hand plus one and has no maximum hand size for the rest of the game', (side) => {
    const s = at(side, { [`${side}Hand`]: [bear(side, 'h1'), bear(side, 'h2'), land(side, 'h3')], [`${side}Library`]: Array.from({ length: 10 }, (_, i) => land(side, `l${i}`)) });
    const done = resolve(s, spellItem(card('Sea Gate Restoration // Sea Gate, Reborn', side), side));
    expect(done[`${side}Hand`]).toHaveLength(7);
    expect(done[`${side}Library`]).toHaveLength(6);
    expect(names(done[`${side}Graveyard`])).toEqual(['Sea Gate Restoration // Sea Gate, Reborn']);
    expect(done.noMaximumHandSize).toEqual({ [side]: true });
    expect(maxHandSizeFor(done, side)).toBe(Infinity);
    expect(cleanupDiscardCount({ ...done, [`${side}Hand`]: Array.from({ length: 12 }, (_, i) => bear(side, `big${i}`)) }, side)).toBe(0);
    for (const other of SEATS.filter(x => x !== side)) expect(maxHandSizeFor(done, other)).toBe(7);
    expect(done.logHistory.some(l => l === `${side.toUpperCase()} has no maximum hand size for the rest of the game.`)).toBe(true);
    mirrors(done);
  });

  it('an empty hand draws one; the flag is set once and survives a capture and a save', async () => {
    const s = at('ai3', { ai3Library: [bear('ai3', 'l0'), bear('ai3', 'l1')] });
    let done = resolve(s, spellItem(card('Sea Gate Restoration // Sea Gate, Reborn', 'ai3'), 'ai3'));
    expect(done.ai3Hand).toHaveLength(1);
    done = resolve({ ...done, ai3Hand: [] }, spellItem(card('Sea Gate Restoration // Sea Gate, Reborn', 'ai3', { instanceId: 'ai3_second' }), 'ai3'));
    expect(done.noMaximumHandSize).toEqual({ ai3: true });
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(done, { mode: 'capture' }))));
    expect(loaded.state.noMaximumHandSize).toEqual({ ai3: true });
    expect(maxHandSizeFor(loaded.state, 'ai3')).toBe(Infinity);
    const spec = toScenario(done);
    expect(spec.noMaximumHandSize).toEqual({ ai3: true });
    expect((await loadScenario(spec)).state.noMaximumHandSize).toEqual({ ai3: true });
    // An unflagged table has no key at all — the key-set pins forbid seeding it.
    expect(toScenario(fourSeatState()).noMaximumHandSize).toBeUndefined();
  });
});

describe('Valakut Awakening', () => {
  const valakut = (side, over = {}) => spellItem(card('Valakut Awakening // Valakut Stoneforge', side, over), side);
  const hand = (side) => [land(side, 'h1'), land(side, 'h2', 'Island'), bear(side, 'h3'), dragon(side, 'h4')];
  const library = (side) => Array.from({ length: 5 }, (_, i) => plain(side, `l${i}`, `Card ${i}`, 'Instant', 1));

  it.each(SEATS)('%s: the practice seat bottoms the spell it cannot cast and draws that many plus one', (side) => {
    const s = at(side, { [`${side}Hand`]: hand(side), [`${side}Library`]: library(side), [`${side}Battlefield`]: [land(side, 'b1'), land(side, 'b2')] });
    expect(handBottomPolicy(s, side)).toEqual([`${side}_h4`]);
    const done = resolve(s, valakut(side));
    expect(done[`${side}Hand`]).toHaveLength(5);
    expect(names(done[`${side}Hand`])).toEqual(['Forest', 'Island', 'Grizzly Bears', 'Card 0', 'Card 1']);
    expect(names(done[`${side}Library`])).toEqual(['Card 2', 'Card 3', 'Card 4', 'Shivan Dragon']);
    expect(names(done[`${side}Graveyard`])).toEqual(['Valakut Awakening // Valakut Stoneforge']);
    expect(done.logHistory.some(l => l.includes(`${side.toUpperCase()} puts 1 card from their hand on the bottom of their library and draws 2.`))).toBe(true);
    expect(done.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
    mirrors(done);
  });

  it('the policy sheds spare lands by the board: two kept under four lands, one at four, none from six', () => {
    const three = [land('ai2', 'h1'), land('ai2', 'h2'), land('ai2', 'h3')];
    const withLands = (n) => at('ai2', { ai2Hand: three, ai2Battlefield: Array.from({ length: n }, (_, i) => land('ai2', `b${i}`)) });
    expect(handBottomPolicy(withLands(2), 'ai2')).toEqual(['ai2_h3']);
    expect(handBottomPolicy(withLands(4), 'ai2')).toEqual(['ai2_h2', 'ai2_h3']);
    expect(handBottomPolicy(withLands(6), 'ai2')).toEqual(['ai2_h1', 'ai2_h2', 'ai2_h3']);
    const done = resolve({ ...withLands(6), ai2Library: library('ai2') }, valakut('ai2'));
    expect(done.ai2Hand).toHaveLength(4);
    expect(names(done.ai2Library.slice(-3))).toEqual(['Forest', 'Forest', 'Forest']);
  });

  it('an empty hand draws one without asking anyone', () => {
    const s = human(at('player', { playerLibrary: library('player') }), 'player');
    const done = resolve(s, valakut('player'));
    expect(done.pendingResolutionChoice).toBeUndefined();
    expect(done.playerHand).toHaveLength(1);
  });

  it('a human chooses any number, the chosen cards go under in that order, the answer survives a capture', async () => {
    const s = human(at('player', { playerHand: hand('player'), playerLibrary: library('player') }), 'player');
    let parked = resolve(s, valakut('player'));
    const req = parked.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 4, resumeKey: 'handBottomDraw', sourceCardName: 'Valakut Awakening // Valakut Stoneforge' });
    expect(idsOf(req.cards)).toEqual(idsOf(hand('player')));
    expect(parked.stack).toHaveLength(1);
    parked = await capture(parked);
    // A card not in the hand, or one named twice, is refused.
    expect(answerResolutionChoice(parked, ['player_l0'])).toBe(parked);
    expect(answerResolutionChoice(parked, ['player_h1', 'player_h1'])).toBe(parked);
    const done = answerResolutionChoice(parked, ['player_h4', 'player_h1']);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(done.stack).toEqual([]);
    expect(names(done.playerHand)).toEqual(['Island', 'Grizzly Bears', 'Card 0', 'Card 1', 'Card 2']);
    expect(names(done.playerLibrary)).toEqual(['Card 3', 'Card 4', 'Shivan Dragon', 'Forest']);
    expect(names(done.playerGraveyard)).toEqual(['Valakut Awakening // Valakut Stoneforge']);
    // Choosing none is the printed minimum: draw one.
    const none = answerResolutionChoice(resolve(s, valakut('player')), []);
    expect(none.playerHand).toHaveLength(5);
    expect(none.playerLibrary).toHaveLength(4);
  });
});

describe('Gitaxian Probe', () => {
  const probe = (side, over = {}) => spellItem(card('Gitaxian Probe', side, over), side);
  const table = (side, over = {}) => at(side, {
    [`${side}Library`]: [bear(side, 'l0'), bear(side, 'l1')],
    aiHand: [bear('ai', 'x1')], ai2Hand: [bear('ai2', 'x1'), bear('ai2', 'x2')], ai3Hand: [bear('ai3', 'x1'), dragon('ai3', 'x2'), land('ai3', 'x3')], playerHand: [dragon('player', 'x1')],
    ...over
  });

  it('a practice seat looks at the hand it named, counted and never spelled out, and draws', () => {
    const s = table('ai2');
    const done = resolve(s, probe('ai2', {}), {});
    // Unnamed: the fullest opposing hand (AI3's three).
    expect(done.logHistory.some(l => /AI2 looks at AI3's hand \(3 cards\) and draws 1\./.test(l))).toBe(true);
    expect(done.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
    expect(done.ai2Hand).toHaveLength(3);
    expect(names(done.ai2Graveyard)).toEqual(['Gitaxian Probe']);
    // Named: the seat a model seat aimed at.
    const named = resolveScriptedItem({ ...s, stack: [{ ...probe('ai2'), targetCardId: 'player' }] }, { ...probe('ai2'), targetCardId: 'player' }, { forceStackTriggers: true }).state;
    expect(named.logHistory.some(l => /AI2 looks at PLAYER's hand \(1 card\) and draws 1\./.test(l))).toBe(true);
  });

  it('with every opponent gone the spell has no legal target and does nothing', () => {
    let s = table('ai2');
    for (const seat of ['player', 'ai', 'ai3']) s = eliminated(s, seat);
    const done = resolve(s, probe('ai2'));
    expect(done.ai2Hand).toHaveLength(2);
    expect(done[`ai2Library`]).toHaveLength(2);
    expect(done.logHistory.some(l => /no legal target, nothing happens/.test(l))).toBe(true);
    expect(names(done.ai2Graveyard)).toEqual(['Gitaxian Probe']);
  });

  it('a human chooses the player, sees that hand with nothing to pick, confirms and draws — across captures', async () => {
    let s = human(table('player'), 'player');
    s = { ...s, stack: [probe('player')] };
    let r = resolveScriptedItem(s, s.stack[0], { forceStackTriggers: true });
    expect(r.handled).toBe(true);
    s = r.state;
    expect(s.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', who: 'player', purpose: 'handPeek', among: ['ai', 'ai2', 'ai3'] });
    expect(s.stack).toHaveLength(1);
    // (A parked player choice is outside the capture gate today, as it is
    // for every "target player" rung; the look that follows is inside it.)
    const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai3', {});
    expect(resumed.request).toBeNull();
    s = resumed.state;
    const req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 0, resumeKey: 'lookHandSpell', payload: { seat: 'ai3' } });
    expect(req.selectableIds).toBeUndefined();
    expect(names(req.cards)).toEqual(['Grizzly Bears', 'Shivan Dragon', 'Forest']);
    expect(req.prompt).toMatch(/AI3's hand — 3 cards/);
    s = await capture(s);
    // Nothing may be picked.
    expect(answerResolutionChoice(s, [req.cards[0].instanceId])).toBe(s);
    const done = answerResolutionChoice(s, []);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(done.playerHand).toHaveLength(2);
    expect(done.stack).toEqual([]);
    expect(done.logHistory.some(l => /PLAYER looks at AI3's hand \(3 cards\) and draws 1\./.test(l))).toBe(true);
    expect(names(done.playerGraveyard)).toEqual(['Gitaxian Probe']);
  });

  it('one opponent needs no choice, and an empty hand needs no look', () => {
    const two = human(twoSeatState({ playerLibrary: [bear('player', 'l0')], aiHand: [bear('ai', 'x1')] }), 'player');
    const parked = resolve(two, probe('player'));
    expect(parked.pendingPlayerChoice).toBeUndefined();
    expect(parked.pendingResolutionChoice).toMatchObject({ resumeKey: 'lookHandSpell', payload: { seat: 'ai' } });
    const empty = resolve({ ...two, aiHand: [] }, probe('player'));
    expect(empty.pendingResolutionChoice).toBeUndefined();
    expect(empty.playerHand).toHaveLength(1);
    expect(empty.logHistory.some(l => /PLAYER looks at AI's hand \(0 cards\) and draws 1\./.test(l))).toBe(true);
  });
});

describe('Expressive Iteration', () => {
  const iteration = (side) => spellItem(card('Expressive Iteration', side), side);
  const top = (side) => [land(side, 't0'), bear(side, 't1'), dragon(side, 't2')];
  const library = (side) => [...top(side), plain(side, 'deep', 'Deep Card', 'Instant', 1)];

  it.each(SEATS)('%s: on its own turn with the land drop open the practice seat takes the dragon, exiles the land to play, bottoms the bear', (side) => {
    const s = at(side, { [`${side}Library`]: library(side), landsPlayedThisTurn: 0 });
    const done = resolve(s, iteration(side));
    expect(names(done[`${side}Hand`])).toEqual(['Shivan Dragon']);
    expect(names(done[`${side}Exile`])).toEqual(['Forest']);
    expect(done[`${side}Exile`][0].castPermission).toEqual({ by: side, free: false, includeLands: true, anyColor: true, anyType: true, sourceName: 'Expressive Iteration', expiresAfterTurn: windowExpiry(s, side, 'endOfTurn') });
    expect(names(done[`${side}Library`])).toEqual(['Deep Card', 'Grizzly Bears']);
    expect(names(done[`${side}Graveyard`])).toEqual(['Expressive Iteration']);
    expect(done.logHistory.some(l => l === `[Stack Resolve] "Expressive Iteration": ${side.toUpperCase()} exiles "Forest" and may play it this turn.`)).toBe(true);
    expect(done.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
    mirrors(done);
  });

  it('with the land drop used, or on another turn, the cheapest nonland is exiled and the land bottomed', () => {
    const used = resolve(at('ai2', { ai2Library: library('ai2'), landsPlayedThisTurn: 1 }), iteration('ai2'));
    expect(names(used.ai2Exile)).toEqual(['Grizzly Bears']);
    expect(names(used.ai2Library)).toEqual(['Deep Card', 'Forest']);
    const other = resolve(at('ai', { ai2Library: library('ai2'), landsPlayedThisTurn: 0 }), iteration('ai2'));
    expect(names(other.ai2Exile)).toEqual(['Grizzly Bears']);
  });

  it.each([0, 1, 2])('does as much as possible with %s cards in the library', (n) => {
    const done = resolve(at('ai2', { ai2Library: library('ai2').slice(0, n) }), iteration('ai2'));
    expect(done.ai2Hand).toHaveLength(Math.min(1, n));
    expect(done.ai2Exile).toHaveLength(n >= 2 ? 1 : 0);
    expect(done.ai2Library).toHaveLength(0);
    expect(names(done.ai2Graveyard)).toEqual(['Expressive Iteration']);
  });

  it('a human picks the hand card, then the exile, and the last goes under; each stage survives a capture', async () => {
    let s = resolve(human(at('player', { playerLibrary: library('player') }), 'player'), iteration('player'));
    let req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', min: 1, max: 1, resumeKey: 'librarySelection', payload: { stage: 'choose' } });
    expect(names(req.cards)).toEqual(['Forest', 'Grizzly Bears', 'Shivan Dragon']);
    s = await capture(s);
    s = answerResolutionChoice(s, ['player_t2']);
    req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', min: 1, max: 1, orderCards: false, resumeKey: 'librarySelection', payload: { stage: 'exile', selectedIds: ['player_t2'] } });
    expect(names(req.cards)).toEqual(['Forest', 'Grizzly Bears']);
    expect(req.prompt).toMatch(/exile — you may play it this turn/);
    expect(s.playerHand).toEqual([]);
    s = await capture(s);
    expect(answerResolutionChoice(s, ['player_t2'])).toBe(s);
    const done = answerResolutionChoice(s, ['player_t1']);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(names(done.playerHand)).toEqual(['Shivan Dragon']);
    expect(names(done.playerExile)).toEqual(['Grizzly Bears']);
    expect(done.playerExile[0].castPermission).toMatchObject({ by: 'player', includeLands: true, sourceName: 'Expressive Iteration' });
    expect(names(done.playerLibrary)).toEqual(['Deep Card', 'Forest']);
    expect(done.stack).toEqual([]);
  });
});
