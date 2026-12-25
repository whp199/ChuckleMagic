/**
 * 0.7.8 W8 — THE one answer to "what is until-end-of-turn residue?".
 *
 * Two teardowns used to answer that question separately, and they drifted.
 * `freshOnEntry` (mutations.js — what a permanent loses when it ENTERS, CR
 * 400.7) tore down only the flags named in `tempGrants`, while the end-of-turn
 * sweep (gameEngine.js) also deleted `tempProtection`, `haste` and four legacy
 * status flags, and restored three stamped originals. Everything in that gap
 * survived a zone change, and all of it shipped:
 *
 *   - a creature granted protection from a colour died and came back
 *     protected — `canTarget` returned false for a red spell against a
 *     reanimated 2/2, one full turn of untargetability landing many turns
 *     after the grant expired;
 *   - an Act of Treason target came back with `haste`;
 *   - a crewed Vehicle came back an artifact CREATURE.
 *
 * So the answer lives here, once, and both call it. This module imports
 * nothing, which is why it is a new leaf rather than an export bolted onto
 * either caller: `mutations.js:8` already imports `services/gameEngine`, so
 * gameEngine importing mutations would cycle.
 *
 * What is deliberately NOT here: anything that is per-turn battlefield
 * BOOKKEEPING rather than a durational GRANT. `counters`, the combat flags,
 * the borrowed-control markers, `skipNextUntap` and `loyaltyActivatedThisTurn`
 * must survive end of turn and must NOT survive a zone change, so they are
 * `freshOnEntry`'s own extras. Adding one of them here would delete every
 * +1/+1 counter in the game at every end step.
 */

/**
 * Flags a durational effect sets, which both teardowns must delete BY NAME.
 *
 * The four status flags are 0.2.x-era names that `GRANT_TEMP` now reaches
 * through `tempGrants`; they stay listed so a match saved by an older build
 * still cleans up.
 *
 * `tempProtection` can never be a `tempGrants` member, and that is the whole
 * bug: `tempGrants` is a list of KEY NAMES torn down with `delete card[flag]`,
 * while protection's payload is COLOUR WORDS — `'red'` in `tempGrants` would
 * run `delete card['red']` and delete nothing. Protection therefore requires a
 * named delete in every teardown, and only one of the two ever had it.
 *
 * `haste` is only ever GRANTED here — `hasKeyword` (services/rules.js) reads a
 * real card's `keywords` array before it looks at `card[kw]`, so printed haste
 * is untouched — and `GAIN_CONTROL` writes it bare, with no `tempGrants`
 * record at all.
 */
export const UNTIL_EOT_FLAGS = [
  'mustBlockThisTurn',
  'tempActivatedAbilities', 'tempTriggeredAbilities', 'damageGrantedAbilities', 'tempKeywordGrants',
  'postControlLockGrants',
  'tempColors', 'tempCharacteristics', 'tempHexproofColors',
  'tempPower', 'tempToughness', 'tempLostKeywords', 'tempKeywordLosses', 'regenerationShields', 'regeneratedThisTurn', 'tempProtection', 'haste',
  'hasHeroicStatus', 'hasTrampleStatus', 'hexproof', 'indestructible',
  // 0.8.1 — "its activated abilities can't be activated this turn".
  'activationLocked',
  // Combat restrictions expire earlier at main2; this also scrubs a new
  // battlefield object and covers effects that end the turn during combat.
  'cantAttackSeats',
  // Marked damage from combat and noncombat wears off in cleanup (CR 514.2).
  'damageMarked', 'damageDeathtouch',
  // EDHREC cluster 228 — "if it would die this turn, exile it instead" (engine/dieExile.js).
  'exileIfDies',
  // EDHREC cluster 333 — the turn's block edges: "must be blocked if able"
  // (Anzrag), the seats whose creatures can't block it (The Black
  // Gate), "can't be blocked by creature tokens" (Legion Loyalist).
  'mustBeBlockedThisTurn', 'unblockableBySeats', 'unblockableByTokens',
  // EDHREC cluster 558 — the colours whose creatures can't block it this turn (Skrelv, Defector Mite).
  'unblockableByColors',
  // EDHREC cluster 535 — the creatures this one must block, or can't block,
  // this turn (Torchling, Kozilek's Pathfinder), and a lure for the turn
  // (Roar of Challenge).
  'mustBlockIdsThisTurn', 'cantBlockIdsThisTurn', 'lureThisTurn',
  // EDHREC cluster 560 — provoke's "blocks this creature this combat if able".
  'mustBlockCombatBindings',
  // EDHREC cluster 360 — Walking Bulwark's grants.
  'attacksDespiteDefender', 'assignsByToughness',
  // EDHREC cluster 546 — a watch for "this combat" (Stensian Sanguinist).
  'combatHitPrepares'
];

