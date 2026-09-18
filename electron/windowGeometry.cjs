// The main window's geometry. CommonJS, like main.cjs, which is its only
// caller; pure, so the two rules below are testable without Electron.
//
// Bug report #2 on the tracker (Windows 10): "Fullscreen bottom area blocked
// by taskbar". The window was created with a fixed minimum of 1280×800
// whatever the display, and Windows enforces a window's minimum on every
// resize, its own included. On a display whose work area is shorter than the
// minimum — a 1366×768 laptop panel less its taskbar, or a 1080p panel at
// 150% scaling, which is 1280×720 to the app — a maximized window is laid out
// taller than the work area and a fullscreen window taller than the monitor,
// so the shell never sees a window covering the screen and keeps the taskbar
// on top. Either way the strip under the taskbar is the hand.
//
// The two rules:
//   1. the initial size and the minimum size never exceed the work area of
//      the display the window opens on (`windowGeometryFor`);
//   2. while the window is fullscreen the minimum is lifted altogether, and
//      put back — against the display the window is on by then — when it
//      leaves (`relaxMinimumSizeInFullScreen`). On Windows both fullscreen
//      events fire BEFORE the bounds change, which is what makes the lift
//      land before the fullscreen resize it exists for.
//
// The design size is what the layout was drawn for; below it the table is
// cramped and Ctrl+- (the View menu's zoom) is the remedy the README names.
const DESIGN_GEOMETRY = Object.freeze({ width: 1512, height: 900, minWidth: 1280, minHeight: 800 });

const clampTo = (value, limit) =>
  (Number.isFinite(limit) && limit > 0 ? Math.min(value, Math.floor(limit)) : value);

/**
 * The window options for a display whose work area (the screen less the
 * taskbar, dock or panel, in device-independent pixels) is `workAreaSize`.
 * An unknown or nonsensical work area leaves the design geometry alone.
 */
function windowGeometryFor(workAreaSize, design = DESIGN_GEOMETRY) {
  const w = workAreaSize?.width;
  const h = workAreaSize?.height;
  return {
    width: clampTo(design.width, w),
    height: clampTo(design.height, h),
    minWidth: clampTo(design.minWidth, w),
    minHeight: clampTo(design.minHeight, h)
  };
}

/**
 * Lift the window's minimum size while it is fullscreen. `minimumSizeFor`
 * answers `{minWidth, minHeight}` for the display the window is on when it
 * leaves fullscreen, so a window that went fullscreen on one display and
 * comes back on a smaller one is not pinned larger than that display.
 */
function relaxMinimumSizeInFullScreen(win, minimumSizeFor) {
  win.on('enter-full-screen', () => {
    win.setMinimumSize(0, 0);
  });
  win.on('leave-full-screen', () => {
    const { minWidth, minHeight } = minimumSizeFor();
    win.setMinimumSize(minWidth, minHeight);
  });
  return win;
}

module.exports = { DESIGN_GEOMETRY, windowGeometryFor, relaxMinimumSizeInFullScreen };
