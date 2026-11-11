// EDHREC cluster 380 — prepare (Secrets of Strixhaven): a creature whose card
// also prints a spell. "This creature enters prepared." / "… this creature
// becomes prepared. (While it's prepared, you may cast a copy of its spell.
// Doing so unprepares it.)"
//
// The permanent carries `prepared`. While it does, its controller's exile
// holds one copy of the spell face with a cast permission naming the
// permanent, so every cast path (the human's, the engine seats', the
// validator's) reaches it as it reaches any card castable from exile. The
// state-based pass keeps the two in step (`syncPrepared`): a prepared
// permanent gets its copy, a copy whose permanent is gone or no longer
// prepared goes, and a copy cast from there unprepares its permanent. A cast
// copy is a copy (CR 707.10): it ceases to exist as it leaves the stack.
// A leaf but for seats.js, cardNames.js and rules.js.
import { zoneKey, seatsOf } from './seats';
import { selfNamesOf } from './cardNames';
import { parseManaCost } from '../services/rules';

export const ENTERS_PREPARED_RE = /^this creature enters prepared\.?$/i;
const lines = card => String(card?.rulesText || '').split('\n').map(l => l.replace(/\s*\([^)]*\)/g, '').trim()).filter(Boolean);
/**
 * EDHREC cluster 546 — is this line the card's "This creature enters
 * prepared."? A legendary creature prints its own name ("Sanar enters
 * prepared.", "Lluwen enters prepared.").
 */
export const entersPreparedLine = (line, card) => {
  const m = /^(.+?) enters prepared\.?$/i.exec(String(line || '').replace(/\s*\([^)]*\)/g, '').replace(/[‘’]/g, "'").trim());
  return !!m && (/^this creature$/i.test(m[1]) || selfNamesOf(card).some(name => name.toLowerCase() === m[1].toLowerCase()));
};

/** A creature card with a spell face it can prepare. */
export const isPrepareCard = card => card?.layout === 'prepare' && Array.isArray(card.cardFaces) && card.cardFaces.length === 2 &&
  !!card.cardFaces[1]?.typeLine && /\b(?:instant|sorcery)\b/i.test(card.cardFaces[1].typeLine);

/** Does the card print "This creature enters prepared."? */
export const entersPrepared = card => isPrepareCard(card) && lines(card).some(l => entersPreparedLine(l, card));

const manaValue = cost => {
  const c = parseManaCost(cost);
  return c.generic + Object.values(c.pips).reduce((n, v) => n + v, 0) + c.hybrid.length + c.phyrexian.length;
};

/** The id of the copy a prepared permanent offers, one per preparation. */
export const preparedCopyId = card => `${card.instanceId}_prepared_${card.enteredAt ?? 0}_${card.preparedSerial || 1}`;

/** The castable copy of the permanent's spell, for `seat`'s exile. */
export const preparedSpellCopy = (card, seat) => {
  const face = card.cardFaces[1];
  return {
    instanceId: preparedCopyId(card), name: face.name, typeLine: face.typeLine || '', manaCost: face.manaCost || '',
    cmc: manaValue(face.manaCost), rulesText: face.rulesText || '', keywords: face.keywords || [], colors: face.colors || [],
    imageUrl: card.imageUrl || '', owner: seat, isCopy: true,
    preparedFrom: { id: card.instanceId, enteredAt: card.enteredAt ?? null, name: card.name },
    castPermission: { by: seat, preparedFrom: card.instanceId }
  };
};

/** Is the permanent a copy names still there, prepared, under `seat`? */
export const preparedSourceLive = (state, copy, seat) => {
  const from = copy?.preparedFrom;
  if (!from) return false;
  const source = (state?.[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === from.id);
  return !!source && !source.phasedOut && !!source.prepared && (source.enteredAt ?? null) === (from.enteredAt ?? null) &&
    preparedCopyId(source) === copy.instanceId;
};

/** A prepared copy was cast: "Doing so unprepares it." The same state otherwise. */
export const unprepareOnCast = (state, copy) => {
  const from = copy?.preparedFrom;
  if (!from || !state) return state;
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Battlefield');
    const source = (state[key] || []).find(c => c.instanceId === from.id && (c.enteredAt ?? null) === (from.enteredAt ?? null));
    if (!source?.prepared) continue;
    return { ...state, [key]: state[key].map(c => c === source ? { ...c, prepared: false } : c),
      logHistory: [...(state.logHistory || []), `"${source.name}" is no longer prepared.`] };
  }
  return state;
};

/**
 * The state-based upkeep of prepared permanents and their copies. The same
 * state when there is nothing to do.
 */
export const syncPrepared = (state) => {
  if (!state || typeof state !== 'object') return state;
  const seats = seatsOf(state);
  const sources = seats.flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => c?.prepared).map(card => ({ card, seat })));
  const copiesIn = seat => (state[zoneKey(seat, 'Exile')] || []).filter(c => c?.preparedFrom);
  if (!sources.length && !seats.some(seat => copiesIn(seat).length)) return state;
  const onStack = new Set((state.stack || []).map(i => i.card?.preparedFrom ? i.card.instanceId : null).filter(Boolean));
  let next = state;
  const logs = [];
  // A copy that left exile for the stack was cast: its permanent is unprepared.
  const unprepare = new Set(sources.filter(({ card }) => onStack.has(preparedCopyId(card))).map(({ card }) => card.instanceId));
  if (unprepare.size) {
    next = { ...next };
    for (const seat of seats) {
      const key = zoneKey(seat, 'Battlefield');
      if (!(next[key] || []).some(c => unprepare.has(c.instanceId))) continue;
      next[key] = next[key].map(c => unprepare.has(c.instanceId) ? { ...c, prepared: false } : c);
    }
    for (const { card } of sources) if (unprepare.has(card.instanceId)) logs.push(`"${card.name}" is no longer prepared.`);
  }
  const live = sources.filter(({ card }) => !unprepare.has(card.instanceId) && !card.phasedOut && isPrepareCard(card));
  for (const seat of seats) {
    const key = zoneKey(seat, 'Exile');
    const pile = next[key] || [];
    const wanted = live.filter(s => s.seat === seat).map(s => s.card);
    const kept = pile.filter(c => !c.preparedFrom || wanted.some(card => preparedCopyId(card) === c.instanceId));
    const missing = wanted.filter(card => !kept.some(c => c.instanceId === preparedCopyId(card)));
    if (kept.length === pile.length && !missing.length) continue;
    if (next === state) next = { ...next };
    next[key] = [...kept, ...missing.map(card => preparedSpellCopy(card, seat))];
  }
  if (logs.length) next = { ...next, logHistory: [...(next.logHistory || []), ...logs] };
  return next;
};
