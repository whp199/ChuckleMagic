import {describe, it, expect, vi, afterEach} from 'vitest';
import {completeLibraryEntry} from '../../engine/libraryEntry';
import {applyMutations, completeAsEntersChoice} from '../../engine/mutations';
import {resolveScriptedItem} from '../../engine/resolution';
import {resolveRevealEntry} from '../../engine/revealEntry';
import {resolveSacrificeRoll} from '../../engine/sacrificeRoll';
import {answerResolutionChoice} from '../../engine/resolutionChoices';
import * as gameEngine from '../gameEngine';
import {fromView, viewFor} from '../../engine/mirror';
import {preconCard as card, podState, seats} from '../../engine/__tests__/precon-helpers';
import {toScenario, loadScenario} from '../scenario';
import {canRestorePendingRequests} from '../captureEligibility';

const json = value => JSON.parse(JSON.stringify(value));
const setup = (controller = 'player', human = true) => {
  const state = podState();
  state.seats[controller].kind = human ? 'human' : 'ai';
  state.entryOrdinal = 20;
  const hostSide = seats.find(side => side !== controller);
  state[hostSide + 'Battlefield'] = [card('Bosh, Iron Golem', hostSide, {enteredAt: 1, keywords: ['Hexproof', 'Shroud']})];
  const aura = card("Dead Man's Chest", controller);
  const tail = card('Forest', controller);
  state[controller + 'Library'] = [aura, tail];
  const spell = {instanceId: controller + '_tutor', owner: controller, name: 'Aura Entry Fixture', typeLine: 'Sorcery', rulesText: '', manaCost: ''};
  const item = {instanceId: controller + '_tutor_item', card: spell, controller};
  state.stack = [item];
  const data = {controller, assignments: {battlefield: [aura]}, newLibrary: [tail],
    request: {card: spell, newStack: [], slotConfig: [{id: 'battlefield', tapped: false}]}};
  return {state, aura, tail, spell, item, data, host: state[hostSide + 'Battlefield'][0]};
};
const finish = state => {
  let next = state;
  for (let index = 0; next.pendingAsEntersChoice && index < 8; index++) {
    const request = next.pendingAsEntersChoice;
    next = completeAsEntersChoice(next, request.kind === 'cardName' ? 'Sol Ring' : request.options[0]);
  }
  expect(next.pendingAsEntersChoice).toBeFalsy();
  return next;
};
afterEach(() => vi.restoreAllMocks());

