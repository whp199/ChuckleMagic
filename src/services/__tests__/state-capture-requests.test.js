import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadScenario, toScenario } from '../scenario';
import { loadMatch, saveMatch } from '../matchPersistence';
import { canRestorePendingRequests } from '../captureEligibility';
import { PENDING_REQUEST_SLOTS } from '../../engine/requests';
import { fetchCardDetails } from '../scryfall';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { applyMutations, completeAsEntersChoice, enterBattlefield } from '../../engine/mutations';
import { emitEvent } from '../../engine/events';
import { resolveScriptedItem } from '../../engine/resolution';
import { answerResolutionChoice } from '../../engine/resolutionChoices';
import { chooseZoneTriggerTarget } from '../../engine/zoneTargets';
import { allocateMana } from '../../engine/manaAllocation';
import { fromView, viewFor } from '../../engine/mirror';
import { computeStatics } from '../../engine/statics';
import { parseManaCost, solveManaPayment } from '../rules';
import { payManaPool, emptyManaAtBoundary } from '../../engine/manaPool';
import { preconCard as card, podState, seats } from '../../engine/__tests__/precon-helpers';

vi.mock('../scryfall', () => ({ fetchCardDetails: vi.fn(async name => {
  const { preconCard } = await import('../../engine/__tests__/precon-helpers');
  return preconCard(name);
}) }));

const json = value => JSON.parse(JSON.stringify(value));
const resolve = state => {
  const result = resolveScriptedItem(state, state.stack.at(-1), {});
  expect(result.handled).toBe(true);
  return result.state;
};
const roundTrip = async state => {
  const calls = fetchCardDetails.mock.calls.length;
  const { state: loaded, warnings } = await loadScenario(json(toScenario(state, { mode: 'capture' })));
  expect(warnings).toEqual([]);
  expect(loaded).toStrictEqual(json(state));
  expect(loaded).not.toBe(state);
  expect(fetchCardDetails).toHaveBeenCalledTimes(calls);
  return loaded;
};
const saveReload = async state => {
  expect(await saveMatch(state)).toEqual({ ok: true });
  const loaded = await loadMatch();
  expect(loaded).toStrictEqual(json(state));
  return loaded;
};
const base = () => {
  const state = podState();
  state.entryOrdinal = 20;
  state.landsPlayedThisTurn = 1;
  for (const side of seats) state[side + 'Library'] = Array.from({ length: 24 }, (_, index) =>
    card(['Forest', 'Island', 'Swamp'][index % 3], side, { instanceId: `${side}_library_${index}` }));
  return state;
};
const pendingRevoker = () => {
  const state = base(); state.seats.player.kind = 'human';
  state.aiBattlefield = [card('Sol Ring', 'ai')];
  return enterBattlefield(state, card('Phyrexian Revoker', 'player'), 'player');
};
const duskState = (deathObservers = false) => {
  const state = base(); state.activePlayer = 'ai2'; state.priorityPlayer = 'ai2';
  for (const side of seats) {
    state.seats[side].kind = 'human';
    state[side + 'Hand'] = [card('Forest', side), card('Steel Hellkite', side)];
    state[side + 'Battlefield'] = [card(deathObservers && side !== 'ai2' ? 'Assault Intercessor' : 'Solemn Simulacrum', side, { enteredAt: 1 })];
  }
  const source = card('Dusk Mangler', 'ai2', { enteredAt: 2 });
  state.ai2Battlefield.push(source);
  return emitEvent(state, { type: 'etb', controller: 'ai2', subject: source }).state;
};
const finishOpponentSequence = state => {
  let next = state;
  for (let n = 0; next.pendingResolutionChoice?.resumeKey === 'opponentSequence' && n < 10; n++) {
    const request = next.pendingResolutionChoice;
    next = answerResolutionChoice(next, request.cards.slice(0, request.min).map(c => c.instanceId));
  }
  expect(next.pendingResolutionChoice?.resumeKey).not.toBe('opponentSequence');
  return next;
};
const pendingDaredevil = () => {
  const state = base(); state.seats.player.kind = 'human';
  state.ai3Graveyard = [card('Explore', 'ai3')];
  state.stack = [{ instanceId: 'daredevil-spell', controller: 'player', card: card('Dire Fleet Daredevil', 'player') }];
  return resolve(state);
};
const pendingKlauth = () => {
  const state = base(); state.seats.player.kind = 'human';
  const klauth = card('Klauth, Unrivaled Ancient', 'player', { attacking: 'ai3', enteredAt: 1 });
  state.playerBattlefield = [klauth];
  return resolve(emitEvent(state, { type: 'attack', controller: 'player', subject: klauth }).state);
};

