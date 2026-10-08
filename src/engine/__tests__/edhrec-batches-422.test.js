// EDHREC cluster 422 — batches of tokens and of deaths: Kambal, Profiteering
// Mayor's tapped copy of each token an opponent's batch made, once each turn;
// and The Skullspore Nexus's Fungus Dinosaur, as big as the total power of the
// nontoken creatures that died together. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-batches-422.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_bt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const engineFoe = who => SEATS.filter(s => s !== who).find(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const soldiers = (seat, n) => ({ type: 'CREATE_TOKEN', controller: seat, amount: n, name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, color: 'white' });
const foesOf = who => SEATS.filter(s => s !== who);

describe('batches of tokens and deaths (EDHREC cluster 422)', () => {
  it.each(ENGINE)('%s: Kambal copies each of the two Soldiers an opponent made, tapped, once each turn, and drains for its own batch', who => {
    const foe = engineFoe(who), kambal = card('Kambal, Profiteering Mayor', who);
    const s = table(foe, { [who + 'Battlefield']: [kambal] });
    const made = drain(applyMutations(s, [soldiers(foe, 2)], foe));
    const copies = made[who + 'Battlefield'].filter(c => c.isToken && /Soldier/.test(c.typeLine));
    expect(copies.map(c => c.tapped)).toEqual([true, true]);
    // The copies are one batch of Kambal's controller's tokens: one drain.
    expect([made[who + 'Life'], ...foesOf(who).map(f => made[f + 'Life'])]).toEqual([41, 39, 39, 39]);
    // A second batch the same turn makes no copies.
    const again = drain(applyMutations(made, [soldiers(foe, 1)], foe));
    expect(again[who + 'Battlefield'].filter(c => c.isToken && /Soldier/.test(c.typeLine))).toHaveLength(2);
  });

  it.each(ENGINE)('%s: The Skullspore Nexus makes one Fungus Dinosaur as big as the total power of the nontoken creatures that died together', who => {
    const nexus = card('The Skullspore Nexus', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const token = { ...card('Grizzly Bears', who), name: 'Soldier Token', isToken: true, typeLine: 'Token Creature — Soldier', power: 4, toughness: 4 };
    const s = table(who, { [who + 'Battlefield']: [nexus, bears, giant, token] });
    const wiped = drain(applyMutations(s, [bears, giant, token].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), who));
    const dinos = wiped[who + 'Battlefield'].filter(c => c.isToken && /Fungus Dinosaur/.test(c.typeLine));
    expect(dinos.map(c => [c.power, c.toughness])).toEqual([[5, 5]]);
    // One batch trigger, and no trigger for each death.
    expect(wiped.stack).toHaveLength(0);
    // One creature dies alone: a 2/2.
    const one = drain(applyMutations(table(who, { [who + 'Battlefield']: [nexus, bears] }), [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who));
    expect(one[who + 'Battlefield'].filter(c => /Fungus Dinosaur/.test(c.typeLine)).map(c => [c.power, c.toughness])).toEqual([[2, 2]]);
  });

  it.each(ENGINE)('%s: Homicide Investigator still investigates once for two deaths (its once-each-turn trigger stays the dies event\'s)', who => {
    const investigator = card('Homicide Investigator', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [investigator, bears, giant] });
    const wiped = drain(applyMutations(s, [bears, giant].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), who));
    expect(wiped[who + 'Battlefield'].filter(c => /Clue/.test(c.typeLine))).toHaveLength(1);
  });
});
