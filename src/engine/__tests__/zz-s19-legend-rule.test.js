// 0.8.5 S19 — the legend rule (CR 704.5j). The engine never had one: reported
// from a real game, Esix, Fractal Bloom's replacement copied the opponent's
// legendary commander, Parallel Lives doubled it, and both token copies stayed
// on the battlefield.
//
// What this pins, on APPLIED STATE (compile → mutations → the SBA sweep):
//
//   - two legendary tokens minted at once → one remains, the other ceases to
//     exist (no graveyard card), the rule's log line — through the exact
//     reported flow (Esix + Parallel Lives) and through a bare two-token mint;
//   - a legendary card and a token copy of it under an AI seat → the card is
//     kept, by the stated policy (LEGEND_CRITERIA in order, newest last);
//   - the HUMAN seat with distinguishable duplicates → a parked card pick
//     (`keepLegend`, min 1, a continuation), asked ONCE, resumed with a choice
//     → the other is binned; resumed with nothing → the policy's keep;
//   - indistinguishable duplicates under the human → no request, the newest
//     kept, and the log says so — and "indistinguishable" means IDENTICAL in
//     every field but identity: a difference in marked damage, combat
//     status or any other field is a real choice and the human is asked
//     (the verifier's first point, CR 704.5j: the choice is the controller's);
//   - two name groups parked in one sweep: answering the head leaves the
//     second group's keep pending and its "chooses" line logged ONCE (the
//     verifier's second point — the head's `then` chain survives the resume);
//   - two controllers each with one → nothing; a non-legendary same-name pair
//     → nothing; a legendary next to a non-legendary of the same name → nothing;
//   - a four-seat table (ai2 with duplicates) → ai2's sweep only, the log
//     names AI2, a stolen card goes to ITS owner's graveyard;
//   - the request survives a JSON round trip and `mirrorState` (an involution);
//   - the departure is announced through the one funnel (`emitPermanentLeft`).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect, vi } from 'vitest';
import { applyMutations } from '../mutations';
import {
  runStateBasedActions, sweepLegendRule, legendKeepFor, legendGroupsOn, isLegendaryPermanent,
  LEGEND_CRITERIA, LEGEND_PICK_ACTION, LEGEND_RESUME_KEY
} from '../sba';
import { tokenCopySpec } from '../tokens';
import { resumeRequest, dropRequestsFor, openRequestsOf, hasContinuation, PENDING_REQUEST_SLOTS } from '../requests';
import { resumerFor } from '../resumers';
import { mirrorState } from '../mirror';
import { poolFor } from '../cardPick';
import { emitPermanentLeft } from '../events';

// A pass-through spy on the one departure funnel, so a test can read which
// permanent the rule announced leaving, and for which SEAT.
vi.mock('../events', async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, emitPermanentLeft: vi.fn((...args) => mod.emitPermanentLeft(...args)) };
});

const ESIX = (side) => ({ instanceId: `${side}_esix`, owner: side, name: 'Esix, Fractal Bloom', typeLine: 'Legendary Creature — Fractal',
  rulesText: 'Flying\nThe first time you would create one or more tokens during each of your turns, you may instead choose a creature other than Esix and create that many tokens that are copies of that creature.',
  power: '4', toughness: '4', counters: 0, tapped: false, cmc: 5, summoningSickness: false });
const PARALLEL_LIVES = (side) => ({ instanceId: `${side}_pl`, owner: side, name: 'Parallel Lives', typeLine: 'Enchantment',
  rulesText: 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.',
  counters: 0, tapped: false, cmc: 4 });
const SQUIRREL = (controller) => ({ type: 'CREATE_TOKEN', controller, name: 'Squirrel Token', typeLine: 'Token Creature — Squirrel', power: 1, toughness: 1, color: 'green', amount: 1 });

const LEGEND_NAME = 'Ragavan, Nimble Pilferer';
/** A legendary card owned by `owner`. */
const legend = (id, owner, over = {}) => ({
  instanceId: id, owner, name: LEGEND_NAME, typeLine: 'Legendary Creature — Monkey Pirate', rulesText: '',
  power: '2', toughness: '1', counters: {}, tapped: false, cmc: 1, manaCost: '{R}', summoningSickness: false, ...over
});
/** A token copy of it, as the applier mints one (CR 707.2: the printed line, `Token` in front). */
const legendToken = (id, owner, over = {}) => ({
  ...legend(id, owner), instanceId: id, isToken: true, typeLine: 'Token Legendary Creature — Monkey Pirate', cmc: 0, manaCost: '',
  summoningSickness: true, ...over
});
const bear = (id, owner, over = {}) => ({
  instanceId: id, owner, name: 'Bear', typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2',
  counters: {}, tapped: false, cmc: 2, summoningSickness: false, ...over
});

const twoSeat = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];
/** A four-seat table: every per-seat key present, every AI seat an AI, the human at `player`. */
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, currentPhase: 'main1'
  };
  SEATS.forEach(seat => {
    ZONES.forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  });
  return { ...s, ...over };
};

const names = (pile) => (pile || []).map(c => c.name);
const ids = (pile) => (pile || []).map(c => c.instanceId);
const log = (s) => (s.logHistory || []).join('\n');
const legendLines = (s) => (s.logHistory || []).filter(l => l.startsWith('[Legend Rule]'));

