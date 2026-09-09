// The rungs that WALK (four-seat series, step 4B; plan §9.4, §0.4 R1/R3/R4/M26).
//
// Two rungs in resolution.js address more than one seat once there are more
// than two seats at the table:
//
//   E8b  keep-sacrifice — "each opponent sacrifices a creature of their
//        choice" (Birth of the Imperium's chapter II). CR 101.4 / 608.2e: the
//        CHOICES are made in APNAP order, then the ACTIONS happen at once. The
//        walk COLLECTS and the settle applies ONE batch.
//        A STEP-OWNER trigger is NOT a walk (§0.4 R1): Archfiend of
//        Depravity's "at the beginning of each opponent's end step, THAT
//        PLAYER chooses…" is one trigger per opponent's step with ONE
//        audience — three end steps, three triggers, the other two opponents
//        untouched at each.
//
//   E10a villainous choice — "Face a Villainous Choice", CR 701.55 in the
//        current Comprehensive Rules (the number has moved between editions;
//        the rule is cited by name). 701.55d: "If more than one player is
//        instructed to face a villainous choice, the entire process described
//        in rule 701.55a is performed for each of those players one at a time
//        in APNAP order. This is an exception to rule 608.2e." So that walk is
//        `mode: 'sequential'`, and the keep-sacrifice one is not.
//
// Every oracle string below is real Scryfall text.
//
// DEVIATION, recorded here as well as in the step report: the plan's test for
// Archfiend says "no `askEachSeat` call". This implementation routes BOTH
// sources through `askEachSeat` — at one audience the walk is the identity
// (it returns the rung's own request unchanged, and its settle is the two-
// player settle) — so that there is exactly ONE settle, one log format and
// one policy for the shape rather than two that can drift. What R1 actually
// asks for is asserted instead, and more tightly: the call carries EXACTLY
// ONE seat, the step owner, and the request that comes back carries no
// continuation. A walk is a continuation; one audience is not a walk.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fourSeatState, twoSeatState } from './seats-statics.fixture';
// Fix round 1, P1 — the frame the table actually resolves an AI-played seat's
// own trigger in, and the translation back. See the last block of this file.
import { viewFor, swapLogLine } from '../mirror';

// The spy wraps the real `askEachSeat`: every test below runs the real walk,
// and the calls are recorded so "who was in the audience" can be asserted
// directly rather than inferred from the board.
const spy = vi.hoisted(() => ({ calls: [] }));
vi.mock('../requests', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    askEachSeat: (...args) => { spy.calls.push(args); return real.askEachSeat(...args); }
  };
});

const { resolveScriptedItem } = await import('../resolution');
// Fix round 2 — `hasContinuation` pins the structural reason the two-seat
// game never reaches the resumer's settle. See the last block of this file.
const { resumeRequest, dropRequestsFor, openRequestsOf, hasContinuation } = await import('../requests');
// Fix round 4 — the REACHABLE route to the settle's departed-seat filter is a
// multi-loser sweep, so the pin drives the shipped elimination API, not
// `dropRequestsFor` by hand. See the last block of this file.
const { sweepEliminatedSeats } = await import('../elimination');

// ── real oracle text ────────────────────────────────────────────────────────

const ARCHFIEND_TEXT = "Flying\nAt the beginning of each opponent's end step, that player chooses up to two creatures they control, then sacrifices the rest.";
const BIRTH_II = 'Each opponent sacrifices a creature of their choice.';
const BIRTH_TEXT = `(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nII — ${BIRTH_II}`;
const EGGMAN_TEXT = 'Flying\nAt the beginning of your end step, draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.';
const DAVROS_TEXT = 'Menace\nAt the beginning of your end step, create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn. Then each opponent who lost 3 or more life this turn faces a villainous choice — You draw a card, or that player discards a card.';

// ── fixtures ────────────────────────────────────────────────────────────────

const card = (instanceId, name, typeLine, over = {}) => ({
  instanceId, name, typeLine, rulesText: '', manaCost: '', counters: 0,
  tapped: false, summoningSickness: false, ...over
});

const labelOf = (seat) => seat.toUpperCase();

/** A creature with a stated power, so the keep policy's order is readable. */
const beast = (seat, n, power) =>
  card(`${seat}_b${n}`, `${labelOf(seat)} Beast ${n}`, 'Creature — Beast',
    { owner: seat, power: String(power), toughness: String(power) });

const withEliminated = (state, ...seats) => ({
  ...state,
  seats: seats.reduce((acc, seat) => ({
    ...acc, [seat]: { ...(acc[seat] || { kind: seat === 'player' ? 'human' : 'ai' }), eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } }
  }), state.seats)
});

