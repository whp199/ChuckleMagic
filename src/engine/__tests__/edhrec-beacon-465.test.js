// EDHREC cluster 465 — Beacon of Unrest: "Put target artifact or creature
// card from a graveyard onto the battlefield under your control. Shuffle
// Beacon of Unrest into its owner's library." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-beacon-465.json';
import { fourSeatState, SEATS, spellItem } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const view = (s, who, a) => [viewFor(s, who), swapAction(a, who, 'ai')];
const act = (s, who, a) => drain(fromView(applyAiAction(...view(s, who, a)).state, who));
const valid = (s, who, a) => validateAiAction(...view(s, who, a)).ok;
const library = seat => Array.from({ length: 5 }, () => card('Island', seat));
const board = (who, over) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });

describe('Beacon of Unrest (EDHREC cluster 465)', () => {
  it.each(ENGINE)("%s: puts an opponent's Sol Ring onto the battlefield under its control and shuffles itself into its library", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', beacon = card('Beacon of Unrest', who), ring = card('Sol Ring', foe);
    const s = board(who, { [who + 'Hand']: [beacon], [who + 'Library']: library(who), [foe + 'Graveyard']: [ring], [who + 'ManaPool']: pool({ B: 2, C: 3 }) });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: beacon.instanceId, targetCardId: ring.instanceId });
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Sol Ring']);
    expect(done[foe + 'Graveyard']).toEqual([]);
    expect(done[who + 'Graveyard']).toEqual([]);
    expect(done[who + 'Library']).toHaveLength(6);
    expect(done[who + 'Library'].some(c => c.name === 'Beacon of Unrest')).toBe(true);
  });

  it.each(ENGINE)('%s: returns a creature card from its own graveyard; a land card is no target', who => {
    const beacon = card('Beacon of Unrest', who), bears = card('Grizzly Bears', who), forest = card('Forest', who);
    const s = board(who, { [who + 'Hand']: [beacon], [who + 'Library']: library(who), [who + 'Graveyard']: [bears, forest], [who + 'ManaPool']: pool({ B: 2, C: 3 }) });
    expect(valid(s, who, { type: 'CAST_SPELL', cardId: beacon.instanceId, targetCardId: forest.instanceId })).toBe(false);
    const done = act(s, who, { type: 'CAST_SPELL', cardId: beacon.instanceId, targetCardId: bears.instanceId });
    expect(done[who + 'Battlefield'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Forest']);
  });

  it('with its target gone it does not resolve: it goes to the graveyard, not the library', () => {
    const beacon = card('Beacon of Unrest', 'ai'), ring = card('Sol Ring', 'ai2', { graveyardObjectId: 'gy_ring' });
    const s = board('ai', { aiLibrary: library('ai'), stack: [spellItem(beacon, 'ai', { targetCardId: ring.instanceId, targetGraveyardObjectId: 'gy_ring' })] });
    const done = drain(s);
    expect(done.aiBattlefield).toEqual([]);
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Beacon of Unrest']);
    expect(done.aiLibrary).toHaveLength(5);
  });
});
