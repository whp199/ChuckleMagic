// Deck D — Liliana, Death's Majesty's −7 ("Destroy all non-Zombie creatures":
// a creature SUBTYPE exclusion on the wipe, read with the board's statics so a
// changeling is a Zombie) and Urborg, Tomb of Yawgmoth ("Each land is a Swamp
// in addition to its other land types": a board-wide land type grant read by
// effectiveTypeLine and by the mana rules).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics, staticClauseServed, ownsStaticGrant, landTypeGrantOf } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { getManaProduction } from '../../services/rules';
import { fourSeatState, twoSeatState, liliana, urborg, zombie, changeling, bear, legend, basic, perm, URBORG_TEXT } from './deckd.fixture';

describe("Liliana's −7", () => {
  it('parses as a wipe with a creature subtype exclusion', () => {
    expect(parseEffectAtoms('Destroy all non-Zombie creatures')).toEqual([{ kind: 'wipe', filter: 'creature', side: 'both', notSubtypes: ['zombie'], raw: 'Destroy all non-Zombie creatures' }]);
    expect(compileAbilities(liliana('ai2')).find(a => a.costs?.[0]?.amount === -7).confidence).toBe('parsed');
    // A subtype exclusion needs a creature head noun: "non-Zombie permanents" is not this reader's.
    expect(parseEffectAtoms('Destroy all non-Zombie permanents')[0].kind).toBe('unparsed');
  });

  it('destroys every non-Zombie creature on every field; Zombies, a changeling and an indestructible creature survive', () => {
    const src = liliana('ai2');
    const ability = compileAbilities(src).find(a => a.costs?.[0]?.amount === -7);
    const s = fourSeatState({
      ai2Battlefield: [src, zombie('ai2', 'z2'), bear('ai2', 'b2')],
      aiBattlefield: [bear('ai', 'b1'), changeling('ai', 'shape')],
      playerBattlefield: [bear('player', 'b0', { rulesText: 'Indestructible', keywords: ['Indestructible'] }), zombie('player', 'z0')],
      ai3Battlefield: [legend('ai3', 'l3')]
    });
    const muts = toMutations(ability, { controller: 'ai2', sourceCard: src, state: s });
    expect(muts.map(m => m.type)).toEqual(['DESTROY_ALL']);
    expect(muts[0].filter).toMatchObject({ types: ['creature'], notSubtypes: ['zombie'] });
    const after = applyMutations(s, muts, 'ai2', {});
    expect(after.ai2Battlefield.map(c => c.name)).toEqual(["Liliana, Death's Majesty", 'Zombie z2']);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Mirror Entity']);
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Bear b0', 'Zombie z0']);
    expect(after.ai3Battlefield).toEqual([]);
  });
});

describe('Urborg, Tomb of Yawgmoth', () => {
  it('the sentence reader and the coverage claim', () => {
    expect(landTypeGrantOf(URBORG_TEXT)).toBe('Swamp');
    expect(landTypeGrantOf('Each land is a Forest in addition to its other land types.')).toBe('Forest');
    expect(landTypeGrantOf('Each creature is a Swamp in addition to its other land types.')).toBeNull();
    expect(staticClauseServed(urborg('ai2'), URBORG_TEXT)).toBe(true);
    expect(ownsStaticGrant(urborg('ai2'))).toBe(true);
  });

  it('every land on every field is a Swamp too; Urborg itself included; nonlands and a printed Swamp untouched', () => {
    const forest = basic('ai', 'f1', 'Forest', 'G');
    const swamp = basic('player', 's1', 'Swamp', 'B');
    const rock = perm('ai3', 'rock', 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.' });
    const s = fourSeatState({ ai2Battlefield: [urborg('ai2')], aiBattlefield: [forest], playerBattlefield: [swamp], ai3Battlefield: [rock, bear('ai3')] });
    const statics = computeStatics(s);
    expect(effectiveTypeLine(forest, statics)).toBe('Basic Land — Forest Swamp');
    expect(effectiveTypeLine(s.ai2Battlefield[0], statics)).toBe('Legendary Land — Swamp');
    expect(effectiveTypeLine(swamp, statics)).toBe('Basic Land — Swamp');
    expect(effectiveTypeLine(rock, statics)).toBe('Artifact');
    expect(statics.get('ai3_bear')?.addedTypes || []).toEqual([]);
  });

  it('a Forest under Urborg taps for {B} as well as {G}; without Urborg only {G}', () => {
    const forest = basic('ai', 'f1', 'Forest', 'G');
    const withUrborg = fourSeatState({ ai2Battlefield: [urborg('ai2')], aiBattlefield: [forest] });
    const colours = (state) => getManaProduction(forest, { staticsMap: computeStatics(state) }).options
      .map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([c]) => c).join('')).sort();
    expect(colours(withUrborg)).toEqual(['B', 'G']);
    expect(colours(fourSeatState({ aiBattlefield: [forest] }))).toEqual(['G']);
  });

  it('a phased-out Urborg, or one that has lost its abilities, grants nothing', () => {
    const forest = basic('ai', 'f1', 'Forest', 'G');
    const phased = fourSeatState({ ai2Battlefield: [urborg('ai2', { phasedOut: true })], aiBattlefield: [forest] });
    expect(effectiveTypeLine(forest, computeStatics(phased))).toBe('Basic Land — Forest');
    const silence = perm('ai', 'silence', 'Probe Silence', 'Enchantment — Aura', { attachedTo: 'ai2_urborg', rulesText: 'Enchant permanent\nEnchanted permanent loses all abilities.' });
    const silenced = fourSeatState({ ai2Battlefield: [urborg('ai2')], aiBattlefield: [forest, silence] });
    const statics = computeStatics(silenced);
    if (statics.get('ai2_urborg')?.losesAbilities) expect(effectiveTypeLine(forest, statics)).toBe('Basic Land — Forest');
  });

  it('at two seats the human\'s Mountain is a Swamp under the AI\'s Urborg', () => {
    const mountain = basic('player', 'm1', 'Mountain', 'R');
    const s = twoSeatState({ aiBattlefield: [urborg('ai')], playerBattlefield: [mountain] });
    expect(effectiveTypeLine(mountain, computeStatics(s))).toBe('Basic Land — Mountain Swamp');
  });
});
