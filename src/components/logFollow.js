/** This close to its end the log counts as being there. */
const NEAR_END = 24;

/**
 * Does the log go on following the newest line, now that it was scrolled? `el`
 * is its scrolling box, `from` where it stood before, `followed` whether it
 * followed so far.
 *
 * Only a scroll UP lets go. The log's own jump to the end is told a moment
 * later, and by then more lines may have arrived below: that used to count as
 * the player having left the end, and the log stood still for the rest of a
 * busy game.
 */
export const followsLog = (el, { from, followed }) => {
  if (el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END) return true;
  return followed && el.scrollTop >= from;
};
