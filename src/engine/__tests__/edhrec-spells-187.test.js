// EDHREC cluster 187 — spell sentences: Crimson Wisps' "becomes red and gains
// haste", Shadow Rift's granted shadow, impulse spells with a rider paragraph
// (Escape to the Wilds' extra land, Inspired Tinkering's Treasures), and
// Taunt from the Rampart's goad with "can't block until your next turn".
// Every oracle string is real Scryfall text (fixtures/edhrec-spells-187.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spells-187.json';
import { fourSeatState } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { cardColors } from '../colors';
import { hasKeywordWithStatics } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const cast = (state, spell, side, extra = {}) => {
  const top = { instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, ...extra };
  const r = resolveScriptedItem({ ...state, stack: [...(state.stack || []), top] }, top, { forceStackTriggers: true });
  expect(r.handled).toBe(true);
  return r.state;
};
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);
const lib = (n, side) => Array.from({ length: n }, () => card('Island', side));

describe('grants', () => {
  it('Crimson Wisps makes the target red with haste until end of turn', () => {
    const bears = card('Grizzly Bears', 'player');
    const done = cast(fourSeatState({ playerBattlefield: [bears], playerLibrary: lib(2, 'player') }), card('Crimson Wisps', 'player'), 'player', { targetCardId: bears.instanceId });
    const st = computeStatics(done);
    expect([...cardColors(live(done, bears), st)]).toEqual(['red']);
    expect(hasKeywordWithStatics(live(done, bears), 'haste', st)).toBe(true);
    expect(done.playerHand).toHaveLength(1);
  });
  it('Shadow Rift gives the target shadow — only shadow can block it', () => {
    const bears = card('Grizzly Bears', 'player'), blocker = card('Grizzly Bears', 'ai');
    const done = cast(fourSeatState({ playerBattlefield: [bears], aiBattlefield: [blocker], playerLibrary: lib(2, 'player') }), card('Shadow Rift', 'player'), 'player', { targetCardId: bears.instanceId });
    expect(blockPairError(live(done, bears), live(done, blocker), computeStatics(done))).toMatch(/Shadow/);
  });
  it('Taunt from the Rampart goads every opponent\'s creature and none of them can block until its caster\'s next turn', () => {
    const theirs = card('Grizzly Bears', 'ai'), mine = card('Grizzly Bears', 'player');
    const done = cast(fourSeatState({ playerBattlefield: [mine], aiBattlefield: [theirs] }), card('Taunt from the Rampart', 'player'), 'player');
    const t = live(done, theirs);
    expect(t.goads).toEqual([expect.objectContaining({ controller: 'player' })]);
    expect(blockPairError(mine, t, computeStatics(done))).toMatch(/can't block/);
    expect(live(done, mine).goads?.length || 0).toBe(0);
  });
});

describe('impulses with riders', () => {
  it('Escape to the Wilds exiles five to play until the next turn\'s end and grants an extra land', () => {
    const s = fourSeatState({ playerLibrary: lib(7, 'player'), activePlayer: 'player' });
    const done = cast(s, card('Escape to the Wilds', 'player'), 'player');
    expect(done.playerExile).toHaveLength(5);
    expect(done.extraLandDrops?.player).toBe(1);
  });
  it('Inspired Tinkering exiles three to play and makes three Treasures', () => {
    const done = cast(fourSeatState({ playerLibrary: lib(5, 'player'), activePlayer: 'player' }), card('Inspired Tinkering', 'player'), 'player');
    expect(done.playerExile).toHaveLength(3);
    expect(done.playerBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(3);
  });
});
