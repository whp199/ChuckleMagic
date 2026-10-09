// EDHREC cluster 475 — Thalia and The Gitrog Monster: "Whenever Thalia and
// The Gitrog Monster attacks, sacrifice a creature or land, then draw a
// card." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-gitrog-475.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const library = seat => Array.from({ length: 5 }, () => card('Island', seat));

describe('Thalia and The Gitrog Monster (EDHREC cluster 475)', () => {
  it.each(ENGINE)('%s: attacking, it sacrifices one of its controller\'s creatures or lands, then draws a card', who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', gitrog = card('Thalia and The Gitrog Monster', who), bears = card('Grizzly Bears', who), forest = card('Forest', who);
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers', [who + 'Battlefield']: [gitrog, bears, forest], [who + 'Library']: library(who) });
    const res = declareAttackers(s, who, [{ cardId: gitrog.instanceId, defender: foe }]);
    expect(res.refused).toEqual([]);
    expect(res.state.stack).toHaveLength(1);
    const done = drain(res.state);
    expect(done[who + 'Graveyard']).toHaveLength(1);
    expect(['Grizzly Bears', 'Forest', 'Thalia and The Gitrog Monster']).toContain(done[who + 'Graveyard'][0].name);
    expect([done[who + 'Hand'].length, done[who + 'Library'].length]).toEqual([1, 4]);
  });

  it.each(ENGINE)('%s: with nothing else, it sacrifices itself and still draws', who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', gitrog = card('Thalia and The Gitrog Monster', who);
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers', [who + 'Battlefield']: [gitrog], [who + 'Library']: library(who) });
    const done = drain(declareAttackers(s, who, [{ cardId: gitrog.instanceId, defender: foe }]).state);
    expect([done[who + 'Graveyard'].map(c => c.name), done[who + 'Hand'].length]).toEqual([['Thalia and The Gitrog Monster'], 1]);
  });

  it("the table's completion of the human's pick runs the draw after it, and no other rider", () => {
    const forest = card('Forest', 'player');
    const req = { type: 'keepSacrifice', sacrifice: 1, filter: 'creature or land', sourceCardName: 'Thalia and The Gitrog Monster',
      payload: { after: [{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }] } };
    const s = { ...fourSeatState({ activePlayer: 'player', currentPhase: 'declareAttackers' }), playerBattlefield: [forest], playerLibrary: library('player'), pendingKeepSacrifice: req };
    const done = completeTwoSeatKeepSacrifice(s, req, [forest.instanceId]);
    expect([done.playerGraveyard.map(c => c.name), done.playerHand.length]).toEqual([['Forest'], 1]);
    const smuggled = completeTwoSeatKeepSacrifice(s, { ...req, payload: { after: [{ type: 'CHANGE_LIFE', target: 'player', amount: 10 }] } }, [forest.instanceId]);
    expect(smuggled.playerLife).toBe(40);
  });
});