describe('Aura library entry transactions', () => {
  it.each(seats)('%s retains original library and stack until a non-targeted legal attachment is answered', controller => {
    const {state, aura, tail, spell, data, host} = setup(controller);
    const pending = completeLibraryEntry(state, data);
    expect(pending.pendingAsEntersChoice?.kind).toBe('auraAttachment');
    expect(pending[controller + 'Library']).toEqual([aura, tail]);
    expect(pending.stack).toEqual(state.stack);
    expect(pending[controller + 'Battlefield']).toEqual([]);
    expect(pending[controller + 'Graveyard']).toEqual([]);
    const done = finish(json(pending));
    expect(done[controller + 'Battlefield']).toHaveLength(1);
    expect(done[controller + 'Battlefield'][0]).toMatchObject({instanceId: aura.instanceId, attachedTo: host.instanceId});
    expect(done[controller + 'Library']).toEqual([tail]);
    expect(done[controller + 'Graveyard'].filter(card => card.instanceId === spell.instanceId)).toHaveLength(1);
    expect(done.stack).toEqual([]);
  });

  it('rejects stale/invalid answers, then serializes and mirrors the same pending transaction', async () => {
    const {state, data} = setup();
    const pending = completeLibraryEntry(state, data);
    expect(completeAsEntersChoice(pending, {kind: 'permanent', cardId: 'not_present', enteredAt: 1})).toBe(pending);
    const snapshot = json(toScenario(pending, {mode: 'capture'}));
    const restored = await loadScenario(snapshot);
    expect(restored.exactCapture).toBe(true);
    expect(restored.state).toEqual(json(pending));
    for (const side of seats) expect(fromView(viewFor(restored.state, side), side)).toEqual(restored.state);
    expect(finish(restored.state)).toEqual(finish(json(pending)));
    expect(canRestorePendingRequests(pending)).toBe(true);
  });

  it('keeps a hostless selected Aura in the search library and still disposes the spell once', () => {
    const {state, data, aura, tail, spell} = setup();state.aiBattlefield = [];
    const done = completeLibraryEntry(state, data);
    expect(done.pendingAsEntersChoice).toBeFalsy();
    expect(done.playerBattlefield).toEqual([]);
    expect(done.playerLibrary.map(card => card.instanceId).sort()).toEqual([aura.instanceId, tail.instanceId].sort());
    expect(done.playerGraveyard.map(card => card.instanceId)).toEqual([spell.instanceId]);
    expect(done.entryOrdinal).toBe(20);
  });

  it('does not attach to a creature arriving in the same selected batch', () => {
    const {state, data, aura, tail} = setup();state.aiBattlefield = [];
    const creature = card('Burnished Hart', 'player');state.playerLibrary.splice(1, 0, creature);
    data.assignments.battlefield.push(creature);
    const done = completeLibraryEntry(state, data);
    expect(done.playerBattlefield.map(card => card.instanceId)).toEqual([creature.instanceId]);
    expect(done.playerLibrary.map(card => card.instanceId).sort()).toEqual([aura.instanceId, tail.instanceId].sort());
  });

  it('preflights an Aura and a name choice together before moving either selected card', () => {
    const {state, data, aura} = setup();
    const revoker = card('Phyrexian Revoker', 'player');state.playerLibrary.push(revoker);
    data.assignments.battlefield.push(revoker);
    let next = completeLibraryEntry(state, data);
    expect(next.playerLibrary).toEqual(state.playerLibrary);expect(next.playerBattlefield).toEqual([]);
    const first = next.pendingAsEntersChoice;
    next = completeAsEntersChoice(next, first.kind === 'cardName' ? 'Sol Ring' : first.options[0]);
    expect(next.pendingAsEntersChoice).toBeTruthy();
    expect(next.playerLibrary).toEqual(state.playerLibrary);expect(next.playerBattlefield).toEqual([]);
    next = finish(json(next));
    expect(next.playerBattlefield.map(card => card.instanceId).sort()).toEqual([aura.instanceId, revoker.instanceId].sort());
    expect(next.playerBattlefield.find(card => card.instanceId === revoker.instanceId).chosenCardName).toBe('Sol Ring');
  });

  it('continues a refused pending move after its source or every legal host disappears', () => {
    for (const remove of ['source', 'host']) {
      const {state, data, aura, spell} = setup();
      let pending = completeLibraryEntry(state, data);
      if (remove === 'source') pending = {...pending, playerLibrary: pending.playerLibrary.filter(c => c.instanceId !== aura.instanceId), playerExile: [aura]};
      else pending = {...pending, aiBattlefield: []};
      const done = completeAsEntersChoice(pending, null);
      expect(done.pendingAsEntersChoice).toBeFalsy();expect(done.playerBattlefield).toEqual([]);
      expect(done.playerGraveyard.filter(card => card.instanceId === spell.instanceId)).toHaveLength(1);
      if (remove === 'source') expect(done.playerExile).toEqual([aura]);
      else expect(done.playerLibrary.some(card => card.instanceId === aura.instanceId)).toBe(true);
    }
  });

  it('a failed look-pick leaves the Aura in place while routing only the other looked cards to the bottom', () => {
    const {state, data, aura, tail} = setup();state.aiBattlefield = [];
    const lookedRest = card('Swamp', 'player');state.playerLibrary = [aura, lookedRest, tail];
    data.newLibrary = [lookedRest];data.request = {...data.request, mode: 'lookPick', lookedIds: [aura.instanceId, lookedRest.instanceId]};
    const done = completeLibraryEntry(state, data);
    expect(done.playerLibrary).toEqual([aura, tail, lookedRest]);
  });

  it('keeps a mixed Aura/clone batch in its library through copy and attachment choices', () => {
    const {state, data, aura} = setup();
    const clone = card('Burnished Hart', 'player', {rulesText: 'You may have this creature enter as a copy of any creature on the battlefield.'});
    state.playerLibrary.push(clone);data.assignments.battlefield.unshift(clone);
    let next = completeLibraryEntry(state, data);
    expect(next.pendingCardPick?.action).toBe('enterAsCopy');
    expect(next.playerLibrary).toEqual(state.playerLibrary);expect(next.playerBattlefield).toEqual([]);
    const request = next.pendingCardPick;
    next = applyMutations({...json(next), pendingCardPick: null}, [{type: 'ENTER_AS_COPY', ...request.rider, copyOfId: null}], 'player');
    expect(next.pendingAsEntersChoice?.kind).toBe('auraAttachment');
    expect(next.playerLibrary).toEqual(state.playerLibrary);expect(next.playerBattlefield).toEqual([]);
    next = finish(json(next));
    expect(next.playerBattlefield.map(card => card.instanceId).sort()).toEqual([clone.instanceId, aura.instanceId].sort());
    expect(next.playerLibrary).toHaveLength(1);
  });

  it('restoring never advertises unverified or malformed Aura continuations as resumable', () => {
    const {state, data} = setup();const pending = completeLibraryEntry(state, data);
    for (const modify of [
      request => {request.deferredTransaction.resumeKey = 'unverified';},
      request => {request.deferredTransaction.origin.zoneKey = 'aiHand';},
      request => {request.options = ['Bosh, Iron Golem'];},
      request => {request.deferredTransaction.payload.assignments.battlefield = [];},
      request => {request.deferredTransaction.payload.callback = () => {};},
      request => {request.deferredBatch = {};}
    ]) {
      const invalid = json(pending);modify(invalid.pendingAsEntersChoice);
      expect(canRestorePendingRequests(invalid)).toBe(false);
    }
  });
});

