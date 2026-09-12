// 0.7.0 P3 — the practice AI could not attach an Aura at all, and the Aura it
// cast could never be removed.
//
// Three defects that only add up to a visible bug together:
//   1. `dummyAi` pushed `{ type: 'CAST_SPELL', cardId }` with no
//      `targetCardId` for every non-modal spell.
//   2. `attachAuraOnResolve` needs one, and without it falls through to
//      `return card; // no/vanished target: enters unattached`.
//   3. `sweepOrphanedAuras` filtered on `c.attachedTo` being SET, so an Aura
//      that was NEVER attached was not orphaned by that test and was never
//      swept — it sat on the AI's battlefield for the rest of the game,
//      enchanting nothing, granting nothing, and impossible to remove.
//
// The player's path has always forced the choice and the AI equips correctly
// through its own inline branch. Auras had no second chance.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { validateAiAction } from '../aiValidation';
import { sweepOrphanedAuras, attachAuraOnResolve, canEnchant } from '../../engine/auras';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `p3_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'ai', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const RANCOR = card('Rancor', 'Enchantment — Aura',
  'Enchant creature\nEnchanted creature gets +2/+0 and has trample.\n' +
  'When this Aura is put into a graveyard from the battlefield, return it to its owner\'s hand.',
  { instanceId: 'p3_rancor', manaCost: '{G}' });

const BEAR = card('Grizzly Bears', 'Creature — Bear', '',
  { instanceId: 'p3_bear', power: '2', toughness: '2', owner: 'ai' });

const state = (over = {}) => ({
  playerHand: [], aiHand: [RANCOR],
  playerBattlefield: [], aiBattlefield: [BEAR],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'ai',
  ...over
});

describe('P3 — the validator refuses an Aura cast at nothing', () => {
  it('an Aura with no targetCardId is refused, not silently allowed', () => {
    const v = validateAiAction(state(), { type: 'CAST_SPELL', cardId: 'p3_rancor' });
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/Aura and needs a targetCardId/);
  });

  it('an Aura aimed at a legal host passes', () => {
    const v = validateAiAction(
      state(), { type: 'CAST_SPELL', cardId: 'p3_rancor', targetCardId: 'p3_bear' });
    expect(v.ok).toBe(true);
  });

  it('an Aura aimed at an ILLEGAL host is refused', () => {
    // "Enchant creature" cannot go on a land.
    const rock = card('Wastes', 'Land', '{T}: Add {C}.', { instanceId: 'p3_rock' });
    const v = validateAiAction(
      state({ aiBattlefield: [BEAR, rock] }),
      { type: 'CAST_SPELL', cardId: 'p3_rancor', targetCardId: 'p3_rock' });
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/not a legal host/);
  });

  it('a non-Aura spell is untouched by any of this', () => {
    const bolt = card('Shock', 'Instant', 'Shock deals 2 damage to any target.',
      { instanceId: 'p3_shock', manaCost: '{R}' });
    const v = validateAiAction(state({ aiHand: [bolt] }),
      { type: 'CAST_SPELL', cardId: 'p3_shock', targetCardId: 'player' });
    expect(v.ok).toBe(true);
  });
});

describe('P3 — an Aura attached to nothing is swept (CR 704.5m)', () => {
  it('sweeps an Aura that was never attached at all', () => {
    const unattached = { ...RANCOR };
    expect(unattached.attachedTo).toBeUndefined();
    const after = sweepOrphanedAuras(state({ aiBattlefield: [BEAR, unattached] }));
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(after.aiGraveyard.map(c => c.name)).toEqual(['Rancor']);
    expect(after.logHistory.join('\n')).toMatch(/not attached to anything/);
  });

  it('still sweeps an Aura whose host has left, with its own message', () => {
    const attached = { ...RANCOR, attachedTo: 'gone', attachedToName: 'Ghost' };
    const after = sweepOrphanedAuras(state({ aiBattlefield: [attached] }));
    expect(after.aiGraveyard.map(c => c.name)).toEqual(['Rancor']);
    expect(after.logHistory.join('\n')).toMatch(/left the battlefield/);
  });

  it('leaves a properly attached Aura alone', () => {
    const attached = attachAuraOnResolve(RANCOR,
      { targetCardId: 'p3_bear', controller: 'ai' }, state());
    expect(attached.attachedTo).toBe('p3_bear');
    const s = state({ aiBattlefield: [BEAR, attached] });
    expect(sweepOrphanedAuras(s)).toBe(s); // same object: nothing changed
  });

  it('never sweeps an "Enchant player" Curse, which attaches to a player', () => {
    const curse = card('Overwhelming Splendor', 'Enchantment — Aura Curse',
      'Enchant player\nCreatures enchanted player controls have base power and toughness 1/1.',
      { instanceId: 'p3_curse' });
    const onPlayer = attachAuraOnResolve(curse, { controller: 'ai' }, state());
    expect(onPlayer.attachedToPlayer).toBe('player');
    const s = state({ aiBattlefield: [onPlayer] });
    expect(sweepOrphanedAuras(s)).toBe(s);
  });
});

describe('P3 — canEnchant is the shared legality answer for both sides', () => {
  it('agrees about creatures, lands and permanents', () => {
    expect(canEnchant(RANCOR, BEAR)).toBe(true);
    expect(canEnchant(RANCOR, card('Wastes', 'Land', ''))).toBe(false);
    const moon = card('Imprisoned in the Moon', 'Enchantment — Aura', 'Enchant permanent');
    expect(canEnchant(moon, card('Wastes', 'Land', ''))).toBe(true);
  });
});
