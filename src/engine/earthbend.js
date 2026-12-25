// EDHREC cluster 216 — earthbend N, the Avatar keyword action: "Target land
// you control becomes a 0/0 creature with haste that's still a land. Put N
// +1/+1 counters on it. When it dies or is exiled, return it to the
// battlefield tapped."
//
// The becoming has no duration, so it is a STAMP on the land, as Oko's Elk is
// (vanilla.js has the reasoning: ~50 sites read `card.typeLine` directly). The
// land keeps its name, abilities, colour and subtypes; its type line gains
// Creature, its base power and toughness are 0/0 (layer 7b, the counters on
// top) and it has haste. The pre-stamp values ride as `earthbentOf` and come
// back when the object changes zones (CR 400.7): at the departure sweep
// (modalFaces.js restoreModalFront) and on entry (mutations.js freshOnEntry).
// `earthbentOf.at` is the effect's timestamp, read by statics.js so an older
// base-P/T effect (an animation this turn, an Aura) does not override the 0/0;
// `returns` counts the "when it dies or is exiled" triggers, one per earthbend
// (engine/earthbendReturn.js).
//
// A leaf: modalFaces.js, statics.js and mutations.js import it.
import {addTypesToLine} from './tokens';

/** The reminder text's target, in the parser's target vocabulary. */
export const EARTHBEND_TARGET = 'land you control';

export const isEarthbent = card => !!card?.earthbentOf;

const stamp = v => (v === undefined ? null : v);

// EDHREC cluster 258 — a subtype added after the dash ("Elemental").
const addSubtypes = (typeLine, subtypes) => {
  if (!subtypes.length) return typeLine;
  const [head, tail = ''] = String(typeLine || '').split(/\s+[—–-]\s+/);
  const kept = tail.trim().split(/\s+/).filter(Boolean);
  return `${head.trim()} — ${[...new Set([...kept, ...subtypes])].join(' ')}`;
};

/**
 * Earthbend the land. Recorded ONCE: a second earthbend keeps the first
 * record (the printed values), refreshes the timestamp and adds a return.
 * An until-end-of-turn animation's `original*` stamps are rewritten so the
 * cleanup step hands back the earthbent land, not the printed one.
 *
 * EDHREC cluster 258 — awaken is the same becoming with no return and the
 * Elemental subtype (engine/awaken.js): `{ returns: 0, subtypes: ['Elemental'],
 * awaken: true }`. `returns` counts only earthbends.
 *
 * EDHREC cluster 543 — and an artifact's: "it becomes a 0/0 Robot artifact
 * creature" (Tezzeret, Cruel Captain's emblem), "Target artifact becomes an
 * artifact creature. If it isn't a Vehicle, it has base power and toughness
 * 4/4." (Tezzeret, Betrayer of Flesh). `animated: { subtypes, stats }` is
 * that becoming: no haste and no return, its prior types kept (CR 205.1b),
 * and base power and toughness set only where `stats` gives them (a Vehicle
 * keeps its printed ones).
 */
export const applyEarthbend = (card, timestamp, { returns = 1, subtypes = [], awaken = false, animated = null, size = null, colors = null } = {}) => {
  const had = card.earthbentOf;
  const addsHaste = !animated && !(card.permanentKeywords || []).some(k => String(k).toLowerCase() === 'haste');
  const record = had ? { ...had, haste: !!had.haste || addsHaste } : {
    typeLine: String(card.originalTypeLine ?? card.typeLine ?? ''),
    power: 'originalPower' in card ? card.originalPower : stamp(card.power),
    toughness: 'originalToughness' in card ? card.originalToughness : stamp(card.toughness),
    haste: addsHaste, ...(colors?.length ? { colors: stamp(card.colors) } : {})
  };
  const stats = animated ? animated.stats || null : size || [0, 0];
  const next = {
    ...card,
    typeLine: addSubtypes(addTypesToLine(card.typeLine, ['Creature']), subtypes),
    ...(stats ? { power: stats[0], toughness: stats[1] } : {}), ...(colors?.length ? { colors } : {}),
    ...(animated ? {} : { permanentKeywords: [...new Set([...(card.permanentKeywords || []), 'haste'])] }),
    earthbentOf: { ...record, at: timestamp, returns: (had?.returns ?? 0) + returns, ...(awaken || had?.awaken ? { awaken: true } : {}),
      ...(animated || had?.animated ? { animated: animated || had.animated } : {}) }
  };
  if ('originalTypeLine' in card) next.originalTypeLine = addSubtypes(addTypesToLine(card.originalTypeLine, ['Creature']), subtypes);
  if (stats && 'originalPower' in card) next.originalPower = stats[0];
  if (stats && 'originalToughness' in card) next.originalToughness = stats[1];
  return next;
};

/** The card with its pre-earthbend values back (a no-op without a stamp). */
export const restoreEarthbent = card => {
  const rec = card?.earthbentOf;
  if (!rec) return card;
  const clean = { ...card, typeLine: rec.typeLine };
  for (const key of ['power', 'toughness', ...('colors' in rec ? ['colors'] : [])]) {
    if (rec[key] === null || rec[key] === undefined) delete clean[key];
    else clean[key] = rec[key];
  }
  if (rec.haste) {
    const kept = (card.permanentKeywords || []).filter(k => String(k).toLowerCase() !== 'haste');
    if (kept.length) clean.permanentKeywords = kept; else delete clean.permanentKeywords;
  }
  delete clean.earthbentOf;
  return clean;
};

/** The timestamp base-P/T effects older than which the 0/0 overrides. */
export const earthbendCutoff = card => card?.earthbentOf?.at ?? -1;