describe('S19 — the reader', () => {
  it('reads the Legendary supertype off the object\'s own type line, token copies included', () => {
    expect(isLegendaryPermanent(legend('p1', 'player'))).toBe(true);
    expect(isLegendaryPermanent(legendToken('t1', 'player'))).toBe(true);
    expect(isLegendaryPermanent({ typeLine: 'Legendary Artifact' })).toBe(true);
    expect(isLegendaryPermanent({ typeLine: 'Legendary Planeswalker — Jace' })).toBe(true);
    expect(isLegendaryPermanent({ typeLine: 'Legendary Land' })).toBe(true);
    expect(isLegendaryPermanent(bear('b', 'player'))).toBe(false);
    expect(isLegendaryPermanent({ typeLine: 'Creature — Legend' })).toBe(false);
    expect(isLegendaryPermanent({})).toBe(false);
  });
  it('groups by EXACT name, two or more, in battlefield order', () => {
    const a = legend('p_a', 'player');
    const b = legendToken('p_b', 'player');
    const other = legend('p_c', 'player', { name: 'Ragavan, Nimble Pilferer ' });
    expect(legendGroupsOn([a, bear('x', 'player'), b, other])).toEqual([{ name: LEGEND_NAME, cards: [a, b] }]);
    expect(legendGroupsOn([a, other])).toEqual([]);
    expect(legendGroupsOn([])).toEqual([]);
    expect(legendGroupsOn(undefined)).toEqual([]);
  });
  it('the policy is stated once, in order, and the criteria are what the human is asked about', () => {
    expect(LEGEND_CRITERIA.map(c => c.label)).toEqual([
      'the card over the token copy',
      'its own over a stolen one',
      'the one with the most counters',
      'the one with the most attachments',
      'the untapped one',
      'the one without summoning sickness'
    ]);
    expect(LEGEND_PICK_ACTION).toBe('keepLegend');
    expect(resumerFor(LEGEND_RESUME_KEY)).toBeTypeOf('function');
    // The slot the request parks on is a registered one.
    expect(PENDING_REQUEST_SLOTS.some(s => s.key === 'pendingCardPick')).toBe(true);
  });
});

describe('S19 — the policy (legendKeepFor)', () => {
  const s = twoSeat();
  it('a full tie keeps the newest — the highest entry ordinal, else the last in the board\'s stated order — and is not distinguishable', () => {
    const t1 = legendToken('t1', 'ai');
    const t2 = legendToken('t2', 'ai');
    expect(legendKeepFor(s, [t1, t2], 'ai')).toEqual({ keep: t2, distinguishable: false, reason: 'the newest — the 2 are indistinguishable' });
    expect(legendKeepFor(s, [t2, t1], 'ai').keep).toBe(t1);
    // The applier's stamp outranks the array: a drag-to-arrange (presentation
    // only, services/reorderBattlefield.js) cannot change which one survives.
    const older = legendToken('t_old', 'ai', { enteredAt: 3 });
    const newer = legendToken('t_new', 'ai', { enteredAt: 7 });
    expect(legendKeepFor(s, [newer, older], 'ai').keep).toBe(newer);
    expect(legendKeepFor(s, [older, newer], 'ai').keep).toBe(newer);
  });
  it('the card over the token copy, whatever the token carries', () => {
    const card = legend('c', 'ai', { tapped: true });
    const token = legendToken('t', 'ai', { counters: { '+1/+1': 3 }, summoningSickness: false });
    expect(legendKeepFor(s, [token, card], 'ai')).toMatchObject({ keep: card, distinguishable: true, reason: 'the card over the token copy' });
  });
  it('then its own over a stolen one, then the most counters (-1/-1 against), attachments, untapped, not sick', () => {
    const own = legend('ai_own', 'ai', { tapped: true });
    const stolen = legend('player_stolen', 'player', { counters: { '+1/+1': 4 } });
    expect(legendKeepFor(s, [stolen, own], 'ai')).toMatchObject({ keep: own, reason: 'its own over a stolen one' });
    expect(legendKeepFor(s, [stolen, own], 'player')).toMatchObject({ keep: stolen, reason: 'its own over a stolen one' });
    const plain = legend('c1', 'ai', { tapped: true });
    const grown = legend('c2', 'ai', { counters: { '+1/+1': 2 } });
    const shrunk = legend('c3', 'ai', { counters: { '-1/-1': 1 } });
    expect(legendKeepFor(s, [grown, plain, shrunk], 'ai')).toMatchObject({ keep: grown, reason: 'the one with the most counters' });
    expect(legendKeepFor(s, [plain, shrunk], 'ai').keep).toBe(plain);
    const hosted = legend('h', 'ai');
    const bare = legend('b', 'ai');
    const withAura = twoSeat({ aiBattlefield: [hosted, bare, { instanceId: 'ai_aura', owner: 'ai', name: 'Rancor', typeLine: 'Enchantment — Aura', attachedTo: 'h', counters: {} }] });
    expect(legendKeepFor(withAura, [bare, hosted], 'ai')).toMatchObject({ keep: hosted, reason: 'the one with the most attachments' });
    const tapped = legend('tp', 'ai', { tapped: true });
    const untapped = legend('ut', 'ai');
    expect(legendKeepFor(s, [untapped, tapped], 'ai')).toMatchObject({ keep: untapped, reason: 'the untapped one' });
    const sick = legend('sk', 'ai', { summoningSickness: true });
    const ready = legend('rd', 'ai');
    expect(legendKeepFor(s, [sick, ready], 'ai')).toMatchObject({ keep: ready, reason: 'the one without summoning sickness' });
    // Loyalty is a counter like any other: the planeswalker with more is kept.
    const jace3 = { instanceId: 'j3', owner: 'ai', name: 'Jace, the Mind Sculptor', typeLine: 'Legendary Planeswalker — Jace', counters: { loyalty: 3 } };
    const jace5 = { instanceId: 'j5', owner: 'ai', name: 'Jace, the Mind Sculptor', typeLine: 'Legendary Planeswalker — Jace', counters: { loyalty: 5 } };
    expect(legendKeepFor(s, [jace5, jace3], 'ai')).toMatchObject({ keep: jace5, reason: 'the one with the most counters' });
  });
});

