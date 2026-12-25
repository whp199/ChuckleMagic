// "Enter as a copy of a creature or planeswalker": both kinds are offered, the copy has the copied
// card's printed loyalty (CR 306.5b, 707.2) and the extra counter that fits what it became (CR 614.1c).
import { describe, it, expect } from 'vitest';
import { announce, card, settle, table, withPerson } from './r5-zones.fixture';
import { applyMutations } from '../mutations';

const JACE = 'Jace, the Mind Sculptor';
const jace = seat => card(JACE, seat, { counters: { loyalty: 3 } });
const board = (s, seat) => s[`${seat}Battlefield`].map(c => [c.name, c.counters]);
const last = (s, seat = 'ai') => s[`${seat}Battlefield`].at(-1);

describe('Spark Double', () => {
  it('a computer seat copies the planeswalker: one loyalty more, not legendary, both stay', () => {
    const s = settle(announce(table({ ai: { bf: [jace('ai')], hand: ['Spark Double'] } }), 'ai', 'Spark Double'));
    expect(board(s, 'ai')).toEqual([[JACE, { loyalty: 3 }], [JACE, { loyalty: 4 }]]);
    expect(last(s).typeLine).toBe('Planeswalker — Jace');
  });

  it('a person is offered both kinds, but only their own', () => {
    const s = settle(announce(withPerson(table({ player: { bf: [jace('player'), 'Hill Giant', 'Sol Ring'], hand: ['Spark Double'] }, ai: { bf: [jace('ai')] } })), 'player', 'Spark Double'));
    const [walker, giant] = s.playerBattlefield;
    expect(s.pendingCardPick).toMatchObject({ action: 'enterAsCopy', candidateIds: [walker.instanceId, giant.instanceId] });
    const pick = id => last(applyMutations({ ...s, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...s.pendingCardPick.rider, copyOfId: id }], 'player'), 'player');
    expect(pick(walker.instanceId)).toMatchObject({ name: JACE, counters: { loyalty: 4 } });
    expect(pick(giant.instanceId)).toMatchObject({ name: 'Hill Giant', counters: { '+1/+1': 1 } });
  });

  it('the extra loyalty counter is doubled with the others', () => {
    const s = settle(announce(table({ ai: { bf: ['Doubling Season', jace('ai')], hand: ['Spark Double'] } }), 'ai', 'Spark Double'));
    expect(last(s).counters).toEqual({ loyalty: 8 });
  });
});

describe('other copies', () => {
  const into = (name, theirs, more = {}, seat = 'ai') => {
    const s = table({ ai: { hand: [name], bf: more.bf || [] }, ai2: { bf: theirs } });
    const target = s.ai2Battlefield[0].instanceId;
    return settle(announce(s, seat, name, more.aim ? { targetCardId: target, targetCardIds: [target] } : {}));
  };

  it('Clever Impersonator becomes the planeswalker with its printed loyalty, whatever is left on it', () => {
    expect(last(into('Clever Impersonator', [card(JACE, 'ai2', { counters: { loyalty: 1 } })]))).toMatchObject({ name: JACE, counters: { loyalty: 3 }, typeLine: 'Legendary Planeswalker — Jace' });
  });

  it('Phyrexian Metamorph and Clone do not take a planeswalker', () => {
    expect(last(into('Phyrexian Metamorph', [jace('ai2'), 'Sol Ring'])).name).toBe('Sol Ring');
    expect(into('Clone', [jace('ai2')]).aiBattlefield).toEqual([]);
  });

  it('Fractured Identity: the token is a planeswalker with its printed loyalty', () => {
    const s = into('Fractured Identity', [card(JACE, 'ai2', { counters: { loyalty: 1 } })], { aim: true });
    expect([board(s, 'ai'), board(s, 'ai2')]).toEqual([[[JACE, { loyalty: 3 }]], []]);
  });

  it("Stolen Identity copies an artifact, Relm's Sketching a land", () => {
    expect(last(into('Stolen Identity', ['Sol Ring'], { aim: true }))).toMatchObject({ name: 'Sol Ring', isToken: true });
    expect(last(into("Relm's Sketching", ['Forest'], { aim: true }))).toMatchObject({ name: 'Forest', isToken: true });
  });
});
