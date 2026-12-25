import { useEffect, useId, useSyncExternalStore } from 'react';
import {
  subscribeBoardPeek, boardPeekSnapshot, registerChoiceOverlay, updateChoiceOverlay, unregisterChoiceOverlay, marksKeyOf
} from './boardPeekStore';

// 0.51.0 — the root every choice overlay renders instead of its own fixed
// div, so one mechanism lets the player look past ANY question at the board
// (BoardPeek.jsx). Only the root tag changes per modal: the style object,
// ref, role, aria and key handlers pass straight through, and every inner
// element, id and handler stays where it was.
//
// While peeking the overlay is hidden with visibility, never display:none or
// an unmount: it stays mounted and laid out, so picks, typed search text,
// scroll position and entry animations survive. pointer-events:none takes it
// out of hit testing, so the board's own hover zoom works under it, and
// `inert` takes it out of focus and the accessibility tree.
//
// `label` names the question on the peek bar ("Your choice: …"); `marks`
// ({ candidates, picked } instanceIds) rings those permanents on the board.
// `data-cm-choice-overlay` is also how table-wide hotkeys know a choice is
// open and stand aside.
// `onCancel` says the question can be taken back: Escape does it, wherever
// the focus is, but not while the player looks past the question.
const PEEKING = { visibility: 'hidden', pointerEvents: 'none' };

export default function ChoiceOverlay({ ref, style, label = null, marks = null, onCancel = null, children, ...rest }) {
  const token = useId();
  const snap = useSyncExternalStore(subscribeBoardPeek, boardPeekSnapshot, boardPeekSnapshot);
  // 0.51.0 — hidden only once registered. A question that mounts during a
  // peek used to render inert on its first commit, so its own autofocus
  // (CostChoiceModal's first tile) did nothing; its registration ends the
  // peek a moment later anyway.
  const peeking = snap.peeking && snap.tokens.includes(token);
  const z = Number(style?.zIndex) || 0;
  const marksKey = marksKeyOf(marks);
  useEffect(() => {
    registerChoiceOverlay(token, { label, marks, z });
    return () => unregisterChoiceOverlay(token);
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps -- later values go through the update below
  useEffect(() => {
    updateChoiceOverlay(token, { label, marks, z });
  }, [token, label, marksKey, z]); // eslint-disable-line react-hooks/exhaustive-deps -- marks are compared by key
  useEffect(() => {
    if (!onCancel || peeking) return undefined;
    const onKey = (event) => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); onCancel(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, peeking]);
  return (
    <div
      ref={ref}
      {...rest}
      data-cm-choice-overlay={peeking ? 'peeking' : 'open'}
      inert={peeking || undefined}
      style={peeking ? { ...style, ...PEEKING } : style}
    >
      {children}
    </div>
  );
}
