// EDHREC cluster 482 — Primal Amulet: "Whenever you cast an instant or
// sorcery spell, put a charge counter on this artifact. Then if there are
// four or more charge counters on it, you may remove those counters and
// transform it." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-amulet-482.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pa_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const cast = (s, who, bolt) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: SEATS.find(x => x !== who) }, who, 'ai')).state, who);
const amuletOf = (s, who) => s[who + 'Battlefield'].find(c => /^Primal/.test(c.name));

describe('Primal Amulet (EDHREC cluster 482)', () => {
  it.each(ENGINE)('%s: the fourth charge counter transforms it into Primal Wellspring', who => {
    const amulet = card('Primal Amulet // Primal Wellspring', who, { counters: { charge: 3 } }), bolt = card('Lightning Bolt', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [amulet], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) };
    const done = drain(cast(s, who, bolt));
    const flipped = amuletOf(done, who);
    expect([flipped?.name, normalizeCounters(flipped).charge || 0]).toEqual(['Primal Wellspring', 0]);
  });

  it.each(ENGINE)('%s: below four, a counter and nothing else', who => {
    const amulet = card('Primal Amulet // Primal Wellspring', who, { counters: { charge: 1 } }), bolt = card('Lightning Bolt', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [amulet], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) };
    const done = drain(cast(s, who, bolt));
    expect(normalizeCounters(amuletOf(done, who)).charge).toBe(2);
  });

  it('the human is asked only once the fourth counter is on it', () => {
    for (const [charge, asked] of [[1, false], [3, true]]) {
      const amulet = card('Primal Amulet // Primal Wellspring', 'player', { counters: { charge } }), bolt = card('Lightning Bolt', 'player');
      const s = human({ ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), playerBattlefield: [amulet], playerHand: [bolt], playerManaPool: pool({ R: 1 }) }, 'player');
      const cast1 = cast(s, 'player', bolt);
      const trigger = cast1.stack.find(i => i.card?.isTrigger);
      const r = resolveScriptedItem(cast1, trigger);
      expect(!!r.requests?.some(q => q.type === 'mayGate')).toBe(asked);
    }
  });
});
