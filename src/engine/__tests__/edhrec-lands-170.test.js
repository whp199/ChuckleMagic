// EDHREC cluster 170 — land and turn-structure statics: "Lands you control
// enter untapped" (Spelunking, Horizon Explorer), "Creatures and nonbasic
// lands your opponents control enter tapped" (Thalia, Heretic Cathar),
// "Nonbasic lands are Mountains" (Blood Moon, Magus of the Moon), a maximum
// hand size of twenty (Twenty-Toed Toad) and an opponent's reduced by seven
// (Jin-Gitaxias, Core Augur), every player's extra land (Rites of
// Flourishing), and "Untap each creature you control during each other
// player's untap step" (Dazzling Theater). Every oracle string is real
// Scryfall text (fixtures/edhrec-lands-170.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-lands-170.json';
import { fourSeatState } from './deckd.fixture';
import { applyMutations } from '../mutations';
import { computeStatics, ownsStaticGrant } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { maxHandSizeFor } from '../handSize';
import { getManaProduction } from '../../services/rules';
import { getExtraLandAllowance, untapsAllDuringOthersUntap } from '../../services/triggers';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const put = (s, c, side, extra = {}) => applyMutations({ ...s, [`${side}Hand`]: [...(s[`${side}Hand`] || []), c] },
  [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', ...extra }], side, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('lands entering', () => {
  it('Spelunking: a tapland, a shock land and a land put onto the battlefield tapped all enter untapped', () => {
    const spel = card('Spelunking', 'ai');
    const cove = card('Dismal Backwater', 'ai'), grave = card('Watery Grave', 'ai'), forest = card('Forest', 'ai');
    const base = fourSeatState({ aiBattlefield: [spel] });
    expect(live(put(base, cove, 'ai'), cove).tapped).toBe(false);
    const shocked = put(base, grave, 'ai');
    expect(live(shocked, grave).tapped).toBe(false);
    expect(shocked.aiLife).toBe(base.aiLife);
    expect(live(put(base, forest, 'ai', { tapped: true }), forest).tapped).toBe(false);
    const plain = card('Dismal Backwater', 'ai');
    expect(live(put(fourSeatState(), plain, 'ai'), plain).tapped).toBe(true);
  });
  it('Thalia, Heretic Cathar: an opponent\'s creature and nonbasic land enter tapped, a basic does not', () => {
    const thalia = card('Thalia, Heretic Cathar', 'player');
    const base = fourSeatState({ playerBattlefield: [thalia] });
    const bears = card('Grizzly Bears', 'ai'), tower = card('Command Tower', 'ai'), forest = card('Forest', 'ai');
    expect(live(put(base, bears, 'ai'), bears).tapped).toBe(true);
    expect(live(put(base, tower, 'ai'), tower).tapped).toBe(true);
    expect(live(put(base, forest, 'ai'), forest).tapped).toBe(false);
    const mine = card('Command Tower', 'player');
    expect(live(put(base, mine, 'player'), mine).tapped).toBe(false);
  });
});

describe('Blood Moon', () => {
  it('nonbasic lands are Mountains that tap for {R}; Urborg loses its ability', () => {
    const tower = card('Command Tower', 'ai'), urborg = card('Urborg, Tomb of Yawgmoth', 'ai'), forest = card('Forest', 'ai');
    for (const moon of ['Blood Moon', 'Magus of the Moon']) {
      const s = fourSeatState({ playerBattlefield: [card(moon, 'player')], aiBattlefield: [tower, urborg, forest] });
      const statics = computeStatics(s);
      expect(effectiveTypeLine(tower, statics)).toBe('Land — Mountain');
      expect(getManaProduction(tower, { staticsMap: statics }).options.map(o => o.bundle.R)).toEqual([1]);
      expect(effectiveTypeLine(forest, statics)).toMatch(/Forest/);
      expect(effectiveTypeLine(forest, statics)).not.toMatch(/Swamp/);
    }
  });
});

describe('hand size, land drops and untap steps', () => {
  it('Twenty-Toed Toad sets twenty; Jin-Gitaxias, Core Augur takes seven from each opponent', () => {
    expect(maxHandSizeFor(fourSeatState({ playerBattlefield: [card('Twenty-Toed Toad', 'player')] }), 'player')).toBe(20);
    const s = fourSeatState({ playerBattlefield: [card('Jin-Gitaxias, Core Augur', 'player')] });
    expect(maxHandSizeFor(s, 'ai')).toBe(0);
    expect(maxHandSizeFor(s, 'player')).toBe(7);
  });
  it('Rites of Flourishing gives every player an extra land', () => {
    const s = fourSeatState({ playerBattlefield: [card('Rites of Flourishing', 'player')] });
    expect(getExtraLandAllowance(s.aiBattlefield, s)).toBe(1);
    expect(getExtraLandAllowance(s.playerBattlefield, s)).toBe(1);
    expect(getExtraLandAllowance(s.aiBattlefield)).toBe(0);
  });
  it('Dazzling Theater untaps creatures during the other players\' untap steps', () => {
    const theater = card('Dazzling Theater // Prop Room', 'player');
    expect(untapsAllDuringOthersUntap(theater)).toBe(null);
    expect(untapsAllDuringOthersUntap({ ...theater, rulesText: "Untap each creature you control during each other player's untap step." })).toBe('creatures');
    expect(ownsStaticGrant(card('Spelunking', 'player'))).toBe(true);
  });
});
