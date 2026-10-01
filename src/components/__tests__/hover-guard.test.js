// 0.51.0 — the stuck preview's guard (hoverGuard.js), unit by unit. There is
// no DOM runner, so the DOM is faked: an element knows its tagged ancestor,
// a document lists the tagged elements, and the hover store applies setState
// updaters the way React does.
import { describe, it, expect } from 'vitest';
import {
  HOVER_ATTR, hoverKeyOf, hoverSourceProps, hoverKeyAt, hoverSourceMounted, clearHoverIf, createHoverGuard
} from '../hoverGuard';

const el = (key, parent = null) => ({
  key, parent,
  getAttribute: (a) => (a === HOVER_ATTR ? key : null),
  closest(sel) {
    expect(sel).toBe('[data-cm-hover]');
    for (let n = this; n; n = n.parent) if (n.key != null) return n;
    return null;
  }
});
const board = el(null);
const cardA = el('A', board);
const imgA = el(null, cardA);
const badgeA = el(null, cardA);
const cardB = el('B', board);
const doc = (els) => ({ querySelectorAll: () => els });
const store = (v) => {
  const s = { v, set: (u) => { s.v = typeof u === 'function' ? u(s.v) : u; } };
  return s;
};

describe('the hover key and the source tag', () => {
  it('keys by instanceId (numbers stringified), falls back to the name, and is empty for nothing', () => {
    expect(hoverKeyOf({ instanceId: 7 })).toBe('7');
    expect(hoverKeyOf({ instanceId: 'x', name: 'Sol Ring' })).toBe('x');
    expect(hoverKeyOf({ name: 'Sol Ring' })).toBe('name:Sol Ring');
    expect(hoverKeyOf({ instanceId: '' })).toBe('');
    expect(hoverKeyOf(null)).toBe('');
  });
  it('tags with data-cm-hover, never data-cm-card (the arrow anchor), and tags nothing keyless', () => {
    expect(HOVER_ATTR).toBe('data-cm-hover');
    expect(hoverSourceProps({ instanceId: 'x' })).toEqual({ 'data-cm-hover': 'x' });
    expect(hoverSourceProps({})).toEqual({});
    expect(hoverSourceProps(null)).toEqual({});
  });
  it('reads the nearest tagged ancestor of the event target', () => {
    expect(hoverKeyAt(imgA)).toBe('A');
    expect(hoverKeyAt(cardB)).toBe('B');
    expect(hoverKeyAt(board)).toBe(null);
    expect(hoverKeyAt(null)).toBe(null);
    expect(hoverKeyAt({})).toBe(null);
  });
  it('finds a mounted source by attribute, and with no document never guesses "gone"', () => {
    expect(hoverSourceMounted(doc([cardA, cardB]), 'A')).toBe(true);
    expect(hoverSourceMounted(doc([cardB]), 'A')).toBe(false);
    expect(hoverSourceMounted(null, 'A')).toBe(true);
  });
});

describe('the guard clears a stuck preview and never a live one', () => {
  it('THE UNMOUNT UNDER A STILL POINTER: the source leaves the document, the next commit clears', () => {
    const s = store({ instanceId: 'A' });
    createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardA, cardB]) }).afterCommit();
    expect(s.v).toEqual({ instanceId: 'A' });
    createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardB]) }).afterCommit();
    expect(s.v).toBe(null);
  });
  it('a card still drawn elsewhere (cast onto the stack) is kept until the pointer moves off it', () => {
    const s = store({ instanceId: 'A' });
    const guard = createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardA]) });
    guard.afterCommit();
    expect(s.v).toEqual({ instanceId: 'A' });
    guard.pointerAt(board);
    expect(s.v).toBe(null);
  });
  it('a source with no leave (the old stack item): the next move over the board clears it', () => {
    const s = store({ instanceId: 'S' });
    createHoverGuard({ key: 'S', setHovered: s.set, doc: doc([]) }).pointerAt(board);
    expect(s.v).toBe(null);
  });
  it('moving inside the card — its art, a badge — never clears', () => {
    const s = store({ instanceId: 'A' });
    const guard = createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardA]) });
    guard.pointerAt(imgA);
    guard.pointerAt(badgeA);
    guard.pointerAt(cardA);
    expect(s.v).toEqual({ instanceId: 'A' });
  });
  it('the race: a listener still keyed to A cannot wipe the B that React already set', () => {
    const b = { instanceId: 'B' };
    const s = store(b);
    createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardB]) }).pointerAt(cardB);
    expect(s.v).toBe(b);
    createHoverGuard({ key: 'A', setHovered: s.set, doc: doc([cardB]) }).afterCommit();
    expect(s.v).toBe(b);
  });
  it('release (window blur, pointer out of the window) clears, but only its own card', () => {
    const s = store({ instanceId: 'A' });
    createHoverGuard({ key: 'A', setHovered: s.set, doc: null }).release();
    expect(s.v).toBe(null);
    const b = { instanceId: 'B' };
    const t = store(b);
    createHoverGuard({ key: 'A', setHovered: t.set, doc: null }).release();
    expect(t.v).toBe(b);
  });
  it('with no document to ask, afterCommit never clears; with no key, nothing runs at all', () => {
    const s = store({ instanceId: 'A' });
    createHoverGuard({ key: 'A', setHovered: s.set, doc: null }).afterCommit();
    expect(s.v).toEqual({ instanceId: 'A' });
    let calls = 0;
    const guard = createHoverGuard({ key: '', setHovered: () => { calls += 1; }, doc: doc([]) });
    guard.pointerAt(board); guard.afterCommit(); guard.release();
    expect(calls).toBe(0);
  });
  it('clearHoverIf is a pure updater: same object back when the hover is not its own', () => {
    const b = { instanceId: 'B' };
    expect(clearHoverIf('A')(b)).toBe(b);
    expect(clearHoverIf('A')({ instanceId: 'A' })).toBe(null);
    expect(clearHoverIf('name:Forest')({ name: 'Forest' })).toBe(null);
    expect(clearHoverIf('A')(null)).toBe(null);
  });
});
