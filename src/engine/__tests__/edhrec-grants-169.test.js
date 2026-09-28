// EDHREC cluster 169 — grants gated on the target ("with a +1/+1 counter on
// it", "with flying", "with power or toughness 1 or less", "can't be
// blocked"), every creature's grant ("All creatures have haste"), keywords a
// static takes away (Colossus Hammer's "loses flying", Archetype of
// Imagination), and a player's static hexproof (Crystal Barricade, Shalai).
// Every oracle string is real Scryfall text (fixtures/edhrec-grants-169.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grants-169.json';
import { fourSeatState } from './deckd.fixture';
import { computeStatics, ownsStaticGrant } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { legalPlayerTargets, isPlayerHexproof } from '../playerProtection';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const has = (state, c, kw) => hasKeywordWithStatics(c, kw, computeStatics(state));

describe('target-gated grants', () => {
  it('Duskshell Crawler and Abzan Falconer: only a creature with a +1/+1 counter', () => {
    const crawler = card('Duskshell Crawler', 'player'), falconer = card('Abzan Falconer', 'player');
    const grown = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), plain = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [crawler, falconer, grown, plain] });
    expect([has(s, grown, 'trample'), has(s, grown, 'flying')]).toEqual([true, true]);
    expect([has(s, plain, 'trample'), has(s, plain, 'flying')]).toEqual([false, false]);
  });
  it('Herald of Secret Streams and Tetsuko Umezawa: can\'t be blocked, by counters and by small stats', () => {
    const herald = card('Herald of Secret Streams', 'player'), tetsuko = card('Tetsuko Umezawa, Fugitive', 'player');
    const grown = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', 'player');
    const elves = card('Llanowar Elves', 'player'), wall = card('Wall of Omens', 'player');
    const s = fourSeatState({ playerBattlefield: [herald, tetsuko, grown, bears, elves, wall] });
    expect(has(s, grown, 'unblockable')).toBe(true);
    expect(has(s, bears, 'unblockable')).toBe(false);
    expect(has(s, elves, 'unblockable')).toBe(true);
    expect(has(s, wall, 'unblockable')).toBe(true);
  });
  it('Sephara: other creatures with flying are indestructible', () => {
    const sephara = card('Sephara, Sky\'s Blade', 'player'), angel = card('Serra Angel', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [sephara, angel, bears] });
    expect([has(s, angel, 'indestructible'), has(s, bears, 'indestructible'), has(s, sephara, 'indestructible')]).toEqual([true, false, false]);
  });
  it('Concordant Crossroads: every player\'s creatures have haste', () => {
    const theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [card('Concordant Crossroads', 'player')], aiBattlefield: [theirs] });
    expect(has(s, theirs, 'haste')).toBe(true);
  });
});

describe('keywords taken away', () => {
  it('Colossus Hammer: +10/+10 and loses flying', () => {
    const angel = card('Serra Angel', 'player');
    const s = fourSeatState({ playerBattlefield: [angel, card('Colossus Hammer', 'player', { attachedTo: angel.instanceId })] });
    expect(has(s, angel, 'flying')).toBe(false);
    expect(has(s, angel, 'vigilance')).toBe(true);
  });
  it('Archetype of Imagination: its controller\'s creatures fly, every opponent\'s lose flying', () => {
    const mine = card('Grizzly Bears', 'player'), theirs = card('Serra Angel', 'ai');
    const s = fourSeatState({ playerBattlefield: [card('Archetype of Imagination', 'player'), mine], aiBattlefield: [theirs] });
    expect(has(s, mine, 'flying')).toBe(true);
    expect(has(s, theirs, 'flying')).toBe(false);
  });
});

describe('a player\'s hexproof', () => {
  it('Crystal Barricade: its controller can\'t be targeted by an opponent', () => {
    const s = fourSeatState({ playerBattlefield: [card('Crystal Barricade', 'player')] });
    expect(isPlayerHexproof(s, 'player')).toBe(true);
    expect(legalPlayerTargets(s, 'ai')).not.toContain('player');
    expect(legalPlayerTargets(s, 'player')).toContain('player');
  });
  it('Shalai: the player, planeswalkers and other creatures', () => {
    const shalai = card('Shalai, Voice of Plenty', 'player'), bears = card('Grizzly Bears', 'player'), jace = card('Jace Beleren', 'player');
    const s = fourSeatState({ playerBattlefield: [shalai, bears, jace] });
    expect(isPlayerHexproof(s, 'player')).toBe(true);
    expect([has(s, bears, 'hexproof'), has(s, jace, 'hexproof'), has(s, shalai, 'hexproof')]).toEqual([true, true, false]);
    expect(ownsStaticGrant({ ...shalai, rulesText: 'You, planeswalkers you control, and other creatures you control have hexproof.' })).toBe(true);
  });
});
