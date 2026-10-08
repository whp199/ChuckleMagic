// EDHREC cluster 409 — the batch forms of entering and leaving: one trigger
// however many permanents entered or left together. Ingenious Artillerist's
// "that much" is the artifacts that entered; Celes, Rune Knight's counters
// need one of the creatures to have come from a graveyard; Dour Port-Mage and
// Aang, Airbending Master hear creatures leave without dying, never a death.
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-batches-409.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_bt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const library = (who, n = 5) => Array.from({ length: n }, () => card('Grizzly Bears', who));
const run = (s, who, mutations) => applyMutations(s, mutations, who, { forceStackTriggers: true });
const treasures = (who, amount) => ({ type: 'CREATE_TOKEN', controller: who, amount, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure',
  rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.' });
const triggersOf = (s, name) => s.stack.filter(i => (i.card?.originalCard?.name || i.card?.name) === name).length;

describe('batches entering and leaving (EDHREC cluster 409)', () => {
  it.each(ENGINE)('%s: Ingenious Artillerist deals as much damage as the artifacts that entered together, once', who => {
    const artillerist = card('Ingenious Artillerist', who);
    const stacked = run(table(who, { [who + 'Battlefield']: [artillerist] }), who, [treasures(who, 3)]);
    expect(triggersOf(stacked, 'Ingenious Artillerist')).toBe(1);
    const done = drain(stacked);
    for (const foe of foesOf(who)) expect(done[foe + 'Life']).toBe(37);
    expect(done[who + 'Life']).toBe(40);
    // A single artifact from the hand is a batch of one; a creature is not an artifact.
    const ring = card('Sol Ring', who), bears = card('Grizzly Bears', who);
    const one = drain(run(table(who, { [who + 'Battlefield']: [artillerist], [who + 'Hand']: [ring, bears] }), who,
      [{ type: 'MOVE_CARD', cardId: ring.instanceId, to: 'battlefield' }, { type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }]));
    for (const foe of foesOf(who)) expect(one[foe + 'Life']).toBe(39);
  });

  it.each(ENGINE)('%s: an opponent\'s artifacts are not Ingenious Artillerist\'s', who => {
    const foe = foesOf(who).find(s => s !== 'player');
    const done = drain(run(table(who, { [who + 'Battlefield']: [card('Ingenious Artillerist', who)] }), foe, [treasures(foe, 2)]));
    for (const seat of foesOf(who)) expect(done[seat + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: Celes, Rune Knight counters each creature when one entered from a graveyard, not from a hand', who => {
    const celes = card('Celes, Rune Knight', who), fromYard = card('Grizzly Bears', who), fromHand = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [celes], [who + 'Graveyard']: [fromYard], [who + 'Hand']: [fromHand] });
    const handOnly = drain(run(s, who, [{ type: 'MOVE_CARD', cardId: fromHand.instanceId, to: 'battlefield' }]));
    expect(handOnly[who + 'Battlefield'].every(c => !(c.counters?.['+1/+1'] > 0))).toBe(true);
    const done = drain(run(s, who, [{ type: 'MOVE_CARD', cardId: fromYard.instanceId, to: 'battlefield' }]));
    for (const c of done[who + 'Battlefield'].filter(c => /Creature/.test(c.typeLine))) expect(c.counters?.['+1/+1']).toBe(1);
  });

  it.each(ENGINE)('%s: Dour Port-Mage draws once for two creatures returned together, never for a death', who => {
    const mage = card('Dour Port-Mage', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), angel = card('Serra Angel', who);
    const s = table(who, { [who + 'Battlefield']: [mage, bears, giant, angel], [who + 'Library']: library(who) });
    const stacked = run(s, who, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' }, { type: 'MOVE_CARD', cardId: giant.instanceId, to: 'hand' }]);
    expect(triggersOf(stacked, 'Dour Port-Mage')).toBe(1);
    const done = drain(stacked);
    expect(done[who + 'Hand']).toHaveLength(3);
    const died = drain(run(s, who, [{ type: 'DESTROY_ALL', filter: { cardIds: [angel.instanceId] } }]));
    expect(died[who + 'Hand']).toHaveLength(0);
    // Its own departure is not "other".
    const self = drain(run(s, who, [{ type: 'MOVE_CARD', cardId: mage.instanceId, to: 'hand' }]));
    expect(self[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Aang, Airbending Master gets an experience counter when a creature is exiled', who => {
    const aang = card('Aang, Airbending Master', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [aang, bears, giant] });
    const done = drain(run(s, who, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: giant.instanceId, to: 'exile' }]));
    expect(playerCountersOf(done, who).experience).toBe(1);
  });

  it.each(ENGINE)('%s: Welcoming Vampire keeps its once-each-turn entry draw', who => {
    const vampire = card('Welcoming Vampire', who), bears = card('Grizzly Bears', who), thopter = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [vampire], [who + 'Hand']: [bears, thopter], [who + 'Library']: library(who) });
    const done = drain(run(s, who, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }, { type: 'MOVE_CARD', cardId: thopter.instanceId, to: 'battlefield' }]));
    expect(done[who + 'Hand']).toHaveLength(1);
  });
});
