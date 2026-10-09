// EDHREC cluster 461 — Liliana's Triumph: "Each opponent sacrifices a
// creature of their choice. If you control a Liliana planeswalker, each
// opponent also discards a card." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-triumph-461.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 60 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe("Liliana's Triumph (EDHREC cluster 461)", () => {
  it.each(ENGINE)('%s: each opponent sacrifices a creature, and with a Liliana also discards a card', who => {
    const opps = SEATS.filter(s => s !== who && s !== 'player');
    const run = withLiliana => {
      const triumph = card("Liliana's Triumph", who);
      const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
        [who + 'Battlefield']: withLiliana ? [card('Liliana of the Veil', who, { counters: { loyalty: 3 } })] : [],
        [who + 'Hand']: [triumph], [who + 'ManaPool']: pool({ B: 2 }),
        ...Object.fromEntries(opps.flatMap(o => [[o + 'Battlefield', [card('Grizzly Bears', o)]], [o + 'Hand', [card('Plains', o), card('Plains', o)]]])) };
      return act(s, who, { type: 'CAST_SPELL', cardId: triumph.instanceId });
    };
    const plain = run(false);
    expect(opps.map(o => [plain[o + 'Battlefield'].length, plain[o + 'Hand'].length])).toEqual(opps.map(() => [0, 2]));
    const triumphant = run(true);
    expect(opps.map(o => [triumphant[o + 'Battlefield'].length, triumphant[o + 'Hand'].length])).toEqual(opps.map(() => [0, 1]));
  });
});
