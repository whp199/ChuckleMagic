// EDHREC cluster 534 — day and night (CR 730), and the daybound and
// nightbound permanents they turn (CR 702.145).
//
// The designation is `state.dayNight`: 'day', 'night', or absent while the
// game has neither (it starts with neither, and once it has one it always has
// exactly one, CR 730.1). Three things change it:
//  · a permanent with daybound makes it day, and failing that one with
//    nightbound makes it night, the moment its controller has one while it is
//    neither (CR 702.145d/g) — `settleDayNight`, run with the state-based
//    actions;
//  · the untap step's check of the previous turn (CR 730.2, 502.2): day
//    becomes night if that turn's active player cast no spells, night becomes
//    day if they cast two or more — `untapDayNight`, run by the turn wrap;
//  · an effect that says "it becomes day/night" — `becomeDayNight`;
//  · a permanent printing "If it's neither day nor night, it becomes day as
//    this creature enters" — `becomesDayOnEntry`, asked by the entry funnel.
// Whenever it is night a front-face-up daybound permanent transforms, and
// whenever it is day a back-face-up nightbound one does (CR 702.145c/f); one
// that enters while it is night enters transformed (CR 702.145b); and neither
// transforms any other way (the TRANSFORM applier asks `isDayNightBound`).
//
// A leaf over transform.js and seats.js. Nothing here emits: each function
// returns what transformed and whether day turned to night or night to day,
// and its caller raises the events (events.js `emitDayNight`).
import { canTransform, transformFace, transformPermanent } from './transform';
import { seatsOf, zoneKey, labelFor } from './seats';

const DAYBOUND = /(?:^|\n)daybound\b/i;
const NIGHTBOUND = /(?:^|\n)nightbound\b/i;
const textOf = card => String(card?.rulesText || '');

export const hasDaybound = card => DAYBOUND.test(textOf(card));
export const hasNightbound = card => NIGHTBOUND.test(textOf(card));
/** Daybound or nightbound: it can't transform except as day and night change (CR 702.145b/e). */
export const isDayNightBound = card => hasDaybound(card) || hasNightbound(card);
/** A printed transforming card with daybound on its front: the day and the night turn it over. */
export const dayboundCard = card => canTransform(card) && DAYBOUND.test(String(card?.cardFaces?.[0]?.rulesText || '')) &&
  NIGHTBOUND.test(String(card?.cardFaces?.[1]?.rulesText || ''));

// "If it's neither day nor night, it becomes day as this creature enters."
// (The Celestus, Vadrik, and the cards that watch day turn to night.)
const DAY_ON_ENTRY = /(?:^|\n)if it['’]s neither day nor night, it becomes day as (?:this (?:creature|artifact|enchantment|land|permanent)|[^,.\n]+) enters\.?(?=\n|$)/i;
export const becomesDayOnEntry = card => DAY_ON_ENTRY.test(textOf(card));

// The face that is up is the wrong one for the designation.
const wrongFace = (card, dayNight) => !card.phasedOut && canTransform(card) && (
  dayNight === 'night' ? hasDaybound(card) && card.transformFaceIndex !== 1
    : dayNight === 'day' ? hasNightbound(card) && card.transformFaceIndex === 1 : false);

/** CR 702.145b — a daybound permanent entering while it's night enters transformed. */
export const dayboundEntryFace = (state, card) => {
  if (state?.dayNight !== 'night' || !hasDaybound(card) || !canTransform(card) || card.transformFaceIndex === 1) return card;
  const back = transformFace(card, 1);
  return back ? { ...back, transformCount: 0 } : card;
};

// Every permanent showing the wrong face transforms (CR 702.145c/f).
const turnBound = (state, hasAbilities) => {
  const dayNight = state.dayNight, transformed = [], logs = [];
  if (!dayNight) return { state, transformed };
  let next = state;
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Battlefield'), field = state[key] || [];
    if (!field.some(c => wrongFace(c, dayNight))) continue;
    next = { ...next, [key]: field.map(card => {
      if (!wrongFace(card, dayNight) || !hasAbilities(card)) return card;
      const turned = transformPermanent(card);
      if (turned === card) return card;
      transformed.push(card.instanceId);
      logs.push(`[Transform] "${card.name}" transforms into "${turned.name}" — it is ${dayNight}.`);
      return turned;
    }) };
  }
  return transformed.length ? { state: { ...next, logHistory: [...(state.logHistory || []), ...logs] }, transformed } : { state, transformed };
};

/**
 * CR 702.145d/g and c/f, as a settling pass: while the game has neither, a
 * daybound permanent makes it day, else a nightbound one makes it night; then
 * every permanent showing the wrong face transforms.
 * `hasAbilities(card)` is false for a permanent that has lost its abilities.
 * Returns { state, transformed: [instanceId], changed: false } — becoming day
 * or night from neither is not day becoming night.
 */
export const settleDayNight = (state, { hasAbilities = () => true } = {}) => {
  const bound = seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isDayNightBound(c)));
  if (!bound.length) return { state, transformed: [], changed: false };
  let next = state;
  if (!state.dayNight) {
    const live = bound.filter(hasAbilities);
    const maker = live.find(hasDaybound) || live.find(hasNightbound);
    if (!maker) return { state, transformed: [], changed: false };
    const to = hasDaybound(maker) ? 'day' : 'night';
    next = { ...state, dayNight: to, logHistory: [...(state.logHistory || []), `[Day/Night] It becomes ${to} ("${String(maker.name).split(' // ')[0]}").`] };
  }
  return { ...turnBound(next, hasAbilities), changed: false };
};

/**
 * "It becomes day" / "it becomes night" (CR 730.1). Nothing happens when the
 * game already has that designation. Returns { state, transformed, changed },
 * `changed` true only when day became night or night became day.
 */
export const becomeDayNight = (state, to, { hasAbilities = () => true, note = '' } = {}) => {
  if (!['day', 'night'].includes(to) || state.dayNight === to) return { state, transformed: [], changed: false };
  const changed = !!state.dayNight;
  const next = { ...state, dayNight: to, logHistory: [...(state.logHistory || []), `[Day/Night] ${note ? `${note} — it` : 'It'} becomes ${to}.`] };
  return { ...turnBound(next, hasAbilities), changed };
};

/**
 * CR 730.2 — the untap step's check, on the spells the previous turn's active
 * player cast during it. While the game has neither, the check doesn't happen.
 */
export const untapDayNight = (state, previousPlayer, casts, options = {}) => {
  const n = Number(casts) || 0;
  if (state.dayNight === 'day' && n === 0) return becomeDayNight(state, 'night', { ...options, note: `${labelFor(previousPlayer)} cast no spells last turn` });
  if (state.dayNight === 'night' && n >= 2) return becomeDayNight(state, 'day', { ...options, note: `${labelFor(previousPlayer)} cast ${n} spells last turn` });
  return { state, transformed: [], changed: false };
};
