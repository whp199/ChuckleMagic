// A trigger the game cannot tell the moment of is told once to each player for
// each of their cards and is quiet from then on, in every chair: AI2 and AI3
// act on a view in which their name is exchanged with "ai" (mirror.js).
import { describe, it, expect } from 'vitest';
import { strayed } from '../../../vitest.seat-names.js';
import { compileAbilities } from '../abilities';
import { emitEvent } from '../events';
import { fromView, viewFor } from '../mirror';
import { resolveWithFallback } from '../resolution';
import { runStateBasedActions } from '../sba';
import { isQuietTrigger } from '../quietTriggers';
import { matchReadAgain } from '../savedAbilities';
import { SEATS, bear, fourSeatState, perm } from './deckd.fixture';

const INGA = "Creatures you control have vigilance and \"{T}: Add one mana of any color. Spend this mana only to cast a creature spell.\"\nWhenever you cast a creature spell, if three or more mana from creatures was spent to cast it, draw a card.";
const inga = seat => perm(seat, 'inga', 'Inga and Esika', 'Legendary Creature — Human God', { manaCost: '{2}{G}{U}', power: '4', toughness: '4', rulesText: INGA });
const LENS = 'Whenever a land with the same name as the exiled card is tapped for mana, its controller adds one mana of any type that land produced.';
const lens = seat => perm(seat, 'lens', 'Extraplanar Lens', 'Artifact', { manaCost: '{3}', rulesText: LENS });
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };

const everywhere = make => fourSeatState(Object.fromEntries(SEATS.map(seat => [`${seat}Battlefield`, [make(seat)]])));
/** `seat` casts a creature spell the way it acts at the table: on its own view. */
const casts = (state, seat) => {
  const view = viewFor({ ...state, activePlayer: seat, priorityPlayer: seat }, seat);
  const after = emitEvent(view, { type: 'cast', controller: 'ai', subject: bear('ai', 'new'), payload: { spellId: 'ai_new' } }, ctx).state;
  return fromView(after, seat);
};
const settle = s => (s.stack.length ? settle(resolveWithFallback(s, s.stack.at(-1), { reason: 'noAi' })) : s);
const told = s => (s.unreadNotices || []).map(n => n.seat);

describe('a cast trigger nobody can judge, under all four seats', () => {
  it('goes on the stack once for each of them, and each is told once', () => {
    let s = everywhere(inga);
    for (const seat of ['ai', 'ai2', 'ai3', 'player']) {
      const first = casts(s, seat);
      expect([seat, first.stack.map(i => i.controller)]).toEqual([seat, [seat]]);
      s = settle(first);
    }
    expect(told(s)).toEqual(['ai', 'ai2', 'ai3', 'player']);
    for (const seat of SEATS) expect([seat, casts(s, seat).stack]).toEqual([seat, []]);
    expect(told(s)).toHaveLength(4);
  });
  it('stays quiet after the match was saved and loaded', () => {
    const s = settle(casts(everywhere(inga), 'ai3')), loaded = matchReadAgain(JSON.parse(JSON.stringify(s)));
    expect(casts(loaded, 'ai3').stack).toEqual([]);
    expect(casts(loaded, 'ai2').stack).toHaveLength(1);
  });
  it('is found again in the view of the seat it belongs to', () => {
    const s = settle(casts(everywhere(inga), 'ai2')), ability = compileAbilities(inga('ai')).find(a => a.unreadTrigger);
    const quietIn = (state, seat) => isQuietTrigger(state, seat, inga(seat), ability);
    expect(SEATS.map(seat => quietIn(s, seat))).toEqual([false, false, true, false]);
    expect(SEATS.map(seat => quietIn(viewFor(s, 'ai2'), seat))).toEqual([false, true, false, false]);
  });
  it('a note that names its seat inside a text silences nobody, and the match goes on', () => {
    const ability = compileAbilities(inga('ai')).find(a => a.unreadTrigger);
    const old = { ...everywhere(inga), quietTriggers: [`ai2|Inga and Esika|${ability.raw}`], unreadNotices: [{ id: 4, key: `noAi|ai2|Inga and Esika|${ability.raw}`, text: 'old', turn: 3 }] };
    const s = settle(casts(matchReadAgain(old), 'ai2'));
    expect(s.unreadNotices.map(n => [n.id, n.seat])).toEqual([[4, undefined], [5, 'ai2']]);
    expect(casts(s, 'ai2').stack).toEqual([]);
    // The look for seat names finds the old texts, and is right to.
    expect(strayed()).toMatch(/"quietTriggers" names a seat inside a text/);
  });
});

describe('a trigger on an event the game does not know', () => {
  it('is told once to each player, whoever acts next', () => {
    let s = runStateBasedActions(everywhere(lens), ctx);
    expect(told(s).sort()).toEqual([...SEATS].sort());
    for (const seat of [...SEATS, ...SEATS]) s = fromView(runStateBasedActions(viewFor(s, seat), ctx), seat);
    expect(told(s)).toHaveLength(4);
    expect(s.logHistory.filter(line => line.includes('Extraplanar Lens'))).toHaveLength(4);
  });
});
