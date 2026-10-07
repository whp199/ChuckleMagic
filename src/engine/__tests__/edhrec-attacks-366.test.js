import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attacks-366.json';
import { fourSeatState, SEATS, triggerItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats, costAdjustmentFor } from '../statics';
import { declareAttackers } from '../attackers';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} // `)), instanceId: `${owner}_a6_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const token = (owner, extra = {}) => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', rulesText: '', isToken: true,
  instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const library = (who, n) => Array.from({ length: n }, () => card('Island', who));
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const plus = c => Number(c?.counters?.['+1/+1'] || 0);
// `who` attacks its first opponent with `attackers` beside `others`.
const attack = (who, others, attackers, over = {}) => {
  const s = board(who, { [who + 'Battlefield']: [...others, ...attackers], ...over });
  return drain(declareAttackers(s, who, attackers.map(a => ({ cardId: a.instanceId, defender: foesOf(who)[0] }))).state);
};

describe('attack payoffs, part two (EDHREC cluster 366)', () => {
  it.each(ENGINE)("%s: Valley Rotcaller drains for each other Squirrel, Bat, Lizard and Rat; Big Mother Mouser doubles its counters", who => {
    const opponents = foesOf(who);
    const s = attack(who, [card('Ravenous Squirrel', who), card('Ravenous Squirrel', who), card('Hare Apparent', who)], [card('Valley Rotcaller', who)]);
    opponents.forEach(seat => expect(s[seat + 'Life']).toBe(38));
    expect(s[who + 'Life']).toBe(42);
    const mouser = card('Big Mother Mouser', who, { counters: { '+1/+1': 3 } });
    expect(plus(live(attack(who, [], [mouser]), who, mouser))).toBe(6);
  });

  it.each(ENGINE)('%s: Level Up doubles its creature\'s counters and draws at power 10', who => {
    const big = card('Grizzly Bears', who, { counters: { '+1/+1': 4 } }), small = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const lib = { [who + 'Library']: library(who, 3), [who + 'Hand']: [] };
    const s = attack(who, [card('Level Up', who, { attachedTo: big.instanceId })], [big], lib);
    expect(plus(live(s, who, big))).toBe(8);
    expect(s[who + 'Hand']).toHaveLength(1);
    const t = attack(who, [card('Level Up', who, { attachedTo: small.instanceId })], [small], lib);
    expect(plus(live(t, who, small))).toBe(2);
    expect(t[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Terisian Mindbreaker mills the defending player half their library, rounded up', who => {
    const [foe] = foesOf(who);
    const s = attack(who, [], [card('Terisian Mindbreaker', who)], { [foe + 'Library']: library(foe, 9) });
    expect(s[foe + 'Library']).toHaveLength(4);
    expect(s[foe + 'Graveyard']).toHaveLength(5);
  });

  it.each(ENGINE)("%s: Kellan draws only when the artifact it destroyed was its controller's", who => {
    const [foe] = foesOf(who), kellan = card('Kellan, Inquisitive Prodigy', who);
    const trigger = compileAbilities(kellan).find(a => a.kind === 'triggered' && /attacks/.test(a.trigger || ''));
    const run = ring => {
      const s = board(who, { [who + 'Battlefield']: [kellan, ...(ring.owner === who ? [ring] : [])], [foe + 'Battlefield']: ring.owner === foe ? [ring] : [],
        [who + 'Library']: library(who, 3), [who + 'Hand']: [] });
      return drain({ ...s, stack: [triggerItem(kellan, trigger, who, 'attack', { targetCardId: ring.instanceId })] });
    };
    const mine = card('Sol Ring', who), theirs = card('Sol Ring', foe);
    const a = run(mine);
    expect(a[who + 'Graveyard'].some(c => c.name === 'Sol Ring')).toBe(true);
    expect(a[who + 'Hand']).toHaveLength(1);
    const b = run(theirs);
    expect(b[foe + 'Graveyard'].some(c => c.name === 'Sol Ring')).toBe(true);
    expect(b[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Finneas puts counters on its controller's other tokens and Rabbits, then draws at total power 10", who => {
    const finneas = card('Finneas, Ace Archer', who), soldier = token(who), hare = card('Hare Apparent', who), bears = card('Grizzly Bears', who);
    const lib = { [who + 'Library']: library(who, 3), [who + 'Hand']: [] };
    const s = attack(who, [soldier, hare, bears], [finneas], lib);
    expect([soldier, hare, bears, finneas].map(c => plus(live(s, who, c)))).toEqual([1, 1, 0, 0]);
    expect(s[who + 'Hand']).toHaveLength(0);
    const giants = [card('Hill Giant', who), card('Hill Giant', who)];
    expect(attack(who, [soldier, ...giants], [card('Finneas, Ace Archer', who)], lib)[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Blossoming Bogbeast gains 2, then pumps its controller\'s creatures by the life gained this turn and gives them trample', who => {
    const beast = card('Blossoming Bogbeast', who), bears = card('Grizzly Bears', who);
    const s = attack(who, [bears], [beast], { lifeGainedThisTurn: { [who]: 3 } });
    expect(s[who + 'Life']).toBe(42);
    expect(effectiveStats(s, live(s, who, bears))).toMatchObject({ power: 7, toughness: 7 });
    expect(hasKeywordWithStatics(live(s, who, beast), 'trample', computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: MacCready gives an attacking creature with power 2 or less skulk, not a bigger one", who => {
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = attack(who, [card('MacCready, Lamplight Mayor', who)], [bears, giant]);
    const map = computeStatics(s);
    expect(hasKeywordWithStatics(live(s, who, bears), 'skulk', map)).toBe(true);
    expect(hasKeywordWithStatics(live(s, who, giant), 'skulk', map)).toBe(false);
  });

  it.each(ENGINE)('%s: Aclazotz draws a card for each opponent with no card to discard', who => {
    const [a, b, c] = foesOf(who);
    const s = attack(who, [], [card('Aclazotz, Deepest Betrayal', who)], { [a + 'Hand']: [card('Island', a)], [b + 'Hand']: [], [c + 'Hand']: [],
      [who + 'Library']: library(who, 3), [who + 'Hand']: [] });
    expect(s[who + 'Hand']).toHaveLength(2);
    expect(s[a + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Paladin Class taxes its controller's opponents' spells during its controller's turn only", who => {
    const [foe] = foesOf(who), bolt = card('Lightning Bolt', foe);
    const mine = board(who, { currentPhase: 'main1', [who + 'Battlefield']: [card('Paladin Class', who)] });
    expect(costAdjustmentFor(bolt, mine, foe)).toBe(1);
    expect(costAdjustmentFor(card('Lightning Bolt', who), mine, who)).toBe(0);
    expect(costAdjustmentFor(bolt, { ...mine, activePlayer: foe }, foe)).toBe(0);
  });
});
