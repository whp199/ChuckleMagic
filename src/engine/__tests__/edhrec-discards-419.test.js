// EDHREC cluster 419 — what a discarded card was: Grab the Prize's damage
// when its additional cost discarded a nonland card, and Reckless Handling's
// when the card it discarded at random was an artifact. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discards-419.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const lost = (s, who) => foesOf(who).reduce((n, seat) => n + 40 - s[seat + 'Life'], 0);

describe('what a discarded card was (EDHREC cluster 419)', () => {
  it.each(ENGINE)('%s: Grab the Prize deals 2 damage to each opponent when it discarded a nonland card, none for a land', who => {
    const grab = card('Grab the Prize', who);
    const cast = (other) => act(table(who, { [who + 'Hand']: [grab, other], [who + 'Library']: of('Island', who, 4), [who + 'ManaPool']: pool({ R: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: grab.instanceId });
    const bears = cast(card('Grizzly Bears', who));
    expect([lost(bears, who), bears[who + 'Hand'].length]).toEqual([6, 2]);
    const island = cast(card('Mountain', who));
    expect([lost(island, who), island[who + 'Hand'].length]).toEqual([0, 2]);
  });

  it.each(ENGINE)('%s: Reckless Handling fetches Sol Ring, discards it at random, and deals 2 damage to each opponent', who => {
    const reckless = card('Reckless Handling', who);
    const s = table(who, { [who + 'Hand']: [reckless], [who + 'Library']: [card('Sol Ring', who), ...of('Island', who, 3)], [who + 'ManaPool']: pool({ R: 1, C: 1 }) });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: reckless.instanceId });
    expect(done[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Reckless Handling', 'Sol Ring']);
    expect(lost(done, who)).toBe(6);
    // No artifact to find, a land in hand: the land is discarded, no damage.
    const none = act(table(who, { [who + 'Hand']: [reckless, card('Mountain', who)], [who + 'Library']: of('Island', who, 3), [who + 'ManaPool']: pool({ R: 1, C: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: reckless.instanceId });
    expect(none[who + 'Graveyard'].some(c => c.name === 'Mountain')).toBe(true);
    expect(lost(none, who)).toBe(0);
  });
});