describe('S19 — two legendary tokens minted at once', () => {
  it('the reported flow: Esix copies the opponent\'s legend, Parallel Lives doubles it, ONE token remains', () => {
    const s = twoSeat({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [ESIX('ai'), PARALLEL_LIVES('ai')],
      playerBattlefield: [legend('player_leg', 'player')]
    });
    const next = applyMutations(s, [SQUIRREL('ai')], 'ai', {});
    expect(log(next)).toMatch(/\[Replacement\] "Esix, Fractal Bloom": AI creates 1 token copy of "Ragavan, Nimble Pilferer"/);
    expect(log(next)).toMatch(/\[Replacement\] "Parallel Lives": 1 token becomes 2\./);
    expect(log(next)).toMatch(/AI creates 2 "Ragavan, Nimble Pilferer" token\(s\)/);
    const copies = next.aiBattlefield.filter(c => c.name === LEGEND_NAME);
    expect(copies).toHaveLength(1);
    expect(copies[0].isToken).toBe(true);
    expect(copies[0].typeLine).toBe('Token Legendary Creature — Monkey Pirate');
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (the newest — the 2 are indistinguishable) and puts 1 into the graveyard.'
    ]);
    expect(log(next)).toMatch(/Token "Ragavan, Nimble Pilferer" ceases to exist\./);
    // A token ceases to exist: no graveyard card anywhere.
    expect(next.aiGraveyard).toEqual([]);
    expect(next.playerGraveyard).toEqual([]);
    // The opponent's own card is untouched — the rule is per player.
    expect(names(next.playerBattlefield)).toEqual([LEGEND_NAME]);
    expect(next.playerBattlefield[0].isToken).toBeUndefined();
    expect(next.pendingCardPick).toBeFalsy();
  });
  it('a bare two-token mint through the applier resolves to one, under either seat — the second minted', () => {
    const src = legend('player_leg', 'player');
    const ai = applyMutations(twoSeat(), [tokenCopySpec(src, { controller: 'ai', amount: 2 })], 'ai', {});
    expect(ai.aiBattlefield.filter(c => c.name === LEGEND_NAME)).toHaveLength(1);
    expect(ai.aiGraveyard).toEqual([]);
    // The applier stamps the entry ordinal on every mint: two tokens took 1
    // and 2, the newest (2) is the one that stayed, and the counter moved on.
    expect(ai.aiBattlefield[0].enteredAt).toBe(2);
    expect(ai.entryOrdinal).toBe(2);
    const human = applyMutations(twoSeat(), [tokenCopySpec(src, { controller: 'player', amount: 2 })], 'player', {});
    expect(human.playerBattlefield.filter(c => c.name === LEGEND_NAME)).toHaveLength(1);
    expect(human.playerGraveyard).toEqual([]);
    expect(human.pendingCardPick).toBeFalsy();
    expect(legendLines(human)).toEqual([
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the newest — the 2 are indistinguishable) and puts 1 into the graveyard.'
    ]);
  });
  it('the newest is the one kept, and the departure goes through the one funnel for the controlling seat', () => {
    emitPermanentLeft.mockClear();
    const t1 = legendToken('t_first', 'ai');
    const t2 = legendToken('t_second', 'ai');
    const next = runStateBasedActions(twoSeat({ aiBattlefield: [t1, t2] }));
    expect(ids(next.aiBattlefield)).toEqual(['t_second']);
    const call = emitPermanentLeft.mock.calls.find(args => args[1]?.instanceId === 't_first');
    expect(call).toBeTruthy();
    expect(call[2]).toBe('ai');
    expect(emitPermanentLeft.mock.calls.some(args => args[1]?.instanceId === 't_second')).toBe(false);
  });
});

