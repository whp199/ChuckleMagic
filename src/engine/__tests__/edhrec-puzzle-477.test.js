// EDHREC cluster 477 — Teferi's Puzzle Box: "At the beginning of each
// player's draw step, that player puts the cards in their hand on the bottom
// of their library in any order, then draws that many cards." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-puzzle-477.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const drawStep = (s, seat) => drain(emitEvent({ ...s, activePlayer: seat, currentPhase: 'draw' }, { type: 'drawStep', controller: seat }, { forceStackTriggers: true }).state);

describe("Teferi's Puzzle Box (EDHREC cluster 477)", () => {
  it.each(ENGINE)("%s: on an opponent's draw step, that player's hand goes to the bottom of their library and they draw as many, never named", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', box = card("Teferi's Puzzle Box", who);
    const hand = [card('Grizzly Bears', foe), card('Lightning Bolt', foe), card('Plains', foe)];
    const library = Array.from({ length: 5 }, () => card('Island', foe));
    const s = { ...fourSeatState({}), [who + 'Battlefield']: [box], [foe + 'Hand']: hand, [foe + 'Library']: library };
    const done = drawStep(s, foe);
    expect(done[foe + 'Hand'].map(c => c.name)).toEqual(['Island', 'Island', 'Island']);
    expect(done[foe + 'Library'].slice(-3).map(c => c.name)).toEqual(['Grizzly Bears', 'Lightning Bolt', 'Plains']);
    expect(done.logHistory.some(l => /Grizzly Bears|Lightning Bolt/.test(l))).toBe(false);
  });

  it.each(ENGINE)('%s: its own draw step too; an empty hand draws nothing', who => {
    const box = card("Teferi's Puzzle Box", who);
    const s = { ...fourSeatState({}), [who + 'Battlefield']: [box], [who + 'Hand']: [], [who + 'Library']: Array.from({ length: 3 }, () => card('Island', who)) };
    const done = drawStep(s, who);
    expect([done[who + 'Hand'].length, done[who + 'Library'].length]).toEqual([0, 3]);
  });
});
