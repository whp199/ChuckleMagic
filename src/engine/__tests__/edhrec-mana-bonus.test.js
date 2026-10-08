// EDHREC top-1000 — the board mana bonuses. Crypt Ghast's "Whenever you tap
// a Swamp for mana, add an additional {B}" is a bonus the statics scan stamps
// on every Swamp its controller controls (by effective type), and Forsaken
// Monument's "Whenever you tap a permanent for {C}, add an additional {C}" a
// typed echo on every permanent, added only when the tap produced that type
// — both read by getManaProduction where every option is minted, so the
// solvers, the autotapper and the AI's planner all see the yield. The engine
// has no tap-for-mana event; as a bonus on the tap's own production these
// are exactly what the Wild Growth and Caged Sun families already are.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, manaBoardBonusOf, manaTypedEchoOf, manaBonusServed, staticClauseServed } from '../statics';
import { getManaProduction } from '../../services/rules';
import { twoSeatState, perm, basic } from './deckd.fixture';

const GHAST_TEXT = 'Extort (Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that much life.)\nWhenever you tap a Swamp for mana, add an additional {B}.';
const MONUMENT_TEXT = 'Colorless creatures you control get +2/+2.\nWhenever you tap a permanent for {C}, add an additional {C}.\nWhenever you cast a colorless spell, you gain 2 life.';
const URBORG_TEXT = 'Each land is a Swamp in addition to its other land types.';

const ghast = (owner, over = {}) => perm(owner, 'ghast', 'Crypt Ghast', 'Creature — Spirit', { rulesText: GHAST_TEXT, manaCost: '{3}{B}', cmc: 4, power: '2', toughness: '2', ...over });
const monument = (owner, over = {}) => perm(owner, 'monument', 'Forsaken Monument', 'Legendary Artifact', { rulesText: MONUMENT_TEXT, manaCost: '{5}', cmc: 5, ...over });
const urborg = (owner) => perm(owner, 'urborg', 'Urborg, Tomb of Yawgmoth', 'Legendary Land', { rulesText: URBORG_TEXT });
const ring = (owner, id = 'ring') => perm(owner, id, 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.', manaCost: '{1}', cmc: 1 });
const bundles = (s, card) => (getManaProduction(card, { staticsMap: computeStatics(s), battlefield: s.playerBattlefield })?.options || []).map(o => o.bundle);

describe('the readers and the claims', () => {
  it('reads the board bonus and the typed echo, refuses a mismatched echo, and claims both sentences', () => {
    expect(manaBoardBonusOf(GHAST_TEXT.split('\n')[1])).toEqual({ subject: 'swamp', bonus: { B: 1 } });
    expect(manaBoardBonusOf('Whenever you tap a land for mana, add an additional {G}.')).toEqual({ subject: 'land', bonus: { G: 1 } });
    expect(manaTypedEchoOf(MONUMENT_TEXT.split('\n')[1])).toEqual({ letter: 'C', subject: 'permanent' });
    expect(manaTypedEchoOf('Whenever you tap a permanent for {C}, add an additional {G}.')).toBeNull();
    expect(manaBonusServed(GHAST_TEXT.split('\n')[1])).toBe(true);
    expect(staticClauseServed(ghast('player'), GHAST_TEXT.split('\n')[1])).toBe(true);
    expect(staticClauseServed(monument('player'), MONUMENT_TEXT.split('\n')[1])).toBe(true);
  });
});

describe('Crypt Ghast', () => {
  it("every Swamp its controller controls taps for an extra {B}; a Forest does not; an opponent's Swamp does not; a phased-out Ghast adds nothing", () => {
    const swamp = basic('player', 'swamp', 'Swamp', 'B');
    const forest = basic('player', 'forest', 'Forest', 'G');
    const s = twoSeatState({ playerBattlefield: [ghast('player'), swamp, forest], aiBattlefield: [basic('ai', 'theirs', 'Swamp', 'B')] });
    expect(computeStatics(s).get('player_swamp').manaBonus).toEqual({ B: 1 });
    expect(computeStatics(s).get('player_forest')?.manaBonus ?? null).toBeNull();
    expect(computeStatics(s).get('ai_theirs')?.manaBonus ?? null).toBeNull();
    expect(bundles(s, swamp)).toEqual([expect.objectContaining({ B: 2 })]);
    expect(bundles(s, forest)).toEqual([expect.objectContaining({ G: 1, B: 0 })]);
    const gone = twoSeatState({ playerBattlefield: [ghast('player', { phasedOut: true }), swamp] });
    expect(bundles(gone, swamp)).toEqual([expect.objectContaining({ B: 1 })]);
  });
  it("under Urborg a Forest is a Swamp too, and taps for {G} plus the extra {B}", () => {
    const forest = basic('player', 'forest', 'Forest', 'G');
    const s = twoSeatState({ playerBattlefield: [ghast('player'), urborg('player'), forest] });
    const opts = bundles(s, forest);
    expect(opts.some(b => b.G === 1 && b.B === 1)).toBe(true);
  });
});

describe('Forsaken Monument', () => {
  it('a permanent tapped for {C} adds one more; a coloured tap adds nothing', () => {
    const swamp = basic('player', 'swamp', 'Swamp', 'B');
    const s = twoSeatState({ playerBattlefield: [monument('player'), ring('player'), swamp] });
    expect(computeStatics(s).get('player_ring').manaEchoColors).toEqual({ C: 1 });
    expect(bundles(s, ring('player'))).toEqual([expect.objectContaining({ C: 3 })]);
    expect(bundles(s, swamp)).toEqual([expect.objectContaining({ B: 1, C: 0 })]);
  });
  it('beside Crypt Ghast the Swamp gets the black bonus and not the colourless echo', () => {
    const swamp = basic('player', 'swamp', 'Swamp', 'B');
    const s = twoSeatState({ playerBattlefield: [monument('player'), ghast('player'), swamp, ring('player')] });
    expect(bundles(s, swamp)).toEqual([expect.objectContaining({ B: 2, C: 0 })]);
    expect(bundles(s, ring('player'))).toEqual([expect.objectContaining({ C: 3, B: 0 })]);
  });
});
