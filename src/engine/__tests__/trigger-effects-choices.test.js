// A choice the printed text gives is asked of the player who has it.
import { describe, it, expect } from 'vitest';
import { zoneTargetCandidates, announcedItemSpec, chooseZoneTriggerTarget } from '../zoneTargets';
import { applyMutations, completeAsEntersChoice } from '../mutations';
import { onceNotDone } from '../abilityTriggers';
import { resumeRequest } from '../requests';
import { card, table, fire, resolveTop, settle, human, names } from './trigger-effects.fixture';

describe('"you may put a +1/+1 counter on each Plant" (Avenger of Zendikar)', () => {
  const plant = { instanceId: 'plant', owner: 'player', name: 'Plant Token', typeLine: 'Token Creature — Plant', isToken: true, power: '0', toughness: '1', counters: {} };
  const landfall = person => { const forest = card('Forest');
    return fire((person ? s => human(s, 'player') : s => s)(table({ playerBattlefield: [card('Avenger of Zendikar'), plant, forest] })), { type: 'landfall', controller: 'player', subject: forest }); };
  it('a person is asked', () => {
    const r = resolveTop(landfall(true));
    expect(r.requests.map(q => q.type)).toEqual(['mayGate']);
  });
  it('a computer seat takes the counters', () => {
    expect(settle(landfall(false)).playerBattlefield.find(c => c.instanceId === 'plant').counters['+1/+1']).toBe(1);
  });
});

describe('"you and target opponent each draw a card" (Flumph)', () => {
  const library = seat => [card('Divination', seat), card('Forest', seat)];
  const hurt = person => { const flumph = card('Flumph');
    return fire((person ? s => human(s, 'player') : s => s)(table({ playerBattlefield: [flumph], playerLibrary: library('player'), aiLibrary: library('ai'), ai2Library: library('ai2'), ai3Library: library('ai3') })),
      { type: 'damageReceived', controller: 'player', subject: flumph, payload: { damage: 1 } }); };
  it('a computer seat names one opponent, and both draw', () => {
    const s = settle(hurt(false));
    expect(s.playerHand).toHaveLength(1);
    expect(['ai', 'ai2', 'ai3'].map(seat => s[`${seat}Hand`].length).sort()).toEqual([0, 0, 1]);
  });
  it('a person names the opponent as the trigger goes on the stack (CR 603.3d)', () => {
    const s = hurt(true);
    expect(s.pendingZoneTarget?.controller).toBe('player');
    const item = s.stack.at(-1);
    expect(zoneTargetCandidates(s, announcedItemSpec(item), 'player').map(c => c.instanceId)).toEqual(['ai', 'ai2', 'ai3']);
    const done = settle(chooseZoneTriggerTarget(s, 'ai2'));
    expect([done.playerHand.length, done.aiHand.length, done.ai2Hand.length, done.ai3Hand.length]).toEqual([1, 0, 1, 0]);
  });
});