describe('Aura Practice search/look routes', () => {
  it.each(seats)('%s searches for a payable Aura attachment without targeting shroud or hexproof', controller => {
    const {state, aura, host} = setup(controller, false);
    // The direct search grammar also serves generic enchantment-to-battlefield effects.
    const tutor = {instanceId: controller + '_search', owner: controller, name: 'Aura Search Fixture', typeLine: 'Sorcery', rulesText: 'Search your library for an enchantment card, put it onto the battlefield, then shuffle.'};
    const item = {instanceId: controller + '_search_item', controller, card: tutor};state.stack = [item];
    const result = resolveScriptedItem(state, item, {});
    expect(result.handled).toBe(true);expect(result.requests).toBeUndefined();
    expect(result.state[controller + 'Battlefield'][0]).toMatchObject({instanceId: aura.instanceId, attachedTo: host.instanceId});
    expect(result.state[controller + 'Library']).toHaveLength(1);
    expect(result.state[controller + 'Graveyard'].map(card => card.instanceId)).toEqual([tutor.instanceId]);
  });

  it('an AI look-pick chooses a legal Aura and preserves the unlooked library order', () => {
    const {state, aura, host, tail} = setup('ai', false);
    const original = {instanceId: 'ai_look_source', owner: 'ai', name: 'Aura Look Fixture', typeLine: 'Creature — Human', rulesText: 'When Aura Look Fixture enters, look at the top two cards of your library. You may put an enchantment card from among them onto the battlefield. Put the rest on the bottom of your library in a random order.'};
    const looked = card('Swamp', 'ai');state.aiLibrary = [aura, looked, tail];
    const item = {instanceId: 'ai_look_item', controller: 'ai', card: {...original, isTrigger: true, originalCard: original, typeLine: 'Triggered Ability'}, triggerContext: {eventType: 'etb'}};state.stack = [item];
    const result = resolveScriptedItem(state, item, {});
    expect(result.handled).toBe(true);expect(result.requests).toBeUndefined();
    expect(result.state.aiBattlefield[0]).toMatchObject({instanceId: aura.instanceId, attachedTo: host.instanceId});
    expect(result.state.aiLibrary).toEqual([tail, looked]);
  });

  it('passes over a hostless Aura when a useful legal enchantment can enter instead', () => {
    const {state, aura} = setup('ai', false);state.playerBattlefield = [];
    const other = card('Sol Ring', 'ai', {typeLine: 'Enchantment', rulesText: '', cmc: 1});
    state.aiLibrary = [aura, other];
    const tutor = {instanceId: 'ai_search', owner: 'ai', name: 'Aura Search Fixture', typeLine: 'Sorcery', rulesText: 'Search your library for an enchantment card, put it onto the battlefield, then shuffle.'};
    const item = {instanceId: 'ai_search_item', controller: 'ai', card: tutor};state.stack = [item];
    const done = resolveScriptedItem(state, item, {}).state;
    expect(done.aiBattlefield.map(card => card.instanceId)).toEqual([other.instanceId]);
    expect(done.aiLibrary).toEqual([aura]);
  });
});

