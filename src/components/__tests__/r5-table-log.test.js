// The game log follows the newest line until the player scrolls up. It let go
// by itself in a busy game: the event of its own jump to the end arrives after
// more lines have been added below. Tried in the running app as well, with four
// computer players at every speed.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { followsLog } from '../logFollow';

const at = (scrollTop, scrollHeight = 1000) => ({ scrollTop, scrollHeight, clientHeight: 300 });

describe('the log and its end', () => {
  it('its own jump, told late, does not let go', () => {
    expect(followsLog(at(700, 1000), { from: 700, followed: true })).toBe(true);
    expect(followsLog(at(700, 1160), { from: 700, followed: true })).toBe(true);    // eight lines later
    expect(followsLog(at(860, 1400), { from: 700, followed: true })).toBe(true);
  });
  it('a scroll up lets go, and stays let go while the game goes on', () => {
    expect(followsLog(at(600), { from: 700, followed: true })).toBe(false);
    expect(followsLog(at(600, 1400), { from: 600, followed: false })).toBe(false);
    expect(followsLog(at(650, 1400), { from: 600, followed: false })).toBe(false);  // down, but not to the end
  });
  it('back at the end it follows again', () => {
    expect(followsLog(at(690), { from: 500, followed: false })).toBe(true);
    expect(followsLog(at(685), { from: 700, followed: true })).toBe(true);          // a nudge is not reading back
  });
  it('the turn of the wheel lets go at once; a log that does not scroll yet cannot be let go of', () => {
    const src = readFileSync(fileURLToPath(new URL('../GameLog.jsx', import.meta.url)), 'utf8');
    expect(src).toContain('if (e.deltaY < 0 && containerRef.current?.scrollTop > 0) stuckRef.current = false;');
    expect(src).toContain('onWheel={onWheel}');
    expect(src.split('topRef.current = el.scrollTop;').length - 1).toBe(3);
  });
});