describe('"you may copy that spell. You may choose new targets for the copy" (Swarm Intelligence)', () => {
  const cast = (enchantment, spell, target, person = true) => {
    const s = table({ playerBattlefield: [enchantment], aiBattlefield: [card('Goblin Piker', 'ai'), card('Hill Giant', 'ai')],
      stack: [{ instanceId: spell.instanceId, card: spell, controller: 'player', targetCardId: target }] });
    return fire(person ? human(s, 'player') : s, { type: 'cast', controller: 'player', subject: spell, payload: { stackInstanceId: spell.instanceId } });
  };
  const answer = (state, index) => { const request = state.pendingResolutionChoice; return resumeRequest({ ...state, pendingResolutionChoice: null }, request, index).state; };
  const aims = state => state.stack.map(i => i.targetCardId);
  it('a person keeps the target, chooses another, or makes no copy', () => {
    const asked = resolveTop(cast(card('Swarm Intelligence'), card('Murder'), 'ai_Goblin Piker')).state;
    expect(asked.pendingResolutionChoice.labels).toHaveLength(3);
    expect([0, 1, 2].map(i => aims(answer(asked, i)))).toEqual([['ai_Goblin Piker', 'ai_Goblin Piker'], ['ai_Goblin Piker', 'ai_Hill Giant'], ['ai_Goblin Piker']]);
  });
  it('a spell without a target is copied or not', () => {
    const asked = resolveTop(cast(card('Swarm Intelligence'), card('Divination'), null)).state;
    expect([0, 1].map(i => names(answer(asked, i).stack.map(item => item.card)))).toEqual([['Divination', 'Divination'], ['Divination']]);
  });
  it('a computer seat copies', () => {
    expect(resolveTop(cast(card('Swarm Intelligence'), card('Divination'), null, false)).state.stack).toHaveLength(2);
  });
  it('"Do this only once each turn": the next spell asks again after a no, not after a yes (Cosmic Crucible, CR 603.2)', () => {
    const second = index => {
      const s = answer(resolveTop(cast(card('Cosmic Crucible'), card('Divination'), null)).state, index), again = card('Divination', 'player', { n: 2 });
      return fire({ ...s, stack: [{ instanceId: again.instanceId, card: again, controller: 'player' }] },
        { type: 'cast', controller: 'player', subject: again, payload: { stackInstanceId: again.instanceId } }).stack.length - 1;
    };
    expect([second(0), second(1)]).toEqual([0, 1]);
  });
});

describe('"Do this only once each turn" (CR 603.2)', () => {
  it('a discard that was declined is offered again (Irreverent Gremlin)', () => {
    const lions = n => card('Savannah Lions', 'player', { n });
    const enter = (s, subject) => applyMutations({ ...s, playerHand: [...s.playerHand, subject] }, [{ type: 'MOVE_CARD', cardId: subject.instanceId, to: 'battlefield' }], 'player', {});
    const asked = resolveTop(enter(human(table({ playerBattlefield: [card('Irreverent Gremlin')], playerHand: [card('Forest')], playerLibrary: [card('Divination')] }), 'player'), lions(1))).state;
    const after = ids => enter(resumeRequest({ ...asked, pendingResolutionChoice: null }, asked.pendingResolutionChoice, ids).state, lions(2)).stack.length;
    expect([after([]), after(['player_Forest'])]).toEqual([1, 0]);
  });
  it('the offer to draw carries what a no needs to give the ability back (Terrasymbiosis)', () => {
    const piker = card('Goblin Piker'), symbiosis = card('Terrasymbiosis');
    const grow = s => applyMutations(s, [{ type: 'ADD_COUNTER', cardId: piker.instanceId, counterType: '+1/+1', amount: 2 }], 'player', {});
    const s = grow(human(table({ playerBattlefield: [symbiosis, piker] }), 'player')), { requests } = resolveTop(s), empty = { ...s, stack: [] };
    expect(grow(empty).stack).toHaveLength(0);
    expect(grow(onceNotDone(empty, requests[0].sourceCard.instanceId, requests[0].onceAbility)).stack).toHaveLength(1);
  });
});

describe('a token with devour (Dragon Broodmother, CR 702.82)', () => {
  const upkeep = person => { const s = table({ playerBattlefield: [card('Dragon Broodmother'), card('Goblin Piker'), card('Hill Giant')] });
    return fire(person ? human(s, 'player') : s, { type: 'upkeep', controller: 'player' }); };
  it('a person says which creatures it devours', () => {
    const s = upkeep(true).stack.length ? resolveTop(upkeep(true)).state : upkeep(true);
    expect(s.pendingAsEntersChoice.optionLabels).toEqual(['Dragon Broodmother', 'Goblin Piker', 'Hill Giant']);
    const fed = completeAsEntersChoice(s, ['player_Goblin Piker', 'player_Hill Giant']);
    expect([names(fed.playerGraveyard), fed.playerBattlefield.at(-1).counters['+1/+1']]).toEqual([['Goblin Piker', 'Hill Giant'], 4]);
    expect(completeAsEntersChoice(s, []).playerBattlefield).toHaveLength(4);
  });
  it('a computer seat keeps its cards', () => {
    expect(names(settle(upkeep(false)).playerBattlefield).slice(0, 3)).toEqual(['Dragon Broodmother', 'Goblin Piker', 'Hill Giant']);
  });
});
