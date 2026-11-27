// Brew Night (0.96.0) — does this player want things to hold still?
//
// The app's reduced-motion rule is CSS only (themes.css cuts every animation
// and transition to nothing). That covers a keyframe; it cannot reach a
// sequence the room runs from JavaScript — the pack's cards turning one after
// another, a held breath before the last one. Those ask here, and a reduced
// room simply shows the finished picture: every card face up, at once.
//
// `useSyncExternalStore`, not an effect that sets state: the answer is read
// during render from the media query itself, so there is no first frame that
// animates before the preference is known, and nothing for the hooks lint to
// object to. Plain .js so the hook can be exported beside the plain reader.

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const media = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null);

/** The preference right now, for code that is not rendering (a timeline, a controller). */
export const prefersReducedMotion = () => !!media()?.matches;

const subscribe = (notify) => {
  const query = media();
  if (!query) return () => {};
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

/** The preference as React state: re-renders when the player changes it. */
export const usePrefersReducedMotion = () => useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
