// EDHREC cluster 408 — triggers with several targets: up to two creature
// cards of power 2 or less returned from their controller's graveyard to the
// battlefield (Reveillark as it leaves; Smile at Death at each upkeep, a
// +1/+1 counter on each), and up to two other nonland permanents returned to
// their owners' hands (Marang River Regent's entry). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-multi-targets-408.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_mt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const on = (s, c) => SEATS.map(seat => ({ seat, card: (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId) })).find(x => x.card);
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);

describe('triggers with several targets (EDHREC cluster 408)', () => {
  it.each(ENGINE)('%s: Reveillark returns its controller\'s two creature cards of power 2 or less as it leaves', who => {
    const lark = card('Reveillark', who), bears = card('Grizzly Bears', who), thopter = card('Ornithopter', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [lark], [who + 'Graveyard']: [bears, thopter, giant] });
    const done = drain(applyMutations(s, [{ type: 'DESTROY_ALL', filter: { cardIds: [lark.instanceId] } }], who, { forceStackTriggers: true }));
    expect(on(done, bears)?.seat).toBe(who);
    expect(on(done, thopter)?.seat).toBe(who);
    expect(has(done, who, 'Graveyard', giant)).toBe(true);
  });

  it.each(ENGINE)('%s: Smile at Death returns two small creatures at its upkeep, a +1/+1 counter on each', who => {
    const smile = card('Smile at Death', who), bears = card('Grizzly Bears', who), thopter = card('Ornithopter', who), giant = card('Hill Giant', who);
    const s = table(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [smile], [who + 'Graveyard']: [giant, bears, thopter] });
    const done = drain(emitEvent(s, { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
    expect(on(done, bears)?.card.counters?.['+1/+1']).toBe(1);
    expect(on(done, thopter)?.card.counters?.['+1/+1']).toBe(1);
    expect(has(done, who, 'Graveyard', giant)).toBe(true);
    // Another player's graveyard is never searched.
    const foe = engineFoe(who), theirs = card('Grizzly Bears', foe);
    const none = drain(emitEvent(table(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [smile], [foe + 'Graveyard']: [theirs] }), { type: 'upkeep', controller: who }, { forceStackTriggers: true }).state);
    expect(has(none, foe, 'Graveyard', theirs)).toBe(true);
  });

  it.each(ENGINE)('%s: Marang River Regent returns two other nonland permanents, its own never among them', who => {
    const foe = engineFoe(who);
    const regent = card('Marang River Regent // Coil and Catch', who), angel = card('Serra Angel', foe), giant = card('Hill Giant', foe), island = card('Island', foe);
    const s = table(who, { [who + 'Battlefield']: [regent], [foe + 'Battlefield']: [angel, giant, island] });
    const done = drain(emitEvent(s, { type: 'etb', controller: who, subject: regent }, { forceStackTriggers: true }).state);
    expect(has(done, foe, 'Hand', angel) && has(done, foe, 'Hand', giant)).toBe(true);
    expect(on(done, island)?.seat).toBe(foe);
    expect(on(done, regent)?.seat).toBe(who);
  });
});
