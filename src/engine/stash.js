// EDHREC cluster 532 — Tinybones, Bauble Burglar's stash counters: "During
// your turn, you may play cards you don't own with stash counters on them
// from exile, and mana of any type can be spent to cast those spells."
//
// The counters are put on by its trigger ("Whenever an opponent discards a
// card, exile it from their graveyard with a stash counter on it"), which also
// stamps the card for the trigger's controller (`stash` on the permission).
// The stamp is live only while that player controls a permanent printing the
// line above, in their own turn, and the card keeps its counter
// (abilities.js castableFromExile) — so the permission ends with Tinybones
// and returns with it, as the printed static does.
//
// DECLARED LIMIT: the permission names the player whose trigger exiled the
// card. A second player's Bauble Burglar, or one that changed controller,
// does not open the cards another's trigger stashed.
//
// A leaf over seats.js.

import { zoneKey } from './seats';

export const STASH_COUNTER = 'stash';
const STASH_PLAY_RE = /^during your turn, you may play cards you don['’]t own with stash counters on them from exile, and mana of any type can be spent to cast those spells\.?$/i;

/** Is this the line that lets its controller play the stashed cards? */
export const stashPlayLine = line => STASH_PLAY_RE.test(String(line || '').replace(/\s*\([^)]*\)/g, '').trim());

/** The permanents of `seat` printing that line (a lost-abilities check is the caller's). */
export const stashPlaySources = (state, seat) => (state?.[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && String(c.rulesText || '').split('\n').some(stashPlayLine));
