// EDHREC cluster 456 — Blood for the Blood God!: "This spell costs {1} less to
// cast for each creature that died this turn. Discard your hand, then draw
// eight cards. Blood for the Blood God! deals 8 damage to each opponent.
// Exile Blood for the Blood God!" Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blood-456.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { selfCostReductionFor } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Blood for the Blood God! (EDHREC cluster 456)', () => {
  it('costs {1} less for each creature that died this turn, never for each creature its caster controls', () => {
    const blood = card('Blood for the Blood God!', 'ai');
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiBattlefield: [card('Grizzly Bears', 'ai'), card('Hill Giant', 'ai')] };
    expect(selfCostReductionFor(blood, s, 'ai')).toBe(0);
    expect(selfCostReductionFor(blood, { ...s, creaturesDiedThisTurn: 3 }, 'ai')).toBe(-3);
  });

  it.each(ENGINE)('%s: discards the hand, draws eight, deals 8 to each opponent, and is exiled', who => {
    const blood = card('Blood for the Blood God!', who), kept = [card('Grizzly Bears', who), card('Hill Giant', who)];
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [blood, ...kept],
      [who + 'Library']: Array.from({ length: 10 }, () => card('Plains', who)), [who + 'ManaPool']: pool({ B: 2, R: 1, C: 8 }) };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: blood.instanceId });
    expect([done[who + 'Hand'].length, done[who + 'Graveyard'].map(c => c.name).sort(), done[who + 'Exile'].map(c => c.name)])
      .toEqual([8, ['Grizzly Bears', 'Hill Giant'], ['Blood for the Blood God!']]);
    expect(SEATS.filter(x => x !== who).map(x => done[x + 'Life'])).toEqual([32, 32, 32]);
    expect(done[who + 'Life']).toBe(40);
  });
});
