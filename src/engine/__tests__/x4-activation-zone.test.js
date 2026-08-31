// 0.7.9 X4 — an ability activated from another zone is not on the battlefield
// surface.
//
// `activatableAbilities` is what CardWidget gates its ability button on, so it
// is the BATTLEFIELD surface. Keyword-cost abilities are all written the same
// way — a keyword, an em-dash, a mana cost, no colon — which is why they share
// one regex, but they do not share a zone, and nothing recorded that.
//
// Measured on the corpus: "Unearth {8}" was offered on Cityscape Leveler while
// it was in play. Unearth RETURNS A CARD FROM THE GRAVEYARD, so on the
// battlefield it is wrong twice over — and it compiles to no mutations, so the
// button charged up to {8} and did nothing. Same shape for "Cycling {3}" on a
// Zagoth Triome, which is a hand ability.
//
// The gate is the ZONE, deliberately not "does this emit mutations": most
// activated abilities are served by the registry or a decision rung and
// legitimately emit nothing from `toMutations`. Gating on emission would have
// silenced 22 equips.

import { describe, it, expect } from 'vitest';
import { activatableAbilities, compileAbilities } from '../abilities';
import { realCard } from './real-cards';

const mk = (key) => realCard(key, { instanceId: 'x4' });

const keywordsOffered = (key) =>
  activatableAbilities(mk(key)).map(a => a.keyword).filter(Boolean);

describe('X4 — the battlefield surface offers only battlefield abilities', () => {
  it('does not offer UNEARTH on a creature in play', () => {
    ['molten gatekeeper', 'priest of fell rites', 'cityscape leveler'].forEach(key => {
      expect(keywordsOffered(key), key).not.toContain('unearth');
    });
  });

  it('does not offer CYCLING on a land in play', () => {
    ['zagoth triome', "xander's lounge"].forEach(key => {
      expect(keywordsOffered(key), key).not.toContain('cycling');
    });
  });

  it('still offers EQUIP and CREW, which really are battlefield abilities', () => {
    expect(keywordsOffered('blackblade reforged')).toContain('equip');
    expect(keywordsOffered('weatherlight')).toContain('crew');
  });

  it('keeps a NON-keyword activated ability untouched', () => {
    // Priest of Fell Rites' other ability is a plain colon-form activation and
    // must survive — the gate is about zone, not about keyword-ness.
    const acts = activatableAbilities(mk('priest of fell rites'));
    expect(acts.some(a => !a.keyword)).toBe(true);
  });

  it('the ability is still COMPILED — only the surface changed', () => {
    // The parse is unchanged and correct; a future graveyard-activation
    // surface reads it from here. Losing the parse would be the wrong fix.
    const unearth = compileAbilities(mk('cityscape leveler'))
      .find(a => a.keyword === 'unearth');
    expect(unearth).toBeTruthy();
    expect(unearth.activationZone).toBe('graveyard');
  });
});
