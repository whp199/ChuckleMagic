// EDHREC cluster 560 — Amplify N (CR 702.38): "As this object enters, you
// may reveal any number of cards from your hand that share a creature type with
// this permanent. This permanent enters with N +1/+1 counters on it for each
// card revealed this way."
//
// An as-enters replacement: `mutations.js` `enterBattlefield` (and batch prep)
// asks the human through the as-enters choice queue (`kind: 'amplify'`, a
// multi-select answered with the chosen card ids), picks for an engine seat,
// keeps the revealed cards in hand (logging the public reveal), and stamps
// `N * revealed.length` +1/+1 counters before the CR 614.1c replacement pass.
// Changeling cards in hand (or on the entering permanent) share every creature
// type (CR 702.73a). A leaf.

const withoutReminder = text => String(text || '').replace(/\([^)]*\)/g, '').trim();
const AMPLIFY_LINE = /^amplify (\d+)\.?$/i;

/** { amount } for "Amplify N", or null. */
export const amplifyOf = (card) => {
  for (const line of withoutReminder(card?.rulesText).split(/\n/)) {
    const m = line.trim().match(AMPLIFY_LINE);
    if (m) return { amount: Number(m[1]) };
  }
  return null;
};

export const isAmplifyLine = (line) => AMPLIFY_LINE.test(withoutReminder(line));

/** Cards in hand sharing at least one creature type with the entering permanent. */
export const amplifyCandidates = (hand, entering, typesOf, enteringTypesOf = typesOf) => {
  const ownTypes = new Set((enteringTypesOf(entering) || []).map(t => String(t).toLowerCase()));
  if (!ownTypes.size) return [];
  return (hand || []).filter(c =>
    c &&
    c.instanceId !== entering?.instanceId &&
    (typesOf(c) || []).some(t => ownTypes.has(String(t).toLowerCase()))
  );
};

/**
 * An engine seat's reveal pick: reveals all matching cards for free +1/+1
 * counters, except when life is critically low and the creature charges life
 * per counter when attacking or blocking (Embalmed Brawler).
 */
export const aiAmplifyPick = (state, seat, entering, candidates, amplify) => {
  if (!candidates?.length) return [];
  const selfLifeLoss = /whenever this creature attacks or blocks,\s*you lose \d+ life for each \+1\/\+1 counter/i
    .test(withoutReminder(entering?.rulesText));
  if (selfLifeLoss) {
    const life = Number(state?.[`${seat}Life`]) || 0;
    if (life <= 6) return [];
    const safeCards = Math.max(0, Math.floor((life - 5) / Math.max(1, amplify?.amount || 1)));
    return candidates.slice(0, safeCards).map(c => c.instanceId);
  }
  return candidates.map(c => c.instanceId);
};
