// engine/requests.js and engine/resumers.js — the collecting APNAP walk, the
// continuation on the existing slot, the one slot list, and what elimination
// does to a pending request (four-seat series, step 1F; plan §9.4, §0.4 R3,
// R4, M15, M26).
//
// The headline: "each opponent sacrifices a permanent" cast by ai3 during
// ai's turn, the opponents handed over in the WRONG order — the walk visits
// ai, ai2, player (sorted from the active seat), records the two AI answers
// without applying anything, parks the human with the two answers in tow,
// and the human's answer settles ONCE with all three.

import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  PENDING_REQUEST_SLOTS, slotFor, addresseeOf, openRequestsOf, hasOpenRequest, hasContinuation,
  ask, askEachSeat, resumeRequest, dropRequestsFor
} from '../requests';
import { RESUMERS, registerResumer, resumerFor, unregisterResumer } from '../resumers';
import { FIXTURE_KEY, fixtureCallbacks } from './requests.fixture.js';

const SEATS = () => ({
  player: { kind: 'human', personaId: null },
  ai: { kind: 'ai', personaId: 'jace' },
  ai2: { kind: 'ai', personaId: 'liliana' },
  ai3: { kind: 'ai', personaId: 'chandra' }
});

/** Four seats in the order player → ai → ai2 → ai3. */
const fourSeat = (over = {}) => ({
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: SEATS(),
  activePlayer: 'ai',
  logHistory: [],
  pendingKeepSacrifice: null,
  ...over
});

const eliminated = { reason: 'life', turn: 9, sweep: 1, by: null };

const REQUEST = Object.freeze({ type: 'keepSacrifice', sourceCardName: 'Earth-Cult Elemental', filter: 'permanent', keep: null, sacrifice: 1 });

/** A recording pair of callbacks: AI seats pick `<seat>_pick`, the human is asked. */
const recorder = (state0) => {
  const visited = [];
  const seen = [];
  const settles = [];
  const decide = (state, seat, answers) => {
    visited.push(seat);
    seen.push(answers);
    if (state.seats?.[seat]?.kind === 'human') return ask({ ...REQUEST });
    return [`${seat}_pick`];
  };
  const settle = (state, batch, info) => {
    settles.push({ batch, info, sawState: state });
    return { ...state, settled: [...(state.settled || []), ...batch.map(b => b.seat)] };
  };
  return { visited, seen, settles, decide, settle, state0 };
};

/**
 * A sequential rung whose effect is COUNTABLE: every AI seat answers
 * `count + 1` as it sees the state, the human is asked, and the settle ADDS
 * the batch to `count` — so an answer applied twice, or a seat deciding on a
 * stale state, shows up as a wrong number.
 */
const counter = () => {
  const settles = [];
  const decide = (s, seat) => (s.seats?.[seat]?.kind === 'human' ? ask({ ...REQUEST }) : (s.count || 0) + 1);
  const settle = (s, batch, info) => {
    settles.push({ seats: batch.map(b => b.seat), complete: info.complete });
    return { ...s, count: (s.count || 0) + batch.reduce((n, b) => n + b.answer, 0) };
  };
  return { settles, decide, settle };
};

