// EDHREC cluster 445 — Darksteel Reactor: "When this artifact has twenty or
// more charge counters on it, you win the game." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-reactor-445.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { counterThresholdOf } from '../events';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.gameOver; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');

describe('Darksteel Reactor (EDHREC cluster 445)', () => {
  it('reads the threshold', () => {
    expect(counterThresholdOf(card('Darksteel Reactor', 'ai'))).toEqual({ n: 20, type: 'charge' });
  });

  it.each(ENGINE)('%s: the twentieth charge counter wins the game; nineteen do not', who => {
    const reactor = card('Darksteel Reactor', who, { counters: { charge: 18 } });
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [reactor] };
    const add = st => drain(applyMutations(st, [{ type: 'ADD_COUNTER', cardId: reactor.instanceId, counterType: 'charge', amount: 1 }], who, {}));
    const nineteen = add(s);
    expect([nineteen.gameOver, nineteen.stack.length]).toEqual([undefined, 0]);
    const twenty = add(nineteen);
    expect(twenty.gameOver).toMatchObject({ over: true, winner: who });
  });
});
