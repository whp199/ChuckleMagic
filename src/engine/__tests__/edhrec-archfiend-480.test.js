// EDHREC cluster 480 — Shadowgrange Archfiend: "When this creature enters,
// each opponent sacrifices a creature with the greatest power among creatures
// they control. You gain life equal to the greatest power among creatures
// sacrificed this way." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-archfiend-480.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sa_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');

describe('Shadowgrange Archfiend (EDHREC cluster 480)', () => {
  it.each(ENGINE)('%s: each opponent sacrifices its greatest-power creature, and its controller gains the greatest of them', who => {
    const [a, b, c] = SEATS.filter(x => x !== who), fiend = card('Shadowgrange Archfiend', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [fiend],
      [a + 'Battlefield']: [card('Hill Giant', a), card('Grizzly Bears', a)], [b + 'Battlefield']: [card('Craw Wurm', b)], [c + 'Battlefield']: [] };
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: fiend.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    expect([done[a + 'Graveyard'].map(x => x.name), done[b + 'Graveyard'].map(x => x.name), done[a + 'Battlefield'].map(x => x.name)])
      .toEqual([['Hill Giant'], ['Craw Wurm'], ['Grizzly Bears']]);
    expect(done[who + 'Life']).toBe(46);
  });

  it("the table's completion of the human's pick gives the Archfiend's controller the life", () => {
    const giant = card('Hill Giant', 'player');
    const req = { type: 'keepSacrifice', sacrifice: 1, filter: 'creature', greatest: 'power', sourceCardName: 'Shadowgrange Archfiend', gainGreatestPower: true, gainController: 'ai' };
    const s = { ...fourSeatState({ activePlayer: 'ai', currentPhase: 'main1' }), playerBattlefield: [giant, card('Grizzly Bears', 'player')], pendingKeepSacrifice: req };
    const done = completeTwoSeatKeepSacrifice(s, req, [giant.instanceId]);
    expect([done.playerGraveyard.map(x => x.name), done.aiLife]).toEqual([['Hill Giant'], 43]);
  });
});