describe('askEachSeat — the collecting walk', () => {
  it('visits the audience in APNAP order from the active seat, collects without applying, parks the human once', () => {
    const state = fourSeat({ activePlayer: 'ai' });
    const r = recorder(state);
    const out = askEachSeat(state, ['ai2', 'player', 'ai'], { decide: r.decide, settle: r.settle, resumeKey: 'keepSacrifice', controller: 'ai3' });

    expect(r.visited).toEqual(['ai', 'ai2', 'player']);
    expect(r.settles).toEqual([]);
    expect(out.state).toBe(state);
    expect(out.request).toEqual({
      ...REQUEST,
      audience: 'player',
      remainingSeats: [],
      answers: [{ seat: 'ai', answer: ['ai_pick'] }, { seat: 'ai2', answer: ['ai2_pick'] }],
      resumeKey: 'keepSacrifice',
      controller: 'ai3',
      mode: 'simultaneous'
    });
    // CR 101.4b — a later chooser knows the earlier choices; the first knows nothing.
    expect(r.seen).toEqual([[], [{ seat: 'ai', answer: ['ai_pick'] }], [{ seat: 'ai', answer: ['ai_pick'] }, { seat: 'ai2', answer: ['ai2_pick'] }]]);

    // Tabletop parks the request in the slot; the human answers; ONE settle with three answers.
    registerResumer('keepSacrifice', () => ({ decide: r.decide, settle: r.settle }));
    const parked = { ...out.state, pendingKeepSacrifice: out.request };
    const done = resumeRequest(parked, out.request, ['player_pick']);
    expect(done.request).toBeNull();
    expect(done.state.pendingKeepSacrifice).toBeNull();
    expect(r.settles.length).toBe(1);
    expect(r.settles[0].batch).toEqual([
      { seat: 'ai', answer: ['ai_pick'] }, { seat: 'ai2', answer: ['ai2_pick'] }, { seat: 'player', answer: ['player_pick'] }
    ]);
    expect(r.settles[0].info).toEqual({ mode: 'simultaneous', complete: true, answers: r.settles[0].batch });
    expect(r.settles[0].sawState.pendingKeepSacrifice).toBeNull();
    expect(done.state.settled).toEqual(['ai', 'ai2', 'player']);
    expect(r.visited).toEqual(['ai', 'ai2', 'player']);
    unregisterResumer('keepSacrifice');
  });

  it('starts at the next live seat when the active seat has left, and resumes over the rest', () => {
    const state = fourSeat({ activePlayer: 'ai3', seats: { ...SEATS(), ai3: { kind: 'ai', personaId: 'chandra', eliminated } } });
    const r = recorder(state);
    const out = askEachSeat(state, ['ai2', 'player', 'ai', 'ai3'], { decide: r.decide, settle: r.settle, resumeKey: 'keepSacrifice', controller: 'ai2' });
    expect(r.visited).toEqual(['player']);
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: ['ai', 'ai2'], answers: [], mode: 'simultaneous' });
    expect(r.settles).toEqual([]);

    registerResumer('keepSacrifice', () => ({ decide: r.decide, settle: r.settle }));
    const done = resumeRequest({ ...state, pendingKeepSacrifice: out.request }, out.request, ['player_pick']);
    expect(r.visited).toEqual(['player', 'ai', 'ai2']);
    expect(done.request).toBeNull();
    expect(r.settles.length).toBe(1);
    expect(r.settles[0].batch.map(b => b.seat)).toEqual(['player', 'ai', 'ai2']);
    expect(done.state.settled).toEqual(['player', 'ai', 'ai2']);
    unregisterResumer('keepSacrifice');
  });

  it('a walk with no human completes inline with one settle', () => {
    const state = fourSeat({ activePlayer: 'ai2', seats: { ...SEATS(), player: { kind: 'ai', personaId: 'vraska' } } });
    const r = recorder(state);
    const out = askEachSeat(state, ['player', 'ai', 'ai3'], { decide: r.decide, settle: r.settle, resumeKey: 'keepSacrifice' });
    expect(r.visited).toEqual(['ai3', 'player', 'ai']);
    expect(out.request).toBeNull();
    expect(r.settles.length).toBe(1);
    expect(r.settles[0].info.complete).toBe(true);
    expect(out.state.settled).toEqual(['ai3', 'player', 'ai']);
    expect(out.state.pendingKeepSacrifice).toBeNull();
  });

  it("mode: 'sequential' applies each answer before the next seat decides", () => {
    const state = fourSeat({ activePlayer: 'ai', count: 0 });
    const settles = [];
    const decide = (s) => (s.count || 0) + 1;
    const settle = (s, batch, info) => { settles.push({ batch, complete: info.complete }); return { ...s, count: (s.count || 0) + batch[0].answer }; };
    const out = askEachSeat(state, ['ai', 'ai2', 'ai3'], { decide, settle, mode: 'sequential', resumeKey: 'seq' });
    expect(out.request).toBeNull();
    // ai sees 0 → 1; ai2 sees 1 → 2; ai3 sees 3 → 4.
    expect(settles).toEqual([
      { batch: [{ seat: 'ai', answer: 1 }], complete: false },
      { batch: [{ seat: 'ai2', answer: 2 }], complete: false },
      { batch: [{ seat: 'ai3', answer: 4 }], complete: true }
    ]);
    expect(out.state.count).toBe(7);
  });

  it("mode: 'sequential' with the human first: nothing applied before the park, the answer applied on resume, then the rest", () => {
    const state = fourSeat({ activePlayer: 'player', count: 0 });
    const settles = [];
    const decide = (s, seat) => (s.seats[seat].kind === 'human' ? ask({ ...REQUEST }) : (s.count || 0) + 1);
    const settle = (s, batch, info) => { settles.push({ batch, complete: info.complete }); return { ...s, count: (s.count || 0) + batch[0].answer }; };
    const out = askEachSeat(state, ['player', 'ai', 'ai2'], { decide, settle, mode: 'sequential', resumeKey: 'seq' });
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: ['ai', 'ai2'], answers: [], mode: 'sequential', resumeKey: 'seq' });
    expect(settles).toEqual([]);
    registerResumer('seq', () => ({ decide, settle }));
    const done = resumeRequest({ ...state, pendingKeepSacrifice: out.request }, out.request, 5);
    expect(settles).toEqual([
      { batch: [{ seat: 'player', answer: 5 }], complete: false },
      { batch: [{ seat: 'ai', answer: 6 }], complete: false },
      { batch: [{ seat: 'ai2', answer: 12 }], complete: true }
    ]);
    expect(done.state.count).toBe(23);
    expect(done.request).toBeNull();
    unregisterResumer('seq');
  });

  it("mode: 'sequential' — the LAST seat answers through resumeRequest: its settle is the complete one and nothing follows", () => {
    const state = fourSeat({ activePlayer: 'ai', count: 0 });
    const c = counter();
    const out = askEachSeat(state, ['ai', 'ai2', 'player'], { decide: c.decide, settle: c.settle, resumeKey: 'seqCount', mode: 'sequential' });
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: [], answers: [{ seat: 'ai', answer: 1 }, { seat: 'ai2', answer: 2 }], mode: 'sequential' });
    expect(out.state.count).toBe(3);
    registerResumer('seqCount', () => ({ decide: c.decide, settle: c.settle }));
    const done = resumeRequest({ ...out.state, pendingKeepSacrifice: out.request }, out.request, 10);
    expect(done.request).toBeNull();
    expect(done.state.pendingKeepSacrifice).toBeNull();
    expect(c.settles).toEqual([{ seats: ['ai'], complete: false }, { seats: ['ai2'], complete: false }, { seats: ['player'], complete: true }]);
    expect(done.state.count).toBe(13);
    unregisterResumer('seqCount');
  });

  it('a single-audience walk returns the rung\'s request UNCHANGED — the two-player shape, same reference', () => {
    const request = { ...REQUEST };
    const state = fourSeat();
    const r = recorder(state);
    const out = askEachSeat(state, ['player'], { decide: () => ask(request), settle: r.settle, resumeKey: 'keepSacrifice', controller: 'ai' });
    expect(out.request).toBe(request);
    expect(out.request).toEqual(REQUEST);
    expect(hasContinuation(out.request)).toBe(false);
    expect(r.settles).toEqual([]);
    // N=2 regression: the same on a state with no turnOrder, from either seat.
    const two = { activePlayer: 'ai', seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: null } } };
    expect(askEachSeat(two, ['player'], { decide: () => ask(request), settle: r.settle, resumeKey: 'k' }).request).toBe(request);
    const aiOnly = askEachSeat(two, ['ai'], { decide: (s, seat) => [`${seat}_pick`], settle: r.settle, resumeKey: 'k' });
    expect(aiOnly.request).toBeNull();
    expect(r.settles.length).toBe(1);
    expect(r.settles[0].batch).toEqual([{ seat: 'ai', answer: ['ai_pick'] }]);
  });

  it('parks exactly one request and never settles before it: at most one open request', () => {
    const state = fourSeat({ activePlayer: 'ai', seats: { ...SEATS(), ai2: { kind: 'human', personaId: null } } });
    const r = recorder(state);
    const out = askEachSeat(state, ['ai', 'ai2', 'player'], { decide: r.decide, settle: r.settle, resumeKey: 'k' });
    expect(r.visited).toEqual(['ai', 'ai2']);
    expect(out.request).toMatchObject({ audience: 'ai2', remainingSeats: ['player'], answers: [{ seat: 'ai', answer: ['ai_pick'] }] });
    expect(r.settles).toEqual([]);
  });

  it('drops unknown and eliminated seats, deduplicates, and settles an empty audience once', () => {
    const state = fourSeat({ activePlayer: 'ai', seats: { ...SEATS(), ai3: { kind: 'ai', personaId: null, eliminated } } });
    const r = recorder(state);
    askEachSeat(state, ['ai2', 'ai2', 'ai9', 'ai3', 'nobody'], { decide: r.decide, settle: r.settle, resumeKey: 'k' });
    expect(r.visited).toEqual(['ai2']);
    expect(r.settles.length).toBe(1);
    const none = askEachSeat(state, ['ai3'], { decide: r.decide, settle: r.settle, resumeKey: 'k' });
    expect(none.request).toBeNull();
    expect(r.settles.length).toBe(2);
    expect(r.settles[1]).toMatchObject({ batch: [], info: { complete: true, mode: 'simultaneous' } });
    const seq = askEachSeat(state, ['ai3'], { decide: r.decide, settle: r.settle, resumeKey: 'k', mode: 'sequential' });
    expect(seq.request).toBeNull();
    expect(r.settles[2]).toMatchObject({ batch: [], info: { complete: true, mode: 'sequential' } });
    expect(() => askEachSeat(state, ['ai2'], { settle: r.settle })).toThrow(TypeError);
    expect(() => askEachSeat(state, ['ai2'], { decide: r.decide })).toThrow(TypeError);
  });

  it('records an undefined answer as null so the request survives JSON', () => {
    const state = fourSeat({ activePlayer: 'ai' });
    const settles = [];
    askEachSeat(state, ['ai', 'ai2'], { decide: () => undefined, settle: (s, batch) => { settles.push(batch); return s; } });
    expect(settles).toEqual([[{ seat: 'ai', answer: null }, { seat: 'ai2', answer: null }]]);
  });
});

