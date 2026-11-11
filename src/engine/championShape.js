// EDHREC cluster 538 — the champion line (CR 702.72), read by the compiler
// and by engine/champion.js. A leaf.

const LINE = /^champion an? (creature|[A-Z][a-z]+(?: or [A-Z][a-z]+)?)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** "Champion a Merfolk" / "Champion a Goblin or Shaman" / "Champion a creature": the types it may exile, or null. */
export const championTypesOf = line => {
  const m = LINE.exec(stripReminder(line));
  return m ? (/^creature$/i.test(m[1]) ? ['creature'] : m[1].split(/\s+or\s+/i).map(t => t[0].toUpperCase() + t.slice(1).toLowerCase())) : null;
};
