// EDHREC cluster 430 — Phyrexian Obliterator: "Whenever a source deals damage
// to this creature, that source's controller sacrifices that many permanents
// of their choice." The damage the event carried, sacrificed by the seat
// that controls the source. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-obliterator-430.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ob_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));

describe('Phyrexian Obliterator (EDHREC cluster 430)', () => {
  it.each(ENGINE)("%s: an opponent's Lightning Bolt on it costs that opponent three permanents", who => {
    const foe = SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);
    const obliterator = card('Phyrexian Obliterator', who), bolt = card('Lightning Bolt', foe);
    const foeField = [card('Hill Giant', foe), ...of('Mountain', foe, 4), card('Sol Ring', foe)];
    const s = table(foe, { [who + 'Battlefield']: [obliterator], [foe + 'Hand']: [bolt], [foe + 'Battlefield']: foeField, [foe + 'ManaPool']: pool({ R: 1 }) });
    const done = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: obliterator.instanceId });
    expect(done[foe + 'Battlefield']).toHaveLength(foeField.length - 3);
    expect(done[who + 'Battlefield'].some(c => c.instanceId === obliterator.instanceId)).toBe(true);
    // Its own controller's damage costs its own controller.
    const own = drain(applyMutations(table(who, { [who + 'Battlefield']: [obliterator, ...of('Island', who, 3)] }),
      [{ type: 'DAMAGE_CREATURE', cardId: obliterator.instanceId, amount: 2, sourceName: 'Shock', sourceCard: { name: 'Shock', instanceId: `${who}_shock` }, sourceSide: who }], who, { forceStackTriggers: true }));
    expect(own[who + 'Battlefield']).toHaveLength(2);
  });
});
