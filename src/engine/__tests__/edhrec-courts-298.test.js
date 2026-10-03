import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-courts-298.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { findPermanent } from '../seats';
import { chooseZoneTriggerTarget } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ct_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const trig = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.raw || a.trigger || ''));
const upkeep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', phaseTriggersFiredFor: null }));
const lostBy = (s0, s, who) => SEATS.filter(seat => seat !== who).reduce((n, seat) => n + s0[seat + 'Life'] - s[seat + 'Life'], 0);

describe('the reads (EDHREC cluster 298)', () => {
  it('reads each Court and its monarch branch', () => {
    expect(trig('Court of Ire', /upkeep/)).toMatchObject({ effects: [{ kind: 'damage', amount: 2 }],
      conditionBranches: [{ condition: 'monarch', instead: true, effects: [{ kind: 'damage', amount: 7 }] }] });
    expect(trig('Court of Ardenvale', /upkeep/)).toMatchObject({ effects: [{ kind: 'regrowth', maxManaValue: 3 }],
      conditionBranches: [{ instead: true, effects: [{ kind: 'graveyardReturn', destination: 'battlefield', maxManaValue: 3 }] }] });
    expect(trig('Court of Garenbrig', /upkeep/)).toMatchObject({ effects: [{ kind: 'distributeCounters', amount: 2, min: 0, max: 2, target: 'creature' }],
      conditionBranches: [{ instead: false, effects: [{ kind: 'doubleCounters', scope: 'ownCreatures' }] }] });
    expect(trig('Aragorn, King of Gondor', /attacks/)).toMatchObject({ effects: [{ kind: 'targetGrant', targetMin: 0, keywords: ['cantBlock'] }],
      conditionBranches: [{ effects: [{ kind: 'massGrant', audience: 'all', keywords: ['cantBlock'] }] }] });
    expect(compileAbilities(card('Forth Eorlingas!', 'ai')).flatMap(a => a.effects || []).map(e => e.kind)).toEqual(['token', 'combatMonarchThisTurn']);
  });
});

describe('the Courts (EDHREC cluster 298)', () => {
  it.each(ENGINE)("%s: Court of Ire deals 7 at its controller's upkeep while they are the monarch, 2 while not", who => {
    const court = card('Court of Ire', who);
    const s0 = board(who, { [who + 'Battlefield']: [court], monarch: who });
    expect(lostBy(s0, upkeep(s0), who)).toBe(7);
    const t0 = board(who, { [who + 'Battlefield']: [court], monarch: foeOf(who) });
    expect(lostBy(t0, upkeep(t0), who)).toBe(2);
  });

  it.each(ENGINE)('%s: Court of Ardenvale returns Sol Ring to the battlefield for the monarch, to hand otherwise', who => {
    const court = card('Court of Ardenvale', who), ring = card('Sol Ring', who);
    const s = upkeep(board(who, { [who + 'Battlefield']: [court], [who + 'Graveyard']: [ring, card('Hill Giant', who)], monarch: who }));
    expect(on(s, ring.instanceId)).toBeTruthy();
    const ring2 = card('Sol Ring', who);
    const t = upkeep(board(who, { [who + 'Battlefield']: [court], [who + 'Graveyard']: [ring2], monarch: foeOf(who) }));
    expect(t[who + 'Hand'].map(c => c.instanceId)).toContain(ring2.instanceId);
  });

  it.each(ENGINE)('%s: Court of Garenbrig: a counter on each of two creatures, then the monarch doubles its creatures\' counters', who => {
    const court = card('Court of Garenbrig', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who, { counters: { '+1/+1': 1 } });
    const s = upkeep(board(who, { [who + 'Battlefield']: [court, bears, giant], monarch: who }));
    const placed = [on(s, bears.instanceId).counters['+1/+1'] || 0, on(s, giant.instanceId).counters['+1/+1'] || 0];
    expect(placed.reduce((a, b) => a + b, 0)).toBe(2 * (2 + 1));
    const t = upkeep(board(who, { [who + 'Battlefield']: [court, bears, giant], monarch: foeOf(who) }));
    expect((on(t, bears.instanceId).counters['+1/+1'] || 0) + (on(t, giant.instanceId).counters['+1/+1'] || 0)).toBe(3);
  });

  it.each(ENGINE)("%s: Aragorn attacks: for the monarch, every creature can't block; otherwise one", who => {
    const foe = foeOf(who), aragorn = card('Aragorn, King of Gondor', who, { attacking: true }), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const attack = s => drain(emitEvent(s, { type: 'attack', controller: who, subject: aragorn, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const s = attack(board(who, { [who + 'Battlefield']: [aragorn], [foe + 'Battlefield']: [bears, giant], monarch: who, currentPhase: 'declareAttackers' }));
    const cant = (state, c) => (on(state, c.instanceId).tempGrants || []).includes('cantBlock');
    expect(cant(s, bears) && cant(s, giant)).toBe(true);
    const t = attack(board(who, { [who + 'Battlefield']: [aragorn], [foe + 'Battlefield']: [bears, giant], monarch: foe, currentPhase: 'declareAttackers' }));
    expect([cant(t, bears), cant(t, giant)].filter(Boolean)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Forth Eorlingas! makes two Knights; their combat damage that turn makes their controller the monarch', who => {
    const foe = foeOf(who), spell = card('Forth Eorlingas!', who);
    const s = drain(act(board(who, { [who + 'Hand']: [spell], [who + 'ManaPool']: pool({ R: 1, W: 1, C: 2 }), monarch: foe }), who, { type: 'CAST_SPELL', cardId: spell.instanceId, xValue: 2 }));
    const knights = s[who + 'Battlefield'].filter(c => c.isToken && /Knight/.test(c.name));
    expect(knights).toHaveLength(2);
    const hit = drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: knights[0], payload: { defender: SEATS.find(x => x !== who && x !== foe), damage: 2 } }, { forceStackTriggers: true }).state);
    expect(hit.monarch).toBe(who);
  });
});

describe('the human chooses (EDHREC cluster 298)', () => {
  it("chooses Court of Garenbrig's two creatures as its trigger goes on the stack", () => {
    const court = card('Court of Garenbrig', 'player'), bears = card('Grizzly Bears', 'player'), elves = card('Llanowar Elves', 'player');
    const asked = upkeep(human(board('player', { playerBattlefield: [court, bears, elves], monarch: 'ai' }), 'player'));
    expect(asked.pendingZoneTarget).toBeTruthy();
    const done = drain(chooseZoneTriggerTarget(asked, [bears.instanceId, elves.instanceId]));
    expect(on(done, bears.instanceId).counters['+1/+1']).toBe(1);
    expect(on(done, elves.instanceId).counters['+1/+1']).toBe(1);
  });
});