describe('resumeRequest and the registry', () => {
  it('an unknown key pops the item with the log line instead of throwing', () => {
    const request = { ...REQUEST, audience: 'player', remainingSeats: ['ai2'], answers: [], resumeKey: 'nobodyRegisteredThis', mode: 'simultaneous' };
    const state = fourSeat({ pendingKeepSacrifice: request, logHistory: ['before'] });
    expect(resumerFor('nobodyRegisteredThis')).toBeNull();
    const out = resumeRequest(state, request, ['x']);
    expect(out.request).toBeNull();
    expect(out.state.pendingKeepSacrifice).toBeNull();
    expect(out.state.logHistory).toEqual(['before', '[Request] no resumer for nobodyRegisteredThis — the item is discarded']);
    // A factory that builds no walk is treated the same way.
    registerResumer('broken', () => null);
    const bad = resumeRequest(fourSeat({ pendingKeepSacrifice: { ...request, resumeKey: 'broken' } }), { ...request, resumeKey: 'broken' }, 1);
    expect(bad.state.pendingKeepSacrifice).toBeNull();
    expect(bad.state.logHistory).toEqual(['[Request] no resumer for broken — the item is discarded']);
    unregisterResumer('broken');
  });

  it('a parked request survives JSON and, after vi.resetModules() with the registering module re-imported, resumes', async () => {
    // The fixture module registered at load, like a rung module does.
    expect(resumerFor(FIXTURE_KEY)).toBe(fixtureCallbacks);
    const state = fourSeat({ activePlayer: 'ai' });
    const { decide, settle } = fixtureCallbacks({ sourceCardName: 'Fleshbag Marauder' });
    const out = askEachSeat(state, ['player', 'ai2', 'ai'], { decide, settle, resumeKey: FIXTURE_KEY, controller: 'ai3' });
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: [], resumeKey: FIXTURE_KEY });
    const json = JSON.parse(JSON.stringify({ ...out.state, pendingKeepSacrifice: out.request }));
    expect(json.pendingKeepSacrifice).toEqual(out.request);

    // A fresh module graph with NO registrar: the key is unknown and the item is discarded.
    vi.resetModules();
    const bare = await import('../requests');
    const lost = bare.resumeRequest(json, json.pendingKeepSacrifice, ['player_pick']);
    expect(lost.state.logHistory).toEqual([`[Request] no resumer for ${FIXTURE_KEY} — the item is discarded`]);
    expect(lost.state.pendingKeepSacrifice).toBeNull();

    // A fresh module graph WITH the registrar re-imported: the walk resumes and settles once.
    vi.resetModules();
    const again = await import('./requests.fixture.js');
    const fresh = await import('../requests');
    const registry = await import('../resumers');
    expect(registry.resumerFor(again.FIXTURE_KEY)).toBe(again.fixtureCallbacks);
    expect(registry.RESUMERS).not.toBe(RESUMERS);
    const done = fresh.resumeRequest(json, json.pendingKeepSacrifice, ['player_pick']);
    expect(done.request).toBeNull();
    expect(done.state.pendingKeepSacrifice).toBeNull();
    expect(done.state.settled).toEqual([['ai=ai:auto', 'ai2=ai2:auto', 'player=player_pick']]);
    expect(done.state.complete).toBe(true);
    expect(done.state.logHistory).toEqual([]);
  });

  it('registerResumer validates its arguments and replaces on re-registration', () => {
    expect(() => registerResumer('', () => ({}))).toThrow(TypeError);
    expect(() => registerResumer('k', 'not a function')).toThrow(TypeError);
    const a = () => ({});
    const b = () => ({});
    expect(registerResumer('replaceMe', a)).toBe(a);
    registerResumer('replaceMe', b);
    expect(resumerFor('replaceMe')).toBe(b);
    expect(unregisterResumer('replaceMe')).toBe(true);
    expect(resumerFor('replaceMe')).toBeNull();
    expect(resumerFor(undefined)).toBeNull();
  });

  it('the resumer factory receives the request and the caller\'s ctx', () => {
    const seen = [];
    registerResumer('ctxWalk', (request, ctx) => { seen.push({ request, ctx }); return { decide: () => 'x', settle: (s) => s }; });
    const request = { ...REQUEST, audience: 'player', remainingSeats: [], answers: [], resumeKey: 'ctxWalk', mode: 'simultaneous' };
    resumeRequest(fourSeat({ pendingKeepSacrifice: request }), request, 'y', { tokensData: 'T' });
    expect(seen).toEqual([{ request, ctx: { tokensData: 'T' } }]);
    unregisterResumer('ctxWalk');
  });
});

