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
// A token described in words ("1/1 colorless … creature token with toxic 1"). A
// permanent that MAKES such tokens (Basilica Shepherd) has no toxic itself.
const TOKEN_WORDS = /^(?:an? )?[\dX]+\/[\dX]+ .*\bcreature tokens? with ([^.]*)/i;

// EDHREC cluster 349 — a typal lord's grant: "Other Rats you control have
// toxic 1" (Karumonix, the Rat King), recorded by statics as `grantedToxic`.
export const TOXIC_LORD_LINE = /^[Oo]ther ([A-Z][a-z]+?)s? you control have toxic (\d+)\.?$/;
export const toxicLordOf = line => {
  const m = String(line || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim().match(TOXIC_LORD_LINE);
  return m ? { subtype: m[1].toLowerCase(), amount: Number(m[2]) } : null;
};

// EDHREC cluster 558 — and the grants the other keywords with a number ride:
// an Aura's or Equipment's "has toxic N" and a lord's "have toxic N" (the
// statics record's `toxicValues`, emptied by a later loss of all abilities),
// and "gains toxic N until end of turn" (GRANT_TEMP's `toxic`, a
// `tempKeywordGrants` entry torn down with the turn's other grants), unless a
// later loss of all abilities took it away.

/** The total toxic this permanent has, 0 when none (with `statics`, its grants too). */
export const toxicTotal = (card, statics = null) => {
  if (!card || card.phasedOut) return 0;
  const rec = statics?.get?.(card.instanceId);
  const granted = (rec?.toxicValues || []).reduce((n, v) => n + (Number(v) || 0), 0) +
    (card.tempKeywordGrants || []).filter(g => g.keyword === 'toxic' && g.amount > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt))
      .reduce((n, g) => n + g.amount, 0);
  let total = granted;
  for (const raw of String(card.rulesText || '').split('\n')) {
    const line = raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    for (const part of line.split(/,\s*/)) {
      const m = part.trim().match(KEYWORD_LINE);
      if (m) total += Number(m[1]);
    }
    const words = line.match(TOKEN_WORDS);
    if (words) for (const m of words[1].matchAll(/\btoxic (\d+)\b/gi)) total += Number(m[1]);
  }
  return total + (Number(card.tempToxic) || 0) + (Number(statics?.get?.(card.instanceId)?.grantedToxic) || 0);
};

/** Does this permanent have toxic at all? */
export const hasToxic = (card, statics = null) => toxicTotal(card, statics) > 0;
