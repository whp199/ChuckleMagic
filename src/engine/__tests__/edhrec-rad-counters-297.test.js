import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-rad-counters-297.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { resumeRequest } from '../requests';
import { compileAbilities } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { findPermanent } from '../seats';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_rad_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const rad = (s, seat) => s.playerCounters?.[seat]?.rad || 0;
const ability = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.raw || a.trigger || ''));
const cast = (s, who, c, extra = {}) => drain(act({ ...s, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const precombatMain = (s, who) => drain(beginPhaseTriggers({ ...s, currentPhase: 'main1', activePlayer: who, priorityPlayer: who, phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 297)', () => {
  it('reads who gets rad counters and the mill payoffs', () => {
    expect(ability('The Wise Mothman', /enters or attacks/).effects).toMatchObject([{ kind: 'radCounters', who: 'each', amount: 1 }]);
    expect(ability('Mirelurk Queen', /target player gets/).effects).toMatchObject([{ kind: 'radCounters', who: 'target', scope: 'player', amount: 2 }]);
    expect(ability('Feral Ghoul', /rad counters equal/).effects).toMatchObject([{ kind: 'radCounters', who: 'opponent', scope: 'each', xFrom: { kind: 'selfPower' } }]);
    expect(ability('Screeching Scorchbeast', /each player gets two/).effects).toMatchObject([{ kind: 'radCounters', who: 'each', amount: 2 }]);
    expect(ability('Tato Farmer', /rad counters/).effects).toMatchObject([{ kind: 'radCounters', who: 'you', amount: 2, optional: true }]);
    expect(ability('Glowing One', /four rad counters/).effects).toMatchObject([{ kind: 'radCounters', who: 'opponent', scope: 'damaged', amount: 4 }]);
    expect(compileAbilities(card('Nuclear Fallout', 'ai')).find(a => a.kind === 'spell').effects).toMatchObject([{ kind: 'massPump', times: 2 }, { kind: 'radCounters', who: 'each', amount: 'X' }]);
    const enclave = ability('Struggle for Project Purity', /twice that many/);
    expect(triggerEventsOf(enclave.trigger)).toEqual(['playerAttack']);
    expect(enclave.effects).toMatchObject([{ kind: 'radCounters', who: 'subjectController', times: 2 }]);
    for (const name of ['Mirelurk Queen', 'Screeching Scorchbeast', 'The Wise Mothman'])
      expect(triggerEventsOf(ability(name, /nonland cards are milled/).trigger), name).toEqual(['milled']);
  });
});

describe('rad counters (EDHREC cluster 297)', () => {
  it.each(ENGINE)("%s: three rad counters at the precombat main phase mill three — two nonland: 2 life and 2 rad counters", who => {
    const library = ['Plains', 'Hill Giant', 'Divination', 'Island', 'Island'].map(n => card(n, who));
    const s0 = board(who, { [who + 'Library']: library, playerCounters: { [who]: { rad: 3 } } });
    const s = precombatMain(s0, who);
    expect(s[who + 'Graveyard'].map(c => c.name)).toEqual(['Plains', 'Hill Giant', 'Divination']);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] - 2);
    expect(rad(s, who)).toBe(1);
    // Only the active player's counters trigger.
    const t = precombatMain(board(who, { playerCounters: { [foeOf(who)]: { rad: 2 } } }), who);
    expect(rad(t, foeOf(who))).toBe(2);
  });

  it.each(ENGINE)("%s: The Wise Mothman gives each player a rad counter; Mirelurk Queen gives an opponent two", who => {
    const mothman = card('The Wise Mothman', who), queen = card('Mirelurk Queen', who);
    const s = cast(board(who, { [who + 'Hand']: [mothman], [who + 'ManaPool']: pool({ B: 1, G: 1, U: 1, C: 1 }) }), who, mothman);
    for (const seat of SEATS) expect(rad(s, seat), seat).toBe(1);
    const q = cast(board(who, { [who + 'Hand']: [queen], [who + 'ManaPool']: pool({ U: 1, G: 1, C: 3 }) }), who, queen);
    expect(SEATS.filter(seat => seat !== who).map(seat => rad(q, seat)).sort()).toEqual([0, 0, 2]);
    expect(rad(q, who)).toBe(0);
  });

  it.each(ENGINE)("%s: Feral Ghoul's death gives each opponent its power in rad counters; Glowing One's combat damage gives four", who => {
    const foe = foeOf(who), ghoul = card('Feral Ghoul', who, { counters: { '+1/+1': 1 } });
    const power = effectiveStats(board(who, { [who + 'Battlefield']: [ghoul] }), ghoul).power;
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [ghoul] }), [{ type: 'DAMAGE_CREATURE', cardId: ghoul.instanceId, amount: 20 }], who, { forceStackTriggers: true }));
    for (const seat of SEATS.filter(x => x !== who)) expect(rad(s, seat), seat).toBe(power);
    const glowing = card('Glowing One', who);
    const g = drain(emitEvent(board(who, { [who + 'Battlefield']: [glowing] }), { type: 'combatDamageToPlayer', controller: who, subject: glowing,
      payload: { defender: foe, damage: 2 } }, { forceStackTriggers: true }).state);
    expect(rad(g, foe)).toBe(4);
  });

  it.each(ENGINE)("%s: Nuclear Fallout for X = 2: each creature gets -4/-4 and each player gets two rad counters", who => {
    const fallout = card('Nuclear Fallout', who), giant = card('Hill Giant', foeOf(who));
    const s = cast(board(who, { [who + 'Hand']: [fallout], [who + 'ManaPool']: pool({ B: 2, C: 2 }), [foeOf(who) + 'Battlefield']: [giant] }), who, fallout, { xValue: 2 });
    expect(s[foeOf(who) + 'Graveyard'].map(c => c.name)).toContain('Hill Giant');
    for (const seat of SEATS) expect(rad(s, seat), seat).toBe(2);
  });

  it.each(ENGINE)("%s: Struggle for Project Purity's Enclave: a player attacking it with two creatures gets four rad counters", who => {
    const foe = foeOf(who), siege = card('Struggle for Project Purity', who, { chosenMode: 'Enclave' });
    const s = drain(emitEvent(board(foe, { [who + 'Battlefield']: [siege] }), { type: 'playerAttack', controller: foe, payload: { defender: who, attackerCount: 2 } }, { forceStackTriggers: true }).state);
    expect(rad(s, foe)).toBe(4);
    // Attacking someone else gives nothing.
    const other = SEATS.find(seat => seat !== who && seat !== foe);
    const t = drain(emitEvent(board(foe, { [who + 'Battlefield']: [siege] }), { type: 'playerAttack', controller: foe, payload: { defender: other, attackerCount: 2 } }, { forceStackTriggers: true }).state);
    expect(rad(t, foe)).toBe(0);
  });

  it.each(ENGINE)("%s: the rad mill's nonland cards trigger Mirelurk Queen (a card and a counter) and Screeching Scorchbeast (that many Zombies)", who => {
    const queen = card('Mirelurk Queen', who), beast = card('Screeching Scorchbeast', who);
    const library = ['Hill Giant', 'Divination', 'Plains', 'Island', 'Island', 'Island'].map(n => card(n, who));
    const s = precombatMain(board(who, { [who + 'Battlefield']: [queen, beast], [who + 'Library']: library, playerCounters: { [who]: { rad: 3 } } }), who);
    expect(on(s, queen.instanceId).counters['+1/+1']).toBe(1);
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Zombie/.test(c.name))).toHaveLength(2);
  });
});

describe('the human chooses (EDHREC cluster 297)', () => {
  it("chooses which player Mirelurk Queen's entry gives two rad counters", () => {
    const queen = card('Mirelurk Queen', 'player');
    const asked = cast(human(board('player', { playerHand: [queen], playerManaPool: pool({ U: 1, G: 1, C: 3 }) }), 'player'), 'player', queen);
    expect(asked.pendingPlayerChoice).toMatchObject({ who: 'player' });
    expect(asked.pendingPlayerChoice.among).toEqual(expect.arrayContaining(['ai', 'ai2', 'ai3']));
    const done = drain(resumeRequest(asked, asked.pendingPlayerChoice, 'ai3', {}).state);
    expect(rad(done, 'ai3')).toBe(2);
    expect(['player', 'ai', 'ai2'].map(seat => rad(done, seat))).toEqual([0, 0, 0]);
  });
});