describe('dropRequestsFor — a seat leaves', () => {
  it('a walk parked ON the departed seat resumes past it and settles without it', () => {
    const state = fourSeat({ activePlayer: 'player' });
    const r = recorder(state);
    const out = askEachSeat(state, ['player', 'ai', 'ai2'], { decide: r.decide, settle: r.settle, resumeKey: 'keepSacrifice', controller: 'ai3' });
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: ['ai', 'ai2'] });
    registerResumer('keepSacrifice', () => ({ decide: r.decide, settle: r.settle }));
    const parked = { ...out.state, pendingKeepSacrifice: out.request };
    // elimination.js drops requests BEFORE stamping the record: the seat is still "live" here.
    const after = dropRequestsFor(parked, 'player');
    expect(after.pendingKeepSacrifice).toBeNull();
    expect(r.visited).toEqual(['player', 'ai', 'ai2']);
    expect(r.settles.length).toBe(1);
    expect(r.settles[0].batch).toEqual([{ seat: 'ai', answer: ['ai_pick'] }, { seat: 'ai2', answer: ['ai2_pick'] }]);
    expect(after.settled).toEqual(['ai', 'ai2']);
    unregisterResumer('keepSacrifice');
  });

  it('a walk that merely listed the departed seat forgets it and stays parked', () => {
    const request = {
      ...REQUEST, audience: 'player', remainingSeats: ['ai2', 'ai3'],
      answers: [{ seat: 'ai', answer: ['ai_pick'] }], resumeKey: 'keepSacrifice', controller: 'ai', mode: 'simultaneous'
    };
    const state = fourSeat({ pendingKeepSacrifice: request });
    const one = dropRequestsFor(state, 'ai2');
    expect(one.pendingKeepSacrifice).toEqual({ ...request, remainingSeats: ['ai3'] });
    const two = dropRequestsFor(one, 'ai');
    expect(two.pendingKeepSacrifice).toEqual({ ...request, remainingSeats: ['ai3'], answers: [] });
    expect(two.logHistory).toEqual([]);
    // Nothing named the seat: the same reference comes back.
    expect(dropRequestsFor(two, 'ai9')).toBe(two);
    expect(dropRequestsFor(two, 'player2')).toBe(two);
  });

  it('a parked walk with a departed seat AND an unknown resumer is discarded with the log line', () => {
    const request = { ...REQUEST, audience: 'player', remainingSeats: ['ai2'], answers: [], resumeKey: 'gone', mode: 'simultaneous' };
    const after = dropRequestsFor(fourSeat({ pendingKeepSacrifice: request }), 'player');
    expect(after.pendingKeepSacrifice).toBeNull();
    expect(after.logHistory).toEqual(['[Request] no resumer for gone — the item is discarded']);
  });

  it("mode: 'sequential' — the LAST seat of a parked walk leaves: the answers already applied are not settled again", () => {
    // The verifier's case (1F review): a sequential walk parked on its last
    // seat, that seat scooping with its modal open. Before the fix the
    // continuation settled the two applied answers a second time (count 4).
    const state = fourSeat({ activePlayer: 'ai', count: 0 });
    const c = counter();
    const out = askEachSeat(state, ['ai', 'ai2', 'player'], { decide: c.decide, settle: c.settle, resumeKey: 'seqCount', controller: 'ai3', mode: 'sequential' });
    expect(out.request).toMatchObject({ audience: 'player', remainingSeats: [], answers: [{ seat: 'ai', answer: 1 }, { seat: 'ai2', answer: 2 }], mode: 'sequential' });
    expect(out.state.count).toBe(3);
    expect(c.settles).toEqual([{ seats: ['ai'], complete: false }, { seats: ['ai2'], complete: false }]);
    registerResumer('seqCount', () => ({ decide: c.decide, settle: c.settle }));
    const parked = { ...out.state, pendingKeepSacrifice: out.request };
    const after = dropRequestsFor(parked, 'player');
    expect(after.pendingKeepSacrifice).toBeNull();
    // Exactly one complete settle so the rung can pop its item — with an
    // EMPTY batch: ai's and ai2's answers were applied when they were decided.
    expect(c.settles).toEqual([
      { seats: ['ai'], complete: false }, { seats: ['ai2'], complete: false }, { seats: [], complete: true }
    ]);
    expect(after.count).toBe(3);
    expect(after.logHistory).toEqual([]);
    unregisterResumer('seqCount');
  });

  it("mode: 'sequential' — a MIDDLE seat of a parked walk leaves: the rest decide on the applied state, nothing twice", () => {
    const state = fourSeat({ activePlayer: 'ai', count: 0, seats: { ...SEATS(), ai2: { kind: 'human', personaId: null } } });
    const c = counter();
    const out = askEachSeat(state, ['ai', 'ai2', 'ai3'], { decide: c.decide, settle: c.settle, resumeKey: 'seqCount', mode: 'sequential' });
    expect(out.request).toMatchObject({ audience: 'ai2', remainingSeats: ['ai3'], answers: [{ seat: 'ai', answer: 1 }], mode: 'sequential' });
    expect(out.state.count).toBe(1);
    registerResumer('seqCount', () => ({ decide: c.decide, settle: c.settle }));
    const after = dropRequestsFor({ ...out.state, pendingKeepSacrifice: out.request }, 'ai2');
    expect(after.pendingKeepSacrifice).toBeNull();
    // ai3 saw count 1 (ai's answer applied once) and answered 2; 1 + 2 = 3 — a
    // re-applied ai answer would read 4.
    expect(c.settles).toEqual([{ seats: ['ai'], complete: false }, { seats: ['ai3'], complete: true }]);
    expect(after.count).toBe(3);
    unregisterResumer('seqCount');
  });

  it("mode: 'simultaneous' — the LAST seat of a parked walk leaves: the collected answers settle once, without it", () => {
    const state = fourSeat({ activePlayer: 'ai', count: 0 });
    const c = counter();
    const out = askEachSeat(state, ['ai', 'ai2', 'player'], { decide: c.decide, settle: c.settle, resumeKey: 'simCount' });
    expect(out.state.count).toBe(0);
    expect(c.settles).toEqual([]);
    registerResumer('simCount', () => ({ decide: c.decide, settle: c.settle }));
    const after = dropRequestsFor({ ...out.state, pendingKeepSacrifice: out.request }, 'player');
    expect(after.pendingKeepSacrifice).toBeNull();
    expect(c.settles).toEqual([{ seats: ['ai', 'ai2'], complete: true }]);
    expect(after.count).toBe(2);
    unregisterResumer('simCount');
  });

  it('a plain request addressed to the seat is dropped with a log line; the other slots are untouched', () => {
    const state = fourSeat({
      pendingDiscardRequest: { side: 'player', count: 1, sourceName: 'Mind Rot' },
      pendingLookRequest: { side: 'ai2', mode: 'scry', remaining: 2, sourceName: 'Preordain' },
      pendingCardPick: { type: 'cardPick', zone: 'aiGraveyard', sourceCardName: 'Oildeep Gearhulk' },
      pendingPlayerChoice: { type: 'choosePlayer', who: 'player', purpose: 'drain', among: ['ai', 'ai2', 'ai3'] }
    });
    const after = dropRequestsFor(state, 'player');
    expect(after.pendingDiscardRequest).toBeNull();
    expect(after.pendingCardPick).toBeNull();
    expect(after.pendingPlayerChoice).toBeNull();
    expect(after.pendingLookRequest).toBe(state.pendingLookRequest);
    expect(after.logHistory).toEqual([
      '[Request] "Mind Rot" — PLAYER has left the game; the request is dropped.',
      '[Request] "Oildeep Gearhulk" — PLAYER has left the game; the request is dropped.',
      '[Request] "request" — PLAYER has left the game; the request is dropped.'
    ]);
    const ai2Gone = dropRequestsFor(state, 'ai2');
    expect(ai2Gone.pendingLookRequest).toBeNull();
    expect(ai2Gone.pendingDiscardRequest).toBe(state.pendingDiscardRequest);
  });

  it('list slots drop the entries addressed to the seat or naming it as a party', () => {
    const state = fourSeat({
      pendingLandRequests: [
        { type: 'shockChoice', controller: 'ai3', cardName: 'Blood Crypt', instanceId: 'ai3_bc' },
        { type: 'shockChoice', controller: 'player', cardName: 'Watery Grave', instanceId: 'player_wg' }
      ],
      pendingTaxRequests: [
        { type: 'taxChoice', cardName: 'Rhystic Study', listenerController: 'ai2', cost: { generic: 1 }, prompt: 'Pay {1}?' },
        { type: 'taxChoice', cardName: 'Smothering Tithe', listenerController: 'ai3', cost: { generic: 2 }, prompt: 'Pay {2}?' }
      ],
      pendingWardRequests: [
        { cardName: 'Toxrill', cost: { generic: 2 }, sourceName: 'Swords', targetSide: 'ai2' },
        { cardName: 'Ulamog', cost: { generic: 2 }, sourceName: 'Path', targetSide: 'ai3' }
      ]
    });
    const after = dropRequestsFor(state, 'ai2');
    expect(after.pendingLandRequests).toBe(state.pendingLandRequests);
    expect(after.pendingTaxRequests).toEqual([state.pendingTaxRequests[1]]);
    expect(after.pendingWardRequests).toEqual([state.pendingWardRequests[1]]);
    expect(after.logHistory).toEqual([
      '[Request] AI2 has left the game — 1 pending pendingTaxRequests entry dropped.',
      '[Request] AI2 has left the game — 1 pending pendingWardRequests entry dropped.'
    ]);
    const human = dropRequestsFor(state, 'player');
    expect(human.pendingLandRequests).toEqual([state.pendingLandRequests[0]]);
    // The tax and ward entries name no `side`: they are the human's to pay.
    expect(human.pendingTaxRequests).toEqual([]);
    expect(human.pendingWardRequests).toEqual([]);
    const ai3 = dropRequestsFor(state, 'ai3');
    expect(ai3.pendingLandRequests).toEqual([state.pendingLandRequests[1]]);
  });

  it('N=2 regression: with nothing pending the same state comes back', () => {
    const two = { activePlayer: 'ai', pendingKeepSacrifice: null, pendingLandRequests: [], pendingTaxRequests: [] };
    expect(dropRequestsFor(two, 'ai')).toBe(two);
    expect(dropRequestsFor(two, 'player')).toBe(two);
    expect(dropRequestsFor({}, 'player')).toEqual({});
  });
});

