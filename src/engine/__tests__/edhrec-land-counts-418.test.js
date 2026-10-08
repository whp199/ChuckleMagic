// EDHREC cluster 418 — lands that count lands: Valakut, the Molten
// Pinnacle's 3 damage when a Mountain enters while its controller controls at
// least five other Mountains, and Arid Archway's surveil 1 when the land it
// returns is another Desert. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-land-counts-418.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, enterBattlefieldBatch } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_lc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const enter = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }], who, { forceStackTriggers: true }));
const lost = (s, who) => foesOf(who).reduce((n, seat) => n + 40 - s[seat + 'Life'], 0);

describe('lands that count lands (EDHREC cluster 418)', () => {
  it.each(ENGINE)('%s: Valakut deals 3 damage when a Mountain enters beside five other Mountains, never beside four', who => {
    const valakut = card('Valakut, the Molten Pinnacle', who), sixth = card('Mountain', who);
    const five = enter(table(who, { [who + 'Battlefield']: [valakut, ...of('Mountain', who, 5)], [who + 'Hand']: [sixth] }), who, sixth);
    expect(lost(five, who)).toBe(3);
    const fifth = card('Mountain', who);
    const four = enter(table(who, { [who + 'Battlefield']: [valakut, ...of('Mountain', who, 4)], [who + 'Hand']: [fifth] }), who, fifth);
    expect(lost(four, who)).toBe(0);
    // Two Mountains entering together (a search's batch) each see the other:
    // with four already there, both trigger.
    const pair = of('Mountain', who, 2);
    const batch = drain(enterBattlefieldBatch(table(who, { [who + 'Battlefield']: [valakut, ...of('Mountain', who, 4)] }), pair, who, { forceStackTriggers: true }));
    expect(lost(batch, who)).toBe(6);
  });

  it.each(ENGINE)('%s: Arid Archway returns another Desert and surveils 1; an Island returned surveils nothing', who => {
    const archway = card('Arid Archway', who), rivulet = card('Ipnu Rivulet', who), island = card('Island', who);
    const library = of('Island', who, 3);
    const s = table(who, { [who + 'Battlefield']: [rivulet, island], [who + 'Hand']: [archway], [who + 'Library']: library });
    const done = enter(s, who, archway);
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Ipnu Rivulet']);
    expect(done.logHistory.some(l => /surveil/i.test(l))).toBe(true);
    const plain = enter(table(who, { [who + 'Battlefield']: [island], [who + 'Hand']: [archway], [who + 'Library']: of('Island', who, 3) }), who, archway);
    expect(plain[who + 'Hand'].map(c => c.name)).toEqual(['Island']);
    expect(plain.logHistory.some(l => /surveil/i.test(l))).toBe(false);
  });
});
