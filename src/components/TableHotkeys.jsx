import { useEffect, useRef } from 'react';

// 0.51.0 — the table's keyboard, in ONE place. Arena players expect Space to
// move the game on, and Escape did nothing outside targeting and a few
// modals. Renders nothing.
//
//   Space   `onSpace` — Tabletop hands the combat bar's primary action when
//           the bar has one (Attack (n) / No attacks, Confirm Blocks, Pass to
//           Damage, To blocks …), otherwise exactly what the ribbon's main
//           button does (Next Step / Pass Priority), and null when the human
//           may not act.
//   Escape  `onEscape` — cancel an armed blocker, else close the zone
//           browser, else the settings pop-out; it returns whether it did
//           anything, so an unused Escape is left alone.
//
// A key is the table's only when nothing else claims it. Ignored: auto-repeat
// (holding Space must not pass through a whole turn), modified keys, typing
// in a field, and anything while `blocked` (a prompt, targeting, a mana
// payment, the mulligan, a pending decision, game over). Space is ignored too
// while a dialog, a choice overlay (`data-cm-choice-overlay` — a choice
// modal, which answers Space itself with its board peek) or the card menu is
// open, and on a control the player TABBED to, which keeps Space as its own
// activation key. A control focused by a mouse click does not keep it: the
// table's buttons take no focus on mousedown, and anything else that did is
// blurred, so a later Space is never a second click on it.
//
// The listener is on the window's BUBBLE phase, registered once; the card
// menu's and the targeting Escape, and the choice overlays' capture-phase
// keys, all run first and win. The latest props are read through a ref that
// is written only in an effect (never during render).
const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const CLAIMED = '[role="dialog"], [aria-modal="true"], [data-cm-choice-overlay], [data-cm-card-menu]';
const ACTIVATABLE = 'button, [role="button"], a[href], summary, [tabindex]';

export default function TableHotkeys({ blocked = false, onSpace = null, onEscape = null }) {
  const live = useRef({ blocked, onSpace, onEscape });
  useEffect(() => { live.current = { blocked, onSpace, onEscape }; });
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const space = e.code === 'Space' || e.key === ' ';
      if (!space && e.key !== 'Escape') return;
      const target = e.target instanceof Element && e.target !== document.body ? e.target : null;
      if (target && (target.isContentEditable || target.closest(TYPING))) return;
      const { blocked: isBlocked, onSpace: runSpace, onEscape: runEscape } = live.current;
      if (isBlocked) return;
      if (!space) {
        // A real dialog answers its own Escape.
        if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return;
        if (runEscape?.()) e.preventDefault();
        return;
      }
      if (!runSpace || document.querySelector(CLAIMED)) return;
      if (target && target.matches(':focus-visible') && target.closest(ACTIVATABLE)) return;
      e.preventDefault();
      target?.blur?.();
      runSpace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return null;
}