describe('S19 — a legendary card and a token copy of it', () => {
  it('under an AI seat the CARD is kept by policy; the token dissolves, nothing reaches a graveyard', () => {
    const card = legend('ai_leg', 'ai');
    const token = legendToken('t_copy', 'ai', { counters: { '+1/+1': 2 } });
    const next = runStateBasedActions(twoSeat({ aiBattlefield: [token, card, bear('ai_bear', 'ai')] }));
    expect(ids(next.aiBattlefield)).toEqual(['ai_leg', 'ai_bear']);
    expect(next.aiGraveyard).toEqual([]);
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (the card over the token copy) and puts 1 into the graveyard.'
    ]);
    expect(log(next)).toMatch(/Token "Ragavan, Nimble Pilferer" ceases to exist\./);
  });
  it('two CARDS under one controller: the binned one goes to ITS OWNER\'s graveyard (CR 400.3)', () => {
    const own = legend('ai_leg', 'ai', { tapped: true });
    const stolen = legend('player_leg', 'player');      // the player's, under the AI's control
    const next = runStateBasedActions(twoSeat({ aiBattlefield: [own, stolen] }));
    expect(ids(next.aiBattlefield)).toEqual(['ai_leg']);
    expect(ids(next.playerGraveyard)).toEqual(['player_leg']);
    expect(next.aiGraveyard).toEqual([]);
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (its own over a stolen one) and puts 1 into the graveyard.'
    ]);
    // Both its own: the untapped one, and the tapped one goes to the AI's own graveyard.
    const both = runStateBasedActions(twoSeat({ aiBattlefield: [legend('ai_a', 'ai', { tapped: true }), legend('ai_b', 'ai')] }));
    expect(ids(both.aiBattlefield)).toEqual(['ai_b']);
    expect(ids(both.aiGraveyard)).toEqual(['ai_a']);
    expect(legendLines(both)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (the untapped one) and puts 1 into the graveyard.'
    ]);
  });
  it('the AI-played human chair takes the policy arm — no request', () => {
    const card = legend('player_leg', 'player');
    const token = legendToken('t_copy', 'player');
    const next = runStateBasedActions(twoSeat({
      seats: { player: { kind: 'ai', personaId: 'jace' }, ai: { kind: 'ai', personaId: null } },
      playerBattlefield: [token, card]
    }));
    expect(next.pendingCardPick).toBeFalsy();
    expect(ids(next.playerBattlefield)).toEqual(['player_leg']);
    expect(legendLines(next)).toEqual([
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the card over the token copy) and puts 1 into the graveyard.'
    ]);
  });
  it('an Aura on the binned duplicate is orphaned in the same sweep', () => {
    const card = legend('ai_leg', 'ai');
    const token = legendToken('t_copy', 'ai');
    const aura = { instanceId: 'ai_aura', owner: 'ai', name: 'Rancor', typeLine: 'Enchantment — Aura',
      rulesText: 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.', attachedTo: 't_copy', attachedToName: LEGEND_NAME, counters: {}, cmc: 1 };
    const next = runStateBasedActions(twoSeat({ aiBattlefield: [card, token, aura] }));
    expect(ids(next.aiBattlefield)).toEqual(['ai_leg']);
    expect(ids(next.aiGraveyard)).toEqual(['ai_aura']);
  });
});

