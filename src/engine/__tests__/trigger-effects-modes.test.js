// The mode of a modal trigger is chosen before anything is done (CR 603.3c),
// and a mode without a legal target cannot be chosen (CR 700.2a).
import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { zoneTargetCandidates, announcedItemSpec, chooseZoneTriggerTarget } from '../zoneTargets';
import { card, table, fire, resolveTop, settle, human, names, find } from './trigger-effects.fixture';

const person = state => human(state, 'player');
const enters = (permanent, zones = {}, prepare = s => s) => fire(prepare(table({ ...zones, playerBattlefield: [permanent, ...(zones.playerBattlefield || [])] })),
  { type: 'etb', controller: 'player', subject: permanent, payload: {} });
const offered = state => zoneTargetCandidates(state, announcedItemSpec(state.stack.at(-1)), 'player');

describe('a graveyard mode beside another', () => {
  const relic = () => ({ playerGraveyard: [card('Bonesplitter')] });
  it('White Widow: a person chooses between counters and the card', () => {
    const s = enters(card('White Widow, Free Agent'), relic(), person);
    expect(offered(s).map(c => c.modeIndex)).toEqual([0, 1]);
    // …and then aims at the card as the trigger goes on the stack (CR 603.3d).
    const aimed = chooseZoneTriggerTarget(s, 'mode_1');
    expect(names(resolveTop(chooseZoneTriggerTarget(aimed, offered(aimed)[0].instanceId)).state.playerHand)).toEqual(['Bonesplitter']);
  });
  it('the card cannot be chosen when the graveyard has none', () => {
    expect(offered(enters(card('White Widow, Free Agent'), {}, person)).map(c => c.modeIndex)).toEqual([0]);
    expect(offered(enters(card('White Widow, Free Agent'), { playerGraveyard: [card('Shock')] }, person)).map(c => c.modeIndex)).toEqual([0]);
  });
  it('Trusty Retriever: a computer seat with an empty graveyard takes the counter', () => {
    const dog = card('Trusty Retriever');
    expect(find(settle(enters(dog)), dog.instanceId).counters['+1/+1']).toBe(1);
  });
});

describe('Junji, the Midnight Sky', () => {
  const dies = (zones, prepare = s => s) => { const junji = card('Junji, the Midnight Sky');
    return fire(prepare(table({ ...zones, playerGraveyard: [junji] })), { type: 'dies', controller: 'player', subject: junji, payload: {} }); };
  it('a computer seat makes each opponent discard two cards and lose 2 life', () => {
    const s = settle(dies({ aiHand: [card('Shock', 'ai'), card('Forest', 'ai'), card('Divination', 'ai')] })), start = table().aiLife;
    expect(s.aiHand).toHaveLength(1);
    expect(['ai', 'ai2', 'ai3'].map(seat => s[`${seat}Life`])).toEqual([start - 2, start - 2, start - 2]);
  });
  it('the creature can be chosen when it is no Dragon, and costs 2 life', () => {
    expect(offered(dies({ aiGraveyard: [card('Nesting Dragon', 'ai')] }, person)).map(c => c.modeIndex)).toEqual([0]);
    const s = dies({ aiGraveyard: [card('Grizzly Bears', 'ai')] }, person);
    expect(offered(s).map(c => c.modeIndex)).toEqual([0, 1]);
    const aimed = chooseZoneTriggerTarget(s, 'mode_1');
    const done = resolveTop(aimed.pendingZoneTarget ? chooseZoneTriggerTarget(aimed, 'ai_Grizzly Bears') : aimed).state;
    expect(names(done.playerBattlefield)).toEqual(['Grizzly Bears']);
    expect(done.playerLife).toBe(table().playerLife - 2);
  });
  it('"each opponent discards a card and loses 2 life" is read as both (Hopeless Nightmare)', () => {
    const s = settle(enters(card('Hopeless Nightmare'), { aiHand: [card('Shock', 'ai')] }));
    expect([s.aiHand.length, s.aiLife]).toEqual([0, table().aiLife - 2]);
  });
});

describe('a mode that needs a target there is none of (Ravenous Sailback)', () => {
  it('is shown to a person as one that cannot be chosen', () => {
    const request = zones => resolveTop(enters(card('Ravenous Sailback'), zones, person)).requests[0];
    expect(request({}).unavailable).toEqual([1]);
    expect(request({ aiBattlefield: [card('Bonesplitter', 'ai')] }).unavailable).toBeUndefined();
  });
});

describe('prowess in a list of keywords (CR 702.108)', () => {
  const pump = name => { const monk = card(name);
    return find(settle(fire(table({ playerBattlefield: [monk] }), { type: 'cast', controller: 'player', subject: card('Shock'), payload: {} })), monk.instanceId).tempPower || 0; };
  it('"Menace, prowess" triggers', () => { expect(pump('Sokka, Tenacious Tactician')).toBe(1); });
  it('"prowess, prowess" triggers twice', () => { expect(pump('Thor Odinson')).toBe(2); });
  it('a creature spell does not', () => {
    const monk = card('Sokka, Tenacious Tactician');
    expect(find(settle(fire(table({ playerBattlefield: [monk] }), { type: 'cast', controller: 'player', subject: card('Grizzly Bears'), payload: {} })), monk.instanceId).tempPower || 0).toBe(0);
  });
});

describe('a modal double-faced card that turns itself over (CR 701.27a)', () => {
  const turn = (state, count) => applyMutations(state, [{ type: 'TRANSFORM', cardId: 'player_Monica Rambeau', enteredAt: null, count }], 'player', {});
  it('Monica Rambeau becomes Photon, with her own mana value, and back', () => {
    const s = turn(table({ playerBattlefield: [card('Monica Rambeau')] }), 0);
    expect([s.playerBattlefield[0].name, s.playerBattlefield[0].cmc]).toEqual(['Photon, Living Light', 5]);
    expect(turn(s, 1).playerBattlefield[0].name).toMatch(/^Monica Rambeau/);
  });
  it('in a hand she is the front again (CR 712.8a)', () => {
    const s = applyMutations(turn(table({ playerBattlefield: [card('Monica Rambeau')] }), 0), [{ type: 'MOVE_CARD', cardId: 'player_Monica Rambeau', to: 'hand' }], 'player', {});
    expect([s.playerHand[0].name.split(' //')[0], s.playerHand[0].cmc]).toEqual(['Monica Rambeau', 3]);
  });
});

describe('what is not carried out in part', () => {
  it('"sacrifice it unless you return a basic land card …" (Harvest Wurm) is left unread', () => {
    const wurm = card('Harvest Wurm');
    expect(compileAbilities(wurm).some(a => a.effects.some(e => e.kind === 'unparsed'))).toBe(true);
    const s = enters(wurm, { playerGraveyard: [card('Forest')] });
    expect(resolveTop(s).handled).toBe(false);
  });
});
