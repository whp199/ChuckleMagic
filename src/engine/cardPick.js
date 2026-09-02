/**
 * 0.7.10 Y4 — THE one answer to "what does choosing a card DO?".
 *
 * A card pick has always had two answerers. The player answers through
 * `pendingCardPick` and Tabletop's `handleCompleteCardPick`; the AI answers
 * inline in whatever rung asked. That was fine while every asker was a scripted
 * entry writing both halves at once — and stops being fine now that the enactor
 * can ask too (REQUEST_CHOICE), because a third caller is where two
 * implementations of one idea become three.
 *
 * This module is that idea, written once. It imports nothing, so both the
 * applier (engine/mutations) and the component can depend on it — the same
 * reason engine/temporary.js is a leaf, and the same lesson: 0.7.9 W8 found
 * `freshOnEntry` and `cleanBattlefield` had drifted for six fields with the
 * whole suite green.
 *
 * DELIBERATELY SMALL. Only the four actions that are pure card movement live
 * here. The ones with riders and chains (`stash`, `sacrificeThenReturn`,
 * `putLandRepeat`, `discardThenDraw`) stay where they are: they read request
 * state the enactor never sets, and dragging them in would be a refactor
 * pretending to be a fix.
 */

/** Actions an enactor REQUEST_CHOICE may name, and the zones each may read. */
export const CHOICE_ACTIONS = {
  returnToBattlefield: {
    from: ['Graveyard', 'Exile', 'Hand'],
    verb: 'returned to the battlefield'
  },
  toHand: {
    from: ['Graveyard', 'Exile', 'Battlefield'],
    verb: 'returned to hand'
  },
  exileCards: {
    from: ['Graveyard', 'Hand', 'Battlefield'],
    verb: 'exiled'
  },
  destroy: {
    // Only from the battlefield: "destroy" a card in a graveyard is not a
    // thing the rules can do, and accepting it would let a model quietly
    // launder a graveyard-hate effect through the wrong verb.
    from: ['Battlefield'],
    verb: 'destroyed'
  },
  // 0.7.21 ZJ — Emry's window: the pick is stamped castable from the graveyard
  // until the turn ends; nothing moves. Graveyard only, as the card says.
  grantCastWindow: {
    from: ['Graveyard'],
    verb: 'castable from the graveyard this turn'
  },
  // 0.8.1 — proliferate's pick: every chosen permanent gets another counter
  // of each kind it already has. Battlefields only, both sides.
  proliferate: {
    from: ['Battlefield'],
    verb: 'given another counter of each kind'
  },
  // 0.8.3 S15 — a clone's entry choice; the completion builds ENTER_AS_COPY
  // from the request's rider (the entering card waits there).
  enterAsCopy: {
    from: ['Battlefield'],
    verb: 'copied by the entering permanent'
  }
};

/** Every state key a pick may read, derived so the two halves cannot disagree. */
export const PICK_ZONES = ['player', 'ai'].flatMap(side =>
  ['Battlefield', 'Graveyard', 'Hand', 'Exile'].map(z => `${side}${z}`));

/**
 * The words shown over the picker when the asker supplied no prompt.
 *
 * NOT cosmetic. `CostChoiceModal`'s own fallback is "choose N card(s) from the
 * AI's hand" — correct for the request it was written for and a lie over a
 * graveyard, which is where enactor requests mostly point. A model that omits
 * `prompt` must not be able to mislabel the board.
 */
export const defaultPickLabel = (zone, action, count = 1) => {
  const side = String(zone || '').startsWith('ai') ? "the opponent's" : 'your';
  const where = String(zone || '').replace(/^(player|ai)/, '').toLowerCase();
  const verb = CHOICE_ACTIONS[action]?.verb || 'chosen';
  return `choose ${count} card${count === 1 ? '' : 's'} in ${side} ${where} to be ${verb}`;
};

/** Is `zone` a legal source for `action`? */
export const zoneAllowsAction = (zone, action) => {
  const spec = CHOICE_ACTIONS[action];
  if (!spec || !PICK_ZONES.includes(zone)) return false;
  return spec.from.some(z => zone.endsWith(z));
};

/**
 * The mutations a completed pick applies.
 *
 * `controller` is the player who CHOSE, which for these four actions is also
 * the player who gains control of anything put onto the battlefield. It is
 * ignored by the appliers for hand/graveyard/exile destinations, which are
 * owner-keyed (CR 400.3) — passing it anyway keeps one call shape.
 */
export const pickActionMutations = (action, picked, { controller = 'player', tapped = false } = {}) => {
  const ids = (picked || []).map(c => (typeof c === 'string' ? c : c?.instanceId)).filter(Boolean);
  switch (action) {
    case 'returnToBattlefield':
      return ids.map(cardId => ({
        type: 'MOVE_CARD', cardId, to: 'battlefield', controller,
        ...(tapped ? { tapped: true } : {})
      }));
    case 'toHand':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'hand', controller }));
    case 'exileCards':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile' }));
    case 'destroy':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'graveyard' }));
    case 'grantCastWindow':
      return ids.map(cardId => ({ type: 'GRANT_CAST_WINDOW', cardId, controller }));
    case 'proliferate':
      // One mutation for the whole pick: the applier reads each card's live
      // counters, which an id list here cannot carry.
      return ids.length > 0 ? [{ type: 'PROLIFERATE_PICKED', cardIds: ids }] : [];
    default:
      // An action nobody serves emits nothing rather than guessing at one —
      // architecture rule 9. The caller reports the refusal.
      return [];
  }
};

/**
 * The AI's answer to a pick, in the order it prefers.
 *
 * Highest mana value first, which is the heuristic the `reanimate` registry
 * entry has used since 0.3.1 ("the best thing in the pile") and is right for
 * every one of the four actions: the best card to reanimate, the best card to
 * take back, and the biggest threat to destroy or exile are all the expensive
 * one. One rule stated once beats four plausible ones.
 */
export const rankForAi = (pool) => [...(pool || [])].sort((a, b) => (b.cmc || 0) - (a.cmc || 0));

/**
 * The candidate list for a request, applied identically on both sides.
 * `candidateIds` is an explicit set; `filterTypes` is a type-line contains-any.
 */
export const poolFor = (state, req) => {
  // 0.7.23 ZO — a pick may span zones (Esix: "a creature other than Esix" is
  // on either battlefield). `zone` stays for every existing request.
  const zone = Array.isArray(req?.zones)
    ? req.zones.flatMap(z => state?.[z] || [])
    : (state?.[req?.zone] || []);
  if (req?.candidateIds) return zone.filter(c => req.candidateIds.includes(c.instanceId));
  // Truthiness, not `length > 0`, to keep Tabletop's `cardPickPool` semantics
  // exactly: an EMPTY filter list has always meant "nothing qualifies", and
  // quietly turning it into "everything qualifies" would widen live requests
  // this function is only meant to relocate.
  if (req?.filterTypes) {
    return zone.filter(c => req.filterTypes.some(t =>
      (c.typeLine || '').toLowerCase().includes(String(t).toLowerCase())));
  }
  return zone;
};