describe('S19 — the human seat is asked', () => {
  const parked = () => {
    const card = legend('player_leg', 'player');
    const token = legendToken('player_t_copy', 'player');
    return runStateBasedActions(twoSeat({ playerBattlefield: [bear('player_bear', 'player'), card, token] }));
  };
  it('distinguishable duplicates park ONE card pick with a continuation; both stay until it is answered', () => {
    const s = parked();
    expect(ids(s.playerBattlefield)).toEqual(['player_bear', 'player_leg', 'player_t_copy']);
    expect(s.playerGraveyard).toEqual([]);
    const req = s.pendingCardPick;
    expect(req).toMatchObject({
      type: 'cardPick', zone: 'playerBattlefield', candidateIds: ['player_leg', 'player_t_copy'], count: 1, min: 1,
      action: 'keepLegend', sourceCardName: LEGEND_NAME, who: 'player',
      rider: { seat: 'player', name: LEGEND_NAME, keepId: 'player_leg' },
      audience: 'player', remainingSeats: [], answers: [], resumeKey: 'legendRule', mode: 'simultaneous'
    });
    expect(req.label).toBe('the legend rule — choose which "Ragavan, Nimble Pilferer" to keep; the other one goes to the graveyard (Cancel keeps the card over the token copy)');
    expect(req.pickId).toMatch(/^legend_player_ragavannimblepilferer_\d+$/);
    expect(req.then).toBeUndefined();
    expect(hasContinuation(req)).toBe(true);
    expect(poolFor(s, req).map(c => c.instanceId)).toEqual(['player_leg', 'player_t_copy']);
    expect(openRequestsOf(s)).toEqual([{ key: 'pendingCardPick', request: req, addressee: 'player' }]);
    expect(legendLines(s)).toEqual([
      '[Legend Rule] PLAYER controls 2 legendary permanents named "Ragavan, Nimble Pilferer" and chooses which to keep.'
    ]);
    // Asked ONCE: the sweep runs after every mutation batch and must not re-park.
    const again = runStateBasedActions(s);
    expect(again.pendingCardPick).toBe(req);
    expect(legendLines(again)).toHaveLength(1);
    expect(sweepLegendRule(s)).toEqual({ state: s, changed: false });
  });
  it('resumed with the token → the card goes to the graveyard; resumed with nothing → the policy keeps the card', () => {
    const s = parked();
    const chose = resumeRequest(s, s.pendingCardPick, 'player_t_copy', {});
    expect(chose.request).toBeNull();
    expect(chose.state.pendingCardPick).toBeNull();
    expect(ids(chose.state.playerBattlefield)).toEqual(['player_bear', 'player_t_copy']);
    expect(ids(chose.state.playerGraveyard)).toEqual(['player_leg']);
    expect(legendLines(chose.state).at(-1)).toBe(
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the one chosen) and puts 1 into the graveyard.');
    // Tabletop passes the picked id; the completion also accepts a list or a card.
    const asList = resumeRequest(s, s.pendingCardPick, ['player_t_copy'], {});
    expect(ids(asList.state.playerBattlefield)).toEqual(['player_bear', 'player_t_copy']);
    const declined = resumeRequest(s, s.pendingCardPick, null, {});
    expect(declined.state.pendingCardPick).toBeNull();
    expect(ids(declined.state.playerBattlefield)).toEqual(['player_bear', 'player_leg']);
    expect(declined.state.playerGraveyard).toEqual([]);
    expect(legendLines(declined.state).at(-1)).toBe(
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the card over the token copy — no choice was made) and puts 1 into the graveyard.');
    // An id outside the group is not an answer either.
    const stray = resumeRequest(s, s.pendingCardPick, 'player_bear', {});
    expect(ids(stray.state.playerBattlefield)).toEqual(['player_bear', 'player_leg']);
  });
  it('a pick already open is not overwritten: the keep is CHAINED onto its tail, and asked once', () => {
    const card = legend('player_leg', 'player');
    const token = legendToken('player_t_copy', 'player');
    const head = { type: 'cardPick', zone: 'playerGraveyard', count: 1, min: 0, action: 'toHand', pickId: 'head', sourceCardName: 'Something', label: 'x' };
    const s = runStateBasedActions(twoSeat({ playerBattlefield: [card, token], pendingCardPick: head }));
    expect(s.pendingCardPick).toMatchObject({ pickId: 'head', action: 'toHand' });
    expect(s.pendingCardPick.then).toMatchObject({ action: 'keepLegend', rider: { seat: 'player', name: LEGEND_NAME } });
    expect(s.pendingCardPick.then.then).toBeUndefined();
    const again = runStateBasedActions(s);
    expect(again.pendingCardPick).toBe(s.pendingCardPick);
    expect(legendLines(again)).toHaveLength(1);
  });
  it('indistinguishable duplicates keep the newest without asking, and the log says so', () => {
    const t1 = legendToken('player_t1', 'player');
    const t2 = legendToken('player_t2', 'player');
    const s = runStateBasedActions(twoSeat({ playerBattlefield: [t1, t2] }));
    expect(s.pendingCardPick).toBeFalsy();
    expect(ids(s.playerBattlefield)).toEqual(['player_t2']);
    expect(legendLines(s)).toEqual([
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the newest — the 2 are indistinguishable) and puts 1 into the graveyard.'
    ]);
    // …and a tapped state alone makes them distinguishable: asked.
    const asked = runStateBasedActions(twoSeat({ playerBattlefield: [legendToken('player_t1', 'player', { tapped: true }), legendToken('player_t2', 'player')] }));
    expect(asked.pendingCardPick).toMatchObject({ action: 'keepLegend', rider: { keepId: 'player_t2' } });
    expect(asked.pendingCardPick.label).toMatch(/Cancel keeps the untapped one/);
  });
  // The verifier's first point: 'distinguishable' used to be read over the
  // six policy criteria alone, so two tokens that tied on all of them but
  // differed in marked damage (or combat status) were declared identical and
  // the newest kept WITHOUT asking — a real choice (CR 704.5j) skipped.
  it('a difference the policy does not rank — marked damage, combat status, any field — is still a choice: asked', () => {
    const cases = [
      ['damage', { damageMarked: 1 }],
      ['attacking', { attacking: true }],
      ['blocking', { blocking: 'ai_bear' }],
      ['a chosen colour', { chosenColor: 'green' }],
      ['a delayed-trigger stamp', { atNextEndStep: { action: 'sacrifice', after: null } }]
    ];
    cases.forEach(([what, over]) => {
      const s = runStateBasedActions(twoSeat({ playerBattlefield: [legendToken('player_a', 'player', { tempToughness: 1, ...over }), legendToken('player_b', 'player', { tempToughness: 1 })] }));
      expect(s.pendingCardPick, what).toMatchObject({ action: 'keepLegend', candidateIds: ['player_a', 'player_b'], rider: { keepId: 'player_b' } });
      expect(s.pendingCardPick.label, what).toMatch(/Cancel keeps the newest\)$/);
      expect(ids(s.playerBattlefield), what).toEqual(['player_a', 'player_b']);
      expect(legendLines(s), what).toEqual([
        '[Legend Rule] PLAYER controls 2 legendary permanents named "Ragavan, Nimble Pilferer" and chooses which to keep.'
      ]);
      // Cancel keeps the newest; a choice keeps the chosen.
      const declined = resumeRequest(s, s.pendingCardPick, null, {});
      expect(ids(declined.state.playerBattlefield), what).toEqual(['player_b']);
      expect(legendLines(declined.state).at(-1), what).toBe(
        '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the newest — no choice was made) and puts 1 into the graveyard.');
      const chose = resumeRequest(s, s.pendingCardPick, 'player_a', {});
      expect(ids(chose.state.playerBattlefield), what).toEqual(['player_a']);
    });
    // The verifier's exact repro, with the damage on the OLDER one.
    const repro = runStateBasedActions(twoSeat({ playerBattlefield: [legend('player_a', 'player', { damageMarked: 1, tempToughness: 1 }), legend('player_b', 'player', { tempToughness: 1 })] }));
    expect(repro.pendingCardPick).toMatchObject({ action: 'keepLegend', rider: { keepId: 'player_b' } });
    expect(ids(repro.playerBattlefield)).toEqual(['player_a', 'player_b']);
    expect(legendKeepFor(repro, repro.playerBattlefield, 'player')).toMatchObject({ distinguishable: true, reason: 'the newest' });
  });
  it('identity is the instance id and the entry ordinal only; key order and an undefined field do not make two objects differ', () => {
    // Two tokens of one mint: different ids and ordinals, nothing else.
    const minted = runStateBasedActions(twoSeat({ playerBattlefield: [legendToken('player_t1', 'player', { enteredAt: 4 }), legendToken('player_t2', 'player', { enteredAt: 5 })] }));
    expect(minted.pendingCardPick).toBeFalsy();
    expect(ids(minted.playerBattlefield)).toEqual(['player_t2']);
    // The same object written in another key order, one field left undefined.
    const a = legendToken('player_t1', 'player');
    const reversed = Object.fromEntries(Object.entries(legendToken('player_t2', 'player')).reverse());
    const b = { ...reversed, damageMarked: undefined };
    expect(legendKeepFor(twoSeat(), [a, b], 'player')).toEqual({ keep: b, distinguishable: false, reason: 'the newest — the 2 are indistinguishable' });
    // An undefined field against a written one IS a difference.
    expect(legendKeepFor(twoSeat(), [a, { ...b, damageMarked: 0 }], 'player')).toMatchObject({ distinguishable: true, reason: 'the newest' });
  });
  it('an AI seat with the same difference keeps the newest by policy, and the log says just that', () => {
    const ai = runStateBasedActions(twoSeat({ aiBattlefield: [legendToken('t_a', 'ai', { damageMarked: 1, tempToughness: 1 }), legendToken('t_b', 'ai', { tempToughness: 1 })] }));
    expect(ai.pendingCardPick).toBeFalsy();
    expect(ids(ai.aiBattlefield)).toEqual(['t_b']);
    expect(legendLines(ai)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (the newest) and puts 1 into the graveyard.'
    ]);
    // The AI-played human chair: the policy arm, no request.
    const chair = runStateBasedActions(twoSeat({
      seats: { player: { kind: 'ai', personaId: 'jace' }, ai: { kind: 'ai', personaId: null } },
      playerBattlefield: [legendToken('player_a', 'player', { attacking: true }), legendToken('player_b', 'player')]
    }));
    expect(chair.pendingCardPick).toBeFalsy();
    expect(ids(chair.playerBattlefield)).toEqual(['player_b']);
    expect(legendLines(chair)).toEqual([
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the newest) and puts 1 into the graveyard.'
    ]);
  });
  it('the request survives a JSON round trip: the resumer is looked up by key, the group re-read live', () => {
    const s = parked();
    const json = JSON.parse(JSON.stringify(s));
    expect(json.pendingCardPick).toEqual(s.pendingCardPick);
    const done = resumeRequest(json, json.pendingCardPick, 'player_t_copy', {});
    expect(done.state.pendingCardPick).toBeNull();
    expect(ids(done.state.playerBattlefield)).toEqual(['player_bear', 'player_t_copy']);
    expect(ids(done.state.playerGraveyard)).toEqual(['player_leg']);
  });
  it('the request survives the mirror: every seat-bearing field is swapped, and the mirror is an involution', () => {
    const s = parked();
    const m = mirrorState(s);
    expect(m.pendingCardPick).toMatchObject({
      zone: 'aiBattlefield', candidateIds: ['ai_leg', 'ai_t_copy'], who: 'ai', audience: 'ai',
      rider: { seat: 'ai', name: LEGEND_NAME, keepId: 'ai_leg' }, resumeKey: 'legendRule'
    });
    expect(ids(m.aiBattlefield)).toEqual(['ai_bear', 'ai_leg', 'ai_t_copy']);
    expect(mirrorState(m)).toEqual(s);
    // The mirrored request resumes on the mirrored state for the mirrored seat.
    const done = resumeRequest(m, m.pendingCardPick, 'ai_t_copy', {});
    expect(ids(done.state.aiBattlefield)).toEqual(['ai_bear', 'ai_t_copy']);
    expect(ids(done.state.aiGraveyard)).toEqual(['ai_leg']);
  });
  it('the human leaving the game drops the question and the policy settles it', () => {
    const s = parked();
    const after = dropRequestsFor(s, 'player', {});
    expect(after.pendingCardPick).toBeNull();
    expect(ids(after.playerBattlefield)).toEqual(['player_bear', 'player_leg']);
  });
});

