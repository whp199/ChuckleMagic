// EDHREC cluster 442 — Viridian Revel: "Whenever an artifact is put into an
// opponent's graveyard from the battlefield, you may draw a card." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-revel-442.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_vr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const library = seat => Array.from({ length: 5 }, () => card('Plains', seat));
const destroy = (s, id, by) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', destroy: true }], by, { forceStackTriggers: true }));

describe('Viridian Revel (EDHREC cluster 442)', () => {
  it.each(ENGINE)('%s: an opponent\'s artifact put into their graveyard draws a card; its own artifact and an opponent\'s creature do not', who => {
    const foe = foeOf(who), ring = card('Sol Ring', foe), mine = card('Sol Ring', who), bears = card('Grizzly Bears', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
      [who + 'Battlefield']: [card('Viridian Revel', who), mine], [foe + 'Battlefield']: [ring, bears], [who + 'Library']: library(who), [who + 'Hand']: [] };
    const drew = destroy(s, ring.instanceId, who);
    expect([drew[who + 'Hand'].length, drew[foe + 'Graveyard'].map(c => c.name)]).toEqual([1, ['Sol Ring']]);
    const own = destroy(drew, mine.instanceId, who);
    expect(own[who + 'Hand'].length).toBe(1);
    const creature = destroy(own, bears.instanceId, who);
    expect(creature[who + 'Hand'].length).toBe(1);
  });
});
