// EDHREC cluster 470 — Mathemagics: "Target player draws 2ˣ cards." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mathemagics-470.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const library = (seat, n) => Array.from({ length: n }, () => card('Island', seat));

describe('Mathemagics (EDHREC cluster 470)', () => {
  it.each(ENGINE)('%s: X = 3 draws eight; X = 0 draws one', who => {
    for (const [x, drawn, mana] of [[3, 8, { U: 2, C: 6 }], [0, 1, { U: 2 }]]) {
      const spell = card('Mathemagics', who);
      const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [spell], [who + 'Library']: library(who, 12), [who + 'ManaPool']: pool(mana) };
      const done = act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: x });
      expect([done[who + 'Hand'].length, done[who + 'Library'].length]).toEqual([drawn, 12 - drawn]);
    }
  });

  it.each(ENGINE)("%s: like Stroke of Genius, its caster is the player who draws", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', spell = card('Mathemagics', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [spell], [foe + 'Library']: library(foe, 12),
      [who + 'Library']: library(who, 12), [who + 'ManaPool']: pool({ U: 2, C: 4 }) };
    const done = act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: 2 });
    expect([done[who + 'Hand'].length, done[foe + 'Hand'].length]).toEqual([4, 0]);
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Mathemagics']);
  });
});
