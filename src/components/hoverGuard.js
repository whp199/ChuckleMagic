// 0.51.0 — the stuck preview.
//
// Reported: the hover zoom sometimes stayed up after the pointer had left the
// card, until another card was hovered and left. The preview is one piece of
// Tabletop state, set on mouseenter and cleared on mouseleave, and React
// computes a leave only from a native `mouseout` on a node that is still
// mounted. Two ways that never came:
//   1. the stack item set the hover on enter and had no leave at all;
//   2. the hovered element unmounted under a still pointer — a card cast from
//      hand by double-click, a picker that closes on the click that answers
//      it, a stack item resolving, a permanent group re-keying when one
//      member taps. A removed node gets no mouseout, ever.
//
// So every hover source carries a DOM tag keyed like the card it hovers, and
// CardPreview (a child component, so Tabletop's hook list stays alone) checks
// the tag on every pointer move and after every commit. It clears only
// through a conditional updater, so a stale check can never wipe a newer
// hover: React's mouseover can queue setHovered(B) before a window listener
// still keyed to A runs, and `clearHoverIf('A')` then hands B back unchanged.
//
// DOM ancestry (`closest`), never geometry: an `elementFromPoint` probe can
// catch the hand fan's 220 ms lift or the card tilt half-way and clear a
// card that is still under the pointer, with no enter to bring it back.
//
// The tag is its own attribute. `data-cm-card` is the arrow anchor the
// attack, block and stack-target lines measure, and extra copies of it would
// misplace their arrows.
//
// Pure, plain .js (the cardMenuModel.js pattern), so react-refresh is happy.

export const HOVER_ATTR = 'data-cm-hover';
const SELECTOR = `[${HOVER_ATTR}]`;

// The identity a hover source's tag and the hover state share.
export const hoverKeyOf = (card) => {
  if (!card) return '';
  if (card.instanceId != null && card.instanceId !== '') return String(card.instanceId);
  return card.name ? `name:${card.name}` : '';
};

// Spread onto EVERY element whose onMouseEnter sets the hovered card, computed
// from the same card object the handler passes.
export const hoverSourceProps = (card) => {
  const key = hoverKeyOf(card);
  return key ? { [HOVER_ATTR]: key } : {};
};

// The key of the source the pointer is over: the event target's nearest
// tagged ancestor.
export const hoverKeyAt = (target) => {
  const el = target && typeof target.closest === 'function' ? target.closest(SELECTOR) : null;
  return el ? el.getAttribute(HOVER_ATTR) : null;
};

// Is any element still a source for `key`? Attributes are compared while
// iterating rather than built into a selector, so ids need no escaping. With
// no document to ask, never clear on a guess.
export const hoverSourceMounted = (doc, key) => {
  const all = doc && typeof doc.querySelectorAll === 'function' ? doc.querySelectorAll(SELECTOR) : null;
  if (!all) return true;
  for (const el of all) if (el.getAttribute(HOVER_ATTR) === key) return true;
  return false;
};

// Where a card lies: the name of its zone, or null. A creature that died under
// a still pointer is drawn again on the graveyard, so its key still has a
// source; that it is somewhere else now is what takes its preview down.
export const hoverZoneOf = (state, card) => {
  const id = card?.instanceId;
  if (!state || id == null || id === '') return null;
  for (const [zone, held] of Object.entries(state)) if (Array.isArray(held) && held.some(c => c?.instanceId === id)) return zone;
  return null;
};

// A setState updater that clears ONLY while the hover is still `key`'s.
// Otherwise it returns the same object, so React bails out of the render.
export const clearHoverIf = (key) => (current) => (current && hoverKeyOf(current) === key ? null : current);

/** What to remember of a hover (its card, the zone it began in) after a commit, and whether the card has left that zone. */
export const hoverMoved = (began, key, zone) => (began?.key === key ? { began, left: began.zone !== zone } : { began: { key, zone }, left: false });

export const createHoverGuard = ({ key, setHovered, doc }) => ({
  // A pointer move: the pointer is no longer over a source for this card.
  pointerAt(target) { if (key && hoverKeyAt(target) !== key) setHovered(clearHoverIf(key)); },
  // After a commit: the source unmounted under a still pointer. A card still
  // drawn elsewhere (now on the stack, now on the battlefield) is kept until
  // the next pointer move decides.
  afterCommit() { if (key && !hoverSourceMounted(doc, key)) setHovered(clearHoverIf(key)); },
  // The window lost focus, or the pointer left it.
  release() { if (key) setHovered(clearHoverIf(key)); }
});