describe('S19 — what the rule does not touch', () => {
  it('two controllers each with one → nothing happens', () => {
    const s = twoSeat({ playerBattlefield: [legend('player_leg', 'player')], aiBattlefield: [legendToken('t_copy', 'ai')] });
    const next = runStateBasedActions(s);
    expect(ids(next.playerBattlefield)).toEqual(['player_leg']);
    expect(ids(next.aiBattlefield)).toEqual(['t_copy']);
    expect(next.pendingCardPick).toBeFalsy();
    expect(legendLines(next)).toEqual([]);
  });
  it('a non-legendary same-name pair → nothing; a legendary beside a non-legendary namesake → nothing', () => {
    const bears = runStateBasedActions(twoSeat({ aiBattlefield: [bear('b1', 'ai'), bear('b2', 'ai')] }));
    expect(ids(bears.aiBattlefield)).toEqual(['b1', 'b2']);
    expect(legendLines(bears)).toEqual([]);
    // Helm of the Host's "except the token isn't legendary": same name, one legendary.
    const helm = runStateBasedActions(twoSeat({ aiBattlefield: [legend('ai_leg', 'ai'), legendToken('t_helm', 'ai', { typeLine: 'Token Creature — Monkey Pirate' })] }));
    expect(ids(helm.aiBattlefield)).toEqual(['ai_leg', 't_helm']);
    expect(legendLines(helm)).toEqual([]);
  });
  it('three duplicates: one kept, two binned, one line', () => {
    const next = runStateBasedActions(twoSeat({ aiBattlefield: [legendToken('t1', 'ai'), legend('ai_leg', 'ai'), legendToken('t2', 'ai')] }));
    expect(ids(next.aiBattlefield)).toEqual(['ai_leg']);
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI keeps "Ragavan, Nimble Pilferer" (the card over the token copy) and puts 2 into the graveyard.'
    ]);
  });
});