describe('the leaves import what their headers say', () => {
  const importsOf = (file) => {
    const text = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf-8');
    return [...text.matchAll(/^import\s[^;]*?\sfrom\s+'([^']+)'/gm)].map(m => m[1]);
  };

  it('requests.js imports seats.js, resumers.js and commanderHome.js only; resumers.js imports nothing', () => {
    expect(importsOf('../requests.js')).toEqual(['./seats', './resumers', './commanderHome']);
    expect(importsOf('../commanderHome.js')).toEqual(['./commandZone', './seats', './ownership']);
    expect(importsOf('../resumers.js')).toEqual([]);
  });
});

describe('PENDING_REQUEST_SLOTS — the one list', () => {
  const KEYS = PENDING_REQUEST_SLOTS.map(s => s.key);

  it('names the state-carried slots, single or list, each with its addressee fields', () => {
    expect(KEYS).toEqual([
      'pendingResolutionChoice', 'pendingManaAllocation', 'pendingZoneTarget', 'pendingResolutionCast',
      'pendingDiscardRequest', 'pendingLookRequest', 'pendingKeepSacrifice', 'pendingCardPick',
      'pendingAsEntersChoice', 'pendingPlayerChoice', 'pendingLandRequests', 'pendingTaxRequests', 'pendingWardRequests'
    ]);
    expect(PENDING_REQUEST_SLOTS.filter(s => s.list).map(s => s.key)).toEqual(['pendingLandRequests', 'pendingTaxRequests', 'pendingWardRequests']);
    for (const spec of PENDING_REQUEST_SLOTS) {
      expect(Object.isFrozen(spec)).toBe(true);
      expect(spec.addressee.length).toBeGreaterThan(0);
    }
    expect(slotFor('pendingTaxRequests').parties).toEqual(['listenerController']);
    expect(slotFor('pendingWardRequests').parties).toEqual(['targetSide']);
    expect(slotFor('nope')).toBeNull();
  });

  it('names every slot the mirror registers (the transposition fixture carries them all)', () => {
    const text = readFileSync(fileURLToPath(new URL('./s2b-transposition.test.js', import.meta.url)), 'utf-8');
    const named = new Set((text.match(/\bpending[A-Z]\w*/g) || []));
    named.delete('pendingTurnDrawEvent'); // a seat-valued stamp (SIDE_VALUE_KEYS), not a request slot
    expect(named.size).toBeGreaterThanOrEqual(8);
    for (const name of named) expect(KEYS).toContain(name);
  });

  it('addresseeOf: the walk audience first, then the slot fields, else the human', () => {
    const spec = slotFor('pendingLookRequest');
    expect(addresseeOf(spec, { side: 'ai2' })).toBe('ai2');
    expect(addresseeOf(spec, { side: 'ai2', audience: 'ai3' })).toBe('ai3');
    expect(addresseeOf(spec, { side: 'Player' })).toBe('player');
    expect(addresseeOf(spec, { count: 1 })).toBe('player');
    expect(addresseeOf(spec, null)).toBeNull();
    expect(addresseeOf(slotFor('pendingTaxRequests'), { listenerController: 'ai2' })).toBe('player');
    expect(addresseeOf(slotFor('pendingLandRequests'), { controller: 'ai3' })).toBe('ai3');
    expect(addresseeOf(slotFor('pendingPlayerChoice'), { who: 'player', controller: 'ai' })).toBe('player');
  });

  it('openRequestsOf / hasOpenRequest read every slot and nothing else', () => {
    expect(openRequestsOf({})).toEqual([]);
    expect(hasOpenRequest({ pendingKeepSacrifice: null, pendingLandRequests: [], somethingElse: { x: 1 } })).toBe(false);
    const state = {
      pendingKeepSacrifice: { sourceCardName: 'Archfiend of Depravity', keep: 2 },
      pendingLandRequests: [{ type: 'karooBounce', controller: 'ai2' }],
      pendingTaxRequests: [{ type: 'taxChoice', listenerController: 'ai' }]
    };
    expect(openRequestsOf(state)).toEqual([
      { key: 'pendingKeepSacrifice', request: state.pendingKeepSacrifice, addressee: 'player' },
      { key: 'pendingLandRequests', request: state.pendingLandRequests[0], addressee: 'ai2' },
      { key: 'pendingTaxRequests', request: state.pendingTaxRequests[0], addressee: 'player' }
    ]);
    expect(hasOpenRequest(state)).toBe(true);
  });
});
