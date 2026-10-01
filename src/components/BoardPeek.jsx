import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Eye, Undo2 } from 'lucide-react';
import {
  subscribeBoardPeek, boardPeekSnapshot, registerBoardPeekHost, startBoardPeek, setBoardPeekMode, endBoardPeek
} from './boardPeekStore';
import { useHoverPreview } from './hoverPreview';

// 0.51.0 — "View battlefield": look past any choice dialog at the board, then
// come back to the same question with nothing lost (boardPeekStore.js has the
// why). Mounted once, by Tabletop; it renders outside every modal's DOM, so
// the drivers' `[role=dialog] button` selectors and the modals' Tab traps
// never see it.
//
//   - While a ChoiceOverlay is open: a "View battlefield · Space" pull-tab at
//     the top centre, one layer above the top overlay.
//   - Peeking: every overlay is hidden (still mounted); a thin frame says
//     "look only"; the permanents the question offers are ringed (dashed
//     cyan, picked ones solid rose); a bar at the bottom right, over the
//     sidebar's game log, names the choice and holds "Back to choice".
//     Hovering any card zooms it as usual.
//   - The board cannot be clicked while you look: every press, click and
//     context menu outside the bar is swallowed at the window's capture
//     phase, before React's root listener — targeting, blocks, drags, card
//     menus and the phase buttons included. A click nudges the bar instead.
//   - Keys, capture phase, only while an overlay is open: a Space tap toggles
//     the peek, holding Space peeks only while held, Esc or Enter come back.
//     stopImmediatePropagation, so a table-wide Space hotkey never sees a
//     Space meant for this. Typing in a text field is left alone, and so is a
//     control the player TABBED to (0.51.0): a checkbox, a tile, a button
//     reached by Tab or the arrows keeps Space as its own key — Enter
//     activates everywhere, and a checkbox has no other key.
//
// No game state is read or written; no overlay open means no listeners.
const HOLD_MS = 300;
const HANDLE_Z_CAP = 5900;   // below CardPreview's layer (6000): a hovered card reads over the tab
// …and never under the board's own layers (the combat and stack lines,
// 1388–1400; the card menu, 1500), which the low dialogs — mana payment at
// 300, commander recovery at 350, squad at 470 — sit beneath.
const HANDLE_Z_FLOOR = 1501;
// 0.51.0 — the peek bar sits in the sidebar's bottom corner: as wide as the
// narrowest sidebar (Tabletop's SIDEBAR_W, 320px at 1366) less its gutters,
// so it never reaches over the board column or the hand.
const BAR_INSET = 12;
const BAR_W = 296;
const SWALLOWED = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'dragstart'];

const isSpace = (e) => e.key === ' ' || e.code === 'Space';
const ownUi = (t) => !!t?.closest?.('[data-cm-board-peek]');
const editable = (t) => !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'
  || (t.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|color|file)$/i.test(t.type || '')));
