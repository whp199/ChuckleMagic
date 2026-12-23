import { describe, it, expect } from 'vitest';
import { seatRemark } from '../seatRemark';
import { viewFor } from '../../engine/mirror';
import { bears, bolt, card, counterspell, forest, fourSeatState, murder, swamp } from './seats-prompts.fixture';

const lotus = (id, owner) => card(id, owner, 'Lotus Petal', 'Artifact', { manaCost: '{0}', cmc: 0, rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.' });

describe('seatRemark — a seat never names a card only it can see', () => {
  const state = fourSeatState({
    aiHand: [counterspell('ai_h1', 'ai'), lotus('ai_h2', 'ai')], aiLibrary: [murder('ai_l1', 'ai'), swamp('ai_l2', 'ai')],
    aiBattlefield: [forest('ai_f', 'ai')], ai2Battlefield: [bears('ai2_b', 'ai2')], ai3Hand: [bolt('ai3_h1', 'ai3')]
  });

  it('lets an ordinary line and a public card through as they are', () => {
    expect(seatRemark(state, 'Your Grizzly Bears will not save you.', [])).toBe('Your Grizzly Bears will not save you.');
    expect(seatRemark(state, '  Hm.  ', [])).toBe('Hm.');
    expect(seatRemark(state, '', [])).toBe('');
    expect(seatRemark(null, 'Hello.', [])).toBe('Hello.');
  });

  it('drops the whole line when it names the seat\'s own hand or top card', () => {
    expect(seatRemark(state, 'Go on. I have a Counterspell waiting.', [])).toBe('');
    expect(seatRemark(state, 'My next draw is Murder.', [])).toBe('');
  });

  it.each([
    'Attack me. I have Counterspell ready.', 'I hold a Counterspell.', 'Mind my Counterspell.', 'Counterspell? I wish I had one.', "I don't have Counterspell, relax.",
    'There is a Counterspell in my hand.', "I'll cast Counterspell next turn.", 'My next draw is Counterspell.', '\u201CCounterspell\u201D is in my hand.', 'Counterspell is waiting.',
    "I'm holding up Counterspell.", 'Holding Counterspell.', 'Got Counterspell.', 'Here comes Counterspell.', 'Time for Counterspell.', 'Next turn: Counterspell.', 'I am representing Counterspell.', 'Walk into Counterspell, then.', 'Is it Counterspell?'
  ])('a claim to have a card is treated alike whether it is true or not: %s', line => {
    // It was dropped only when it was true, so every claim the table read was a lie.
    const at = (over) => seatRemark(fourSeatState({ aiHand: [], aiLibrary: [], ...over }), line, []);
    const inHand = at({ aiHand: [counterspell('ai_h1', 'ai')] }), inLibrary = at({ aiLibrary: [counterspell('ai_l1', 'ai')] }), nowhere = at({}), another = at({ ai3Hand: [counterspell('ai3_h1', 'ai3')] });
    expect(new Set([inHand, inLibrary, nowhere, another])).toEqual(new Set(['']));
  });

  it('table talk that claims no card stays', () => {
    for (const line of ['I have you now.', 'I will win this, Jace.', 'My turn. My rules.', 'I have an answer for that.', 'You should not have done that.', 'Good. I wanted that.', "Go ahead, I'm waiting.", 'I like your Grizzly Bears.', 'Here comes Commander damage.', 'Time for Combat.', 'Next turn, Planeswalker, you fall.']) expect(seatRemark(state, line, [])).toBe(line);
  });

  it('a card this decision really plays may be announced; a refused one may not', () => {
    const cast = { type: 'CAST_SPELL', cardId: 'ai_h2', payMana: {} };
    expect(seatRemark(state, 'Lotus Petal, for a start.', [cast])).toBe('Lotus Petal, for a start.');
    expect(seatRemark(state, 'Lotus Petal, for a start.', [])).toBe('');
    // Two blue mana it does not have: the cast is refused, and nobody hears of it.
    expect(seatRemark(state, 'Counterspell!', [{ type: 'CAST_SPELL', cardId: 'ai_h1', payMana: { U: 2 } }])).toBe('');
    expect(seatRemark(state, 'Lotus Petal, with Counterspell behind it.', [cast])).toBe('');
  });

  it('works on another seat\'s view', () => {
    const view = viewFor(state, 'ai3');
    expect(seatRemark(view, 'I hold a Lightning Bolt.', [])).toBe('');
    expect(seatRemark(view, 'They hold a Counterspell.', [])).toBe('They hold a Counterspell.');
  });
});
