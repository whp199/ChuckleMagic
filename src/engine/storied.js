// EDHREC cluster 553 — storied, as its reminder text defines it (Kíli the
// Resourceful, Thorin Oakenshield, Fíli the Pathfinder): "Storied (If you
// control three or more artifacts, legendaries, and/or Sagas, you have an
// enduring story for the rest of the game.)"
//
// Read as ascend on a permanent is (CR 702.131b): a static ability, checked
// continuously, that gives its controller a designation which never lapses
// once gained — kept on the state as `enduringStory` (per seat), persisted
// with it and shown with the player. Each permanent counts once, whichever
// of the three it is; the storied permanent counts itself. "As long as you
// have an enduring story, …" and "… unless you have an enduring story" read
// the designation (staticConditions.js, statics.js).

import { liveSeats, zoneKey, labelFor } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';
import { says } from './fieldTexts';

const saysStoried = text => /(?:^|\n)storied\b/i.test(text);
export const hasStoried = card => saysStoried(card?.rulesText || '');
const STORY_RE = /\b(?:artifact|legendary|saga)\b/i;
const fieldOf = (state, side) => (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut);

/**
 * Does `side` meet storied's count now, with a storied permanent of its own
 * that still has its abilities? Without `statics` (the map being built) the
 * printed type lines are read, the way the city's blessing condition is.
 */
export const canTellStory = (state, side, statics = null) => {
  const field = fieldOf(state, side);
  if (field.length < 3) return false;
  const sources = field.filter(hasStoried);
  if (!sources.length || (statics && sources.every(c => hasLostAllAbilities(statics, c)))) return false;
  const typeOf = c => statics ? effectiveTypeLine(c, statics) : String(c.typeLine || '');
  return field.filter(c => STORY_RE.test(typeOf(c))).length >= 3;
};

export const hasEnduringStory = (state, side) => !!state?.enduringStory?.[side] || canTellStory(state, side, computeStatics(state));

/** Stamp the designation on every seat that has just met the count. */
export const updateEnduringStory = (state) => {
  let next = state, statics = null;
  for (const side of liveSeats(state)) {
    if (next.enduringStory?.[side] || !says(next[zoneKey(side, 'Battlefield')], saysStoried) || fieldOf(next, side).length < 3 || !fieldOf(next, side).some(hasStoried)) continue;
    statics = statics || computeStatics(next);
    if (!canTellStory(next, side, statics)) continue;
    next = { ...next, enduringStory: { ...next.enduringStory, [side]: true },
      logHistory: [...(next.logHistory || []), `[Storied] ${labelFor(side)} has an enduring story for the rest of the game.`] };
  }
  return next;
};