/**
 * 0.8.4 S16 — the copiable values an until-end-of-turn copy (Cursed Mirror)
 * stamps beside the three `original*` pairs the block below already restores:
 * [stamp, live field]. applyCloneOnto (mutations.js) writes them; nothing
 * else may, and a stamp of null means "no printed value; delete the field".
 */
export const TEMPORARY_COPY_PAIRS = [
  ['originalLoyalty', 'loyalty'],
  ['originalCloneOf', 'cloneOf'], ['originalCopyAddedAbilities', 'copyAddedAbilities'],
  ['originalName', 'name'], ['originalRulesText', 'rulesText'],
  ['originalCardFaces','cardFaces'], ['originalLayout','layout'],
  ['originalManaCost', 'manaCost'], ['originalCmc', 'cmc'],
  ['originalColor', 'color'], ['originalColors', 'colors'],
  ['originalImageUrl', 'imageUrl'], ['originalKeywords', 'keywords']
];

/**
 * Strip every until-end-of-turn effect from a card, returning a new copy.
 *
 * THE TRAP, recorded because the suite cannot see it: the three `original*`
 * fields are RESTORE-then-delete PAIRS, not deletes. Each restore is gated on
 * its stamp being present, so deleting a stamp without restoring its value
 * strands the card in the buffed or animated state PERMANENTLY — the restore
 * can never fire again. That is strictly worse than the bug this function
 * fixes, and the whole 166-file suite stays green either way. Only
 * `w8-entry-scrub-parity.test.js` tells the correct fix from the catastrophic
 * one. Never "tidy" these into the flat list.
 *
 * 0.7.10 Y1 — and a stamp of NULL means "there was no printed value; delete
 * the field". Animation (ANIMATE_PERMANENT) is the first caller to stamp a
 * permanent that has no printed power at all: a Sol Ring's `power` is
 * undefined, so `originalPower ?? power` stamped undefined, the `!== undefined`
 * gate below never fired, and the rock stayed a 4/4 artifact creature FOREVER
 * — precisely the strand-permanently failure this block already warned about,
 * in a case it had not met. `null` is distinguishable from a real 0, which a
 * falsy check would not be. Caught by y1-animate, not by inspection.
 */
