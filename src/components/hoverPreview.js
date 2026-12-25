// 0.51.0 — the hovered-card preview, reachable from anywhere under the table.
//
// Reported: the hover zoom did nothing inside choice dialogs — discarding to
// hand size, the card could not be read. Hover reached a card only through
// an `onHover` prop threaded by hand from Tabletop's `setHoveredCard` to the
// CardWidget, so a dialog whose author forgot the prop was born without the
// zoom — and CostChoiceModal, the picker behind the cleanup discard, every
// edict, every dig and every zone target, was one of them.
//
// Tabletop provides its setter once, around its whole tree. It is a useState
// setter, so its identity is stable and no consumer ever re-renders because
// of it (React.memo'd lanes included). Outside a table the value is null and
// every consumer no-ops. A CardWidget given no `onHover` falls back to this;
// anything else that shows a card wraps it in CardHover.jsx. Each hover
// source also carries the hoverGuard.js tag, which is what lets the preview
// clear itself when its card goes away under a still pointer.
//
// Plain .js (no JSX), so react-refresh's only-export-components never applies.
import { createContext, useContext } from 'react';

export const HoverPreviewContext = createContext(null);
export const useHoverPreview = () => useContext(HoverPreviewContext);

/** The name another card gives this permanent (Witness Protection), for the note under its picture, which still shows the printed one. */
export const nowCalled = (card, statics) => {
  const name = statics?.get?.(card?.instanceId)?.givenName;
  return name ? `“${name}”, ` : '';
};
