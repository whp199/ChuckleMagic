// EDHREC cluster 472 — an opponent's creature exiled instead of dying, and a
// token for it. Kalitas, Traitor of Ghet: "If a nontoken creature an opponent
// controls would die, instead exile that card and create a 2/2 black Zombie
// creature token." Nemata, Primeval Warden: "If a creature an opponent
// controls would die, exile it instead. When you do, create a 1/1 green
// Saproling creature token." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-kalitas-472.json';
import { fourSeatState, SEATS, perm } from './deckd.fixture';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_kg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => cards.map(c => c.name);
const tokensOf = (s, who, subtype) => (s[who + 'Battlefield'] || []).filter(c => c.isToken && new RegExp(subtype).test(c.typeLine || c.name || ''));
const wipe = (s, side, by) => applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side } }], by);

describe('Exiled instead of dying, with a token (EDHREC cluster 472)', () => {
  it.each(ENGINE)("%s: with Kalitas, an opponent's dying Grizzly Bears is exiled and Kalitas's controller gets a 2/2 Zombie; a token dies as usual", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', kalitas = card('Kalitas, Traitor of Ghet', who), bears = card('Grizzly Bears', foe);
    const token = perm(foe, 'tok', 'Soldier', 'Token Creature — Soldier', { isToken: true, power: '1', toughness: '1' });
    const s = wipe(fourSeatState({ [who + 'Battlefield']: [kalitas], [foe + 'Battlefield']: [bears, token] }), foe, who);
    expect(names(s[foe + 'Exile'])).toEqual(['Grizzly Bears']);
    expect(s[foe + 'Graveyard']).toEqual([]);
    expect(tokensOf(s, who, 'Zombie').map(c => [c.power, c.toughness].map(Number))).toEqual([[2, 2]]);
  });

  it.each(ENGINE)("%s: Kalitas's own creatures die as usual", who => {
    const kalitas = card('Kalitas, Traitor of Ghet', who), bears = card('Grizzly Bears', who);
    const s = applyMutations(fourSeatState({ [who + 'Battlefield']: [kalitas, bears] }), [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], who);
    expect(names(s[who + 'Graveyard'])).toEqual(['Grizzly Bears']);
    expect(tokensOf(s, who, 'Zombie')).toEqual([]);
  });

  it.each(ENGINE)("%s: with Nemata, an opponent's dying creature, a token too, is exiled, and Nemata's controller gets a 1/1 Saproling for each", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', nemata = card('Nemata, Primeval Warden', who), bears = card('Grizzly Bears', foe);
    const token = perm(foe, 'tok', 'Soldier', 'Token Creature — Soldier', { isToken: true, power: '1', toughness: '1' });
    const s = wipe(fourSeatState({ [who + 'Battlefield']: [nemata], [foe + 'Battlefield']: [bears, token] }), foe, who);
    expect(names(s[foe + 'Exile'])).toContain('Grizzly Bears');
    expect(tokensOf(s, who, 'Saproling').map(c => [c.power, c.toughness].map(Number))).toEqual([[1, 1], [1, 1]]);
  });
});