beforeEach(() => {
  fetchCardDetails.mockClear();
  const stored = new Map();
  vi.stubGlobal('localStorage', { setItem: (key, value) => stored.set(key, value), getItem: key => stored.get(key) ?? null });
});
afterEach(() => vi.unstubAllGlobals());

describe('Exact captures resume real engine-owned requests', () => {
  it.each(seats)('preserves a pending Revoker choice through JSON and the %s view', async viewer => {
    const pending = pendingRevoker();
    expect(pending.pendingAsEntersChoice).toMatchObject({ kind: 'cardName', chosen: null, controller: 'player' });
    const loaded = fromView(await roundTrip(viewFor(pending, viewer)), viewer);
    expect(loaded).toStrictEqual(json(pending));
    const done = completeAsEntersChoice(loaded, 'Sol Ring');
    expect(done.playerBattlefield).toHaveLength(1);
    expect(done.playerBattlefield[0]).toMatchObject({ instanceId: 'player_Phyrexian Revoker', chosenCardName: 'Sol Ring' });
    expect(done.pendingAsEntersChoice).toBeNull();
    expect(solveManaPayment(parseManaCost('{1}'), {}, done.aiBattlefield, 0, { staticsMap: computeStatics(done) }).ok).toBe(false);
  });

  it('resumes a deferred Revoker entry plus following draw exactly once through match autosave data', async () => {
    let state = base(); state.seats.player.kind = 'human';
    state.aiBattlefield = [card('Sol Ring', 'ai')];
    state.playerGraveyard = [card('Phyrexian Revoker', 'player')];
    state = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'player_Phyrexian Revoker', to: 'battlefield', controller: 'player' },
      { type: 'DRAW_CARDS', controller: 'player', amount: 1 }], 'player');
    const loaded = await saveReload(await roundTrip(state));
    expect(loaded.playerLibrary).toHaveLength(24);
    const done = completeAsEntersChoice(loaded, 'Sol Ring');
    expect(done.playerBattlefield.map(c => c.name)).toEqual(['Phyrexian Revoker']);
    expect(done.playerLibrary).toHaveLength(23);
    expect(done.playerHand.map(c => c.instanceId)).toEqual(['player_library_0']);
    expect(completeAsEntersChoice(done, 'Sol Ring')).toBe(done);
  });

  it.each(seats)('continues Dusk’s partially answered opponent walk through the %s view', async viewer => {
    let state = resolve(duskState());
    const first = state.pendingResolutionChoice;
    expect(first).toMatchObject({ resumeKey: 'opponentSequence', payload: { stage: 'sacrifice' } });
    state = answerResolutionChoice(state, [first.cards[0].instanceId]);
    expect(state.pendingResolutionChoice.answers).toHaveLength(1);
    const loaded = fromView(await roundTrip(viewFor(state, viewer)), viewer);
    const done = finishOpponentSequence(loaded);
    const uninterrupted = finishOpponentSequence(json(state));
    // Existing stack IDs are retained. Any new death trigger IDs are freshly
    // generated on both paths, so compare their actual source/effect order.
    expect(done.stack.map(i => [i.controller, i.card.originalCard.name, i.card.rulesText]))
      .toEqual(uninterrupted.stack.map(i => [i.controller, i.card.originalCard.name, i.card.rulesText]));
    for (const opponent of ['ai3', 'player', 'ai']) {
      expect(done[opponent + 'Life']).toBe(36);
      expect(done[opponent + 'Hand'].map(c => c.name)).toEqual(['Steel Hellkite']);
      expect(done[opponent + 'Battlefield']).toEqual([]);
      expect(done[opponent + 'Graveyard'].map(c => c.name)).toEqual(['Solemn Simulacrum', 'Forest']);
      expect(done[opponent + 'Library']).toHaveLength(24);
    }
    expect(done.stack).toHaveLength(3);
  });

  it('autosave preserves Dusk’s discard-stage continuation and previously paid sacrifices', async () => {
    let state = resolve(duskState());
    while (state.pendingResolutionChoice?.payload.stage === 'sacrifice') {
      const request = state.pendingResolutionChoice;
      state = answerResolutionChoice(state, [request.cards[0].instanceId]);
    }
    expect(state.pendingResolutionChoice.payload.stage).toBe('discard');
    const done = finishOpponentSequence(await saveReload(state));
    expect(done.pendingResolutionChoice).toBeNull();
    expect(done.playerLife).toBe(36);
    expect(done.playerGraveyard.filter(c => c.name === 'Solemn Simulacrum')).toHaveLength(1);
    expect(done.stack.filter(i => i.card.originalCard?.name === 'Solemn Simulacrum')).toHaveLength(3);
  });

  it('keeps controller order and exact trigger IDs while ordering real simultaneous death triggers', async () => {
    let state = finishOpponentSequence(resolve(duskState(true)));
    expect(state.pendingResolutionChoice).toMatchObject({ resumeKey: 'triggerOrder', controller: 'ai3' });
    const originalIds = state.stack.map(i => i.instanceId);
    for (const controller of ['ai3', 'player', 'ai']) {
      state = await saveReload(await roundTrip(state));
      expect(state.pendingResolutionChoice.controller).toBe(controller);
      const selected = state.pendingResolutionChoice.cards.at(-1).instanceId;
      state = answerResolutionChoice(state, [selected]);
      expect(state.stack.filter(i => i.controller === controller).at(-1).instanceId).toBe(selected);
    }
    expect(state.pendingResolutionChoice).toBeNull();
    expect(state.stack.map(i => i.instanceId).sort()).toEqual([...originalIds].sort());
    expect(state.stack.every(i => i.card.originalCard.name === 'Assault Intercessor')).toBe(true);
  });

  it('restores Daredevil’s pending graveyard target and resumes its linked stack item', async () => {
    const pending = pendingDaredevil();
    expect(pending.pendingZoneTarget).toMatchObject({ controller: 'player', stackItemId: pending.stack[0].instanceId });
    const loaded = await saveReload(await roundTrip(pending));
    const chosen = chooseZoneTriggerTarget(loaded, ['ai3_Explore']);
    expect(chosen.pendingZoneTarget).toBeNull();
    expect(chosen.stack[0]).toMatchObject({ targetCardId: 'ai3_Explore', zoneTargetAnnounced: true });
    const done = resolve(chosen);
    expect(done.ai3Graveyard).toEqual([]);
    expect(done.ai3Exile[0]).toMatchObject({ instanceId: 'ai3_Explore', castPermission: { by: 'player', anyType: true, free: false } });
  });

  it('restores Klauth’s pending allocation with its frozen amount and spending restriction', async () => {
    const state = pendingKlauth();
    expect(state.pendingManaAllocation).toMatchObject({ amount: 4, controller: 'player', restriction: { spellOnly: true } });
    const done = allocateMana(await saveReload(await roundTrip(state)), { R: 1, G: 2, U: 1 });
    expect(done.pendingManaAllocation).toBeNull();
    expect(done.playerManaPool).toMatchObject({ R: 1, G: 2, U: 1 });
    expect(done.playerManaPool.lots[0].restriction).toEqual({ spellOnly: true });
    expect(solveManaPayment(parseManaCost('{1}'), done.playerManaPool, []).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{1}{G}'), done.playerManaPool, [], 0, { spell: card('Explore') }).ok).toBe(true);
  });
});

