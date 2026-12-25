// EDHREC cluster 409 — the BATCH forms of entering and leaving: one trigger
// however many permanents entered or left together (CR 603.2c):
//   "Whenever one or more artifacts you control enter, this creature deals
//    that much damage to each opponent."              (Ingenious Artillerist)
//   "Whenever one or more other creatures you control enter, if one or more
//    of them entered from a graveyard or was cast from a graveyard, …" (Celes)
//   "Whenever one or more other creatures you control leave the battlefield
//    without dying, draw a card."                     (Dour Port-Mage, Aang)
//
// The bus delivers an entry per permanent, which "This ability triggers only
// once each turn" makes exact (Welcoming Vampire: still the etb event's). The
// riderless form listens to `enteredBatch`, emitted once per controller where
// permanents enter together: a single entry, a simultaneous batch, a token
// creation. A departure batch is the outermost mutation batch's ledger of the
// permanents it moved off the battlefield (`leftBatch`). A leaf: the
// matcher, the observers and the emitters all read these shapes.

const ENTRY_BATCH = /^whenever one or more (other )?(.+?) you control enter$/i;
const LEAVE_BATCH = /^whenever one or more (other )?creatures you control leave the battlefield without dying$/i;
// EDHREC cluster 422 — and the death batch: "Whenever one or more nontoken
// creatures you control die" (The Skullspore Nexus), "those creatures" the
// batch's own.
const DEATH_BATCH = /^whenever one or more (other )?(nontoken )?creatures you control die$/i;
const CARD_TYPES = ['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'battle', 'permanent'];
const clean = trigger => String(trigger || '').trim().replace(/\.$/, '');

/** "Whenever one or more [other] <types> you control enter" → its qualifier, or null. */
export const entryBatchShapeOf = trigger => {
  const t = clean(trigger);
  const m = t.match(ENTRY_BATCH);
  // A token batch is tokenEnters' (Kambal, Profiteering Mayor).
  if (!m || /\btokens?\b/i.test(m[2].replace(/\bnontoken\b/gi, ''))) return null;
  const types = [];
  let nontoken = false;
  for (const word of m[2].toLowerCase().split(/\s+/)) {
    if (word === 'nontoken') { nontoken = true; continue; }
    if (['and/or', 'or', 'and'].includes(word)) continue;
    const type = word.replace(/,$/, '').replace(/s$/, '');
    if (!CARD_TYPES.includes(type)) return null;
    types.push(type);
  }
  return types.length ? { other: !!m[1], types, nontoken } : null;
};

/** "Whenever one or more [other] creatures you control leave the battlefield without dying" → its shape, or null. */
export const leaveBatchShapeOf = trigger => {
  const m = clean(trigger).match(LEAVE_BATCH);
  if (m) return { other: !!m[1], types: ['creature'], withoutDying: true };
  const d = clean(trigger).match(DEATH_BATCH);
  return d ? { other: !!d[1], types: ['creature'], nontoken: !!d[2], died: true } : null;
};

const typed = (shape, item) => shape.types.some(type => type === 'permanent' || new RegExp(`\\b${type}\\b`, 'i').test(item.typeLine || ''));

/** The batch's permanents a listener's trigger counts (`self` is the listener). */
export const qualifyingBatch = (shape, items, self = null) => (items || []).filter(item =>
  typed(shape, item) && (!shape.nontoken || !item.isToken) && (!shape.other || item.cardId !== self?.instanceId) &&
  (!shape.withoutDying || !item.died) && (!shape.died || item.died));

/** One entrant as the batch event carries it: the type line it entered with, and where it came from. */
export const entryBatchItem = (card, typeLine, from = null, castFrom = null) => ({
  cardId: card.instanceId, name: card.name, typeLine, isToken: !!card.isToken, from, castFrom
});

/** One departure as the ledger records it (`died`: it went to a graveyard). */
// EDHREC cluster 422 — with its last-known power, for "the total power of those creatures".
export const departureItem = (card, typeLine, controller, died, sacrificed = false) => ({
  cardId: card.instanceId, name: card.name, typeLine, isToken: !!card.isToken, controller, died: !!died, ...(sacrificed ? { sacrificed: true } : {}),
  ...(card.faceDown ? { faceDown: true } : {}), ...(card.isCommander ? { isCommander: true } : {}),
  power: Number.isFinite(Number(card.lastKnownPower ?? card.power)) ? Number(card.lastKnownPower ?? card.power) : 0
});

// Only while something listens: the scan is per batch, the emitters' guard.
const listens = (state, re) => Object.keys(state || {}).some(key => /Battlefield$/.test(key) && Array.isArray(state[key]) &&
  state[key].some(c => !c.phasedOut && re.test(c.rulesText || '')));
export const entryBatchListened = state => listens(state, /\b(?:one|two|three|four|five) or more [^.]+? enter\b/i);
export const leaveBatchListened = state => listens(state, /\bsacrifices? one or more\b|\b(?:one|two|three|four|five) or more [^.]+? (?:leave the battlefield|die|are put into (?:a|your) graveyard from the battlefield)\b/i);

// Celes, Rune Knight's "if one or more of them entered from a graveyard or
// was cast from a graveyard": the batch's own items say where each came from.
export const batchFromGraveyard = items => (items || []).some(item => item.from?.zone === 'Graveyard' || item.castFrom === 'graveyard');
