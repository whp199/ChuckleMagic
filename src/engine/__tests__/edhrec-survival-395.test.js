// EDHREC cluster 395 — survival and main-phase triggers: "At the beginning of
// your second main phase, if this creature is tapped, …" (Kona, Rescue
// Beastie by name; Reluctant Role Model's counter of choice; Cautious
// Survivor, Savior of the Small, Shrewd Storyteller, Veteran Survivor;
// Acrobatic Cheerleader's "This ability triggers only once."), a second-main
// trigger gated on a Zombie's combat damage this turn (Lost Monarch of
// Ifnir), and a first-main discard whose draw needs a discard (Shadow of the
// Goblin). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-survival-395.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_sv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const fire = (s, type, who) => drain(emitEvent(s, { type, controller: who }, { forceStackTriggers: true }).state);
const second = (s, who) => fire(s, 'secondMain', who);
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const counters = (s, c) => normalizeCounters(live(s, c) || {});
const library = (owner, n) => Array.from({ length: n }, () => card('Island', owner));

describe('survival and main-phase triggers (EDHREC cluster 395)', () => {
  it.each(ENGINE)('%s: Kona, tapped, puts a permanent card from its controller\'s hand; untapped, nothing', who => {
    const giant = card('Hill Giant', who);
    const tapped = second(board(who, { [who + 'Battlefield']: [card('Kona, Rescue Beastie', who, { tapped: true })], [who + 'Hand']: [giant] }), who);
    expect(live(tapped, giant)).toBeTruthy();
    const untapped = second(board(who, { [who + 'Battlefield']: [card('Kona, Rescue Beastie', who)], [who + 'Hand']: [giant] }), who);
    expect(live(untapped, giant)).toBeUndefined();
    expect(untapped.stack).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Reluctant Role Model, tapped, gets a flying, lifelink or +1/+1 counter', who => {
    const model = card('Reluctant Role Model', who, { tapped: true });
    const done = second(board(who, { [who + 'Battlefield']: [model] }), who);
    const got = ['flying', 'lifelink', '+1/+1'].filter(k => (counters(done, model)[k] || 0) === 1);
    expect(got).toHaveLength(1);
    const idle = second(board(who, { [who + 'Battlefield']: [card('Reluctant Role Model', who)] }), who);
    expect(Object.values(normalizeCounters(idle[who + 'Battlefield'][0])).filter(Boolean)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Cautious Survivor and Shrewd Storyteller, tapped, gain 2 life and put a +1/+1 counter', who => {
    const bears = card('Grizzly Bears', who);
    const done = second(board(who, { [who + 'Battlefield']: [card('Cautious Survivor', who, { tapped: true }), card('Shrewd Storyteller', who, { tapped: true }), bears] }), who);
    expect(done[who + 'Life']).toBe(42);
    const all = done[who + 'Battlefield'].reduce((n, c) => n + (normalizeCounters(c)['+1/+1'] || 0), 0);
    expect(all).toBe(1);
  });

  it.each(ENGINE)('%s: Savior of the Small, tapped, returns a creature card of mana value 3 or less; Veteran Survivor exiles a graveyard card', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who), crawler = card('Gravecrawler', foe);
    const saved = second(board(who, { [who + 'Battlefield']: [card('Savior of the Small', who, { tapped: true })], [who + 'Graveyard']: [bears] }), who);
    expect(saved[who + 'Hand'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    const exiled = second(board(who, { [who + 'Battlefield']: [card('Veteran Survivor', who, { tapped: true })], [foe + 'Graveyard']: [crawler] }), who);
    expect(exiled[foe + 'Exile'].some(c => c.instanceId === crawler.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s: Acrobatic Cheerleader gets its flying counter only once', who => {
    const cheer = card('Acrobatic Cheerleader', who, { tapped: true });
    const once = second(board(who, { [who + 'Battlefield']: [cheer] }), who);
    expect(counters(once, cheer).flying).toBe(1);
    const nextTurn = { ...once, turnNumber: (once.turnNumber || 1) + 4, [who + 'Battlefield']: once[who + 'Battlefield'].map(c => ({ ...c, tapped: true })) };
    const twice = second(nextTurn, who);
    expect(counters(twice, cheer).flying).toBe(1);
  });

  it.each(ENGINE)("%s: Lost Monarch of Ifnir mills three and returns a creature card when a Zombie dealt combat damage this turn", who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who);
    const base = { [who + 'Battlefield']: [card('Lost Monarch of Ifnir', who)], [who + 'Graveyard']: [bears], [who + 'Library']: library(who, 5) };
    const hit = [{ sourceId: 'z1', enteredAt: 1, defender: foe, amount: 3, controller: who, types: ['Zombie', 'Noble'] }];
    const done = second(board(who, { ...base, combatPlayerDamageThisTurn: hit }), who);
    expect(done[who + 'Library']).toHaveLength(2);
    expect(done[who + 'Hand'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    const quiet = second(board(who, { ...base, combatPlayerDamageThisTurn: [{ ...hit[0], types: ['Bear'] }] }), who);
    expect(quiet[who + 'Library']).toHaveLength(5);
  });

  it.each(ENGINE)('%s: Shadow of the Goblin discards then draws at the first main phase, and draws nothing from an empty hand', who => {
    const shadow = card('Shadow of the Goblin', who);
    const island = card('Island', who);
    const done = fire(board(who, { currentPhase: 'main1', [who + 'Battlefield']: [shadow], [who + 'Hand']: [island], [who + 'Library']: library(who, 3) }), 'firstMain', who);
    expect(done[who + 'Graveyard'].some(c => c.instanceId === island.instanceId)).toBe(true);
    expect(done[who + 'Hand']).toHaveLength(1);
    const empty = fire(board(who, { currentPhase: 'main1', [who + 'Battlefield']: [shadow], [who + 'Hand']: [], [who + 'Library']: library(who, 3) }), 'firstMain', who);
    expect(empty[who + 'Hand']).toHaveLength(0);
    expect(empty[who + 'Library']).toHaveLength(3);
  });
});