// The verifier's second point: two name groups parked in one sweep chain the
// second onto the first's `then`; resuming the head released the WHOLE slot
// (requests.js knows nothing of `then`), and the settle's re-sweep re-parked
// the second group — settling correctly, but logging its "chooses" line a
// second time in the project whose log is the verification substrate. The
// settle now puts the chain back before it re-sweeps.
describe('S19 — two name groups asked in one sweep', () => {
  const JACE = 'Jace, the Mind Sculptor';
  const jace = (id, owner, over = {}) => ({ instanceId: id, owner, name: JACE, typeLine: 'Legendary Planeswalker — Jace',
    rulesText: '', counters: { loyalty: 3 }, tapped: false, cmc: 4, manaCost: '{2}{U}{U}', ...over });
  const chooses = (s, name) => (s.logHistory || []).filter(l => l === `[Legend Rule] PLAYER controls 2 legendary permanents named "${name}" and chooses which to keep.`);
  const twoGroups = (base = twoSeat()) => runStateBasedActions({
    ...base,
    playerBattlefield: [legend('player_r1', 'player'), legendToken('player_r2', 'player'), jace('player_j1', 'player'), jace('player_j2', 'player', { counters: { loyalty: 5 } })]
  });
  it('the head is the first group, the second is chained; answering the head leaves the second pending, logged ONCE', () => {
    const s = twoGroups();
    expect(s.pendingCardPick).toMatchObject({ action: 'keepLegend', rider: { name: LEGEND_NAME, keepId: 'player_r1' } });
    expect(s.pendingCardPick.then).toMatchObject({ action: 'keepLegend', rider: { name: JACE, keepId: 'player_j2' } });
    expect(chooses(s, LEGEND_NAME)).toHaveLength(1);
    expect(chooses(s, JACE)).toHaveLength(1);
    const jacePick = s.pendingCardPick.then;
    const r = resumeRequest(s, s.pendingCardPick, 'player_r2', {});
    expect(ids(r.state.playerBattlefield)).toEqual(['player_r2', 'player_j1', 'player_j2']);
    expect(ids(r.state.playerGraveyard)).toEqual(['player_r1']);
    // The second group's keep is the very request that was chained — not a
    // re-parked copy — and its line was logged once, in the first sweep.
    expect(r.state.pendingCardPick).toBe(jacePick);
    expect(r.state.pendingCardPick.then).toBeUndefined();
    expect(chooses(r.state, JACE)).toHaveLength(1);
    expect(chooses(r.state, LEGEND_NAME)).toHaveLength(1);
    expect(legendLines(r.state)).toEqual([
      '[Legend Rule] PLAYER controls 2 legendary permanents named "Ragavan, Nimble Pilferer" and chooses which to keep.',
      '[Legend Rule] PLAYER controls 2 legendary permanents named "Jace, the Mind Sculptor" and chooses which to keep.',
      '[Legend Rule] PLAYER keeps "Ragavan, Nimble Pilferer" (the one chosen) and puts 1 into the graveyard.'
    ]);
    // …and it settles in its turn: the lower-loyalty Jace is kept by choice.
    const done = resumeRequest(r.state, r.state.pendingCardPick, 'player_j1', {});
    expect(done.state.pendingCardPick).toBeNull();
    expect(ids(done.state.playerBattlefield)).toEqual(['player_r2', 'player_j1']);
    expect(ids(done.state.playerGraveyard)).toEqual(['player_r1', 'player_j2']);
    expect(legendLines(done.state)).toHaveLength(4);
    expect(chooses(done.state, JACE)).toHaveLength(1);
  });
  it('the same across a JSON round trip, and with Cancel on the head', () => {
    const json = JSON.parse(JSON.stringify(twoGroups()));
    const r = resumeRequest(json, json.pendingCardPick, null, {});
    expect(ids(r.state.playerBattlefield)).toEqual(['player_r1', 'player_j1', 'player_j2']);
    expect(r.state.pendingCardPick).toEqual(json.pendingCardPick.then);
    expect(chooses(r.state, JACE)).toHaveLength(1);
    expect(legendLines(r.state)).toHaveLength(3);
  });
  it('a follow-up that is not the rule\'s own (another pick chained behind the keep) survives the resume too', () => {
    const card = legend('player_leg', 'player');
    const token = legendToken('player_t_copy', 'player');
    const s = runStateBasedActions(twoSeat({ playerBattlefield: [card, token] }));
    const follow = { type: 'cardPick', zone: 'playerGraveyard', count: 1, min: 0, action: 'toHand', pickId: 'follow', sourceCardName: 'Something', label: 'x' };
    const chained = { ...s, pendingCardPick: { ...s.pendingCardPick, then: follow } };
    const r = resumeRequest(chained, chained.pendingCardPick, 'player_t_copy', {});
    expect(ids(r.state.playerBattlefield)).toEqual(['player_t_copy']);
    expect(r.state.pendingCardPick).toBe(follow);
    // Asked once: a later sweep sees no group and parks nothing new.
    expect(legendLines(runStateBasedActions(r.state))).toEqual(legendLines(r.state));
  });
  it('at a four-seat table: the human\'s two groups, the head answered, the second still pending, once', () => {
    const s = twoGroups(fourSeat({ aiBattlefield: [legendToken('t_ai', 'ai')], ai2Battlefield: [jace('ai2_j', 'ai2')] }));
    expect(s.pendingCardPick.then).toMatchObject({ rider: { seat: 'player', name: JACE } });
    const r = resumeRequest(s, s.pendingCardPick, null, {});
    expect(ids(r.state.playerBattlefield)).toEqual(['player_r1', 'player_j1', 'player_j2']);
    expect(r.state.pendingCardPick).toBe(s.pendingCardPick.then);
    expect(chooses(r.state, JACE)).toHaveLength(1);
    // The other seats' namesakes are untouched throughout.
    expect(ids(r.state.aiBattlefield)).toEqual(['t_ai']);
    expect(ids(r.state.ai2Battlefield)).toEqual(['ai2_j']);
  });
});

