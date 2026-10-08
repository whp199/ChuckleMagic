// EDHREC cluster 407 — the Expertise cycle's free cast after other
// instructions: three Servos (Sram's Expertise), a creature stolen, untapped
// and hasted until end of turn (Kari Zev's Expertise), up to three artifacts
// and/or creatures returned to their owners' hands (Baral's Expertise), each
// then a spell of mana value up to its number cast from the hand without
// paying its mana cost. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-expertise-407.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ex_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const on = (s, c) => SEATS.map(seat => ({ seat, card: (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId) })).find(x => x.card);
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);

describe('the Expertise cycle (EDHREC cluster 407)', () => {
  it.each(ENGINE)("%s: Sram's Expertise makes three Servos, then casts Grizzly Bears for free", who => {
    const expertise = card("Sram's Expertise", who), bears = card('Grizzly Bears', who);
    const done = act(table(who, { [who + 'Hand']: [expertise, bears], [who + 'ManaPool']: pool({ W: 2, C: 2 }) }), who, { type: 'CAST_SPELL', cardId: expertise.instanceId });
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Servo/.test(`${c.name} ${c.typeLine}`))).toHaveLength(3);
    expect(on(done, bears)?.seat).toBe(who);
  });

  it.each(ENGINE)("%s: Kari Zev's Expertise steals an opponent's Serra Angel, untapped and hasted, and casts a free spell", who => {
    const foe = engineFoe(who);
    const expertise = card("Kari Zev's Expertise", who), angel = card('Serra Angel', foe, { tapped: true }), bears = card('Grizzly Bears', who);
    const done = act(table(who, { [who + 'Hand']: [expertise, bears], [who + 'ManaPool']: pool({ R: 2, C: 1 }), [foe + 'Battlefield']: [angel] }), who,
      { type: 'CAST_SPELL', cardId: expertise.instanceId, targetCardId: angel.instanceId });
    const stolen = on(done, angel);
    expect(stolen?.seat).toBe(who);
    expect(stolen.card.tapped).toBe(false);
    expect(on(done, bears)?.seat).toBe(who);
  });

  it.each(ENGINE)("%s: Baral's Expertise returns two opposing creatures to their owner's hand, then casts a free spell", who => {
    const foe = engineFoe(who);
    const expertise = card("Baral's Expertise", who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe), mine = card('Hill Giant', who);
    const done = act(table(who, { [who + 'Hand']: [expertise, mine], [who + 'ManaPool']: pool({ U: 2, C: 3 }), [foe + 'Battlefield']: [bears, giant] }), who,
      { type: 'CAST_SPELL', cardId: expertise.instanceId, targetCardIds: [bears.instanceId, giant.instanceId] });
    expect(has(done, foe, 'Hand', bears) && has(done, foe, 'Hand', giant)).toBe(true);
    // Hill Giant is mana value 4: cast for free.
    expect(on(done, mine)?.seat).toBe(who);
  });
});
