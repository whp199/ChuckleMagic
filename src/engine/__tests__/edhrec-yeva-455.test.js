// EDHREC cluster 455 — Yeva, Nature's Herald: "You may cast green creature
// spells as though they had flash." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-yeva-455.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { flashPermissionClause, hasInstantTimingPermission } from '../castingTiming';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_yv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

describe("Yeva, Nature's Herald (EDHREC cluster 455)", () => {
  it('reads the colour and the type together', () => {
    expect(flashPermissionClause({ rulesText: 'You may cast green creature spells as though they had flash.' })).toBe('green+creature');
  });

  it.each(ENGINE)('%s: a green creature spell has flash; a red creature and a green sorcery do not', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), guide = card('Goblin Guide', who), growth = card('Rampant Growth', who);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [card("Yeva, Nature's Herald", who)],
      [who + 'Hand']: [bears, guide, growth], [who + 'ManaPool']: pool({ G: 2, R: 1 }) };
    expect([bears, guide, growth].map(c => hasInstantTimingPermission(c, s, who))).toEqual([true, false, false]);
    expect(validateAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: guide.instanceId }, who, 'ai')).ok).toBe(false);
    const done = drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: bears.instanceId }, who, 'ai')).state, who));
    expect(done[who + 'Battlefield'].map(c => c.name)).toContain('Grizzly Bears');
  });
});
