// EDHREC cluster 225 — backup N (CR 702.165): "When this creature enters,
// put N +1/+1 counters on target creature. If that's another creature, it
// gains the following abilities until end of turn." The following abilities
// are the lines printed after the backup line. A leaf: the emitter reads the
// lines off the source; mutations.js GRANT_BACKUP applies them — keyword
// lines as until-end-of-turn keyword grants, every other line appended to the
// target's rules text under the `originalRulesText` stamp the cleanup step
// restores (temporary.js stripUntilEndOfTurn).
const withoutReminder = text => String(text || '').replace(/\s*\([^)]*\)/g, '').trim();

/** The lines after "Backup N" on the card, reminder text stripped, or []. */
export const backupGrantLines = (card) => {
  const lines = String(card?.rulesText || '').split('\n').map(withoutReminder);
  const at = lines.findIndex(line => /^backup \d+\.?$/i.test(line));
  return at < 0 ? [] : lines.slice(at + 1).filter(Boolean);
};
