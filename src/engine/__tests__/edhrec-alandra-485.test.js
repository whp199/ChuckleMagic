// EDHREC cluster 485 — Alandra, Sky Dreamer: "Whenever you draw your fifth
// card each turn, Alandra and Drakes you control each get +X/+X until end of
// turn, where X is the number of cards in your hand." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-alandra-485.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_al_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const draw = (s, who, amount) => drain(applyMutations(s, [{ type: 'DRAW_CARDS', controller: who, amount }], who, {}));
const ENGINE = SEATS.filter(s => s !== 'player');
const table = who => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  [who + 'Battlefield']: [card('Alandra, Sky Dreamer', who), card('Grizzly Bears', who)], [who + 'Hand']: [],
  [who + 'Library']: Array.from({ length: 10 }, () => card('Island', who)) });
const stats = (s, who) => s[who + 'Battlefield'].map(c => [c.name, effectiveStats(s, c).power, effectiveStats(s, c).toughness]);

describe('Alandra, Sky Dreamer (EDHREC cluster 485)', () => {
  it('reads Alandra and Drakes, sized by the cards in hand', () => {
    const fifth = compileAbilities(card('Alandra, Sky Dreamer', 'ai')).find(a => /fifth/.test(a.trigger || ''));
    expect(fifth.effects).toMatchObject([{ kind: 'massPump', subtypes: ['Drakes'], selfName: 'Alandra', power: 'X', toughness: 'X', xFrom: { kind: 'count', zone: 'hand' } }]);
  });

  it.each([...ENGINE, 'player'])('%s: the fifth card pumps Alandra and the Drake by the five in hand, not the Bears', who => {
    const seat = s => who === 'player' ? human(s, 'player') : s;
    const two = draw(seat(table(who)), who, 2);
    expect(stats(two, who)).toEqual([['Alandra, Sky Dreamer', 2, 4], ['Grizzly Bears', 2, 2], ['Drake Token', 2, 2]]);
    const four = draw(two, who, 2);
    expect(stats(four, who)).toEqual([['Alandra, Sky Dreamer', 2, 4], ['Grizzly Bears', 2, 2], ['Drake Token', 2, 2]]);
    const five = draw(four, who, 1);
    expect(stats(five, who)).toEqual([['Alandra, Sky Dreamer', 7, 9], ['Grizzly Bears', 2, 2], ['Drake Token', 7, 7]]);
  });
});
