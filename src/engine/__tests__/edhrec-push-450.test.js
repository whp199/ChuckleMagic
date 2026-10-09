// EDHREC cluster 450 — Fatal Push: "Destroy target creature if it has mana
// value 2 or less. Revolt — Destroy that creature if it has mana value 4 or
// less instead if a permanent left the battlefield under your control this
// turn." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-push-450.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_fp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const on = (s, seat, id) => (s[seat + 'Battlefield'] || []).some(c => c.instanceId === id);

describe('Fatal Push (EDHREC cluster 450)', () => {
  it.each(ENGINE)('%s: mana value 2 or less without revolt, 4 or less once a permanent of the caster\'s has left this turn', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe), angel = card('Serra Angel', foe), elves = card('Llanowar Elves', who);
    const push = () => card('Fatal Push', who);
    const p1 = push(), p2 = push(), p3 = push(), p4 = push();
    let s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [elves],
      [foe + 'Battlefield']: [bears, giant, angel], [who + 'Hand']: [p1, p2, p3, p4], [who + 'ManaPool']: pool({ B: 4 }) };
    s = act(s, who, { type: 'CAST_SPELL', cardId: p1.instanceId, targetCardId: giant.instanceId });
    expect([on(s, foe, giant.instanceId), s.permanentLeftThisTurn?.[who]]).toEqual([true, undefined]);
    expect(s.logHistory.some(l => /Hill Giant" has mana value 4, more than 2 — it is not destroyed/.test(l))).toBe(true);
    s = act(s, who, { type: 'CAST_SPELL', cardId: p2.instanceId, targetCardId: bears.instanceId });
    expect(on(s, foe, bears.instanceId)).toBe(false);
    // Revolt: the caster's own Llanowar Elves leaves the battlefield.
    s = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: elves.instanceId, to: 'graveyard', destroy: true }], who, {}));
    expect(s.permanentLeftThisTurn?.[who]).toBe(true);
    s = act(s, who, { type: 'CAST_SPELL', cardId: p3.instanceId, targetCardId: giant.instanceId });
    expect(on(s, foe, giant.instanceId)).toBe(false);
    s = act(s, who, { type: 'CAST_SPELL', cardId: p4.instanceId, targetCardId: angel.instanceId });
    expect(on(s, foe, angel.instanceId)).toBe(true);
  });

  it('an opponent\'s departure is not the caster\'s revolt', () => {
    const giant = card('Hill Giant', 'ai2'), bears = card('Grizzly Bears', 'ai2'), p = card('Fatal Push', 'ai');
    let s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), ai2Battlefield: [giant, bears], aiHand: [p], aiManaPool: pool({ B: 1 }) };
    s = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai2', {}));
    expect([s.permanentLeftThisTurn?.ai2, s.permanentLeftThisTurn?.ai]).toEqual([true, undefined]);
    s = act(s, 'ai', { type: 'CAST_SPELL', cardId: p.instanceId, targetCardId: giant.instanceId });
    expect(on(s, 'ai2', giant.instanceId)).toBe(true);
  });
});
