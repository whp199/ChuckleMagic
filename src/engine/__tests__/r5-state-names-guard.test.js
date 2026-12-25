// The look for forgotten seat names (vitest.seat-names.js), and what else a
// table must not hold: a seat inside a longer text, a map for one seat alone,
// what comes out of the exchange empty (Map, Set) and what no save can hold.
import { afterEach, describe, expect, it } from 'vitest';
import { strayed } from '../../../vitest.seat-names.js';
import { compileAbilities } from '../abilities';
import { emitEvent } from '../events';
import { fromView, swapSeats, viewFor } from '../mirror';
import { computeStatics } from '../statics';
import { bear, perm, twoSeatState } from './deckd.fixture';
import { table } from './r3-seats.fixture';

const found = more => { computeStatics({ ...table(), ...more }); return strayed(); };
afterEach(() => { strayed(); });

describe('what is noticed on a table', () => {
  it.each([
    ['a seat in front of a text', { told: ['ai2|Inga and Esika|Whenever you cast a creature spell'] }, /^"told" names a seat inside a text, "ai2\|Inga/],
    ['a seat behind one', { told: { at: 'Chaos Defiler:defiler:ai3' } }, /^"at" names a seat inside a text/],
    ['the player in the middle', { told: 'noAi|player|Forest' }, /^"told" names a seat inside a text/],
    ['a second seat behind a turn', { told: '5:ai2:player' }, /^"told" names a seat inside a text/],
    ['a map with the player alone', { waits: { player: 2 } }, /^"waits" is a map with the only key "player"/],
    ['a Map', { waits: new Map([['ai2', 1]]) }, /^"waits" is a Map/],
    ['a Set on a card', { ai2Battlefield: [{ ...bear('ai2'), marks: new Set() }] }, /^"marks" is a Set \(ai2Battlefield\.marks\)/],
    ['a function on a card', { ai2Battlefield: [{ ...bear('ai2'), legal: () => true }] }, /^"legal" holds a function/]
  ])('%s', (_, more, said) => expect(found(more)).toMatch(said));
  it.each([
    ['an instance id and an event built on one', { told: ['ai2_card', 'lib_ai_0'] }],
    ['a word that holds the letters', { told: 'Rain|Aid|captain|players' }],
    ['what is said', { told: 'Player: ai, player, or nobody', logHistory: ['ai2|x'] }],
    ['the turn it was', { told: ['5:ai2', '5:player:upkeep', '5:ai:x1.0'] }],
    ['a map with the player among other words', { waits: { player: true, creature: true } }],
    ['what may be aimed at', { target: { player: true } }],
    ['the name of a request', { pendingCardPick: { pickId: 'Chaos Defiler:defiler:ai2' } }]
  ])('not %s', (_, more) => expect(found(more)).toBe(null));
});

describe('the turn a trigger was used up in', () => {
  const OPPORTUNIST = 'Whenever one or more other creatures die, draw a card. This ability triggers only once each turn.';
  const dancer = perm('player', 'dancer', 'Morbid Opportunist', 'Creature — Human Rogue', { manaCost: '{2}{B}', power: '1', toughness: '3', rulesText: OPPORTUNIST });
  const forests = Array.from({ length: 6 }, (_, i) => perm('player', `lib${i}`, 'Forest', 'Basic Land — Forest'));
  const start = () => twoSeatState({ playerBattlefield: [dancer], playerLibrary: forests, activePlayer: 'player', priorityPlayer: 'player', turnNumber: 5 });
  const dies = (s, seat, id) => emitEvent(s, { type: 'dies', controller: seat, subject: bear(seat, id) }, {}).state;
  const drawn = s => s.playerHand.length;

  // CR 603.2h — the ability has triggered this turn, whoever's view that was seen in.
  it('is the same turn after an AI in the player\'s seat acted, at a table for two', () => {
    const first = fromView(dies(viewFor(start(), 'player'), 'ai', 'a'), 'player');
    expect(drawn(first)).toBe(1);
    expect(first.playerBattlefield[0].oncePerTurnFired).toEqual({ [compileAbilities(dancer)[0].id]: '5:player' });
    expect(drawn(dies(first, 'player', 'b'))).toBe(1);
    expect(drawn(fromView(dies(viewFor(first, 'player'), 'ai', 'b'), 'player'))).toBe(1);
  });
  it('is another one on the other player\'s turn of the same number', () => {
    const first = fromView(dies(viewFor(start(), 'player'), 'ai', 'a'), 'player');
    expect(drawn(dies({ ...first, activePlayer: 'ai' }, 'player', 'b'))).toBe(2);
  });
  it('changes seats and nothing else', () => {
    const texts = { a: '5:ai2', b: '5:player:upkeep:x1.0', c: '3:ai20', d: '12', e: '2/2', f: '5:aim', g: '' };
    expect(swapSeats(texts, 'ai', 'ai2')).toEqual({ ...texts, a: '5:ai' });
    expect(swapSeats(texts, 'ai', 'player').b).toBe('5:ai:upkeep:x1.0');
  });
});
