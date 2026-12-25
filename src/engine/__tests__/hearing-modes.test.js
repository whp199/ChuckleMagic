// What a trigger is told as it goes on the stack: its mode and its targets
// (CR 603.3c, 603.3d), and what its controller chooses only as it resolves.
import { describe, it, expect } from 'vitest';
import { card, table, move, cast, raise, settle } from './hearing-cards';
import { announceZoneTargets, announcedItemSpec, chooseZoneTriggerTarget } from '../zoneTargets';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';

const pick = (state, id) => chooseZoneTriggerTarget(state, id);
const asks = state => state.pendingZoneTarget && announcedItemSpec(state.stack.find(i => i.instanceId === state.pendingZoneTarget.stackItemId));
const counters = (state, c, seat = 'player') => state[`${seat}Battlefield`].find(x => x.instanceId === c.instanceId).counters || {};

describe('Dread Presence: a mode that aims at any target', () => {
  const landed = seat => { const c = card('Dread Presence', seat), swamp = card('Swamp', seat);
    return announceZoneTargets(move(table({ [`${seat}Battlefield`]: [c], [`${seat}Hand`]: [swamp] }), swamp.instanceId, 'battlefield', seat)); };
  it('a person names the mode, then the target, and the damage is dealt', () => {
    let s = landed('player');
    expect(asks(s).modes).toHaveLength(2);
    s = pick(s, 'mode_1');
    expect(asks(s).zone).toBe('damageTargets');
    s = settle(pick(s, 'ai'));
    expect([s.aiLife, s.playerLife]).toEqual([38, 42]);
  });
  it('the other mode asks for no target', () => {
    const s = pick(landed('player'), 'mode_0');
    expect(s.pendingZoneTarget || null).toBeNull();
    expect(settle({ ...s, playerLibrary: [card('Hill Giant', 'player')] })).toMatchObject({ playerLife: 39, playerHand: [{ name: 'Hill Giant' }], aiLife: 40 });
  });
  it('a computer seat announces both itself', () => {
    const s = landed('ai');
    expect(s.pendingZoneTarget || null).toBeNull();
    expect(s.stack[0].awaitingZoneTarget || false).toBe(false);
  });
});

describe('Titan of Industry: a mode with no legal target', () => {
  const entered = (seat, field = []) => { const c = card('Titan of Industry', seat);
    return move(table({ [`${seat}Hand`]: [c], aiBattlefield: field }), c.instanceId, 'battlefield', seat); };
  it('cannot be chosen by a person (CR 700.2b), until there is one', () => {
    const asked = s => resolveScriptedItem(s, s.stack[0], {}).requests[0];
    expect([asked(entered('player')).unavailable, asked(entered('player', [card('Darksteel Relic')])).unavailable]).toEqual([[0], undefined]);
  });
  it('takes nothing from the modes chosen with it when its target is gone', () => {
    const s = entered('player'), done = settle({ ...s, stack: [{ ...s.stack[0], chosenModes: [0, 2] }] });
    expect(done.playerBattlefield.filter(c => c.isToken)).toHaveLength(1);
  });
});

describe('Ulamog, the Ceaseless Hunger: "exile two target permanents"', () => {
  const casting = field => settle(cast(table({ playerBattlefield: field }), card('Ulamog, the Ceaseless Hunger')));
  it('is taken off the stack with only one permanent to aim at (CR 603.3d)', () => {
    expect([1, 2].map(n => casting(Array.from({ length: n }, () => card('Island', 'player'))).playerExile.length)).toEqual([0, 2]);
  });
});

