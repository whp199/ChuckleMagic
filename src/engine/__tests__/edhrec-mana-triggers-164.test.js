// EDHREC cluster 164 — the mana triggers: an additional {G} for tapping a
// creature (Leyline of Abundance, Badgermole Cub), Kinnan's echo on nonland
// permanents, the every-player echoes (Mana Flare, Heartbeat of Spring,
// Dictate of Karametra), Gauntlet of Power's chosen colour on every basic land
// (and its every-player anthem), Fertile Ground's and Regal Behemoth's
// any-colour bonus, Virtue of Strength's basic-land multiplier. Every oracle
// string is real Scryfall text (fixtures/edhrec-mana-triggers-164.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mana-triggers-164.json';
import { fourSeatState } from './deckd.fixture';
import { computeStatics, effectiveStats } from '../statics';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
// Every option one tap of `c` yields, as compact strings ("G2", "C1U1").
const yields = (state, side, c) => {
  const staticsMap = computeStatics(state);
  const production = getManaProduction(c, { battlefield: state[`${side}Battlefield`], staticsMap });
  return (production?.options || []).map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([k, n]) => `${k}${n}`).join('')).sort();
};

describe('the tap bonuses', () => {
  it('Leyline of Abundance: a creature tapped for mana adds an additional {G}; a land does not', () => {
    const elves = card('Llanowar Elves', 'player'), forest = card('Forest', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Leyline of Abundance', 'player'), elves, forest] });
    expect(yields(s, 'player', elves)).toEqual(['G2']);
    expect(yields(s, 'player', forest)).toEqual(['G1']);
    const theirs = card('Llanowar Elves', 'ai');
    expect(yields({ ...s, aiBattlefield: [theirs] }, 'ai', theirs)).toEqual(['G1']);
  });
  it('Fertile Ground: the enchanted land adds one more mana of any colour', () => {
    const island = card('Island', 'player');
    const s = fourSeatState({ playerBattlefield: [island, card('Fertile Ground', 'player', { attachedTo: island.instanceId })] });
    expect(yields(s, 'player', island)).toEqual(['U1B1', 'U1G1', 'U1R1', 'U2', 'W1U1']);
  });
  it('Regal Behemoth adds a mana of any colour only while its controller is the monarch', () => {
    const forest = card('Forest', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Regal Behemoth', 'player'), forest] });
    expect(yields(s, 'player', forest)).toEqual(['G1']);
    expect(yields({ ...s, monarch: 'player' }, 'player', forest)).toHaveLength(5);
    expect(yields({ ...s, monarch: 'ai' }, 'player', forest)).toEqual(['G1']);
  });
});

describe('the echoes and the multiplier', () => {
  it('Kinnan: a nonland permanent echoes a type it produced; a land does not', () => {
    const ring = card('Sol Ring', 'player'), forest = card('Forest', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Kinnan, Bonder Prodigy', 'player'), ring, forest] });
    expect(yields(s, 'player', ring)).toEqual(['C3']);
    expect(yields(s, 'player', forest)).toEqual(['G1']);
  });
  it('Mana Flare, Heartbeat of Spring and Dictate of Karametra: every player\'s lands', () => {
    for (const name of ['Mana Flare', 'Heartbeat of Spring', 'Dictate of Karametra']) {
      const theirs = card('Island', 'ai');
      const s = fourSeatState({ playerBattlefield: [card(name, 'player')], aiBattlefield: [theirs] });
      expect(yields(s, 'ai', theirs), name).toEqual(['U2']);
    }
  });
  it('Gauntlet of Power: every basic land tapped for the chosen colour, whoever controls it; and its anthem', () => {
    const forest = card('Forest', 'ai'), island = card('Island', 'ai'), tower = card('Command Tower', 'ai');
    const bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Gauntlet of Power', 'player', { chosenColor: 'green' }), angel], aiBattlefield: [forest, island, tower, bears] });
    expect(yields(s, 'ai', forest)).toEqual(['G2']);
    expect(yields(s, 'ai', island)).toEqual(['U1']);
    expect(effectiveStats(s, bears)).toMatchObject({ power: 3, toughness: 3 });
    expect(effectiveStats(s, angel)).toMatchObject({ power: 4, toughness: 4 });
    const unchosen = fourSeatState({ playerBattlefield: [card('Gauntlet of Power', 'player')], aiBattlefield: [forest] });
    expect(yields(unchosen, 'ai', forest)).toEqual(['G1']);
  });
  it('Virtue of Strength: its controller\'s basic lands produce three times as much', () => {
    const forest = card('Forest', 'player'), tower = card('Command Tower', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Virtue of Strength // Garenbrig Growth', 'player'), forest, tower] });
    expect(yields(s, 'player', forest)).toEqual(['G3']);
    expect(yields(s, 'player', tower).every(y => /1$/.test(y))).toBe(true);
  });
});