describe('S19 — four seats', () => {
  it('ai2 with duplicates: ai2\'s sweep only, the log names AI2, the other seats\' namesakes stay', () => {
    emitPermanentLeft.mockClear();
    const s = fourSeat({
      playerBattlefield: [legend('player_leg', 'player')],
      aiBattlefield: [legendToken('t_ai', 'ai')],
      ai2Battlefield: [legendToken('ai2_t', 'ai2'), legend('ai2_leg', 'ai2'), bear('ai2_bear', 'ai2')],
      ai3Battlefield: [legend('ai3_leg', 'ai3')]
    });
    const next = runStateBasedActions(s);
    expect(ids(next.playerBattlefield)).toEqual(['player_leg']);
    expect(ids(next.aiBattlefield)).toEqual(['t_ai']);
    expect(ids(next.ai2Battlefield)).toEqual(['ai2_leg', 'ai2_bear']);
    expect(ids(next.ai3Battlefield)).toEqual(['ai3_leg']);
    expect(next.pendingCardPick).toBeFalsy();
    SEATS.forEach(seat => expect(next[`${seat}Graveyard`]).toEqual([]));
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI2 keeps "Ragavan, Nimble Pilferer" (the card over the token copy) and puts 1 into the graveyard.'
    ]);
    const call = emitPermanentLeft.mock.calls.find(args => args[1]?.instanceId === 'ai2_t');
    expect(call).toBeTruthy();
    expect(call[2]).toBe('ai2');
  });
  it('a stolen namesake binned under ai2 goes home to ai3\'s graveyard', () => {
    const s = fourSeat({
      ai2Battlefield: [legend('ai3_leg', 'ai3', { tapped: true }), legend('ai2_leg', 'ai2')]
    });
    const next = runStateBasedActions(s);
    expect(ids(next.ai2Battlefield)).toEqual(['ai2_leg']);
    expect(ids(next.ai3Graveyard)).toEqual(['ai3_leg']);
    expect(next.ai2Graveyard).toEqual([]);
    expect(legendLines(next)).toEqual([
      '[Legend Rule] AI2 keeps "Ragavan, Nimble Pilferer" (its own over a stolen one) and puts 1 into the graveyard.'
    ]);
  });
  it('the human at a four-seat table is asked, and the mirror against ai2 carries the request', () => {
    const s = runStateBasedActions(fourSeat({ playerBattlefield: [legend('player_leg', 'player'), legendToken('player_t', 'player')] }));
    expect(s.pendingCardPick).toMatchObject({ action: 'keepLegend', audience: 'player', zone: 'playerBattlefield' });
    expect(openRequestsOf(s)[0].addressee).toBe('player');
    const done = resumeRequest(s, s.pendingCardPick, 'player_t', {});
    expect(ids(done.state.playerBattlefield)).toEqual(['player_t']);
    expect(ids(done.state.playerGraveyard)).toEqual(['player_leg']);
  });
});
