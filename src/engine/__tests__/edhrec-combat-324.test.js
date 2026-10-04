import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-combat-324.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'combatDamage' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
// A creature connects: the combat damage event, its triggers resolved.
const connect = (s, who, subject, foe, damage) => drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject, payload: { damage, defender: foe } }, {}).state);

describe('the reads (EDHREC cluster 324)', () => {
  it('reads each combat damage payoff', () => {
    const trigger = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered').at(-1);
    expect(trigger('Ikra Shidiqi, the Usurper').effects).toMatchObject([{ kind: 'life', xFrom: { kind: 'subjectToughness' } }]);
    expect(trigger('Waterbender Ascension').effects[1]).toMatchObject({ kind: 'conditional', live: true, condition: { kind: 'selfCountersAtLeast', counterType: 'quest', min: 4 } });
    expect(trigger('Xyris, the Writhing Storm').effects).toMatchObject([{ kind: 'drawSelfAndDamaged' }]);
    expect(trigger('RMS Titanic').effects).toMatchObject([{ kind: 'sacrificeSelf' }, { kind: 'token', subtype: 'Treasure', amount: 'X' }]);
    expect(trigger('Vexing Radgull').effects[0]).toMatchObject({ kind: 'conditional', condition: { kind: 'damagedHasNoCounters', counterType: 'rad' }, otherwise: [{ kind: 'proliferate' }] });
    expect(trigger('Spawning Kraken')).toMatchObject({ trigger: 'Whenever a Kraken, Leviathan, Octopus, or Serpent you control deals combat damage to a player', effects: [{ kind: 'token', subtype: 'Kraken', power: 9 }] });
  });
});

describe('combat damage payoffs (EDHREC cluster 324)', () => {
  it.each(ENGINE)("%s: Ikra Shidiqi gains life equal to the connecting creature's toughness", who => {
    const giant = card('Hill Giant', who), s0 = board(who, { [who + 'Battlefield']: [card('Ikra Shidiqi, the Usurper', who), giant] });
    expect(connect(s0, who, giant, foeOf(who), 3)[who + 'Life']).toBe(s0[who + 'Life'] + 3);
  });

  it.each(ENGINE)("%s: Waterbender Ascension draws once it has four quest counters", who => {
    const asc = card('Waterbender Ascension', who, { counters: { quest: 2 } }), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [asc, bears] });
    const three = connect(s0, who, bears, foeOf(who), 2);
    expect(on(three, who, asc).counters.quest).toBe(3);
    expect(three[who + 'Hand']).toHaveLength(0);
    const four = connect(three, who, bears, foeOf(who), 2);
    expect(on(four, who, asc).counters.quest).toBe(4);
    expect(four[who + 'Hand']).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Xyris and the damaged player each draw that many", who => {
    const foe = foeOf(who), xyris = card('Xyris, the Writhing Storm', who), s0 = board(who, { [who + 'Battlefield']: [xyris] });
    const s = connect(s0, who, xyris, foe, 3);
    expect(s[who + 'Hand']).toHaveLength(3);
    expect(s[foe + 'Hand']).toHaveLength(s0[foe + 'Hand'].length + 3);
  });

  it.each(ENGINE)("%s: RMS Titanic is sacrificed for that many Treasures", who => {
    const titanic = card('RMS Titanic', who), s0 = board(who, { [who + 'Battlefield']: [titanic] });
    const s = connect(s0, who, titanic, foeOf(who), 7);
    expect(on(s, who, titanic)).toBeUndefined();
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(7);
  });

  it.each(ENGINE)("%s: Vexing Radgull gives two rad counters, or proliferates once its victim has some", who => {
    const foe = foeOf(who), gull = card('Vexing Radgull', who), s0 = board(who, { [who + 'Battlefield']: [gull] });
    const first = connect(s0, who, gull, foe, 1);
    expect(playerCountersOf(first, foe).rad).toBe(2);
    const second = connect(first, who, gull, foe, 1);
    expect(playerCountersOf(second, foe).rad).toBe(3);
  });

  it.each(ENGINE)("%s: Spawning Kraken makes a 9/9 for its Octopus, not for a Bear", who => {
    const octo = card('Octoprophet', who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Spawning Kraken', who), octo, bears] });
    const krakens = s => s[who + 'Battlefield'].filter(c => c.isToken && /Kraken/.test(c.name)).length;
    expect(krakens(connect(s0, who, octo, foeOf(who), 3))).toBe(1);
    expect(krakens(connect(s0, who, bears, foeOf(who), 2))).toBe(0);
  });
});

describe('the human decides (EDHREC cluster 324)', () => {
  it("draws with the AI's Xyris after it connects with them", () => {
    const xyris = card('Xyris, the Writhing Storm', 'ai'), s0 = human(board('ai', { aiBattlefield: [xyris] }), 'player');
    const s = connect(s0, 'ai', xyris, 'player', 2);
    expect(s.playerHand).toHaveLength(s0.playerHand.length + 2);
    expect(s.aiHand).toHaveLength(2);
  });
});
