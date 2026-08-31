// 0.7.3 S6 — visual identity joins the mint contract.
//
// Reported live: "Tokens of things should still show the same card art…
// with a border specifying that it's a token permanent." The CREATE_TOKEN
// vocabulary was gameplay-only: tokenCopySpec copied six fields and dropped
// the art, the applier's literal had no imageUrl slot, so every copy rung
// and every compiled token rendered the CSS placeholder frame.

import { describe, it, expect } from 'vitest';
import { tokenCopySpec } from '../tokens';
import { applyMutations } from '../mutations';

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

describe('S6 — art travels with the mint', () => {
  it('the copy spec carries the source art, and the applier keeps it', () => {
    const source = {
      instanceId: 's6_src', owner: 'ai', name: 'Spellskite',
      typeLine: 'Artifact Creature — Phyrexian Horror', power: 0, toughness: 4,
      rulesText: '{U/P}: Change a target of target spell or ability to this creature.',
      imageUrl: 'https://img.example/spellskite.jpg'
    };
    const spec = tokenCopySpec(source, { controller: 'ai', amount: 1 });
    expect(spec.imageUrl).toBe('https://img.example/spellskite.jpg');
    const next = applyMutations(state(), [spec], 'ai', {});
    const minted = next.aiBattlefield.find(c => c.isToken);
    expect(minted?.imageUrl).toBe('https://img.example/spellskite.jpg');
  });

  it('a generic CREATE_TOKEN with no art mints an empty imageUrl, never undefined', () => {
    const next = applyMutations(state(),
      [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Soldier', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, amount: 1, custom: true }],
      'player', {});
    const minted = next.playerBattlefield.find(c => c.isToken);
    expect(minted?.imageUrl).toBe('');
  });

  it('an enactor-shaped Treasure mint (no rulesText) gets its printed text (S5d)', () => {
    const next = applyMutations(state(),
      [{ type: 'CREATE_TOKEN', controller: 'ai', name: 'Treasure Token', amount: 1, custom: true }],
      'ai', {});
    const minted = next.aiBattlefield.find(c => c.isToken);
    expect(minted?.rulesText).toBe('{T}, Sacrifice this token: Add one mana of any color.');
    expect(minted?.typeLine).toMatch(/Treasure/);
  });
});
