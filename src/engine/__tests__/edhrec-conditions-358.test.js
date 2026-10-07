import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-conditions-358.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { computeStatics, effectiveStats, staticClauseServed } from '../statics';
import { readStaticCondition, splitSelfAndOthers } from '../staticConditions';
import { wardCosts } from '../targeting';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cond_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const has = (s, c, ...kws) => { const map = computeStatics(s); return kws.every(k => hasKeywordWithStatics(c, k, map)); };
const pt = (s, c) => { const { power, toughness } = effectiveStats(s, c); return [power, toughness]; };

describe('the reads (EDHREC cluster 358)', () => {
  it('reads the conditions and the self-and-others sentences', () => {
    expect(readStaticCondition('this creature has four or more +1/+1 counters on it')).toEqual({ kind: 'selfCounters', counterType: '+1/+1', min: 4 });
    expect(readStaticCondition("you've lost life this turn")).toEqual({ kind: 'lostLifeThisTurn' });
    expect(readStaticCondition('your life total is greater than your starting life total')).toEqual({ kind: 'lifeOverStarting', n: 1 });
    expect(readStaticCondition('your life total is at least 10 greater than your starting life total')).toEqual({ kind: 'lifeOverStarting', n: 10 });
    expect(readStaticCondition('you control four or more creature tokens')).toEqual({ kind: 'creatureTokensAtLeast', min: 4 });
    expect(readStaticCondition('you have six or more unspent mana')).toEqual({ kind: 'unspentManaAtLeast', n: 6 });
    expect(splitSelfAndOthers('this creature gets +2/+2 and creatures you control have vigilance')).toEqual(['this creature gets +2/+2', 'creatures you control have vigilance']);
    expect(splitSelfAndOthers('Dion and other Knights you control have flying')).toEqual(['Dion has flying', 'other Knights you control have flying']);
    for (const [name, line] of [['Voice of the Blessed', 1], ['Voice of the Blessed', 2], ['Essence Channeler', 0], ['Elenda, Saint of Dusk', 1], ['Angelic Field Marshal', 1],
      ["Dion, Bahamut's Dominant // Bahamut, Warden of Light", 0], ['Yuna, Hope of Spira', 0], ['Toby, Beastie Befriender', 1], ['Ozai, the Phoenix King', 2]]) {
      const c = card(name, 'ai');
      expect(staticClauseServed(c, c.rulesText.split('\n')[line]), `${name} ${line}`).toBe(true);
    }
  });
});

describe('conditional statics (EDHREC cluster 358)', () => {
  it.each(ENGINE)("%s: Voice of the Blessed flies at four counters and is indestructible at ten; Essence Channeler flies once its controller has lost life", who => {
    const at = n => { const v = card('Voice of the Blessed', who, { counters: { '+1/+1': n } }); return [board(who, { [who + 'Battlefield']: [v] }), v]; };
    expect(has(...at(3), 'flying')).toBe(false);
    expect(has(...at(4), 'flying', 'vigilance')).toBe(true);
    expect(has(...at(4), 'indestructible')).toBe(false);
    expect(has(...at(10), 'indestructible')).toBe(true);
    const bat = card('Essence Channeler', who);
    expect(has(board(who, { [who + 'Battlefield']: [bat] }), bat, 'flying')).toBe(false);
    const hurt = board(who, { [who + 'Battlefield']: [bat] });
    expect(has({ ...hurt, lifeLostThisTurn: { ...hurt.lifeLostThisTurn, [who]: 2 } }, bat, 'flying', 'vigilance')).toBe(true);
  });

  it.each(ENGINE)("%s: Elenda grows with its controller's life over the starting total", who => {
    const elenda = card('Elenda, Saint of Dusk', who);
    const at = life => board(who, { [who + 'Life']: life, [who + 'Battlefield']: [elenda] });
    expect(pt(at(40), elenda)).toEqual([4, 4]);
    expect(pt(at(41), elenda)).toEqual([5, 5]);
    expect(has(at(41), elenda, 'menace')).toBe(true);
    expect(pt(at(50), elenda)).toEqual([10, 10]);
  });

  it.each(ENGINE)("%s: Angelic Field Marshal is a 5/5 and gives its controller's creatures vigilance while they control their commander", who => {
    const marshal = card('Angelic Field Marshal', who), bears = card('Grizzly Bears', who), commander = card('Hill Giant', who, { isCommander: true });
    const led = board(who, { [who + 'Battlefield']: [marshal, bears, commander] });
    expect(pt(led, marshal)).toEqual([5, 5]);
    expect(has(led, bears, 'vigilance')).toBe(true);
    const alone = board(who, { [who + 'Battlefield']: [marshal, bears] });
    expect(pt(alone, marshal)).toEqual([3, 3]);
    expect(has(alone, bears, 'vigilance')).toBe(false);
  });

  it.each(ENGINE)("%s: during their turn, Dion and their Knights fly, and Yuna and their enchantment creatures have trample, lifelink and ward {2}", who => {
    const dion = card("Dion, Bahamut's Dominant // Bahamut, Warden of Light", who), knight = card('Knight of the White Orchid', who), bears = card('Grizzly Bears', who);
    const yuna = card('Yuna, Hope of Spira', who), courser = card('Courser of Kruphix', who);
    const mine = board(who, { [who + 'Battlefield']: [dion, knight, bears, yuna, courser] });
    expect(has(mine, dion, 'flying')).toBe(true);
    expect(has(mine, knight, 'flying')).toBe(true);
    expect(has(mine, bears, 'flying')).toBe(false);
    expect(has(mine, yuna, 'trample', 'lifelink')).toBe(true);
    expect(has(mine, courser, 'trample', 'lifelink')).toBe(true);
    expect(wardCosts(courser, computeStatics(mine))).toEqual([2]);
    const theirs = { ...mine, activePlayer: foeOf(who), priorityPlayer: foeOf(who) };
    expect(has(theirs, dion, 'flying')).toBe(false);
    expect(has(theirs, courser, 'trample')).toBe(false);
  });

  it.each(ENGINE)("%s: Toby's creature tokens fly at four; Ozai flies at six unspent mana", who => {
    const tokens = n => Array.from({ length: n }, () => card('Grizzly Bears', who, { isToken: true }));
    const four = tokens(4), s = board(who, { [who + 'Battlefield']: [card('Toby, Beastie Befriender', who), ...four] });
    expect(has(s, four[0], 'flying')).toBe(true);
    const three = tokens(3);
    expect(has(board(who, { [who + 'Battlefield']: [card('Toby, Beastie Befriender', who), ...three] }), three[0], 'flying')).toBe(false);
    const ozai = card('Ozai, the Phoenix King', who);
    const pool = n => ({ W: 0, U: 0, B: 0, R: n, G: 0, C: 0 });
    expect(has(board(who, { [who + 'Battlefield']: [ozai], [who + 'ManaPool']: pool(6) }), ozai, 'flying', 'indestructible')).toBe(true);
    expect(has(board(who, { [who + 'Battlefield']: [ozai], [who + 'ManaPool']: pool(5) }), ozai, 'flying')).toBe(false);
  });
});
