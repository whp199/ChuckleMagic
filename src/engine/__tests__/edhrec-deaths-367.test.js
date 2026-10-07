import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-deaths-367.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} // `)), instanceId: `${owner}_d7_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const library = (who, n = 5) => Array.from({ length: n }, () => card('Island', who));
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const kill = (s, c, ctl, extra = {}) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', ...extra }], ctl, { forceStackTriggers: true }));
const lostBy = (s0, s, seats) => seats.reduce((n, seat) => n + s0[seat + 'Life'] - s[seat + 'Life'], 0);

describe('death and sacrifice payoffs (EDHREC cluster 367)', () => {
  it.each(ENGINE)('%s: Garna draws for an attacking creature that dies, and deals 1 to each opponent otherwise', who => {
    const attacker = card('Grizzly Bears', who, { attacking: true, attackingPlayer: foesOf(who)[0], tapped: true }), idle = card('Grizzly Bears', who);
    const s0 = board(who, { currentPhase: 'combatDamage', [who + 'Battlefield']: [card('Garna, Bloodfist of Keld', who), attacker, idle], [who + 'Library']: library(who), [who + 'Hand']: [] });
    const a = kill(s0, attacker, who);
    expect(a[who + 'Hand']).toHaveLength(1);
    expect(lostBy(s0, a, foesOf(who))).toBe(0);
    const b = kill(s0, idle, who);
    expect(b[who + 'Hand']).toHaveLength(0);
    expect(lostBy(s0, b, foesOf(who))).toBe(3);
  });

  it.each(ENGINE)("%s: Vincent Valentine grows by the power of an opponent's creature that dies", who => {
    const [foe] = foesOf(who), vincent = card('Vincent Valentine', who), giant = card('Hill Giant', foe);
    const s = kill(board(who, { [who + 'Battlefield']: [vincent], [foe + 'Battlefield']: [giant] }), giant, foe);
    expect(live(s, who, vincent).counters['+1/+1']).toBe(3);
    const mine = card('Hill Giant', who);
    expect(live(kill(board(who, { [who + 'Battlefield']: [vincent, mine] }), mine, who), who, vincent).counters['+1/+1'] || 0).toBe(0);
  });

  it.each(ENGINE)('%s: Blowfly Infestation passes on a -1/-1 counter from a creature that had one', who => {
    const [foe] = foesOf(who), weak = card('Grizzly Bears', foe, { counters: { '-1/-1': 1 } }), wurm = card('Craw Wurm', foe);
    const s0 = board(who, { [who + 'Battlefield']: [card('Blowfly Infestation', who)], [foe + 'Battlefield']: [weak, wurm] });
    const s = kill(s0, weak, foe);
    expect(live(s, foe, wurm).counters['-1/-1']).toBe(1);
    const plain = card('Grizzly Bears', foe);
    const t = kill(board(who, { [who + 'Battlefield']: [card('Blowfly Infestation', who)], [foe + 'Battlefield']: [plain, wurm] }), plain, foe);
    expect(live(t, foe, wurm).counters['-1/-1'] || 0).toBe(0);
  });

  it.each(ENGINE)('%s: Marchesa returns its controller\'s creature that had a +1/+1 counter at the next end step', who => {
    const bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), plain = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [card('Marchesa, the Black Rose', who), bears, plain] });
    const dead = kill(kill(s0, bears, who), plain, who);
    expect(dead[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    const end = drain(emitEvent({ ...dead, currentPhase: 'end' }, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect(end[who + 'Battlefield'].some(c => c.name === 'Grizzly Bears')).toBe(true);
    expect(end[who + 'Battlefield'].some(c => c.name === 'Hill Giant')).toBe(false);
  });

  it.each(ENGINE)('%s: Baloth Prime makes a tapped 4/4 Beast and untaps when its controller sacrifices a land', who => {
    const baloth = card('Baloth Prime', who, { tapped: true }), forest = card('Forest', who);
    const s = kill(board(who, { [who + 'Battlefield']: [baloth, forest] }), forest, who, { sacrifice: true });
    const beast = s[who + 'Battlefield'].find(c => c.isToken && /Beast/.test(c.name));
    expect(beast).toMatchObject({ tapped: true, power: 4, toughness: 4 });
    expect(live(s, who, baloth).tapped).toBe(false);
    const bears = card('Grizzly Bears', who);
    expect(kill(board(who, { [who + 'Battlefield']: [card('Baloth Prime', who), bears] }), bears, who, { sacrifice: true })[who + 'Battlefield'].some(c => c.isToken)).toBe(false);
  });
});
