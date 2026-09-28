// EDHREC cluster 184 — locks and restrictions: "Creatures you control can't
// attack" (Glacial Chasm), Grafdigger's Cage's two lines, Archangel of
// Tithes' tax while it is untapped, Animar's "Protection from white and from
// black", and the free-cast statics (Omniscience, Dracogenesis, Rooftop
// Storm). Every oracle string is real Scryfall text
// (fixtures/edhrec-locks-184.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-locks-184.json';
import { fourSeatState } from './deckd.fixture';
import { canCastFree } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics, castForbiddenBySource, attackTaxFor } from '../statics';
import { protectionFrom } from '../targeting';
import { canDeclareAttacker } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };

describe('attacks', () => {
  it('Glacial Chasm stops its controller\'s creatures attacking, nobody else\'s', () => {
    const mine = card('Grizzly Bears', 'player'), theirs = card('Grizzly Bears', 'ai');
    const st = computeStatics(fourSeatState({ playerBattlefield: [card('Glacial Chasm', 'player'), mine], aiBattlefield: [theirs] }));
    expect([canDeclareAttacker(mine, st).ok, canDeclareAttacker(theirs, st).ok]).toEqual([false, true]);
  });
  it('Archangel of Tithes taxes attackers only while it is untapped', () => {
    const angel = card('Archangel of Tithes', 'ai');
    expect(attackTaxFor(fourSeatState({ aiBattlefield: [angel] }), 'ai')).toBe(1);
    expect(attackTaxFor(fourSeatState({ aiBattlefield: [{ ...angel, tapped: true }] }), 'ai')).toBe(0);
  });
  it('Animar has protection from white and from black', () => {
    expect(protectionFrom(card('Animar, Soul of Elements', 'player')).sort()).toEqual(['black', 'white']);
  });
});

describe('Grafdigger\'s Cage', () => {
  it('a creature card in a graveyard or library can\'t enter the battlefield; other cards and other zones can', () => {
    const cage = card('Grafdigger\'s Cage', 'ai');
    const dead = card('Grizzly Bears', 'player'), deep = card('Diregraf Ghoul', 'player'), ring = card('Sol Ring', 'player'), held = card('Shivan Dragon', 'player');
    const s = fourSeatState({ aiBattlefield: [cage], playerGraveyard: [dead, ring], playerLibrary: [deep], playerHand: [held] });
    const done = applyMutations(s, [dead, deep, ring, held].map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' })), 'player', ctx);
    expect(done.playerBattlefield.map(c => c.name).sort()).toEqual(['Shivan Dragon', 'Sol Ring']);
    expect(done.playerGraveyard.map(c => c.name)).toContain('Grizzly Bears');
    expect(done.logHistory.join('\n')).toMatch(/can't enter the battlefield from a graveyard \("Grafdigger's Cage"\)/);
  });
  it('no player casts spells from a graveyard or a library', () => {
    const cage = card('Grafdigger\'s Cage', 'ai');
    const rites = card('Unburial Rites', 'ai');
    const s = fourSeatState({ aiBattlefield: [cage], aiGraveyard: [rites] });
    expect(castForbiddenBySource(s, 'ai', rites, 'graveyard')).toEqual(expect.objectContaining({ why: 'zone', name: 'Grafdigger\'s Cage' }));
    expect(castForbiddenBySource(s, 'player', card('Lightning Bolt', 'player'), 'library')).toBeTruthy();
    expect(castForbiddenBySource(s, 'player', card('Lightning Bolt', 'player'), 'hand')).toBeFalsy();
  });
});

describe('free casts', () => {
  it('Omniscience: spells from its controller\'s hand are free, an X spell is not taken free', () => {
    const bolt = card('Lightning Bolt', 'player'), fireball = card('Fireball', 'player'), theirs = card('Lightning Bolt', 'ai');
    const s = fourSeatState({ playerBattlefield: [card('Omniscience', 'player')], playerHand: [bolt, fireball], aiHand: [theirs] });
    expect([canCastFree(bolt, s, 'player'), canCastFree(fireball, s, 'player'), canCastFree(theirs, s, 'ai')]).toEqual([true, false, false]);
  });
  it('Dracogenesis frees Dragons; Rooftop Storm frees Zombie creature spells', () => {
    const dragon = card('Shivan Dragon', 'player'), ghoul = card('Diregraf Ghoul', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Dracogenesis', 'player'), card('Rooftop Storm', 'player')], playerHand: [dragon, ghoul, bears] });
    expect([canCastFree(dragon, s, 'player'), canCastFree(ghoul, s, 'player'), canCastFree(bears, s, 'player')]).toEqual([true, true, false]);
  });
});
