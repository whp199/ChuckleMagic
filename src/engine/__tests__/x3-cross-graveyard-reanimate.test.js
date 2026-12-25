// 0.7.9 X3 — "from A graveyard" means either graveyard.
//
// Found while diagnosing Breach the Multiverse, and bigger than the report
// that turned it up. `RECURSION_TO_FIELD` has accepted "from a graveyard"
// since 0.3.1, but the `reanimate` entry's resolve hardcoded the CONTROLLER'S
// OWN pile — so Reanimate, whose printed text is "Put target creature card
// from A graveyard onto the battlefield under your control" and whose entire
// purpose is taking the best thing your opponent lost, could never reach it.
//
// Executed before the fix, with only the AI's graveyard stocked: the spell
// resolved, moved nothing, and logged "PLAYER has no creature cards in their
// graveyard" while an Archon of Cruelty sat in the other pile.
//
// Nine corpus cards read the wider form: Reanimate, Necromancy, Animate Dead,
// The Cruelty of Gix III, Coalstoke Gearhulk, From the Catacombs, Captain
// N'ghathrod, Extract from Darkness, Breach the Multiverse. "From YOUR
// graveyard" (Zombify, Unburial Rites) must stay own-pile-only, which is the
// second describe block.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compiledSpellTargetSpec } from '../abilities';
import { zoneTargetCandidates } from '../zoneTargets';
import { realCard } from './real-cards';

const spell = (key, id) => realCard(key, { instanceId: id });
const body = (key, id, owner) => realCard(key, { instanceId: id, owner });

const stateWith = (item, over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [item], logHistory: [], activePlayer: 'player', turn: 5, ...over
});

describe('X3 — Reanimate can take the opponent\'s creature', () => {
  const rean = spell('reanimate', 'x3_rean');
  const item = { instanceId: 'x3_item', controller: 'player', card: rean };

  // CR 601.2c — the target is announced as the spell is cast: the pile is
  // shown then, and the spell does not ask again as it resolves.
  const offered = state => zoneTargetCandidates(state, compiledSpellTargetSpec(rean), 'player').map(c => c.name);

  it('offers a creature sitting ONLY in the opponent\'s graveyard', () => {
    const archon = body('archon of cruelty', 'x3_archon', 'ai');
    expect(offered(stateWith(item, { aiGraveyard: [archon] }))).toEqual(['Archon of Cruelty']);
    const aimed = { ...item, targetCardId: 'x3_archon' };
    const res = resolveScriptedItem(stateWith(aimed, { aiGraveyard: [archon] }), aimed, {});
    expect(res.state.playerBattlefield.map(c => c.name)).toEqual(['Archon of Cruelty']);
  });

  it('offers BOTH graveyards, own pile first', () => {
    const archon = body('archon of cruelty', 'x3_archon', 'ai');
    const bears = body('grizzly bears', 'x3_bears', 'player');
    expect(offered(stateWith(item, { playerGraveyard: [bears], aiGraveyard: [archon] }))).toEqual(['Grizzly Bears', 'Archon of Cruelty']);
  });

  it('a taken creature keeps its OWNER — architecture rule 8', () => {
    // The controller changes; the owner does not. It must go back to the AI's
    // graveyard when it dies, not the player's, or the card has been stolen
    // permanently in a way the rules do not allow.
    const archon = body('archon of cruelty', 'x3_archon', 'ai');
    let s = stateWith(item, { aiGraveyard: [archon] });
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'x3_archon', to: 'battlefield', controller: 'player' }], 'player', {});
    const onField = s.playerBattlefield.find(c => c.instanceId === 'x3_archon');
    expect(onField, 'it lands under the PLAYER\'s control').toBeTruthy();
    expect(onField.owner).toBe('ai');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'x3_archon', to: 'graveyard', controller: 'player' }], 'player', {});
    expect(s.aiGraveyard.map(c => c.instanceId)).toContain('x3_archon');
    expect(s.playerGraveyard.map(c => c.instanceId)).not.toContain('x3_archon');
  });

  it('has no target when BOTH graveyards are empty', () => {
    expect(offered(stateWith(item))).toEqual([]);
  });
});

describe('X3 — "from YOUR graveyard" is still own-pile-only', () => {
  it('Zombify does not reach across the table', () => {
    const zombify = spell('zombify', 'x3_zom');
    const item = { instanceId: 'x3_zitem', controller: 'player', card: zombify };
    const archon = body('archon of cruelty', 'x3_archon2', 'ai');
    const res = resolveScriptedItem(stateWith(item, { aiGraveyard: [archon] }), item, {});
    // No candidates at all — the opponent's pile is not its business.
    const pick = (res.requests || []).find(r => r.type === 'graveyardPick');
    expect(pick).toBeFalsy();
    expect(res.state.logHistory.join('\n')).toMatch(/no creature card in PLAYER's graveyard/i);
  });
});
