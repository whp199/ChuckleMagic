// Resumers — the registry a parked multi-audience request resumes through
// (four-seat series, step 1F; plan §9.4, §0.4 M26).
//
// A request that parks a walk mid-way ("each opponent sacrifices a creature",
// the human asked after two AI seats already answered) carries a `resumeKey`
// STRING — never a function — because the request lives in game state and
// has to survive JSON: the autosave, the debug capture, the transposition.
// This map turns the key back into the walk's callbacks. Each rung module
// registers its keys AT LOAD (resolution.js for its rungs, abilityTriggers.js
// for `'compiledAudience'`), Tabletop imports both before any answer can
// arrive, and a test that imports the rung module registers the same way —
// so a key is always registered before the first `resumeRequest`, in the app
// and under vitest. An unknown key is still not an exception: requests.js
// pops the item with a log line, because a game must never park on a
// request nothing can answer.
//
// A LEAF: imports nothing.

/** key → factory. Exported so a test can inspect or clear it. */
export const RESUMERS = new Map();

/**
 * Deck D — the keys of a request that parks a DRAW mid-loop (the first-draw
 * reveal; the empty-library replacement). The applier halts its batch on one,
 * the state-based sweep waits on one, and the draw-step helper hands one to
 * the table. One list, so the three cannot drift.
 */
// EDHREC cluster 109 — and the dredge offer (Life from the Loam).
export const isDrawParkKey = (key) => key === 'firstDrawReveal' || key === 'emptyLibraryDraw' || key === 'dredgeDraw';
// EDHREC cluster 111 — and the phase-out choice that follows Ripples of Potential's proliferate.
// EDHREC cluster 131 — and the Ring-bearer choice.
// EDHREC cluster 250 — and bolster's tie.
// EDHREC cluster 309 — and the human's chosen mana.
// EDHREC cluster 530 — and a chosen mode's step (the MODE_* appliers).
export const isInstructionParkKey = key => isDrawParkKey(key) || key === 'modeStep' || key === 'lookOrder' || key === 'libraryDig' || key === 'proliferate' || key === 'phaseOutProliferated' || key === 'ringBearer' || key === 'casualtyReturn' || key === 'bolster' || key === 'clash' || key === 'populate' || key === 'chosenMana' || key === 'offeredDraw' || key === 'acceptOffer' || key === 'counterKind' || key === 'commanderPut' || key === 'librarySearchChoice' ||
  // EDHREC cluster 532 — and the choice among the cards just exiled (Party Thrasher).
  key === 'exiledPick' ||
  // EDHREC cluster 533 — and the token every other token becomes a copy of, and the one of several entrants a token copies.
  key === 'tokensBecomeCopy' || key === 'tokenCopyOfOne' ||
  // EDHREC cluster 534 — and the Human Werewolves Tovolar transforms.
  key === 'transformAny' ||
  // EDHREC cluster 540 — and the creature an Equipment a dig put onto the battlefield is attached to (Armored Skyhunter).
  key === 'attachDug' ||
  // EDHREC cluster 553 — and the Jace token an empower puts its loyalty on.
  key === 'empower' ||
  // EDHREC cluster 554 — and the card a human discards to learn.
  key === 'learn' ||
  // EDHREC cluster 555 — and the dungeon or room a human ventures into, and the creature they untap.
  key === 'venture' || key === 'untapChosen' ||
  // EDHREC cluster 559 — Fell Beast's Shriek and spliced color choice.
  key === 'eachOpponentTapGoad' || key === 'spliceChoice' ||
  // EDHREC cluster 563 — time travel's counter choice per object, and beholdGate.
  key === 'timeTravel' || key === 'beholdGate';

/**
 * Register the factory for `key`. `factory(request, ctx) → { decide, settle }`
 * rebuilds the walk's callbacks from the SERIALISABLE request (its payload,
 * source name, filter …) and the caller's context (`tokensData`, …); see
 * requests.js for the two signatures. Re-registering a key replaces the
 * factory — a module re-imported after `vi.resetModules()` registers again
 * on the fresh map, which is the whole point. Returns the factory.
 */
export const registerResumer = (key, factory) => {
  if (typeof key !== 'string' || !key) throw new TypeError('registerResumer: the key must be a non-empty string');
  if (typeof factory !== 'function') throw new TypeError(`registerResumer("${key}"): the factory must be a function`);
  RESUMERS.set(key, factory);
  return factory;
};

/** The factory registered for `key`, or null. */
export const resumerFor = (key) => (typeof key === 'string' && RESUMERS.get(key)) || null;

/** Forget one key (tests). True when something was removed. */
export const unregisterResumer = (key) => RESUMERS.delete(key);

let _spliceAdvancer = null;
export const registerSpliceAdvancer = (fn) => { _spliceAdvancer = fn; };
export const advanceSpliceIfIdle = (state, ctx = {}) =>
  (_spliceAdvancer && state?.pendingSplice ? _spliceAdvancer(state, ctx) : state);
