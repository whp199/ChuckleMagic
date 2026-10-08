// EDHREC cluster 403 — deaths at a price: a creature its controller owns
// returns to their hand unless a target opponent pays 3 life (Athreos, God
// of Passage); a creature returns with a finality counter for 3 life, and an
// opponent's creature is taken with one unless its controller pays 3 life
// (Meathook Massacre II); a creature put into its owner's graveyard returns
// for {4} with the Equipment attached (Nim Deathmantle); and a card that
// returns itself from its graveyard for {B} when another creature is put
// there (Nether Traitor). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-death-prices-403.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_dp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const token = owner => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', isToken: true, instanceId: `${owner}_tok_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const engineFoe = who => foesOf(who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const destroy = (s, who, ...victims) => drain(applyMutations(s, [{ type: 'DESTROY_ALL', filter: { cardIds: victims.map(v => v.instanceId) } }], who, { forceStackTriggers: true }));
const on = (s, c) => SEATS.map(seat => ({ seat, card: (s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId) })).find(x => x.card);
const has = (s, seat, zone, c) => (s[seat + zone] || []).some(x => x.instanceId === c.instanceId);
const lifeOf = (s, seats) => seats.reduce((n, seat) => n + s[seat + 'Life'], 0);

describe('deaths at a price (EDHREC cluster 403)', () => {
  it.each(ENGINE)("%s: Athreos returns its controller's creature unless the target opponent pays 3 life", who => {
    const athreos = card('Athreos, God of Passage', who), giant = card('Hill Giant', who);
    const paid = destroy(table(who, { [who + 'Battlefield']: [athreos, giant] }), who, giant);
    expect(has(paid, who, 'Graveyard', giant)).toBe(true);
    expect(lifeOf(paid, foesOf(who))).toBe(117);
    const low = Object.fromEntries(foesOf(who).map(f => [f + 'Life', 12]));
    const back = destroy(table(who, { [who + 'Battlefield']: [athreos, giant], ...low }), who, giant);
    expect(has(back, who, 'Hand', giant)).toBe(true);
    expect(lifeOf(back, foesOf(who))).toBe(36);
  });

  it.each(ENGINE)("%s: Athreos watches only creatures its controller owns", who => {
    const foe = engineFoe(who);
    const athreos = card('Athreos, God of Passage', who), theirs = card('Hill Giant', foe);
    const done = destroy(table(who, { [who + 'Battlefield']: [athreos], [foe + 'Battlefield']: [theirs] }), who, theirs);
    expect(has(done, foe, 'Graveyard', theirs)).toBe(true);
    expect(lifeOf(done, foesOf(who))).toBe(120);
  });

  it.each(ENGINE)("%s: Meathook Massacre II returns its controller's creature with a finality counter for 3 life", who => {
    const meathook = card('Meathook Massacre II', who), giant = card('Hill Giant', who);
    const done = destroy(table(who, { [who + 'Battlefield']: [meathook, giant] }), who, giant);
    expect(on(done, giant)?.seat).toBe(who);
    expect(on(done, giant).card.counters?.finality).toBe(1);
    expect(done[who + 'Life']).toBe(37);
  });

  it.each(ENGINE)("%s: Meathook Massacre II takes an opponent's creature unless they pay 3 life", who => {
    const foe = engineFoe(who);
    const meathook = card('Meathook Massacre II', who), angel = card('Serra Angel', foe);
    const paid = destroy(table(who, { [who + 'Battlefield']: [meathook], [foe + 'Battlefield']: [angel] }), who, angel);
    expect(has(paid, foe, 'Graveyard', angel)).toBe(true);
    expect(paid[foe + 'Life']).toBe(37);
    const taken = destroy(table(who, { [who + 'Battlefield']: [meathook], [foe + 'Battlefield']: [angel], [foe + 'Life']: 12 }), who, angel);
    expect(on(taken, angel)?.seat).toBe(who);
    expect(on(taken, angel).card.counters?.finality).toBe(1);
    expect(taken[foe + 'Life']).toBe(12);
  });

  it.each(ENGINE)('%s: Nim Deathmantle returns a nontoken creature its controller owns for {4}, attached', who => {
    const foe = engineFoe(who);
    const mantle = card('Nim Deathmantle', who), giant = card('Hill Giant', who);
    const done = destroy(table(who, { [who + 'Battlefield']: [mantle, giant], [who + 'ManaPool']: pool({ C: 4 }) }), who, giant);
    expect(on(done, giant)?.seat).toBe(who);
    expect(on(done, mantle).card.attachedTo).toBe(giant.instanceId);
    // A token, or an opponent's creature, wakes nothing.
    const soldier = token(who), theirs = card('Grizzly Bears', foe);
    const none = destroy(table(who, { [who + 'Battlefield']: [mantle, soldier], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ C: 4 }) }), who, soldier, theirs);
    expect(none[who + 'ManaPool'].C).toBe(4);
    expect(has(none, foe, 'Graveyard', theirs)).toBe(true);
  });

  it.each(ENGINE)('%s: Nether Traitor returns from its graveyard for {B} when another creature is put there', who => {
    const traitor = card('Nether Traitor', who), bears = card('Grizzly Bears', who);
    const done = destroy(table(who, { [who + 'Battlefield']: [bears], [who + 'Graveyard']: [traitor], [who + 'ManaPool']: pool({ B: 1 }) }), who, bears);
    expect(on(done, traitor)?.seat).toBe(who);
    expect(has(done, who, 'Graveyard', bears)).toBe(true);
  });
});