describe('A narrow allowlist for restoring pending requests in Tabletop', () => {
  it('allows a quiet board and empty request lists', () => {
    expect(canRestorePendingRequests(base())).toBe(true);
    expect(canRestorePendingRequests({ ...base(), pendingTaxRequests: [], pendingAsEntersChoice: null })).toBe(true);
    expect(canRestorePendingRequests(null)).toBe(false);
  });

  it('refuses a board with a program error still to be answered', () => {
    expect(canRestorePendingRequests({ ...base(), engineFault: { id: 'f1', item: null, seat: 'ai', step: 'main1', tries: 1 } })).toBe(false);
  });

  it.each([
    ['Revoker naming', pendingRevoker],
    ['Dusk opponent sequence', () => resolve(duskState())],
    ['controller trigger order', () => finishOpponentSequence(resolve(duskState(true)))],
    ['announced graveyard target', pendingDaredevil],
    ['Klauth allocation', pendingKlauth]
  ])('allows verified %s requests before and after both persistence paths', async (_name, fixture) => {
    const state = fixture();
    expect(canRestorePendingRequests(state)).toBe(true);
    expect(canRestorePendingRequests(await roundTrip(state))).toBe(true);
    expect(canRestorePendingRequests(await saveReload(state))).toBe(true);
  });

  it.each(PENDING_REQUEST_SLOTS.filter(spec => !['pendingAsEntersChoice', 'pendingResolutionChoice', 'pendingZoneTarget', 'pendingManaAllocation'].includes(spec.key)))(
    'rejects an occupied unverified $key without blocking its empty form', spec => {
      expect(canRestorePendingRequests({ ...base(), [spec.key]: spec.list ? [{ side: 'player' }] : { side: 'player' } })).toBe(false);
      expect(canRestorePendingRequests({ ...base(), [spec.key]: spec.list ? [] : null })).toBe(true);
    });

  it.each(PENDING_REQUEST_SLOTS)('rejects malformed values in $key', spec => {
    expect(canRestorePendingRequests({ ...base(), [spec.key]: true })).toBe(false);
    expect(canRestorePendingRequests({ ...base(), [spec.key]: 'pending' })).toBe(false);
    expect(canRestorePendingRequests({ ...base(), [spec.key]: spec.list ? {} : [] })).toBe(false);
  });

  it.each(['isSearchingLibrary', 'isBrainstorming'])('rejects raw %s work that needs local UI state', flag => {
    expect(canRestorePendingRequests({ ...base(), [flag]: true })).toBe(false);
  });

  it('rejects partial and unknown continuations even beside a verified request', () => {
    const state = pendingRevoker();
    expect(canRestorePendingRequests({ ...state, pendingWardRequests: [{ who: 'player' }] })).toBe(false);
    expect(canRestorePendingRequests({ ...state, pendingAsEntersChoice: { ...state.pendingAsEntersChoice, deferredEntry: undefined } })).toBe(false);
    const dusk = resolve(duskState());
    expect(canRestorePendingRequests({ ...dusk, pendingResolutionChoice: { ...dusk.pendingResolutionChoice, resumeKey: 'future-unsupported' } })).toBe(false);
    expect(canRestorePendingRequests({ ...dusk, pendingResolutionChoice: { ...dusk.pendingResolutionChoice, payload: {} } })).toBe(false);
  });

  it('rejects a missing linked trigger and an unpaid counter-mana continuation', () => {
    expect(canRestorePendingRequests({ ...pendingDaredevil(), stack: [] })).toBe(false);
    const klauth = pendingKlauth();
    expect(canRestorePendingRequests({ ...klauth, pendingManaAllocation: { ...klauth.pendingManaAllocation, kind: 'counterMana' } })).toBe(false);
    expect(canRestorePendingRequests({ ...klauth, pendingManaAllocation: { ...klauth.pendingManaAllocation, amount: -1 } })).toBe(false);
  });

  it('fails closed on an imported malformed target ability instead of throwing', () => {
    const state = pendingDaredevil();
    state.stack[0].card.ability = { announcedModes: true, modes: {} };
    expect(canRestorePendingRequests(state)).toBe(false);
  });

  it.each([() => {}, new Map(), Number.POSITIVE_INFINITY])('rejects nonserializable request continuation values', bad => {
    const state = pendingRevoker(); state.pendingAsEntersChoice.unrestorable = bad;
    expect(canRestorePendingRequests(state)).toBe(false);
  });

  it('refuses cycles and getters without invoking stored code', () => {
    const state = pendingRevoker(), getter = vi.fn(() => 'unsafe');
    Object.defineProperty(state.pendingAsEntersChoice, 'callback', { enumerable: true, get: getter });
    expect(canRestorePendingRequests(state)).toBe(false);
    expect(getter).not.toHaveBeenCalled();
    const cyclic = pendingRevoker(); cyclic.pendingAsEntersChoice.loop = cyclic.pendingAsEntersChoice;
    expect(canRestorePendingRequests(cyclic)).toBe(false);
  });

  it('rejects missing array entries whose meaning would change to null on reload', () => {
    const state = resolve(duskState());
    state.pendingResolutionChoice.remainingSeats = new Array(2);
    expect(canRestorePendingRequests(state)).toBe(false);
    state.pendingResolutionChoice.remainingSeats = [undefined];
    expect(canRestorePendingRequests(state)).toBe(false);
  });
});