/** Archfiend's end-step trigger, stacked by 2B's cross pass on `stepOwner`'s step. */
const archfiendItem = (controller, stepOwner) => {
  const original = card(`af_${controller}`, 'Archfiend of Depravity', 'Creature — Demon',
    { owner: controller, rulesText: ARCHFIEND_TEXT, power: '5', toughness: '4' });
  return {
    instanceId: `af_t_${stepOwner}`,
    card: {
      name: 'Archfiend of Depravity End Step Trigger', typeLine: 'Triggered Ability',
      rulesText: ARCHFIEND_TEXT, instanceId: `af_tc_${stepOwner}`, isTrigger: true, originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    // events.js stamps `subjectController` = the event's controller: on an
    // "each opponent's end step" cross-pass item that is the STEP OWNER.
    triggerContext: { eventType: 'endStep', subjectName: 'Archfiend of Depravity', subjectController: stepOwner, payload: null, subject: null }
  };
};

/** Birth of the Imperium's chapter II — "each opponent sacrifices…". */
const birthItem = (controller) => {
  const original = card(`bi_${controller}`, 'Birth of the Imperium', 'Enchantment — Saga',
    { owner: controller, rulesText: BIRTH_TEXT, counters: { lore: 2 } });
  return {
    instanceId: `bi_t_${controller}`,
    card: {
      name: 'Birth of the Imperium Chapter', typeLine: 'Triggered Ability',
      rulesText: BIRTH_II, instanceId: `bi_tc_${controller}`, isTrigger: true, originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    // A Saga chapter's subject IS the Saga, so the stamp names the CONTROLLER —
    // not a step owner. That is the discriminator the rung reads.
    triggerContext: { eventType: 'sagaChapter', subjectName: 'Birth of the Imperium', subjectController: controller, payload: null, subject: original }
  };
};

const villainItem = (name, text, controller) => {
  const original = card(`vl_${controller}`, name, 'Legendary Creature — Human Scientist',
    { owner: controller, rulesText: text, power: '4', toughness: '4', cmc: 4 });
  return {
    instanceId: `vl_t_${controller}`,
    card: {
      name: `${name} End Step Trigger`, typeLine: 'Triggered Ability',
      rulesText: text, instanceId: `vl_tc_${controller}`, isTrigger: true, originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: {
      eventType: 'endStep', subjectName: name, subjectController: controller, payload: null,
      subject: { name, typeLine: 'Legendary Creature — Human Scientist', power: 4, toughness: 4, rulesText: text, manaCost: '', cmc: 4, color: '' }
    }
  };
};

const logOf = (state) => (state.logHistory || []).join('\n');
const triggerLines = (state, name) => (state.logHistory || []).filter(l => l.startsWith(`[Trigger] "${name}"`));
const names = (zone) => (zone || []).map(c => c.name);

beforeEach(() => { spy.calls.length = 0; });

// ────────────────────────────────────────────────────────────────────────────
// R1 — a step-owner trigger is one trigger per opponent's step, ONE audience
// ────────────────────────────────────────────────────────────────────────────

describe('4B/R1 — Archfiend of Depravity is three triggers, not one walk', () => {
  const board = () => ({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 2), beast('player', 3, 3)],
    ai2Battlefield: [beast('ai2', 1, 1), beast('ai2', 2, 2), beast('ai2', 3, 3)],
    ai3Battlefield: [beast('ai3', 1, 1), beast('ai3', 2, 2), beast('ai3', 3, 3)]
  });

  it.each([
    ['player', 'playerBattlefield', 'playerGraveyard'],
    ['ai2', 'ai2Battlefield', 'ai2Graveyard'],
    ['ai3', 'ai3Battlefield', 'ai3Graveyard']
  ])('on %s’s end step only that seat sacrifices; the other two opponents are untouched', (stepOwner, fieldKey, graveKey) => {
    // The seat is played by an AI in this arm so the whole resolution lands
    // inline and the boards can be compared; the human's own end step is the
    // arm below.
    const before = fourSeatState({
      ...board(), activePlayer: stepOwner,
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } }
    });
    const item = archfiendItem('ai', stepOwner);
    const res = resolveScriptedItem({ ...before, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    // ONE audience — the step owner — and no continuation came back: a walk
    // is a continuation, and this is not one (the deviation note at the top).
    expect(spy.calls).toHaveLength(1);
    expect(spy.calls[0][1]).toEqual([stepOwner]);
    expect(res.state.pendingKeepSacrifice).toBeFalsy();

    // Keeps two, sacrifices the weakest — and NOBODY else loses anything.
    expect(names(res.state[graveKey])).toEqual([`${labelOf(stepOwner)} Beast 1`]);
    expect(res.state[fieldKey]).toHaveLength(2);
    for (const other of ['player', 'ai2', 'ai3'].filter(s => s !== stepOwner)) {
      expect(res.state[`${other}Battlefield`]).toEqual(before[`${other}Battlefield`]);
      expect(res.state[`${other}Graveyard`]).toEqual([]);
    }
    expect(triggerLines(res.state, 'Archfiend of Depravity')).toEqual([
      `[Trigger] "Archfiend of Depravity": ${labelOf(stepOwner)} sacrifices "${labelOf(stepOwner)} Beast 1".`
    ]);
  });

  it("the HUMAN's end step asks only the human, with the two-player request and no continuation", () => {
    const state = fourSeatState({ ...board(), activePlayer: 'player' });
    const item = archfiendItem('ai', 'player');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['player']);
    // Byte for byte the request the two-player game has always produced.
    expect(res.requests).toEqual([{
      type: 'keepSacrifice', keep: 2, sacrifice: null, filter: 'creature',
      sourceCardName: 'Archfiend of Depravity'
    }]);
    expect(res.state).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// R3/R4 — "each opponent sacrifices": collect in APNAP order, settle once
// ────────────────────────────────────────────────────────────────────────────

describe('4B — "each opponent sacrifices a creature of their choice" walks', () => {
  // ai3 controls the Saga; the audience is `player`, `ai`, `ai2`. The rung
  // hands them over in TURN order after ai3 — `['player', 'ai', 'ai2']` — and
  // the walk must ignore that and sort from the active seat.
  const podBoard = () => ({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
    aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)],
    ai2Battlefield: [beast('ai2', 1, 3), beast('ai2', 2, 6)]
  });

  it('visits ai, ai2, then the human — the caller’s order is not trusted (§0.4 R4)', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    // The rung's list is turn order after the controller…
    expect(spy.calls[0][1]).toEqual(['player', 'ai', 'ai2']);
    // …and the walk asked them from the ACTIVE seat.
    const req = res.state.pendingKeepSacrifice;
    expect(req.answers.map(a => a.seat)).toEqual(['ai', 'ai2']);
    expect(req.audience).toBe('player');
    expect(req.remainingSeats).toEqual([]);
    expect(req.resumeKey).toBe('keepSacrifice');
    expect(req.controller).toBe('ai3');
    expect(req.mode).toBe('simultaneous');
  });

  it('records the AI picks WITHOUT applying them, and opens exactly one request (§0.4 M26)', () => {
    const before = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...before, stack: [item] }, item, {});

    // Nothing has moved: no dies batch, no trigger placement, no second modal.
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) {
      expect(res.state[`${seat}Battlefield`]).toEqual(before[`${seat}Battlefield`]);
      expect(res.state[`${seat}Graveyard`]).toEqual([]);
    }
    expect(res.state.pendingCardPick).toBeFalsy();
    expect(openRequestsOf(res.state).map(r => r.key)).toEqual(['pendingKeepSacrifice']);
    // The answers are the seats' own picks, in the modal's language: this
    // printing counts what GOES.
    expect(res.state.pendingKeepSacrifice.answers).toEqual([
      { seat: 'ai', answer: ['ai_b1'] },
      { seat: 'ai2', answer: ['ai2_b1'] }
    ]);
    // The item is off the stack and the funnel is holding on the slot.
    expect(res.state.stack).toEqual([]);
    expect(logOf(res.state)).toMatch(/resolves — choose 1 creature\(s\) to SACRIFICE\./);
  });

  it('resumeRequest settles ONCE: one batch, one log event naming the seats in order', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;

    // The human picks its 1-power Beast to sacrifice.
    const settled = resumeRequest(parked, parked.pendingKeepSacrifice, ['player_b1'], {}).state;

    expect(settled.pendingKeepSacrifice).toBeNull();
    expect(names(settled.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(names(settled.ai2Graveyard)).toEqual(['AI2 Beast 1']);
    expect(names(settled.playerGraveyard)).toEqual(['PLAYER Beast 1']);
    // ai3 controls the Saga; "each opponent" never includes the controller.
    expect(settled.ai3Graveyard).toEqual([]);
    // ONE log event, the seats named in the order they answered.
    expect(triggerLines(settled, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1". AI2 sacrifices "AI2 Beast 1". PLAYER sacrifices "PLAYER Beast 1".'
    ]);
    // …and the three deaths are one contiguous batch behind it, so nothing
    // resolved between two seats' sacrifices.
    const lines = settled.logHistory;
    const at = lines.findIndex(l => l.startsWith('[Trigger] "Birth of the Imperium"'));
    expect(lines.slice(at + 1, at + 4)).toEqual([
      '"PLAYER Beast 1" is sacrificed and moves to PLAYER\'s Graveyard.',
      '"AI Beast 1" is sacrificed and moves to AI\'s Graveyard.',
      '"AI2 Beast 1" is sacrificed and moves to AI2\'s Graveyard.'
    ]);
  });

  it('the active seat having left the game starts the walk at ai2', () => {
    const state = withEliminated(fourSeatState({ ...podBoard(), activePlayer: 'ai' }), 'ai');
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    const req = res.state.pendingKeepSacrifice;
    expect(req.answers.map(a => a.seat)).toEqual(['ai2']);
    expect(req.audience).toBe('player');
    // A departed seat keeps its board: nothing is asked of it and nothing dies.
    expect(resumeRequest(res.state, req, ['player_b1'], {}).state.aiGraveyard).toEqual([]);
  });

  it('a seat that leaves mid-walk is pruned by dropRequestsFor and the settle excludes it', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    expect(parked.pendingKeepSacrifice.answers.map(a => a.seat)).toEqual(['ai', 'ai2']);

    // ai2 leaves while the human is still being asked (CR 800.4a clause 6).
    const after = dropRequestsFor(withEliminated(parked, 'ai2'), 'ai2', {});
    expect(after.pendingKeepSacrifice.answers.map(a => a.seat)).toEqual(['ai']);

    const settled = resumeRequest(after, after.pendingKeepSacrifice, ['player_b1'], {}).state;
    expect(names(settled.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(names(settled.playerGraveyard)).toEqual(['PLAYER Beast 1']);
    expect(settled.ai2Graveyard).toEqual([]);
    expect(triggerLines(settled, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1". PLAYER sacrifices "PLAYER Beast 1".'
    ]);
  });

  it('the seat the walk is PARKED on leaving continues the walk past it', () => {
    // With `player` active the human is asked FIRST, so `remainingSeats` is
    // non-empty and `dropRequestsFor`'s addressee arm has a walk to continue.
    const state = fourSeatState({ ...podBoard(), activePlayer: 'player' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    expect(parked.pendingKeepSacrifice.audience).toBe('player');
    expect(parked.pendingKeepSacrifice.remainingSeats).toEqual(['ai', 'ai2']);
    expect(parked.pendingKeepSacrifice.answers).toEqual([]);

    const after = dropRequestsFor(withEliminated(parked, 'player'), 'player', {});
    expect(after.pendingKeepSacrifice).toBeFalsy();
    expect(names(after.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(names(after.ai2Graveyard)).toEqual(['AI2 Beast 1']);
    expect(after.playerGraveyard).toEqual([]);
    expect(triggerLines(after, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1". AI2 sacrifices "AI2 Beast 1".'
    ]);
  });

  it('a parked walk survives a save/load round trip and settles the same', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;

    const reloaded = JSON.parse(JSON.stringify(parked));
    expect(reloaded.pendingKeepSacrifice).toEqual(parked.pendingKeepSacrifice);

    const direct = resumeRequest(parked, parked.pendingKeepSacrifice, ['player_b1'], {}).state;
    const fromDisk = resumeRequest(reloaded, reloaded.pendingKeepSacrifice, ['player_b1'], {}).state;
    expect(fromDisk.logHistory).toEqual(direct.logHistory);
    expect(names(fromDisk.playerGraveyard)).toEqual(names(direct.playerGraveyard));
    expect(names(fromDisk.aiGraveyard)).toEqual(names(direct.aiGraveyard));
    expect(names(fromDisk.ai2Graveyard)).toEqual(names(direct.ai2Graveyard));
  });

  it('a seat with nothing to give up is never asked and is named in the same event', () => {
    const state = fourSeatState({
      ...podBoard(), activePlayer: 'ai',
      playerBattlefield: []   // the human controls no creature
    });
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    // No modal opened for the human: the walk completed inline.
    expect(res.state.pendingKeepSacrifice).toBeFalsy();
    expect(triggerLines(res.state, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1". AI2 sacrifices "AI2 Beast 1". PLAYER controls 0 creature(s) — nothing is sacrificed.'
    ]);
  });

  it('the human seat played by an AI answers by policy, never through a modal', () => {
    const state = fourSeatState({
      ...podBoard(), activePlayer: 'ai',
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } }
    });
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingKeepSacrifice).toBeFalsy();
    expect(names(res.state.playerGraveyard)).toEqual(['PLAYER Beast 1']);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// N=2 — every walk has ONE audience and the request is today's, byte for byte
// ────────────────────────────────────────────────────────────────────────────

describe('4B — at two seats a walk is one audience and today’s request', () => {
  const twoSeatBoard = () => twoSeatState({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
    aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)]
  });

  it('"each opponent sacrifices" asks the one opponent and deep-equals the pre-step request', () => {
    const item = birthItem('ai');
    const res = resolveScriptedItem({ ...twoSeatBoard(), stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['player']);
    expect(res.requests).toEqual([{
      type: 'keepSacrifice', keep: null, sacrifice: 1, filter: 'creature',
      sourceCardName: 'Birth of the Imperium'
    }]);
    expect(res.state).toBeUndefined();
  });

  it('an AI audience settles inline with the two-player log line', () => {
    const item = birthItem('player');
    const res = resolveScriptedItem({ ...twoSeatBoard(), stack: [item] }, item, {});
    expect(res.requests).toBeUndefined();
    expect(triggerLines(res.state, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1".'
    ]);
    expect(names(res.state.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(res.state.playerBattlefield).toEqual(twoSeatBoard().playerBattlefield);
  });

  it('the villainous choice asks the one opponent and deep-equals the pre-step request', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const state = twoSeatState({
      playerHand: [card('p_h1', 'Doom Blade', 'Instant', { owner: 'player' })],
      aiHand: [card('a_h1', 'Steel Overseer', 'Artifact Creature — Construct', { owner: 'ai', cmc: 2 })],
      aiLibrary: [card('a_l1', 'Swamp', 'Basic Land — Swamp', { owner: 'ai' })]
    });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['player']);
    expect(res.requests).toEqual([{
      type: 'chooseOne', who: 'player', sourceCardName: 'Dr. Eggman',
      labels: [
        '[YOU] That player discards a card',
        '[THE AI] you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield'
      ],
      min: 1, max: 1,
      optionMutations: [
        [{ type: 'DRAW_CARDS', controller: 'ai', amount: 1 }, { type: 'DISCARD', controller: 'player', amount: 1 }],
        [{ type: 'DRAW_CARDS', controller: 'ai', amount: 1 }, { type: 'PUT_FROM_HAND', controller: 'ai', types: ['construct', 'robot', 'vehicle'] }]
      ]
    }]);
    expect(res.state).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// CR 701.55d — the villainous choice, one opponent at a time in APNAP order
// ────────────────────────────────────────────────────────────────────────────

describe('4B — the villainous choice walks every opponent (CR 701.55d)', () => {
  // Turn order puts the HUMAN between two AI opponents of the villain: with
  // ai2 active, `opponentsOf('ai')` sorted from the active seat is
  // ai2 → player → ai3.
  const podState = (over = {}) => fourSeatState({
    turnOrder: ['ai', 'ai2', 'player', 'ai3'],
    activePlayer: 'ai2',
    playerHand: [card('p_h1', 'Doom Blade', 'Instant', { owner: 'player', cmc: 2 })],
    ai2Hand: [card('a2_h1', 'Counterspell', 'Instant', { owner: 'ai2', cmc: 2 })],
    ai3Hand: [card('a3_h1', 'Shock', 'Instant', { owner: 'ai3', cmc: 1 })],
    aiHand: [card('a_h1', 'Steel Overseer', 'Artifact Creature — Construct', { owner: 'ai', cmc: 2 })],
    aiLibrary: [card('a_l1', 'Swamp', 'Basic Land — Swamp', { owner: 'ai' })],
    ...over
  });

  it('the audience is every live opponent and the walk is asked SEQUENTIALLY (CR 701.55d)', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const res = resolveScriptedItem({ ...podState(), stack: [item] }, item, {});
    // 701.55d is an explicit exception to 608.2e: the process runs for each
    // player ONE AT A TIME, so the walk is asked in `sequential` mode — never
    // the collect-then-settle-once shape the keep-sacrifice walk uses.
    expect(spy.calls[0][1]).toEqual(['ai2', 'player', 'ai3']);
    expect(spy.calls[0][2].mode).toBe('sequential');

    // THE ONE PLACE IT BENDS, pinned so nobody has to rediscover it. ai2 has
    // already been settled by the time the walk reaches the human — and a rung
    // returns a resolved state OR a question, never both, so those mutations
    // have nowhere to travel. The rung re-runs the walk in `simultaneous`
    // mode, which records the same answers and applies nothing; the resumer
    // carries them all out in APNAP order, so the board ends where 701.55d
    // puts it and only what a LATER chooser could SEE is lost.
    expect(spy.calls).toHaveLength(2);
    expect(spy.calls[1][2].mode).toBe('simultaneous');

    const req = res.requests[0];
    expect(req.mode).toBe('simultaneous');
    expect(req.audience).toBe('player');
    expect(req.answers.map(a => a.seat)).toEqual(['ai2']);
    expect(req.remainingSeats).toEqual(['ai3']);
    expect(req.resumeKey).toBe('villainousChoice');
    expect(req.controller).toBe('ai');
    expect(req.payload.itemId).toBe(item.instanceId);
  });

  it('the human asked FIRST keeps the printed order whole — nothing was applied, so the walk stays sequential', () => {
    // With `player` active the human is the first of the villain's opponents,
    // so the sequential walk parks before it has carried anything out and the
    // re-run above never happens.
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const res = resolveScriptedItem({ ...podState({ activePlayer: 'player' }), stack: [item] }, item, {});
    expect(spy.calls).toHaveLength(1);
    const req = res.requests[0];
    expect(req.mode).toBe('sequential');
    expect(req.audience).toBe('player');
    expect(req.answers).toEqual([]);
    expect(req.remainingSeats).toEqual(['ai3', 'ai2']);
  });

  it('the human is asked with the PERSONA on the villain’s half of the choice', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const res = resolveScriptedItem({ ...podState(), stack: [item] }, item, {});
    // `ai` is Jace in the fixture; at two seats the label stays "[THE AI]"
    // (pinned in the two-seat block above).
    expect(res.requests[0].labels).toEqual([
      '[YOU] That player discards a card',
      '[JACE] you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield'
    ]);
  });

  it('resuming carries out every opponent’s option in APNAP order, and the villain draws ONCE', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const start = { ...podState(), stack: [item] };
    const parked = resolveScriptedItem(start, item, {});
    // Nothing has been applied while the human is being asked: the request had
    // to travel to the table alone (a rung returns a state OR a question).
    expect(start.ai2Hand).toHaveLength(1);

    // The human takes option B — the villain deploys its Construct.
    const settled = resumeRequest(
      { ...start, isBrainstorming: true }, parked.requests[0], 1, {}).state;

    expect(settled.stack).toEqual([]);
    // Three choices, three log lines, in the order the walk asked.
    expect(triggerLines(settled, 'Dr. Eggman').map(l => l.split(': ')[1])).toEqual([
      // Fix round 1, P1 — the seat is named by `theSeat`: the two-seat prose
      // for the (player, ai) pair, the bare label for anybody else. `the
      // PLAYER` here was swapped TWICE on the way out of a seat view and
      // arrived inverted; see the round-trip test at the end of this block.
      'AI2 faces the villainous choice and takes "That player discards a card".',
      'the player faces the villainous choice and takes "you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield".',
      'AI3 faces the villainous choice and takes "That player discards a card".'
    ]);
    // The two AI opponents discarded; the human did not.
    expect(names(settled.ai2Graveyard)).toEqual(['Counterspell']);
    expect(names(settled.ai3Graveyard)).toEqual(['Shock']);
    expect(settled.playerGraveyard).toEqual([]);
    // The pre-atom ("draw a card") happened exactly once, however many
    // opponents then chose: the Swamp was drawn, the Construct deployed.
    expect(names(settled.aiBattlefield)).toEqual(['Steel Overseer']);
    expect(names(settled.aiHand)).toEqual(['Swamp']);
    expect(settled.aiLibrary).toEqual([]);
  });

  it('each option is carried out in the walk’s order, one opponent at a time', () => {
    // The teeth of 701.55a-d that this corpus can show: the three options are
    // carried out one after another in the order the walk asked, so the
    // villain's put (the human's option, chosen second) lands BETWEEN ai2's
    // discard and ai3's. Nothing in the corpus makes a later chooser's
    // DECISION depend on an earlier one's outcome — every servable option
    // (discard / draw / life / putFromHand) touches only its own chooser and
    // the villain, and the AI's `villainousCostToFacing` reads only the facing
    // seat's own hand — so what is pinned here is the order of the ACTIONS.
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const start = { ...podState(), stack: [item] };
    const parked = resolveScriptedItem(start, item, {});
    const settled = resumeRequest({ ...start, isBrainstorming: true }, parked.requests[0], 1, {}).state;
    const lines = settled.logHistory;
    const ai2Discard = lines.findIndex(l => /Counterspell/.test(l));
    const put = lines.findIndex(l => /Steel Overseer/.test(l));
    const ai3Discard = lines.findIndex(l => /Shock/.test(l));
    expect(ai2Discard).toBeGreaterThan(-1);
    expect(put).toBeGreaterThan(ai2Discard);
    expect(ai3Discard).toBeGreaterThan(put);
  });

  it('an opponent that has left the game never faces it', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const state = withEliminated(podState(), 'ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['ai2', 'player']);
    expect(res.requests[0].remainingSeats).toEqual([]);
  });

  it("Davros's lost-life qualifier filters the audience rather than refusing for everybody", () => {
    const item = villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'ai');
    const state = podState({
      lifeLostThisTurn: { player: 0, ai: 0, ai2: 4, ai3: 3 },
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } }
    });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    // Only the two seats that actually lost 3+ life face it.
    expect(spy.calls[0][1]).toEqual(['ai2', 'ai3']);
    expect(names(res.state.ai2Graveyard)).toEqual(['Counterspell']);
    expect(names(res.state.ai3Graveyard)).toEqual(['Shock']);
    expect(res.state.playerGraveyard).toEqual([]);
  });

  it('nobody qualifying refuses the whole trigger to the enactor, as it always has', () => {
    const item = villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'ai');
    const state = podState({ lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 } });
    expect(resolveScriptedItem({ ...state, stack: [item] }, item, {}).handled).toBe(false);
  });

  it("the villain's put-from-hand is compiled for ai2 as well as ai", () => {
    // Wave-4 4B: the arm used to read `side === 'ai'`, so a third seat's
    // Eggman offered its opponents an option that did nothing.
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai2');
    const state = fourSeatState({
      turnOrder: ['ai', 'ai2', 'player', 'ai3'], activePlayer: 'player',
      ai2Hand: [card('a2_c', 'Steel Overseer', 'Artifact Creature — Construct', { owner: 'ai2', cmc: 2 })],
      ai2Library: [card('a2_l', 'Swamp', 'Basic Land — Swamp', { owner: 'ai2' })],
      playerHand: [card('p_h1', 'Doom Blade', 'Instant', { owner: 'player', cmc: 2 })]
    });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    const put = res.requests[0].optionMutations[1].find(m => m.type === 'PUT_FROM_HAND');
    expect(put).toEqual({ type: 'PUT_FROM_HAND', controller: 'ai2', types: ['construct', 'robot', 'vehicle'] });
    expect(res.requests[0].labels[1]).toMatch(/^\[LILIANA\] /);
  });

  it('a seat that leaves between answering and the settle is neither named nor acted on', () => {
    // Fix round 1, P4. The sequential walk records ai2's answer, the human
    // parks, and the re-run in `simultaneous` mode means NOTHING has been
    // applied while the prompt is open — so the settle is the first thing to
    // touch ai2's board, and by then ai2 may be gone (CR 800.4a). The settle
    // is also the RESUMER's, rebuilt from a request that outlived the state it
    // was parked in, so it filters departures itself rather than trusting the
    // answers it was handed.
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const start = { ...podState(), stack: [item] };
    const parked = resolveScriptedItem(start, item, {}).requests[0];
    expect(parked.answers.map(a => a.seat)).toEqual(['ai2']);

    const after = withEliminated({ ...start, isBrainstorming: true }, 'ai2');
    const settled = resumeRequest(after, parked, 0, {}).state;

    // ai2 is not named and does not discard…
    expect(logOf(settled)).not.toMatch(/AI2 faces the villainous choice/);
    expect(settled.ai2Graveyard).toEqual([]);
    expect(names(settled.ai2Hand)).toEqual(['Counterspell']);
    // …while the seats still in the game face it in APNAP order, and the
    // villain's own sentence still happens exactly once.
    expect(triggerLines(settled, 'Dr. Eggman').map(l => l.split(': ')[1])).toEqual([
      'the player faces the villainous choice and takes "That player discards a card".',
      'AI3 faces the villainous choice and takes "That player discards a card".'
    ]);
    expect(names(settled.playerGraveyard)).toEqual(['Doom Blade']);
    expect(names(settled.ai3Graveyard)).toEqual(['Shock']);
    expect(names(settled.aiHand)).toEqual(['Steel Overseer', 'Swamp']);
    expect(settled.stack).toEqual([]);
  });

  it('a parked villainous walk survives a save/load round trip', () => {
    const item = villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai');
    const start = { ...podState(), stack: [item] };
    const req = resolveScriptedItem(start, item, {}).requests[0];
    const reloaded = JSON.parse(JSON.stringify(req));
    expect(reloaded).toEqual(req);
    const direct = resumeRequest(start, req, 0, {}).state;
    const fromDisk = resumeRequest(JSON.parse(JSON.stringify(start)), reloaded, 0, {}).state;
    expect(fromDisk.logHistory).toEqual(direct.logHistory);
    expect(names(fromDisk.playerGraveyard)).toEqual(names(direct.playerGraveyard));
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Fix round 1 — the seat a log line names must survive the view it was
// written in (P1), and an audience that has left the game is no audience (P3)
// ────────────────────────────────────────────────────────────────────────────

describe('4B fix round 1 — the seat a villainous line names survives its seat view', () => {
  // WHY THIS BLOCK EXISTS. The table resolves an AI-played seat's own trigger
  // on `viewFor(state, seat)` and relabels the lines the updater appended on
  // the way out (`chairUpdate`, services/tableSeats.js). `swapLogLine`'s
  // legacy (player, ai) branch swaps the TOKENS first (`\bPLAYER\b` → AI) and
  // the PROSE second (`\bthe AI\b` → 'the player'), so a line carrying
  // `the ` + `labelFor(seat)` = `the PLAYER` is swapped TWICE and comes back
  // INVERTED: `davros-villainous-ai-facing` logged "the player faces the
  // villainous choice" immediately above "AI discards 1 card(s)". `theSeat`
  // emits the prose the second pass alone touches, so the line survives
  // exactly one swap — and for ai2/ai3 it emits the bare label the first pass
  // alone touches.

  /** The `davros-villainous-ai-facing` shape: the human's seat is AI-played. */
  const davrosBoard = (over = {}) => twoSeatState({
    seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' } },
    lifeLostThisTurn: { player: 0, ai: 4 },
    playerLibrary: [card('p_l1', 'Island', 'Basic Land — Island', { owner: 'player' })],
    aiHand: [card('a_h1', 'Grizzly Bears', 'Creature — Bear', { owner: 'ai', cmc: 2 })],
    aiLibrary: [card('a_l1', 'Forest', 'Basic Land — Forest', { owner: 'ai' })],
    ...over
  });

  const facingLine = (state, from = 0) => (state.logHistory || [])
    .slice(from).find(l => /faces the villainous choice/.test(l));

  it('the AI facing it is still the AI once the human chair’s view is translated back', () => {
    const start = { ...davrosBoard(), stack: [villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'player')] };
    // Exactly what `chairUpdate(prev, 'player', 'ai', …)` does.
    const view = viewFor(start, 'player');
    const res = resolveScriptedItem(view, view.stack[0], {});
    const n = (start.logHistory || []).length;

    // In the view the facing seat sits in the `player` chair, so the line the
    // rung writes is the two-seat prose for it…
    expect(facingLine(res.state, n)).toMatch(
      /^\[Trigger\] "Davros, Dalek Creator": the player faces the villainous choice and takes "/);
    // …and after the ONE swap on the way out it names the AI, as it did
    // before this step existed. The whole point: it is not swapped twice.
    const written = (res.state.logHistory || []).slice(n).map(l => swapLogLine(l, 'player', 'ai'));
    expect(written.find(l => /faces the villainous choice/.test(l))).toMatch(
      /^\[Trigger\] "Davros, Dalek Creator": the AI faces the villainous choice and takes "/);
    // And the log no longer contradicts itself one line later.
    expect(written.join('\n')).not.toMatch(/the player faces the villainous choice/);
  });

  it('two seats, no view at all: the AI facing it reads exactly as it did before the step', () => {
    // A human at `player` controlling Davros — `setSeatState('ai', …)` is the
    // identity, so nothing is transposed and the raw line is the log line.
    const start = {
      ...davrosBoard({ seats: undefined }),
      stack: [villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'player')]
    };
    const res = resolveScriptedItem(start, start.stack[0], {});
    expect(facingLine(res.state)).toMatch(
      /^\[Trigger\] "Davros, Dalek Creator": the AI faces the villainous choice and takes "/);
  });

  it('two seats, the AI-played human seat facing it: the line names the player', () => {
    // The villain is `ai`, which resolves as itself — no view — so the line
    // that is written is the line that is read.
    const start = {
      ...davrosBoard({ lifeLostThisTurn: { player: 4, ai: 0 } }),
      playerHand: [card('p_h1', 'Doom Blade', 'Instant', { owner: 'player', cmc: 2 })],
      stack: [villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'ai')]
    };
    const res = resolveScriptedItem(start, start.stack[0], {});
    expect(facingLine(res.state)).toMatch(
      /^\[Trigger\] "Davros, Dalek Creator": the player faces the villainous choice and takes "/);
  });

  it('every villainous line a pod walk writes survives its own seat’s view', () => {
    // The four-seat check: ai2 resolves its own Eggman on `viewFor(state,
    // 'ai2')`, where the seats that are NOT the chair keep their own labels.
    // Each line comes back naming the seat it named in the real state.
    const real = fourSeatState({
      activePlayer: 'ai3',
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } },
      playerHand: [card('p_h1', 'Doom Blade', 'Instant', { owner: 'player', cmc: 2 })],
      aiHand: [card('a_h1', 'Counterspell', 'Instant', { owner: 'ai', cmc: 2 })],
      ai3Hand: [card('a3_h1', 'Shock', 'Instant', { owner: 'ai3', cmc: 1 })],
      ai2Hand: [card('a2_h1', 'Steel Overseer', 'Artifact Creature — Construct', { owner: 'ai2', cmc: 2 })],
      ai2Library: [card('a2_l1', 'Swamp', 'Basic Land — Swamp', { owner: 'ai2' })],
      stack: [villainItem('Dr. Eggman', EGGMAN_TEXT, 'ai2')]
    });
    const view = viewFor(real, 'ai2');
    const res = resolveScriptedItem(view, view.stack[0], {});
    const written = (res.state.logHistory || []).map(l => swapLogLine(l, 'ai2', 'ai'));
    // The real audience is `ai3`, `player`, `ai` (APNAP from ai3), and every
    // one of them comes back naming the seat it named in the real state — the
    // point of the fix. `ai` reads as the bare `AI` rather than `the AI` here
    // because in ai2's view it sat in the `ai2` chair and `theSeat` gave it a
    // LABEL, which `swapLogLine`'s non-legacy branch translates; the two-seat
    // PROSE belongs to the (player, ai) pair alone (mirror.js's own note), and
    // the seat is unambiguous either way. What must never happen — and what
    // P1 was — is a line naming the WRONG seat.
    expect(written.filter(l => /faces the villainous choice/.test(l)).map(l => l.split(': ')[1])).toEqual([
      'AI3 faces the villainous choice and takes "That player discards a card".',
      'the player faces the villainous choice and takes "That player discards a card".',
      'AI faces the villainous choice and takes "That player discards a card".'
    ]);
  });

  it('the frame is always the item CONTROLLER’s, so a facing seat is never the chair', () => {
    // Why `theSeat`'s one asymmetry cannot bite here. `swapLogLine`'s legacy
    // branch leaves `the AI` alone (the token pass rewrites it to `the
    // PLAYER`, the case-insensitive prose pass rewrites it back), so a line
    // that named the CHAIR as `the AI` inside a (player, ai) view would come
    // back unswapped. It never can: Tabletop resolves an item on
    // `viewFor(state, item.controller)`, so the villain is always the chair
    // and the seats this line names are always its opponents.
    const start = { ...davrosBoard(), stack: [villainItem('Davros, Dalek Creator', DAVROS_TEXT, 'player')] };
    const view = viewFor(start, 'player');
    expect(view.stack[0].controller).toBe('ai');
    expect(swapLogLine('[Trigger] "D": the player faces it.', 'player', 'ai'))
      .toBe('[Trigger] "D": the AI faces it.');
    expect(swapLogLine('[Trigger] "D": AI2 faces it.', 'ai2', 'ai'))
      .toBe('[Trigger] "D": AI faces it.');
  });
});

describe('4B fix round 1 — a keep-sacrifice audience that has left the game is no audience', () => {
  it('a departed step owner gets the purpose-built line, not one that ends at the colon', () => {
    // Fix round 1, P3. `subjectController` is a stamp on the trigger item, and
    // the item can outlive the seat it names: the `[stepOwner]` arm handed a
    // departed seat to the walk, `apnapSort` dropped it, the simultaneous
    // settle ran with zero answers and the log read
    // `[Trigger] "Archfiend of Depravity": ` — a line ending at the colon.
    const state = withEliminated(fourSeatState({
      activePlayer: 'player',
      ai2Battlefield: [beast('ai2', 1, 1), beast('ai2', 2, 2), beast('ai2', 3, 3)]
    }), 'ai2');
    const item = archfiendItem('ai', 'ai2');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    // No walk is started at all — there is nobody to ask.
    expect(spy.calls).toHaveLength(0);
    expect(triggerLines(res.state, 'Archfiend of Depravity')).toEqual([
      '[Trigger] "Archfiend of Depravity": there is no player to sacrifice anything.'
    ]);
    expect((res.state.logHistory || []).some(l => /: $/.test(l))).toBe(false);
    // Nothing was sacrificed, and the trigger still left the stack.
    expect(res.state.ai2Battlefield).toHaveLength(3);
    expect(res.state.ai2Graveyard).toEqual([]);
    expect(res.state.stack).toEqual([]);
  });

  it('two seats, a live step owner: the audience and the request are what they were', () => {
    // The two-seat regression for the same code path — the departure filter
    // is the identity on a live audience, so this is byte for byte the
    // request the pre-step game produced.
    const state = twoSeatState({
      playerBattlefield: [beast('player', 1, 1), beast('player', 2, 2), beast('player', 3, 3)]
    });
    const item = archfiendItem('ai', 'player');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['player']);
    expect(res.requests).toEqual([{
      type: 'keepSacrifice', keep: 2, sacrifice: null, filter: 'creature',
      sourceCardName: 'Archfiend of Depravity'
    }]);
    expect(res.state).toBeUndefined();
  });

  it('a live step owner in a pod still walks exactly that one seat', () => {
    const state = withEliminated(fourSeatState({
      activePlayer: 'player',
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } },
      ai3Battlefield: [beast('ai3', 1, 1), beast('ai3', 2, 2), beast('ai3', 3, 3)]
    }), 'ai2');
    const item = archfiendItem('ai', 'ai3');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(spy.calls[0][1]).toEqual(['ai3']);
    expect(triggerLines(res.state, 'Archfiend of Depravity')).toEqual([
      '[Trigger] "Archfiend of Depravity": AI3 sacrifices "AI3 Beast 1".'
    ]);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Fix round 2 — an empty batch is not an event, and a seat that has left the
// game sacrifices nothing (CR 800.4a)
//
// READ THIS BEFORE THE HAND-STAMPED PINS BELOW (fix round 3, the record
// correction). Fix round 2's message told the empty-batch story as a
// GAME situation — "four seats, the walk parks on the human, ai and ai2 leave,
// then the human leaves, and the settle writes a line ending at the colon".
// That situation cannot occur. `dropRequestsFor` is reached only through
// `settleDepartedSeat` (elimination.js), whose callers are `eliminateSeat` and
// `sweepEliminatedSeats`, and every route into those refuses to take the table
// below two live seats (`sweepEliminatedSeats`'s `live.length - losers.length
// < 2`, `concedeSeat`'s and LOSE_GAME's `others.length >= 2`). For the "each
// opponent" arm the audience IS the controller's live opponents, so losing the
// WHOLE audience leaves exactly one seat — the game-over path, which never
// calls `dropRequestsFor`. Driven at HEAD: eliminate ai then ai2 off the parked
// walk and the request survives with `remainingSeats: []`; `sweepEliminatedSeats`
// on `playerLife: 0` returns `changed: false`; `concedeSeat(s, 'player')` returns
// `gameOver` with `pendingKeepSacrifice` STILL SET and zero Birth trigger lines.
// So the first three tests of this block — the one that calls
// `dropRequestsFor` by hand and the two that hand-stamp `eliminated` and then
// call `resumeRequest` — are UNIT pins of `keepSacrificeSettle` over states no
// SINGLE-loser elimination builds, and a later reader must not read the
// EMPTY-BATCH half of them as a reachable pod.
//
// FIX ROUND 4 — but that sentence used to cover the DEPARTED-SEAT FILTER too,
// and there it was false. A MULTI-LOSER sweep builds exactly that state
// through the shipped API, and the reachable reproduction is now the first
// test of the fix-round-4 block at the end of this file. Read it before
// concluding anything about `isEliminated` in the settle: the filter is a live
// fix, not a courtesy and not merely the second half of the plan's 4B test
// line (which it also is).
//
// The settle's empty-batch guard is NOT dead code, though: the shape that does
// reach it inline, with no elimination at all, is pinned in the last two tests
// of this block — an audience seat that is live by `seatOf`'s fallback but is
// absent from `turnOrder`, which `apnapSort` then drops on the way into the
// walk. Unreachable in the shipped build too (events.js stamps
// `event.controller`, always a seat in `turnOrder`), but it is the surface the
// guard actually stands over, and it is one line of state away.
// ────────────────────────────────────────────────────────────────────────────

describe('4B fix round 2 — the keep-sacrifice SETTLE with nothing to settle', () => {
  const podBoard = () => ({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
    aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)],
    ai2Battlefield: [beast('ai2', 1, 3), beast('ai2', 2, 6)]
  });

  // UNIT pin, not a game: `dropRequestsFor` is called by hand here, three
  // times, on a hand-stamped state. Elimination will not make these calls in
  // this configuration — see the block comment above for the measurement.
  it('a hand-driven walk whose every seat has left settles the purpose-built line, never one ending at the colon', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'player' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    expect(parked.pendingKeepSacrifice.answers).toEqual([]);
    expect(parked.pendingKeepSacrifice.remainingSeats).toEqual(['ai', 'ai2']);

    let s = dropRequestsFor(withEliminated(parked, 'ai'), 'ai', {});
    s = dropRequestsFor(withEliminated(s, 'ai2'), 'ai2', {});
    expect(s.pendingKeepSacrifice.remainingSeats).toEqual([]);
    s = dropRequestsFor(withEliminated(s, 'player'), 'player', {});

    expect(s.pendingKeepSacrifice).toBeFalsy();
    expect((s.logHistory || []).some(l => /: $/.test(l))).toBe(false);
    expect(triggerLines(s, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": there is no player to sacrifice anything.'
    ]);
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) expect(s[`${seat}Graveyard`]).toEqual([]);
  });

  it('a seat that leaves between answering and the settle is neither named nor acted on', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    expect(parked.pendingKeepSacrifice.answers.map(a => a.seat)).toEqual(['ai', 'ai2']);

    const settled = resumeRequest(withEliminated(parked, 'ai2'), parked.pendingKeepSacrifice, ['player_b1'], {}).state;
    expect(names(settled.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(names(settled.playerGraveyard)).toEqual(['PLAYER Beast 1']);
    expect(settled.ai2Graveyard).toEqual([]);
    expect(settled.ai2Battlefield).toEqual(parked.ai2Battlefield);
    expect(triggerLines(settled, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1". PLAYER sacrifices "PLAYER Beast 1".'
    ]);
  });

  it('every answerer having left leaves one clause-less event and no card moved', () => {
    const state = fourSeatState({ ...podBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;

    const gone = withEliminated(parked, 'ai', 'ai2', 'player');
    const settled = resumeRequest(gone, parked.pendingKeepSacrifice, ['player_b1'], {}).state;
    expect(triggerLines(settled, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": there is no player to sacrifice anything.'
    ]);
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) {
      expect(settled[`${seat}Graveyard`]).toEqual([]);
      expect(settled[`${seat}Battlefield`]).toEqual(parked[`${seat}Battlefield`]);
    }
  });

  // ── the two-seat regression for the same code path ────────────────────────

  const duelBoard = (over = {}) => twoSeatState({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
    aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)],
    ...over
  });

  it('two seats: neither guard is reachable and the settle is the pre-step settle, by deep equality', () => {
    // The AI is the one audience, so the walk completes inline and this IS
    // the settle. The pre-step value it is compared against is the same
    // resolution run on a state with NO `seats` record at all — the shape the
    // two-player game carried before the seat model existed, in which
    // `isEliminated` cannot be true of anybody. The two runs agreeing is the
    // statement that fix round 2's filter is the identity at two seats.
    const before = duelBoard();
    const legacy = duelBoard({ seats: undefined });
    const item = birthItem('player');

    const res = resolveScriptedItem({ ...before, stack: [item] }, item, {});
    const pre = resolveScriptedItem({ ...legacy, stack: [item] }, item, {});

    expect(res.requests).toBeUndefined();
    expect(res.state.logHistory).toEqual(pre.state.logHistory);
    expect(triggerLines(res.state, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1".'
    ]);
    for (const zone of ['playerBattlefield', 'playerGraveyard', 'aiBattlefield', 'aiGraveyard']) {
      expect(res.state[zone]).toEqual(pre.state[zone]);
    }
    // …and the human's side of the table is untouched, still by deep equality.
    expect(res.state.playerBattlefield).toEqual(before.playerBattlefield);
    expect(res.state.playerGraveyard).toEqual([]);
  });

  it('two seats: the human’s request carries no continuation, so no RESUMER settle can run', () => {
    // At two seats the request has no `resumeKey`, so the table settles it
    // through its own completion handler and the RESUMER's settle — the one
    // the three hand-stamped pins above drive — is never called at all. That
    // is not the same as saying the empty-batch guard is four-seat-only: the
    // INLINE settle is reachable with an empty batch at two seats too, and the
    // pin for it is the last test in this file.
    const item = birthItem('ai');
    const res = resolveScriptedItem({ ...duelBoard(), stack: [item] }, item, {});
    expect(res.requests).toEqual([{
      type: 'keepSacrifice', keep: null, sacrifice: 1, filter: 'creature',
      sourceCardName: 'Birth of the Imperium'
    }]);
    expect(hasContinuation(res.requests[0])).toBe(false);
    expect(res.state).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Fix round 3 — the surface the empty-batch guard actually stands over
//
// The rung's own audience filter (resolution.js) tests `isSeatId` and
// `isEliminated`; `apnapSort` (seats.js) filters against `apnapOrder`, i.e.
// against `turnOrder`. Those are DIFFERENT sets. A `subjectController` stamp
// naming a seat id that is not at this table — `isEliminated` says no, because
// `seatOf` falls back to a default record for an id it has never heard of —
// passes the rung's non-empty check and is then dropped on the way into the
// walk, so the walk settles a batch of nothing INLINE, with no elimination
// anywhere and at any table size. That is what the guard in
// `keepSacrificeSettle` is for. Revert it to `clauses.join(' ')` and both
// tests below read `[Trigger] "Archfiend of Depravity": ` — a line ending at
// the colon.
//
// Not reachable in the shipped build: events.js stamps `event.controller`,
// which is always a seat in `turnOrder`. Pinned because the rung reads the
// stamp UNVALIDATED, and because fix round 2 shipped the guard citing an
// elimination story that the engine cannot perform.
// ────────────────────────────────────────────────────────────────────────────

describe('4B fix round 3 — a step owner who is not at this table', () => {
  const stranger = (state) => {
    const item = archfiendItem('ai', 'ai9');
    return resolveScriptedItem({ ...state, stack: [item] }, item, {});
  };

  it('four seats: the empty batch settles inline and says so, and nobody sacrifices', () => {
    const before = fourSeatState({
      activePlayer: 'ai3',
      seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' }, ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' } },
      playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
      aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)],
      ai2Battlefield: [beast('ai2', 1, 3), beast('ai2', 2, 6)],
      ai3Battlefield: [beast('ai3', 1, 7), beast('ai3', 2, 8)]
    });
    const res = stranger(before);

    expect(res.handled).toBe(true);
    // The audience passed the rung's filter — this is NOT the rung's own
    // empty-audience arm — and the walk was handed exactly that one id.
    expect(spy.calls).toHaveLength(1);
    expect(spy.calls[0][1]).toEqual(['ai9']);
    // Nothing parked: `apnapSort` emptied the walk, so it settled at once.
    expect(res.state.pendingKeepSacrifice).toBeFalsy();
    expect(triggerLines(res.state, 'Archfiend of Depravity')).toEqual([
      '[Trigger] "Archfiend of Depravity": there is no player to sacrifice anything.'
    ]);
    expect((res.state.logHistory || []).some(l => /: $/.test(l))).toBe(false);
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) {
      expect(res.state[`${seat}Graveyard`]).toEqual([]);
      expect(res.state[`${seat}Battlefield`]).toEqual(before[`${seat}Battlefield`]);
    }
  });

  it('two seats: the same stamp reaches the same inline settle, and the duel is untouched', () => {
    const before = twoSeatState({
      activePlayer: 'player',
      playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
      aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)]
    });
    const res = stranger(before);

    expect(res.handled).toBe(true);
    expect(spy.calls[0][1]).toEqual(['ai9']);
    expect(res.state.pendingKeepSacrifice).toBeFalsy();
    expect(triggerLines(res.state, 'Archfiend of Depravity')).toEqual([
      '[Trigger] "Archfiend of Depravity": there is no player to sacrifice anything.'
    ]);
    expect((res.state.logHistory || []).some(l => /: $/.test(l))).toBe(false);
    for (const zone of ['playerBattlefield', 'playerGraveyard', 'aiBattlefield', 'aiGraveyard']) {
      expect(res.state[zone]).toEqual(zone.endsWith('Graveyard') ? [] : before[zone]);
    }
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Fix round 4 — the settle's departed-seat filter is REACHABLE, through a
// MULTI-LOSER SWEEP
//
// Rounds 2 and 3 both recorded `keepSacrificeSettle`'s `isEliminated` filter as
// unobserved — round 2 as "`dropRequestsFor` prunes the answers on the one path
// that runs today, which is why nothing was observed", round 3 as "plan-
// mandated, not a courtesy". Both are wrong, and the counterexample needs no
// hand-stamping at all.
//
// `sweepEliminatedSeats` (elimination.js) stamps EVERY loser of one
// state-based check, departs them all and announces, and only THEN runs
// `settleDepartedSeat` per loser. So the FIRST loser's `dropRequestsFor` →
// `continuePast` settles the walk's batch at a moment when its CO-LOSER is
// already stamped eliminated and STILL PRESENT in `answers` — `continuePast`
// prunes only the departing seat's own entry. Two seats losing together is
// allowed whenever two remain (`live.length - losers.length < 2` is the
// refusal), so a four-seat pod reaches it.
//
// The first test below is that reproduction, driven end to end through the
// shipped API. Delete `if (isEliminated(state, seat)) continue;` from
// `keepSacrificeSettle` and it reads
//   `… : AI2 controls 0 creature(s) — nothing is sacrificed. AI sacrifices "AI Beast 1".`
// — a departed seat named in a log line, against CR 800.4a.
// ────────────────────────────────────────────────────────────────────────────