export const stripUntilEndOfTurn = (card, { keepNextTurn = false } = {}) => {
  const clean = { ...card };
  // EDHREC cluster 338 — the end-of-turn sweep keeps the characteristics that
  // last until a player's next turn (the turn wrap ends them); a zone change
  // ends them with every other residue.
  const nextTurnCharacteristics = keepNextTurn ? (clean.tempCharacteristics || []).filter(e => Number.isFinite(e?.expiresAtTurn)) : [];
  const hadCloneStamp = clean.originalCloneOf !== undefined;
  if (clean.originalPower !== undefined) {
    if (clean.originalPower === null) delete clean.power;
    else clean.power = clean.originalPower;
    delete clean.originalPower;
  }
  if (clean.originalToughness !== undefined) {
    if (clean.originalToughness === null) delete clean.toughness;
    else clean.toughness = clean.originalToughness;
    delete clean.originalToughness;
  }
  // 0.7.0 P7 — a crewed Vehicle stops being a creature (CR 702.122b). THE ONE
  // restore site for THE ONE field, deliberately mirroring the two above
  // rather than inventing a second mechanism. `effectiveTypeLine` reads type
  // DERIVED and is the right home for a CONTINUOUS type change; crew is
  // DURATIONAL and read by ~50 direct `card.typeLine` sites
  // (canDeclareAttacker, the SBA, combat, both blocker paths), so a stamp with
  // one restore is what makes every one of them correct without threading a
  // map through all of them.
  if (clean.originalTypeLine !== undefined) {
    clean.typeLine = clean.originalTypeLine;
    delete clean.originalTypeLine;
    delete clean.crewedThisTurn;
  }
  // EDHREC cluster 236 — saddled lasts until end of turn (CR 702.171b). The
  // turn stamp already lapses by itself (engine/saddle.js); clearing it here
  // keeps the badge from outliving the turn on a card nothing re-renders.
  delete clean.saddledTurn;
  delete clean.saddledBy;
  delete clean.crewedTurn;
  delete clean.crewedBy;
  // 0.8.4 S16 — Cursed Mirror's until-end-of-turn copy. The SAME restore-
  // then-delete pair as the three above, one per copiable value the copy
  // replaced (name, text, cost, colour, art, the keyword array), and the
  // same null convention: the mirror has no printed power, so the copy stamps
  // `originalPower: null` and the block above deletes the field rather than
  // leaving the artifact a creature-sized 6/6. `cloneOf` is the copy's own
  // marker and goes with it; a permanent clone (applyCloneOnto without the
  // duration) carries `cloneOf` and NO `temporaryCopy`, and keeps it.
  TEMPORARY_COPY_PAIRS.forEach(([stamp, field]) => {
    if (clean[stamp] === undefined) return;
    if (clean[stamp] === null) delete clean[field];
    else clean[field] = clean[stamp];
    delete clean[stamp];
  });
  if (clean.temporaryCopy) {
    delete clean.temporaryCopy;
    if (!hadCloneStamp) delete clean.cloneOf;
  }
  // 0.3.4 V4 — whatever GRANT_TEMP actually granted, removed exactly. The
  // named list only ever covered the handful of keywords the 0.2.x effects
  // used, so a granted `flying` never wore off.
  (clean.tempGrants || []).forEach(flag => { delete clean[flag]; });
  delete clean.tempGrants;
  UNTIL_EOT_FLAGS.forEach(f => { delete clean[f]; });
  if (nextTurnCharacteristics.length) clean.tempCharacteristics = nextTurnCharacteristics;
  return clean;
};

/**
 * 0.8.4 S16 fix — an until-end-of-turn copy that LEAVES the battlefield is
 * the printed card again in its new zone, at once.
 *
 * CR 400.7: the object in the new zone is a new object, and the copy effect
 * ended with the old one — the Cursed Mirror ruling says as much: in a
 * graveyard, in a hand, in exile, it is just Cursed Mirror. The 0.7.10 sweep
 * (services/gameEngine.js) restores every zone at end of turn and was the
 * deliberate ONE answer for P/T and type residue, whose cost off the
 * battlefield is a wrong number for the rest of the turn. A copy is a whole
 * different CARD: left to the sweep, a Mirror-as-Grave-Titan that died
 * mid-turn sat in the graveyard as a Grave Titan — a creature card every
 * "return target creature card from your graveyard" offered, a Titan in the
 * hand if bounced — until cleanup. So the copy alone is torn down at the
 * departure funnel (events.js emitPermanentLeft), through the SAME shared
 * teardown, by the card's instanceId in whichever zone it landed. The `dies`
 * and `leavesBattlefield` events still name the copy: a leaves-the-battlefield
 * trigger looks back at the object as it last was (CR 603.10a), and a Titan
 * died.
 *
 * Returns { state, restored } — `restored` is the card at rest, or null when
 * nothing was a copy. Permanent copies carry a separate `copyOriginal`
 * snapshot, restored only on departure; cleanup must keep the copy effect.
 * The battlefields are not searched: a copy
 * still ON the battlefield is still a copy.
 */
export const restoreDepartedCopy = (state, card) => {
  if ((!card?.temporaryCopy && !card?.copyOriginal) || !card.instanceId) return { state, restored: null };
  const zones = Object.keys(state).filter(key=>/^(?:player|ai\d*)(?:Hand|Graveyard|Exile|Library|CommandZone)$/.test(key));
  for (const zone of zones) {
    const list = state?.[zone];
    if (!Array.isArray(list)) continue;
    const at = list.findIndex(c => c?.instanceId === card.instanceId);
    if (at === -1) continue;
    const restored = stripUntilEndOfTurn(list[at]);
    if (card.copyOriginal) {
      for (const [field, value] of Object.entries(card.copyOriginal)) {
        if(value===null)delete restored[field];
        else restored[field]=value;
      }
      delete restored.copyOriginal;
      delete restored.cloneOf;
      delete restored.copyAddedAbilities;
      delete restored.printedName;
    }
    const next = [...list];
    next[at] = restored;
    return { state: { ...state, [zone]: next }, restored };
  }
  return { state, restored: null };
};