// 0.51.0 — Space inside a choice was always the peek, so its checkboxes
// ("Same target for the rest of this declaration", "Show Valid Search Targets
// Only") could not be toggled from the keyboard at all, and CostChoiceModal's
// own Space toggle never ran. A control keeps Space when keyboard navigation
// (Tab, the arrows) put focus on it and the browser shows it as
// keyboard-focused. A control focused by a click, or by a dialog's own
// autofocus as it opens, still peeks — the drive's "Space never toggles the
// focused tile" — and so does the pull-tab itself.
const NAV_KEY = /^(Tab|Arrow(Up|Down|Left|Right))$/;
const KEEPS_SPACE = 'button, [role="button"], input[type="checkbox"], input[type="radio"], summary, [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="option"]';
const focusVisible = (t) => { try { return t.matches(':focus-visible'); } catch { return true; } };
const keepsSpace = (t, navigated) => !!t && t === navigated && !ownUi(t) && !!t.closest?.(KEEPS_SPACE) && focusVisible(t);
// The question on top (the store's rule: the highest layer, ties to the
// last), as the DOM has it.
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const topChoiceRoot = (z) => {
  const roots = [...document.querySelectorAll('[data-cm-choice-overlay]')];
  return roots.filter(r => (Number(r.style.zIndex) || 0) === z).pop() || roots.pop() || null;
};
const cssEscape = (value) =>
  (window.CSS && window.CSS.escape) ? window.CSS.escape(value) : String(value).replace(/["\\]/g, '\\$&');
// Focus is taken BEFORE the overlay goes inert, so it can be given back.
const beginPeek = (focusRef, how) => { focusRef.current = document.activeElement; return startBoardPeek(how); };
// …and given back once it can take it. A control with `transition: all` (the
// library search box) inherits the overlay's visibility THROUGH a transition,
// so for the first frame after the peek ends it is still hidden and refuses
// focus. Retried on the next frames, and only while nothing else has focus.
const restoreFocus = (el, tries = 12) => {
  if (!el?.isConnected || el === document.body) return;
  el.focus?.({ preventScroll: true });
  if (document.activeElement !== el && document.activeElement === document.body && tries > 0) {
    requestAnimationFrame(() => restoreFocus(el, tries - 1));
  }
};

export default function BoardPeek() {
  const peek = useSyncExternalStore(subscribeBoardPeek, boardPeekSnapshot, boardPeekSnapshot);
  const setHovered = useHoverPreview();
  const backRef = useRef(null);
  const returnFocus = useRef(null);
  const spaceDown = useRef(null);   // the Space press in flight: { started, timer }
  const shown = useRef(false);      // the peeking state last acted on
  const navFocus = useRef(null);    // the control keyboard navigation last focused (keepsSpace)
  const [nudge, setNudge] = useState(false);
  const [rings, setRings] = useState({ marks: null, list: [] });

  useEffect(() => registerBoardPeekHost(), []);

  // Each transition: the card under the pointer just vanished or reappeared,
  // so the preview is cleared; focus goes to Back, then home again.
  useEffect(() => {
    document.body.toggleAttribute('data-cm-peeking', !!peek.peeking);   // 0.51.0 (fix pass) — folds the hand tray (index.css)
    if (peek.peeking === shown.current) return;
    shown.current = peek.peeking;
    setHovered?.(null);
    if (peek.peeking) {
      backRef.current?.focus({ preventScroll: true });
    } else {
      const el = returnFocus.current;
      returnFocus.current = null;
      // 0.51.0 — a question that opened mid-peek ended it, and focus went
      // home to the OLDER dialog it now covers (its Tab trap no longer
      // applied, and Enter pressed a hidden control). The top question keeps
      // the focus its own autofocus gave it; else the saved element when it
      // is inside that question; else its first control.
      const top = peek.interrupted ? topChoiceRoot(peek.topZ) : null;
      if (!top) restoreFocus(el);
      else if (!top.contains(document.activeElement)) restoreFocus(el && top.contains(el) ? el : top.querySelector(FOCUSABLE));
    }
  }, [peek.peeking, peek.interrupted, peek.topZ, setHovered]);

  useEffect(() => {
    if (!peek.open) return undefined;
    const clearPress = () => {
      if (spaceDown.current?.timer) clearTimeout(spaceDown.current.timer);
      spaceDown.current = null;
    };
    let navKey = false;   // a Tab or arrow key is down: the focus it moves was moved by the keyboard
    const onFocusIn = (e) => {
      if (ownUi(e.target)) return;
      if (navKey) navFocus.current = e.target;
      else if (e.target !== navFocus.current) navFocus.current = null;
    };
    const onPointerDown = () => {
      if (boardPeekSnapshot().peeking) return;   // swallowed by the shield; the control is still the one tabbed to
      navKey = false;
      navFocus.current = null;
    };
    const onKeyDown = (e) => {
      const snap = boardPeekSnapshot();
      if (!snap.peeking && NAV_KEY.test(e.key)) navKey = true;
      if (snap.peeking) {
        e.stopImmediatePropagation();
        if (isSpace(e) || e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          if (isSpace(e) && (e.repeat || snap.mode === 'hold')) return;
          if (isSpace(e)) { clearPress(); spaceDown.current = { started: false, timer: null }; }   // swallow its keyup
          endBoardPeek();
        } else if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
          e.preventDefault();
        }
        return;
      }
      if (!isSpace(e) || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
      if (keepsSpace(e.target, navFocus.current)) return;   // its own key: native activation, the modal's handler
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      clearPress();
      const started = beginPeek(returnFocus, 'toggle');
      spaceDown.current = { started, timer: started ? setTimeout(() => setBoardPeekMode('hold'), HOLD_MS) : null };
    };
    const onKeyUp = (e) => {
      navKey = false;
      const snap = boardPeekSnapshot();
      if (!isSpace(e)) {
        if (snap.peeking) e.stopImmediatePropagation();
        return;
      }
      const press = spaceDown.current;
      if (!press && !snap.peeking) return;   // it began in a text field
      // Swallowed with its keydown, so Space never activates the focused
      // Confirm under the overlay.
      e.preventDefault();
      e.stopImmediatePropagation();
      clearPress();
      if (press?.started && snap.peeking && snap.mode === 'hold') endBoardPeek();
    };
    const onBlur = () => {
      clearPress();
      if (boardPeekSnapshot().mode === 'hold') endBoardPeek();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
      navFocus.current = null;
      clearPress();
    };
  }, [peek.open]);

  // The click shield. Hover, wheel and pointer moves pass, so cards zoom and
  // lanes scroll; nothing on the board can be pressed.
  useEffect(() => {
    if (!peek.peeking) return undefined;
    let timer = null;
    const swallow = (e) => {
      if (ownUi(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === 'click' || e.type === 'contextmenu') {
        setNudge(true);
        clearTimeout(timer);
        timer = setTimeout(() => setNudge(false), 450);
      }
    };
    SWALLOWED.forEach(type => window.addEventListener(type, swallow, true));
    return () => SWALLOWED.forEach(type => window.removeEventListener(type, swallow, true));
  }, [peek.peeking]);

  // Rings around the permanents the question offers, measured every frame
  // while peeking (a pod lane rescales when the pointer focuses it). A card
  // with no lane wrapper — in a hand, a graveyard, on the stack — gets none.
  // A ring is cut to what its card shows: a lane scrolled or squeezed past a
  // card clips it, and a ring floating over the hand there would point at
  // nothing.
  useEffect(() => {
    const marks = peek.marks;
    const ids = peek.peeking ? (marks?.candidates || []) : [];
    if (!ids.length) return undefined;
    const picked = new Set(marks?.picked || []);
    const clippers = new Map();   // element → the ancestors that clip its overflow
    const visibleBox = (el, drawn = el) => {
      if (!clippers.has(el)) {
        const list = [];
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') list.push(p);
        }
        clippers.set(el, list);
      }
      let { left, top, right, bottom } = drawn.getBoundingClientRect();
      for (const p of clippers.get(el)) {
        const b = p.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      left = Math.max(left, 0); top = Math.max(top, 0); right = Math.min(right, window.innerWidth); bottom = Math.min(bottom, window.innerHeight);
      return right - left >= 8 && bottom - top >= 8 ? { left, top, width: right - left, height: bottom - top } : null;
    };
    let frame = 0;
    let lastKey = null;
    const measure = () => {
      const list = [];
      for (const id of ids) {
        const el = document.querySelector(`[data-cm-card="${cssEscape(id)}"]`);
        // 0.51.0 — the ring follows the card as DRAWN: a tapped card turns
        // only its inner `.mtg-card` (rotate 90°), so the lane wrapper's
        // portrait box drew a tall ring over a landscape card. What clips
        // it is still found from the wrapper.
        const b = el ? visibleBox(el, el.querySelector('.mtg-card') || el) : null;
        if (!b) continue;
        list.push({ id, picked: picked.has(id), left: Math.round(b.left), top: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) });
      }
      const key = list.map(r => `${r.id}:${r.left},${r.top},${r.width},${r.height}`).join('|');
      if (key !== lastKey) { lastKey = key; setRings({ marks, list }); }
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [peek.peeking, peek.marks]);

  if (!peek.open || !peek.host) return null;

  if (!peek.peeking) {
    return (
      <button
        type="button"
        id="btn-board-peek"
        data-cm-board-peek="open"
        aria-keyshortcuts="Space"
        title="Look at the battlefield without answering. Space toggles; hold Space to peek — except on a control you tabbed to, which Space presses (Enter presses it too). Nothing on the board can be clicked while you look."
        // Keep focus inside the dialog, so it can be given back afterwards.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => beginPeek(returnFocus, 'toggle')}
        style={{
          position: 'fixed', top: 0, left: '50%', transform: 'translateX(-50%)',
          zIndex: Math.min(Math.max(peek.topZ + 1, HANDLE_Z_FLOOR), HANDLE_Z_CAP),
          display: 'flex', alignItems: 'center', gap: '6px',
          padding: '3px 12px 4px', borderRadius: '0 0 10px 10px',
          border: '1px solid rgba(34, 211, 238, 0.5)', borderTop: 'none',
          background: 'rgba(8, 30, 44, 0.92)', color: '#a5f3fc', cursor: 'pointer',
          fontFamily: 'Outfit, Inter, sans-serif', fontSize: '0.64rem', fontWeight: 800,
          letterSpacing: '0.08em', textTransform: 'uppercase',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.45)'
        }}
      >
        <Eye size={12} /> View battlefield
        <kbd style={{
          fontFamily: 'inherit', fontSize: '0.56rem', padding: '0 5px', borderRadius: '4px',
          border: '1px solid rgba(165, 243, 252, 0.45)', color: '#cffafe', background: 'rgba(34, 211, 238, 0.12)'
        }}>Space</kbd>
      </button>
    );
  }

  const ringList = rings.marks === peek.marks ? rings.list : [];
  return (
    <>
      <div aria-hidden="true" data-cm-board-peek-frame="1" style={{
        position: 'fixed', inset: 0, zIndex: 4880, pointerEvents: 'none',
        boxShadow: 'inset 0 0 0 3px rgba(34, 211, 238, 0.45)'
      }} />
      {ringList.map(r => (
        <div key={r.id} aria-hidden="true" data-cm-peek-ring={r.id} data-picked={r.picked ? '1' : undefined} style={{
          position: 'fixed', left: r.left - 3, top: r.top - 3, width: r.width + 6, height: r.height + 6,
          zIndex: 4890, pointerEvents: 'none', borderRadius: 10, boxSizing: 'border-box',
          border: r.picked ? '2.5px solid #fb7185' : '2px dashed rgba(34, 211, 238, 0.85)',
          boxShadow: r.picked ? '0 0 16px rgba(251, 113, 133, 0.55)' : '0 0 12px rgba(34, 211, 238, 0.35)'
        }} />
      ))}
      {/* 0.51.0 — docked bottom-right, over the sidebar's game log: at the
          top right it covered the header's Next Step and the scoreboard's
          first rows — the life totals a peek is often for. */}
      <div data-cm-board-peek="bar" role="region" aria-label="Viewing the battlefield" style={{
        position: 'fixed', bottom: BAR_INSET, right: BAR_INSET, width: BAR_W, maxWidth: `calc(100vw - ${2 * BAR_INSET}px)`, zIndex: 4900,
        boxSizing: 'border-box', padding: '12px 14px', borderRadius: '12px',
        background: 'rgba(10, 6, 18, 0.95)', backdropFilter: 'blur(10px)',
        border: `1.5px solid ${nudge ? 'rgba(103, 232, 249, 0.95)' : 'rgba(34, 211, 238, 0.55)'}`,
        boxShadow: nudge ? '0 0 22px rgba(34, 211, 238, 0.45)' : '0 12px 32px rgba(0, 0, 0, 0.55)',
        transform: nudge ? 'scale(1.03)' : 'none', transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
        color: 'var(--text-primary)', fontFamily: 'Outfit, Inter, sans-serif'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#67e8f9', fontWeight: 800, fontSize: '0.78rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          <Eye size={14} /> Viewing the battlefield
        </div>
        {peek.label && (
          <div title={peek.label} style={{
            marginTop: '6px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-heading)', lineHeight: 1.3,
            display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'
          }}>
            Your choice: {peek.label}
          </div>
        )}
        <div style={{ marginTop: '4px', fontSize: '0.7rem', lineHeight: 1.45, color: 'var(--text-secondary)' }}>
          {peek.mode === 'hold'
            ? 'Release Space to return.'
            : 'Hover any card to read it — the board can’t be clicked while you look. Space or Esc returns.'}
          {ringList.length > 0 && ' Ringed: what the choice offers.'}
        </div>
        <button
          ref={backRef}
          type="button"
          id="btn-board-peek-back"
          className="btn-premium"
          aria-keyshortcuts="Space Escape"
          onClick={endBoardPeek}
          style={{ marginTop: '10px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '7px 12px', fontSize: '0.76rem' }}
        >
          <Undo2 size={13} /> Back to choice
        </button>
      </div>
    </>
  );
}