describe('4B fix round 4 — a co-loser of the same sweep is not named by the settle', () => {
  const sweepBoard = () => ({
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
    aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)],
    ai2Battlefield: [beast('ai2', 1, 3), beast('ai2', 2, 6)]
  });

  it('four seats, REACHABLE: the human and an already-answered seat lose together; only the live seat is named', () => {
    // `activePlayer: 'ai2'` is the whole setup: it puts an AI seat BEFORE the
    // human in APNAP order, so ai2's answer is already banked when the walk
    // parks — which is what makes ai2 a co-loser whose answer outlives it.
    const state = fourSeatState({ ...sweepBoard(), activePlayer: 'ai2' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    expect(parked.pendingKeepSacrifice.audience).toBe('player');
    expect(parked.pendingKeepSacrifice.answers).toEqual([{ seat: 'ai2', answer: ['ai2_b1'] }]);
    expect(parked.pendingKeepSacrifice.remainingSeats).toEqual(['ai']);

    // No hand-stamping: the sweep is the shipped state-based departure.
    const swept = sweepEliminatedSeats({ ...parked, playerLife: 0, ai2Life: 0 }, {});
    expect(swept.changed).toBe(true);
    expect(swept.departed).toEqual(['player', 'ai2']);
    // …and ai2 WAS stamped before the settle ran, which is the premise.
    expect(swept.state.seats.ai2.eliminated).toBeTruthy();

    // The one line, and ai2 is absent from it in both spellings.
    expect(triggerLines(swept.state, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1".'
    ]);
    expect(logOf(swept.state)).not.toMatch(/AI2 (sacrifices|controls)/);
    // The live seat's own answer still applies; the departed seat moved no card.
    expect(names(swept.state.aiGraveyard)).toEqual(['AI Beast 1']);
    expect(swept.state.ai2Graveyard).toEqual([]);
  });

  it('two seats: a sweep can never settle this batch, and the duel’s line is the two-player line', () => {
    // Two reasons, both pinned: at one audience the walk completes INLINE, so
    // no batch survives a departure to be settled; and a sweep at two seats is
    // refused outright (2 live − 1 loser = 1), so the co-loser shape has no
    // two-seat spelling at all. The filter is therefore the identity here —
    // this is the regression pin for the two-player log line.
    const duel = twoSeatState({
      playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
      aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 5)]
    });
    const item = birthItem('player');
    const res = resolveScriptedItem({ ...duel, stack: [item] }, item, {});

    expect(res.requests).toBeUndefined();
    expect(res.state.pendingKeepSacrifice).toBeFalsy();
    expect(triggerLines(res.state, 'Birth of the Imperium')).toEqual([
      '[Trigger] "Birth of the Imperium": AI sacrifices "AI Beast 1".'
    ]);

    const dying = { ...res.state, playerLife: 0 };
    const swept = sweepEliminatedSeats(dying, {});
    expect(swept.changed).toBe(false);
    expect(swept.departed).toEqual([]);
    expect(swept.state).toBe(dying);
  });

  // ── N14, pinned as a DEFECT and not as behaviour ──────────────────────────

  it('DEFECT N14 (requests.js, 5A’s to fix — delete this pin when it is fixed): a second resumeRequest with a DIFFERENT answer sacrifices a SECOND permanent', () => {
    // `d7e01cd`'s record said the re-entrant second call "moved no card ... in
    // these shapes", blaming board depth. Board depth is not the variable —
    // the ANSWER is, because the caller supplies it fresh on every call.
    // Measured here on the exact two-creatures-a-seat board that record names.
    const state = fourSeatState({ ...sweepBoard(), activePlayer: 'ai' });
    const item = birthItem('ai3');
    const parked = resolveScriptedItem({ ...state, stack: [item] }, item, {}).state;
    const req = parked.pendingKeepSacrifice;

    const once = resumeRequest(parked, req, ['player_b1'], {}).state;
    expect(names(once.playerGraveyard)).toEqual(['PLAYER Beast 1']);

    // The SAME parked request object, a DIFFERENT answer: the human's whole
    // board is gone to one "sacrifices a creature" trigger.
    const twice = resumeRequest(once, req, ['player_b2'], {}).state;
    expect(names(twice.playerGraveyard)).toEqual(['PLAYER Beast 1', 'PLAYER Beast 2']);
    expect(twice.playerBattlefield).toEqual([]);
    expect(triggerLines(twice, 'Birth of the Imperium')[1])
      .toContain('PLAYER sacrifices "PLAYER Beast 2".');

    // The same answer twice is the harmless case the fix agent happened to
    // measure — which is why the defect was recorded a size too small.
    const twiceSame = resumeRequest(once, req, ['player_b1'], {}).state;
    expect(names(twiceSame.playerGraveyard)).toEqual(['PLAYER Beast 1']);
    expect(triggerLines(twiceSame, 'Birth of the Imperium')[1])
      .toContain('PLAYER controls 1 creature(s) — nothing is sacrificed.');
  });
});
