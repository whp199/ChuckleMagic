// 0.101.0 — "Roll for first" at every table size (HomeScreen.jsx). A duel used
// to seat the player first without a word; it now rolls unless the player has
// turned that off, on a switch of its own, and says so. The screen's first
// frame is drawn to static markup from what storage remembers; the roll
// itself is pinned in the source, as the other HomeScreen wiring is.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import HomeScreen from '../HomeScreen';

const HOME = readFileSync(new URL('../HomeScreen.jsx', import.meta.url), 'utf8');

const strip = (remembered = {}) => {
  const held = new Map(Object.entries(remembered));
  vi.stubGlobal('localStorage', { getItem: key => held.get(key) ?? null, setItem() {}, removeItem() {} });
  const html = renderToStaticMarkup(createElement(HomeScreen, { aiConfig: null, onStart() {} }));
  const button = html.match(/<button[^>]*data-cm-roll-first=""[^>]*>/)?.[0] || '';
  return { on: button.includes('aria-pressed="true"'), note: html.match(/data-cm-first-note=""[^>]*>([^<]*)</)?.[1] };
};

afterEach(() => { vi.unstubAllGlobals(); });

describe('who goes first, on the home screen', () => {
  it('a duel rolls until the player turns it off, and then says who goes first', () => {
    expect(strip()).toEqual({ on: true, note: 'The table rolls for first' });
    expect(strip({ duel_roll_first: '0' })).toEqual({ on: false, note: 'You go first' });
    expect(strip({ duel_roll_first: '0', player_seat_ai: '1', player_seat_persona: 'chandra' })).toEqual({ on: false, note: 'Chandra goes first' });
  });

  it('a pod keeps its own switch, off by default: neither setting reaches the other', () => {
    expect(strip({ pod_size: '4' })).toEqual({ on: false, note: 'You go first · drag a card to change the turn order' });
    expect(strip({ pod_size: '4', pod_roll_first: '1', duel_roll_first: '0' })).toEqual({ on: true, note: 'The table rolls for first · drag a card to change the turn order' });
    // Every pod ever started without the roll left a '0' behind.
    expect(strip({ pod_roll_first: '0' }).on).toBe(true);
  });

  it('rolls once, in the click on Start, and remembers the switch', () => {
    expect(HOME).toContain("firstSeat: rollDuel ? randomItem(SEAT_IDS.slice(0, 2)) : 'player'");
    expect(HOME).toContain("else localStorage.setItem('duel_roll_first', rollDuel ? '1' : '0');");
  });
});