describe('Practice and linked resources after an exact capture', () => {
  it.each(seats)('chooses the same legal action and spends retained permitted mana as %s', async side => {
    const owner = seats.find(seat => seat !== side);
    let state = base(); state.activePlayer = side; state.priorityPlayer = side;
    state[owner + 'Library'].unshift(card('Sun Titan', owner));
    state = applyMutations(state, [{ type: 'EXILE_TOP', from: owner, amount: 1,
      castPermission: { by: side, free: false, anyColor: true, anyType: true, sourceName: "Dead Man's Chest" } },
    { type: 'ADD_MANA', controller: side, mana: { R: 7 }, restriction: { spellOnly: true }, retainThroughTurn: 4 }], side);
    const loaded = await roundTrip(state), view = viewFor(loaded, side);
    const action = generateDummyActions(view).actions.find(a => a.type === 'CAST_SPELL');
    expect(action).toBeTruthy();
    expect(generateDummyActions(view)).toEqual(generateDummyActions(viewFor(state, side)));
    expect(validateAiAction(view, action).ok).toBe(true);
    const done = fromView(applyAiAction(view, action).state, side);
    expect(done.stack.at(-1).card).toMatchObject({ name: 'Sun Titan', owner, instanceId: owner + '_Sun Titan' });
    expect(done[side + 'ManaPool'].R).toBe(1);
    expect(done[side + 'ManaPool'].lots[0].mana.R).toBe(1);
    expect(done[owner + 'Exile']).toEqual([]);
    expect(done[owner + 'Library']).toHaveLength(24);
  });

  it('keeps attachment and mana-lot references intact without refetching or reminting', async () => {
    let state = base();
    const host = card('Solemn Simulacrum', 'ai3', { enteredAt: 7 });
    state.ai3Battlefield = [host];
    state.ai2Battlefield = [card("Dead Man's Chest", 'ai2', { attachedTo: host.instanceId, attachedAt: host.enteredAt })];
    state = applyMutations(state, [{ type: 'ADD_MANA', controller: 'ai2', mana: { G: 3 }, retainThroughTurn: 4 }], 'ai2');
    const loaded = await roundTrip(state);
    expect(loaded.ai2Battlefield[0].attachedTo).toBe(loaded.ai3Battlefield[0].instanceId);
    const payment = solveManaPayment(parseManaCost('{1}{G}'), loaded.ai2ManaPool, []);
    const paid = payManaPool(loaded.ai2ManaPool, payment);
    expect(emptyManaAtBoundary(paid, 4).G).toBe(1);
    expect(emptyManaAtBoundary(paid, 5).G).toBe(0);
    expect(paid.lots[0].id).toBe(state.ai2ManaPool.lots[0].id);
  });

  it('keeps legacy named scenarios on the ordinary card lookup and ID minting path', async () => {
    const { state } = await loadScenario({ name: 'legacy-named', player: { hand: ['Sol Ring'] }, ai: {} });
    expect(fetchCardDetails).toHaveBeenCalledWith('Sol Ring');
    expect(state.playerHand[0].name).toBe('Sol Ring');
    expect(state.playerHand[0].instanceId).not.toBe('ai2_Sol Ring');
    expect(toScenario(state).format).toBeUndefined();
  });
});
