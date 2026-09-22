// EDHREC cluster 123 — toxic (CR 702.180): "Players dealt combat damage by
// this creature also get N poison counters." Unlike infect the damage is
// still dealt (life is lost as usual); the poison is added beside it, per
// creature, each time it deals combat damage to a player — twice for double
// strike. Several instances add up (702.180b).
//
// Where the N lives: the printed keyword line ("Toxic 1"), a token made "with
// toxic 1" (its rules text carries the same line — see parseTokenSpec), and a
// grant until end of turn ("gains toxic 1", Skrelv, Defector Mite), which
// rides `tempToxic` on the permanent and is torn down with the turn's other
// residue (engine/temporary.js).

const KEYWORD_LINE = /^toxic (\d+)$/i;
// A token described in words ("… creature token with toxic 1").
const TOKEN_WORDS = /\bcreature tokens? with ([^.]*)/i;

/** The total toxic this permanent has, 0 when none. */
export const toxicTotal = (card) => {
  if (!card || card.phasedOut) return 0;
  let total = 0;
  for (const raw of String(card.rulesText || '').split('\n')) {
    const line = raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    for (const part of line.split(/,\s*/)) {
      const m = part.trim().match(KEYWORD_LINE);
      if (m) total += Number(m[1]);
    }
    const words = line.match(TOKEN_WORDS);
    if (words) for (const m of words[1].matchAll(/\btoxic (\d+)\b/gi)) total += Number(m[1]);
  }
  return total + (Number(card.tempToxic) || 0);
};

/** Does this permanent have toxic at all? */
export const hasToxic = (card) => toxicTotal(card) > 0;
