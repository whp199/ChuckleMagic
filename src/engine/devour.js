// EDHREC cluster 221 — devour (CR 702.82): "As this enters, you may sacrifice
// any number of creatures. This creature enters with N +1/+1 counters on it
// for each creature sacrificed this way." The typed forms sacrifice lands
// (Famished Worldsire), Food (Feasting Hobbit) or artifacts (Caprichrome).
//
// An as-enters replacement: mutations.js enterBattlefield asks the human
// through the as-enters choice queue (kind 'devour', a multi-select answered
// with the chosen ids), picks for an engine seat, sacrifices the chosen
// permanents, then stamps N counters per sacrifice before the CR 614.1c
// replacement pass (a Doubling Season doubles them). The entering permanent
// remembers what it devoured (`devoured`). A leaf.

const withoutReminder = text => String(text || '').replace(/\([^)]*\)/g, '').trim();
const TYPED = { land: 'land', artifact: 'artifact', food: 'food' };

/** { amount, filter } for "Devour N" / "Devour land N", or null. */
export const devourOf = card => {
  for (const line of withoutReminder(card?.rulesText).split(/\n/)) {
    const m = line.trim().match(/^devour(?: (land|artifact|food))? (\d+)\.?$/i);
    if (m) return { amount: Number(m[2]), filter: m[1] ? TYPED[m[1].toLowerCase()] : 'creature' };
  }
  // A token made "with flying and devour 2" (Dragon Broodmother) devours as it enters, too.
  const made = card?.isToken && withoutReminder(card.rulesText).match(/\btokens? with [^."\n]*\bdevour (\d+)/i);
  if (made) return { amount: Number(made[1]), filter: 'creature' };
  return null;
};

const matches = (card, filter, typeLine) => filter === 'food' ? /\bfood\b/i.test(typeLine) : new RegExp(`\\b${filter}\\b`, 'i').test(typeLine);

/** The permanents the controller may devour: its own, of the printed kind, never the entering one. */
export const devourCandidates = (field, entering, devour, typeLineOf = c => c.typeLine || '') =>
  (field || []).filter(c => !c.phasedOut && c.instanceId !== entering?.instanceId && matches(c, devour.filter, typeLineOf(c)));

/** An engine seat devours its small tokens (Food and Treasure-free), never a nontoken permanent or a land. */
export const aiDevourPick = (candidates, devour, powerOf = c => Number(c.power) || 0) =>
  devour.filter === 'land' ? [] : candidates.filter(c => c.isToken && !c.isCommander && (devour.filter !== 'creature' || powerOf(c) <= 2)).map(c => c.instanceId);