describe('reveal entry continuation', () => {
  it('does not damage, bottom the remainder, or pop its source until attachment is ready', () => {
    const {state, aura, tail, item} = setup();
    const source = card('Burnished Hart', 'player');item.card = {...source, isTrigger: true, originalCard: source, typeLine: 'Triggered Ability'};
    const miss = card('Swamp', 'player');state.playerLibrary = [miss, aura, tail];
    const pending = resolveRevealEntry(state, item, {cardType: 'enchantment'});
    expect(pending.pendingAsEntersChoice?.kind).toBe('auraAttachment');
    expect(pending.playerLibrary).toEqual([miss, aura, tail]);expect(pending.playerLife).toBe(40);expect(pending.stack).toEqual([item]);
    const done = finish(json(pending));
    expect(done.playerLife).toBe(38);expect(done.playerLibrary).toEqual([tail, miss]);
    expect(done.stack).toEqual([]);expect(done.playerBattlefield.map(card => card.instanceId)).toEqual([aura.instanceId]);
  });

  it('serializes a normal MOVE_CARD Aura request with its later instruction exactly once', async () => {
    const {state, aura} = setup();state.playerLibrary = [];state.playerGraveyard = [aura];state.stack = [];
    const pending = applyMutations(state, [{type: 'MOVE_CARD', cardId: aura.instanceId, to: 'battlefield', controller: 'player'},
      {type: 'DRAW_CARDS', target: 'player', amount: 0}, {type: 'CHANGE_LIFE', target: 'player', amount: 3}], 'player');
    expect(pending.pendingAsEntersChoice?.kind).toBe('auraAttachment');expect(pending.playerLife).toBe(40);
    const restored = await loadScenario(json(toScenario(pending, {mode: 'capture'})));
    expect(canRestorePendingRequests(pending)).toBe(true);
    const done = finish(restored.state);expect(done.playerLife).toBe(43);
    expect(done.playerGraveyard).toEqual([]);expect(done.playerBattlefield).toHaveLength(1);
  });

  it('a no-host reveal retains the selected Aura while still applying damage and the printed remainder', () => {
    const {state, aura, tail, item} = setup();state.aiBattlefield = [];
    const source = card('Burnished Hart', 'player');item.card = {...source, isTrigger: true, originalCard: source, typeLine: 'Triggered Ability'};
    const miss = card('Swamp', 'player');state.playerLibrary = [miss, aura, tail];
    const done = resolveRevealEntry(state, item, {cardType: 'enchantment'});
    expect(done.playerLibrary).toEqual([aura, tail, miss]);expect(done.playerLife).toBe(38);
    expect(done.playerBattlefield).toEqual([]);expect(done.stack).toEqual([]);
  });

  it('sacrifice-and-return preserves a copied Aura’s graveyard origin and rolls only once across JSON', () => {
    const roll = vi.spyOn(gameEngine, 'rollDice').mockReturnValue([20]);
    const {state, aura} = setup();state.playerLibrary = [];state.stack = [];
    // A creature copy may choose an Aura when it returns. Its copy decision
    // precedes the attachment decision, and neither may repeat the die roll.
    const clone = card('Burnished Hart', 'player', {rulesText: 'You may have this creature enter as a copy of any artifact on the battlefield.'});
    state.aiBattlefield[0].isToken = true;
    state.playerBattlefield = [clone];state.aiBattlefield.push({...aura, typeLine: 'Artifact Enchantment — Aura', instanceId: 'ai_chest', owner: 'ai', attachedTo: clone.instanceId, enteredAt: 2});
    const item = {instanceId: 'player_danse_item', controller: 'player', card: card('Danse Macabre', 'player')};state.stack = [item];
    let next = resolveSacrificeRoll(state, item, {sides: 20, threshold: 15, highMax: 2}).state;
    next = answerResolutionChoice(next, [clone.instanceId]);
    next = answerResolutionChoice(next, [clone.instanceId]);
    expect(next.pendingResolutionChoice?.payload.stage).toBe('clone');
    next = answerResolutionChoice(next, ['ai_chest']);
    expect(next.pendingAsEntersChoice?.kind).toBe('auraAttachment');
    expect(next.playerGraveyard.some(card => card.instanceId === clone.instanceId)).toBe(true);
    expect(next.stack.some(entry => entry.instanceId === item.instanceId)).toBe(true);
    const done = finish(json(next));
    expect(roll).toHaveBeenCalledTimes(1);
    expect(done.playerBattlefield.find(card => card.instanceId === clone.instanceId)?.name).toBe("Dead Man's Chest");
    expect(done.playerGraveyard.filter(card => card.name === 'Danse Macabre')).toHaveLength(1);
  });
});
