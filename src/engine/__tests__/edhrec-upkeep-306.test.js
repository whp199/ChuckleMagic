import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-upkeep-306.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_up_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, extra = {}) => ({ name, typeLine: 'Token Creature — Squirrel', power: '1', toughness: '1', rulesText: '', isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const upkeep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', phaseTriggersFiredFor: null }));
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const tokensOf = (s, seat, re) => s[seat + 'Battlefield'].filter(c => c.isToken && re.test(c.name));

describe('upkeep payoffs (EDHREC cluster 306)', () => {
  it.each(ENGINE)("%s: Akroan Horse's Soldiers go to each opponent; Midnight Banshee shrinks every nonblack creature", who => {
    const s = upkeep(board(who, { [who + 'Battlefield']: [card('Akroan Horse', who)] }));
    othersOf(who).forEach(seat => expect(tokensOf(s, seat, /Soldier/)).toHaveLength(1));
    expect(tokensOf(s, who, /Soldier/)).toHaveLength(0);
    const foe = othersOf(who)[0], bears = card('Grizzly Bears', foe), hawk = card('Vampire Nighthawk', foe), giant = card('Hill Giant', who);
    const b = upkeep(board(who, { [who + 'Battlefield']: [card('Midnight Banshee', who), giant], [foe + 'Battlefield']: [bears, hawk] }));
    expect(b[foe + 'Battlefield'].find(c => c.instanceId === bears.instanceId)?.counters?.['-1/-1']).toBe(1);
    expect(b[foe + 'Battlefield'].find(c => c.instanceId === hawk.instanceId)?.counters?.['-1/-1'] || 0).toBe(0);
    expect(b[who + 'Battlefield'].find(c => c.instanceId === giant.instanceId)?.counters?.['-1/-1']).toBe(1);
  });

  it.each(ENGINE)("%s: Aang's Allies per experience counter, Phyrexian Swarmlord's Insects per opponents' poison, Wojek Investigator's Clues", who => {
    const [a, b] = othersOf(who);
    const s = upkeep(board(who, { [who + 'Battlefield']: [card('Aang, Airbending Master', who)], playerCounters: { [who]: { experience: 3 } } }));
    expect(tokensOf(s, who, /Ally/)).toHaveLength(3);
    const p = upkeep(board(who, { [who + 'Battlefield']: [card('Phyrexian Swarmlord', who)], playerCounters: { [a]: { poison: 2 }, [b]: { poison: 1 } } }));
    expect(tokensOf(p, who, /Insect/)).toHaveLength(3);
    const w = upkeep(board(who, { [who + 'Battlefield']: [card('Wojek Investigator', who)], [who + 'Hand']: [card('Island', who)],
      [a + 'Hand']: [card('Island', a), card('Island', a)], [b + 'Hand']: [card('Island', b), card('Island', b)] }));
    expect(w[who + 'Battlefield'].filter(c => /Clue/.test(c.name))).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Undergrowth Recon returns a land tapped; Canopy Gargantuan's counters; Chitterspitter trades a token for an acorn counter", who => {
    const forest = card('Forest', who);
    const r = upkeep(board(who, { [who + 'Battlefield']: [card('Undergrowth Recon', who)], [who + 'Graveyard']: [forest] }));
    expect(r[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId)).toMatchObject({ tapped: true });
    const gargantuan = card('Canopy Gargantuan', who), giant = card('Hill Giant', who);
    const g = upkeep(board(who, { [who + 'Battlefield']: [gargantuan, giant] }));
    expect(g[who + 'Battlefield'].find(c => c.instanceId === giant.instanceId).counters['+1/+1']).toBe(3);
    expect(g[who + 'Battlefield'].find(c => c.instanceId === gargantuan.instanceId).counters?.['+1/+1'] || 0).toBe(0);
    const spitter = card('Chitterspitter', who), squirrel = token(who, 'Squirrel Token');
    const c = upkeep(board(who, { [who + 'Battlefield']: [spitter, squirrel] }));
    expect(c[who + 'Battlefield'].find(x => x.instanceId === spitter.instanceId).counters?.acorn).toBe(1);
    expect(c[who + 'Battlefield'].some(x => x.instanceId === squirrel.instanceId)).toBe(false);
  });
});