describe('Witch of the Moors: a sacrifice and a return', () => {
  const step = (over = {}) => { const s = table({ aiBattlefield: [card('Witch of the Moors')], playerBattlefield: [card('Grizzly Bears', 'player')], lifeGainedThisTurn: { player: 0, ai: 3 }, ...over });
    return announceZoneTargets(raise(s, 'endStep', null)); };
  const answered = s => { const got = resolveScriptedItem(s, s.stack[0], {}); return got.requests?.[0] || got.state; };
  it('the card aimed at comes back with the sacrifice', () => {
    const giant = card('Hill Giant');
    expect(answered(step({ aiGraveyard: [giant] }))).toMatchObject({ type: 'keepSacrifice', sacrifice: 1, payload: { after: [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'hand' }] } });
  });
  it('"up to one": with no card to return each opponent sacrifices all the same', () => {
    expect(answered(step())).toMatchObject({ type: 'keepSacrifice', sacrifice: 1 });
  });
  it('its only target gone, nobody sacrifices (CR 608.2b)', () => {
    const s = step({ aiGraveyard: [card('Hill Giant')] }), done = answered({ ...s, aiGraveyard: [] });
    expect([done.playerBattlefield.length, done.stack.length]).toEqual([1, 0]);
  });
  it('nothing happens in a turn without life gained', () => {
    expect(step({ lifeGainedThisTurn: { player: 0, ai: 0 } }).stack).toEqual([]);
  });
});

describe('Sword of Truth and Justice: "a creature you control"', () => {
  const hit = (seat, others) => { const bear = card('Grizzly Bears', seat), sword = card('Sword of Truth and Justice', seat, { attachedTo: bear.instanceId });
    return [settle(raise(table({ [`${seat}Battlefield`]: [sword, bear, ...others] }), 'combatDamageToPlayer', bear, seat, { damage: 2, defender: seat === 'ai' ? 'player' : 'ai' })), bear, sword]; };
  it('a person chooses which, and it is never the Sword', () => {
    const giant = card('Hill Giant', 'player'), [s, bear, sword] = hit('player', [giant]);
    expect(s.pendingResolutionChoice.cards.map(c => c.name)).toEqual(['Grizzly Bears', 'Hill Giant']);
    const done = answerResolutionChoice(s, [giant.instanceId]);
    expect([giant, bear, sword].map(c => counters(done, c)['+1/+1'] || 0)[0]).toBeGreaterThan(0);
    expect([bear, sword].map(c => counters(done, c)['+1/+1'] || 0)).toEqual([0, 0]);
  });
  it('a computer seat puts it on a creature, then proliferates', () => {
    const [s, bear, sword] = hit('ai', []);
    expect([bear, sword].map(c => counters(s, c, 'ai')['+1/+1'] || 0)).toEqual([2, 0]);
  });
});

describe('Callous Bloodmage: a mode that names one opponent', () => {
  const chosen = (seat, mode, over = {}) => { const c = card('Callous Bloodmage', seat);
    const s = move(table({ [`${seat}Hand`]: [c], [`${seat}Library`]: [card('Hill Giant', seat)], aiGraveyard: [card('Forest')], playerGraveyard: [card('Forest', 'player')], ...over }), c.instanceId, 'battlefield', seat);
    return settle({ ...s, stack: [{ ...s.stack[0], chosenModes: [mode] }] }); };
  const graves = s => [s.playerGraveyard.length, s.aiGraveyard.length];
  it('exiles the graveyard of the one other player and leaves its controller\'s', () => {
    expect([graves(chosen('ai', 2)), graves(chosen('player', 2))]).toEqual([[0, 1], [1, 0]]);
  });
  it('a person at a larger table says whose', () => {
    const s = chosen('player', 2, { turnOrder: ['player', 'ai', 'ai2'], ai2Life: 40, ai2Hand: [], ai2Library: [], ai2Exile: [], ai2Battlefield: [], ai2Graveyard: [card('Forest', 'ai2')] });
    expect(s.pendingPlayerChoice).toMatchObject({ who: 'player', purpose: 'exileGraveyard', among: ['player', 'ai', 'ai2'] });
  });
  it('the other modes touch no graveyard', () => {
    expect([1, 0].map(m => { const s = chosen('ai', m); return [...graves(s), s.aiHand.length, s.aiLife, s.aiBattlefield.length]; })).toEqual([[1, 1, 1, 39, 1], [1, 1, 0, 40, 2]]);
  });
});
