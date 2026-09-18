// The main window's geometry — bug report #2 (Windows 10: "Fullscreen bottom
// area blocked by taskbar"). The window's minimum size used to be 1280×800
// on every display; on a work area shorter than that Windows enforces the
// minimum against its own maximize and fullscreen resizes, and the hand
// ends up under the taskbar. The rules are pure and pinned here; main.cjs
// only feeds them the display.
import { describe, it, expect } from 'vitest';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DESIGN_GEOMETRY, windowGeometryFor, relaxMinimumSizeInFullScreen } = require('../windowGeometry.cjs');

describe('windowGeometryFor', () => {
  it('keeps the design geometry on a display with room for it', () => {
    expect(windowGeometryFor({ width: 2560, height: 1400 })).toEqual({
      width: 1512, height: 900, minWidth: 1280, minHeight: 800
    });
    expect(DESIGN_GEOMETRY).toEqual({ width: 1512, height: 900, minWidth: 1280, minHeight: 800 });
  });

  it('never asks for a window, or a minimum, taller than a laptop panel less its taskbar', () => {
    // A 1366×768 panel with the default 40-px Windows taskbar.
    expect(windowGeometryFor({ width: 1366, height: 728 })).toEqual({
      width: 1366, height: 728, minWidth: 1280, minHeight: 728
    });
  });

  it('clamps both axes on a 1080p panel at 150% scaling (1280×720 to the app)', () => {
    expect(windowGeometryFor({ width: 1280, height: 680 })).toEqual({
      width: 1280, height: 680, minWidth: 1280, minHeight: 680
    });
    expect(windowGeometryFor({ width: 1200, height: 680 })).toEqual({
      width: 1200, height: 680, minWidth: 1200, minHeight: 680
    });
  });

  it('floors a fractional work area and ignores one it cannot read', () => {
    expect(windowGeometryFor({ width: 1365.6, height: 727.5 })).toEqual({
      width: 1365, height: 727, minWidth: 1280, minHeight: 727
    });
    for (const bad of [undefined, null, {}, { width: 0, height: 0 }, { width: NaN, height: -1 }]) {
      expect(windowGeometryFor(bad)).toEqual(DESIGN_GEOMETRY);
    }
  });
});

describe('relaxMinimumSizeInFullScreen', () => {
  const fakeWindow = () => {
    const win = new EventEmitter();
    win.minimum = [1280, 800];
    win.setMinimumSize = (w, h) => { win.minimum = [w, h]; };
    return win;
  };

  it('lifts the minimum on entering fullscreen and restores it, for the display left on, when leaving', () => {
    const win = fakeWindow();
    let workArea = { width: 2560, height: 1400 };
    relaxMinimumSizeInFullScreen(win, () => windowGeometryFor(workArea));

    win.emit('enter-full-screen');
    expect(win.minimum).toEqual([0, 0]);

    // The window is dragged to a smaller display while fullscreen; leaving
    // must not pin it larger than where it is now.
    workArea = { width: 1366, height: 728 };
    win.emit('leave-full-screen');
    expect(win.minimum).toEqual([1280, 728]);

    win.emit('enter-full-screen');
    expect(win.minimum).toEqual([0, 0]);
    workArea = { width: 2560, height: 1400 };
    win.emit('leave-full-screen');
    expect(win.minimum).toEqual([1280, 800]);
  });
});
