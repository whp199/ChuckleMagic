// 0.51.0 — the board peek's store (boardPeekStore.js): which choice overlays
// are open, whether the player is looking past them, and what the bar and
// the rings show. Pure module state, so it is tested directly.
import { describe, it, expect, beforeEach } from 'vitest';
import {
  subscribeBoardPeek, boardPeekSnapshot, registerChoiceOverlay, updateChoiceOverlay, unregisterChoiceOverlay,
  registerBoardPeekHost, startBoardPeek, setBoardPeekMode, endBoardPeek, marksKeyOf, resetBoardPeekForTests
} from '../boardPeekStore';

beforeEach(() => resetBoardPeekForTests());

describe('starting and ending a peek', () => {
  it('needs an open overlay AND a host', () => {
    expect(startBoardPeek()).toBe(false);
    registerChoiceOverlay('a', { z: 2400 });
    expect(startBoardPeek()).toBe(false);
    registerBoardPeekHost();
    expect(startBoardPeek()).toBe(true);
    expect(boardPeekSnapshot()).toMatchObject({ open: true, host: true, peeking: true, mode: 'toggle' });
    expect(startBoardPeek()).toBe(false);   // already peeking
    expect(endBoardPeek()).toBe(true);
    expect(boardPeekSnapshot()).toMatchObject({ peeking: false, mode: null });
    expect(endBoardPeek()).toBe(false);
  });
  it('a hold can become a toggle; the mode means nothing when not peeking', () => {
    registerChoiceOverlay('a'); registerBoardPeekHost();
    setBoardPeekMode('hold');
    expect(boardPeekSnapshot().mode).toBe(null);
    startBoardPeek('hold');
    expect(boardPeekSnapshot().mode).toBe('hold');
    setBoardPeekMode('toggle');
    expect(boardPeekSnapshot().mode).toBe('toggle');
  });
});

describe('the peek never outlives its question', () => {
  it('a new question ends the peek; a closing one keeps it unless it was the last', () => {
    registerChoiceOverlay('a'); registerChoiceOverlay('b'); registerBoardPeekHost();
    startBoardPeek();
    unregisterChoiceOverlay('a');
    expect(boardPeekSnapshot().peeking).toBe(true);
    registerChoiceOverlay('c');
    expect(boardPeekSnapshot().peeking).toBe(false);
    startBoardPeek();
    unregisterChoiceOverlay('b'); unregisterChoiceOverlay('c');
    expect(boardPeekSnapshot()).toMatchObject({ open: false, peeking: false });
  });
  // 0.51.0 — focus after a peek a new question ended belongs to
  // that question (BoardPeek reads `interrupted`), and an overlay hides only
  // once it is registered (ChoiceOverlay reads `tokens`).
  it('a new question ending the peek marks it interrupted; the next peek starts clean', () => {
    registerChoiceOverlay('a'); registerBoardPeekHost();
    expect(boardPeekSnapshot().interrupted).toBe(false);
    startBoardPeek();
    registerChoiceOverlay('b');
    expect(boardPeekSnapshot()).toMatchObject({ peeking: false, interrupted: true });
    startBoardPeek();
    expect(boardPeekSnapshot().interrupted).toBe(false);
    endBoardPeek();
    expect(boardPeekSnapshot()).toMatchObject({ peeking: false, interrupted: false });
    // A question opening while nobody peeks interrupts nothing.
    registerChoiceOverlay('c');
    expect(boardPeekSnapshot().interrupted).toBe(false);
  });
  it('lists the registered overlays, frozen, in mount order', () => {
    registerChoiceOverlay('a'); registerChoiceOverlay('b');
    expect(boardPeekSnapshot().tokens).toEqual(['a', 'b']);
    expect(Object.isFrozen(boardPeekSnapshot().tokens)).toBe(true);
    unregisterChoiceOverlay('a');
    expect(boardPeekSnapshot().tokens).toEqual(['b']);
  });
  it('the host leaving ends it, and its cleanup runs once', () => {
    registerChoiceOverlay('a');
    const release = registerBoardPeekHost();
    startBoardPeek();
    release(); release();
    expect(boardPeekSnapshot()).toMatchObject({ host: false, peeking: false });
    expect(startBoardPeek()).toBe(false);
  });
});

describe('what the bar and the rings show', () => {
  it('follows the TOP overlay: the highest layer, ties to the last mounted', () => {
    const marks = { candidates: ['x', 'y'], picked: ['x'] };
    registerChoiceOverlay('low', { label: 'Mana', z: 300 });
    registerChoiceOverlay('high', { label: 'Sacrifice', marks, z: 2400 });
    registerChoiceOverlay('tie', { label: 'Tie', z: 2400 });
    expect(boardPeekSnapshot()).toMatchObject({ label: 'Tie', topZ: 2400, marks: null });
    unregisterChoiceOverlay('tie');
    expect(boardPeekSnapshot()).toMatchObject({ label: 'Sacrifice', topZ: 2400 });
    expect(boardPeekSnapshot().marks).toBe(marks);
  });
  it('the snapshot is one frozen object until something changes', () => {
    const first = boardPeekSnapshot();
    expect(Object.isFrozen(first)).toBe(true);
    expect(boardPeekSnapshot()).toBe(first);
    registerChoiceOverlay('a');
    expect(boardPeekSnapshot()).not.toBe(first);
  });
  it('an update with the same label and marks key neither emits nor swaps the marks', () => {
    const marks = { candidates: ['x'], picked: [] };
    registerChoiceOverlay('a', { label: 'L', marks, z: 2400 });
    let calls = 0;
    const off = subscribeBoardPeek(() => { calls += 1; });
    updateChoiceOverlay('a', { label: 'L', marks: { candidates: ['x'], picked: [] }, z: 2400 });
    expect(calls).toBe(0);
    expect(boardPeekSnapshot().marks).toBe(marks);
    updateChoiceOverlay('a', { label: 'L', marks: { candidates: ['x'], picked: ['x'] }, z: 2400 });
    expect(calls).toBe(1);
    expect(boardPeekSnapshot().marks.picked).toEqual(['x']);
    updateChoiceOverlay('nobody', { label: 'Z' });
    expect(calls).toBe(1);
    off();
  });
  it('keys marks by candidates and picks', () => {
    expect(marksKeyOf(null)).toBe('');
    expect(marksKeyOf({ candidates: ['a', 'b'], picked: ['b'] })).toBe('a,b|b');
    expect(marksKeyOf({})).toBe('|');
  });
});
