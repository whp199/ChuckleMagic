// EDHREC cluster 426 — the turn's ledgers per seat: Smuggler's Share draws a
// card for each opponent who drew two or more cards this turn, then makes a
// Treasure for each opponent who had two or more lands enter under their
// control this turn. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ledgers-426.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_lg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const table = (who, active, over = {}) => ({ ...fourSeatState({ activePlayer: active, priorityPlayer: active, currentPhase: 'end' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', of('Plains', s, 6)])), ...over });
const endStep = (s, active) => drain(emitEvent(s, { type: 'endStep', controller: active }, { forceStackTriggers: true }).state);
const treasures = (s, who) => (s[who + 'Battlefield'] || []).filter(c => c.isToken && /Treasure/.test(c.typeLine || '')).length;

describe("the turn's ledgers (EDHREC cluster 426)", () => {
  it.each(ENGINE)("%s: Smuggler's Share draws a card for the opponent who drew two and makes a Treasure for the one with two land entries", who => {
    const [drew, landed, quiet] = SEATS.filter(s => s !== who);
    const s = table(who, drew, { [who + 'Battlefield']: [card("Smuggler's Share", who)],
      drawsThisTurn: { [drew]: 2, [landed]: 1, [quiet]: 1 }, landsEnteredThisTurn: { [landed]: 2, [drew]: 1 } });
    const done = endStep(s, drew);
    expect([done[who + 'Hand'].length, treasures(done, who)]).toEqual([1, 1]);
    // Nobody past either number: nothing.
    const none = endStep(table(who, drew, { [who + 'Battlefield']: [card("Smuggler's Share", who)], drawsThisTurn: { [drew]: 1 }, landsEnteredThisTurn: { [landed]: 1 } }), drew);
    expect([none[who + 'Hand'].length, treasures(none, who)]).toEqual([0, 0]);
  });

  it.each(ENGINE)('%s: each land that enters counts for its controller this turn, a search\'s batch included', who => {
    const [foe] = SEATS.filter(s => s !== who);
    const forest = card('Forest', foe), island = card('Island', foe), bears = card('Grizzly Bears', foe);
    const s = table(who, foe, { [foe + 'Hand']: [forest, island, bears] });
    const played = applyMutations(s, [forest, island, bears].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' })), foe);
    expect([played.landsEnteredThisTurn?.[foe], played.landsEnteredThisTurn?.[who] ?? 0]).toEqual([2, 0]);
    // Smuggler's Share at that end step: the Treasure for those two lands.
    const share = applyMutations(played, [], foe);
    const done = endStep({ ...share, [who + 'Battlefield']: [card("Smuggler's Share", who)] }, foe);
    expect(treasures(done, who)).toBe(1);
  });
});
