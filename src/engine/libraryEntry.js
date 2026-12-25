import { hiddenAwayCard } from './hideaway';
import {applyMutations, enterBattlefieldBatch, prepareBattlefieldBatch} from './mutations';
import {auraEntryHostRefs} from './auraEntry';
import {registerEntryTransaction, parkEntryTransaction, parkEntryCloneTransaction, entryTransactionContext} from './entryTransactions';
import {asSeat, zoneKey, labelFor, findPermanent} from './seats';
import {ownerOf} from './ownership';
import {shuffle} from '../services/gameEngine';
import {isAura} from './auras';
import {cloneShapeOf,toMutations} from './abilities';
import {asEntersChoice} from './asEnters';
import {hasOpenRequest} from './requests';
import {advanceSpliceIfIdle} from './resumers';

// A printed non-Aura may copy an Aura as it enters. Keep its library origin
// and the searching effect intact until that copy and attachment are decided.
export const shouldDeferLibraryEntry = card => isAura(card) || !!cloneShapeOf(card) || asEntersChoice(card)?.kind==='chapter';

const requestFields = ['card', 'newStack', 'mode', 'lookedIds', 'slotConfig', 'sourceCardName',
  'bottomOrder','privateSelection','reveal', 'hideawayOf', 'grantPermission', 'declined', 'afterSearchEffects', 'spellController', 'exileOnResolve', 'rebound',
  // EDHREC cluster 107 — the searcher's graveyard was a second pool (Finale of Devastation).
  'alsoGraveyard',
  // EDHREC cluster 315 — a find exiled face down (Praetor's Grasp).
  'faceDownExile',
  // EDHREC cluster 319 — the player whose search an Opposition Agent controlled.
  'searchedBy',
  // EDHREC cluster 532 — where the looked-at cards not taken go (Thief of Sanity's graveyard).
  'restTo',
  // EDHREC cluster 561 — targeted search spell target tracking (Neverending Torment).
  'targetCardId', 'targetEnteredAt',
  // EDHREC cluster 559 — spliced search/look part defers host disposal until all splice parts finish.
  'deferSpellDisposal'];

/** Complete an already selected library search/look without lifting its cards
 * out of the source library until every mandatory entry choice is answered.
 * The picker supplies its already shuffled remainder; a parked request stores
 * that order and the original IDs, so resume never repeats the search itself.
 */
export const completeLibraryEntry = (state, data, ctx = {}) => {
  const controller = asSeat(data.controller, 'player');
  const request = Object.fromEntries(requestFields.filter(key => data.request?.[key] !== undefined).map(key => [key, data.request[key]]));
  request.libraryOwner = asSeat(data.request?.libraryOwner ?? data.request?.lookLibraryOwner, controller);
  const libraryKey = zoneKey(request.libraryOwner, 'Library');
  const library = state[libraryKey] || [];
  // EDHREC cluster 107 — "library and/or graveyard" (Finale of Devastation):
  // a pick may come from the searcher's own graveyard, which is read live
  // like the library and emptied of the picks below, before they enter.
  const graveyardKey = zoneKey(controller, 'Graveyard');
  const fromGraveyard = request.alsoGraveyard ? (state[graveyardKey] || []) : [];
  // Read live source objects. An old request must not retrieve a selected ID
  // from another zone or reinsert the stale object captured by the picker.
  const assignments = Object.fromEntries(Object.entries(data.assignments || {}).map(([destination, cards]) => [destination,
    cards.map(card => library.find(current => current.instanceId === card.instanceId) ||
      fromGraveyard.find(current => current.instanceId === card.instanceId)).filter(Boolean)]));
  const candidates = assignments.battlefield || [];
  const overrides = {...data.overrides, auraAttachments: data.auraAttachments || data.overrides?.auraAttachments,
    asEntersAnswers: data.asEntersAnswers || data.overrides?.asEntersAnswers,
    eligibleHosts: data.eligibleHosts || data.overrides?.eligibleHosts || auraEntryHostRefs(state)};
  const battlefieldSlot = request.slotConfig?.find(slot => slot.id === 'battlefield');
  if (overrides.tapped === undefined && battlefieldSlot?.tapped !== false) overrides.tapped = true;
  // EDHREC cluster 140 — Neoform's "with an additional +1/+1 counter on it".
  if (overrides.entryCounters === undefined && battlefieldSlot?.entryCounters) overrides.entryCounters = battlefieldSlot.entryCounters;
  let before = {...state, isSearchingLibrary: false};
  const plan = prepareBattlefieldBatch(before, candidates, controller, ctx, overrides);
  if (plan.choice || plan.cloneChoice) {
    const payload = {...data, controller, request, assignments, overrides, eligibleHosts: overrides.eligibleHosts,
      auraAttachments: overrides.auraAttachments, asEntersAnswers: overrides.asEntersAnswers};
    const choice = plan.choice || plan.cloneChoice;
    const cardId = choice.deferredBatch?.answerKey ?? choice.rider?.card?.instanceId ?? choice.answerKey;
    return (plan.choice ? parkEntryTransaction : parkEntryCloneTransaction)(before, choice, {resumeKey: 'libraryEntry', payload, controller, context: entryTransactionContext(ctx),
      answerKey: cardId, eligibleHosts: overrides.eligibleHosts, origin: {zoneKey: libraryKey, cardId}});
  }
  before={...before,stack:request.newStack||state.stack};
  // EDHREC cluster 315 — searching another player's library is not that
  // player searching theirs: only a search of one's own is recorded.
  // EDHREC cluster 319 — under Opposition Agent the searching player is the owner.
  const searchedBy = request.searchedBy ? asSeat(request.searchedBy, controller) : request.libraryOwner === controller ? controller : null;
  if(request.mode!=='lookPick'&&!request.declined&&searchedBy)before=applyMutations(before,[{type:'LIBRARY_SEARCHED',controller:searchedBy}],controller,ctx);
  const entrants = candidates.filter(card => !plan.blockedIds.includes(card.instanceId));
  const enteringIds = new Set(entrants.map(card => card.instanceId));
  const blocked = candidates.filter(card => !enteringIds.has(card.instanceId));
  const selectedIds = new Set(Object.values(assignments).flat().map(card => card.instanceId));
  const movedIds = new Set([...selectedIds].filter(id => !blocked.some(card => card.instanceId === id)));
  const liveById = new Map(library.map(card => [card.instanceId, card]));
  const remaining = (data.newLibrary || []).map(card => liveById.get(card.instanceId)).filter(card => card && !movedIds.has(card.instanceId));
  let finalLibrary;
  // EDHREC cluster 532 — "then put the rest into their graveyard" (Thief of
  // Sanity): the looked-at cards not taken stay on top until the move below
  // puts them into the library owner's graveyard.
  const restToGraveyard = request.mode === 'lookPick' && request.restTo === 'graveyard';
  if (request.mode === 'lookPick') {
    const looked = new Set(request.lookedIds || []);
    const untouched = library.filter(card => !looked.has(card.instanceId) || blocked.some(blockedCard => blockedCard.instanceId === card.instanceId));
    finalLibrary = restToGraveyard ? [...remaining, ...untouched] : [...untouched, ...remaining];
  } else {
    // A failed Aura entry still leaves that card in the library to be shuffled
    // by the searching effect. With no refusal, keep the picker's exact order.
    const missing = library.filter(card => !movedIds.has(card.instanceId) && !remaining.some(other => other.instanceId === card.instanceId));
    finalLibrary = missing.length ? shuffle([...remaining, ...missing]) : remaining;
  }
  let next = {...before, [libraryKey]: [...(assignments.top || []), ...finalLibrary],
    stack: before.stack, logHistory: [...before.logHistory]};
  const label = labelFor(controller);
  const graveyardMoved = fromGraveyard.filter(card => movedIds.has(card.instanceId));
  if (graveyardMoved.length > 0) {
    next[graveyardKey] = (next[graveyardKey] || []).filter(card => !movedIds.has(card.instanceId));
    for (const card of graveyardMoved) next.logHistory.push(`${label} takes "${card.name}" from their graveyard.`);
  }
  if (request.reveal) for (const card of Object.values(assignments).flat()) next.logHistory.push(`${label} reveals "${card.name}" from their library.`);
  for (const card of blocked) next.logHistory.push(`[Aura] "${card.name}" remains in its library because it cannot legally enter attached.`);
  next = enterBattlefieldBatch(next, entrants, controller, {...ctx, deferStateBasedActions: true}, {...overrides, preparedEntries: plan.entries});
  for (const card of entrants) next.logHistory = [...next.logHistory, `${label} puts "${card.name}" onto the battlefield.`];
  for (const destination of ['hand', 'graveyard']) {
    const key = zoneKey(controller, destination === 'hand' ? 'Hand' : 'Graveyard');
    next[key] = [...(next[key] || []), ...(assignments[destination] || [])];
    for (const card of request.privateSelection?[]:assignments[destination] || []) next.logHistory.push(`${label} puts ${destination === 'hand' && !request.reveal ? 'a card' : `"${card.name}"`} into their ${destination}.`);
  }
  for (const card of assignments.exile || []) {
    // EDHREC cluster 543 — a search of the searcher's own library names no other owner.
    const key = zoneKey(request.grantPermission ? request.libraryOwner || controller : ownerOf(card, request.libraryOwner || controller), 'Exile');
    // EDHREC cluster 315 — face down and playable by its searcher (Praetor's
    // Grasp): hidden as hideaway hides, and never named in the log.
    // EDHREC cluster 532 — or face down for its taker alone, by the stamp
    // itself (Thief of Sanity: `grantPermission.faceDown`).
    // EDHREC cluster 561 — face-up exile searches (Neverending Torment) carry `faceDownExile: false`.
    const exileFaceDown = request.faceDownExile || (!Object.hasOwn(request, 'faceDownExile') && !!request.hideawayOf);
    next[key] = [...(next[key] || []), request.grantPermission
      ? {...(request.faceDownExile ? hiddenAwayCard(card, request.hideawayOf || null, controller) : card), ...(request.grantPermission.faceDown ? {faceDown: true} : {}), castPermission: request.grantPermission}
      : exileFaceDown ? hiddenAwayCard(card, request.hideawayOf || null, controller) : card];
    if (request.faceDownExile) next.logHistory.push(`${label} exiles a card face down${request.sourceCardName ? ` ("${request.sourceCardName}")` : ''}.`);
    else if (!request.grantPermission && !exileFaceDown) next.logHistory.push(`${label} exiles "${card.name}"${request.sourceCardName ? ` ("${request.sourceCardName}")` : ''}.`);
  }
  const revealed = assignments.reveal || [];
  if (revealed.length === 2) {
    const [low, high] = [...revealed].sort((a, b) => (a.cmc || 0) - (b.cmc || 0));
    const hand = zoneKey(controller, 'Hand'), grave = zoneKey(controller, 'Graveyard');
    next[hand] = [...(next[hand] || []), low];next[grave] = [...(next[grave] || []), high];
  }
  if (restToGraveyard) {
    next.logHistory = [...next.logHistory, `${label} exiles ${(assignments.exile || []).length ? 'one of them face down' : 'none of them'}; the rest go into ${labelFor(request.libraryOwner)}'s graveyard.`];
    next = applyMutations(next, remaining.map(card => ({type: 'MOVE_CARD', cardId: card.instanceId, to: 'graveyard'})), controller, {...ctx, deferStateBasedActions: true});
  } else next.logHistory = [...next.logHistory, request.mode === 'lookPick'
    ? `${labelFor(request.libraryOwner)} puts ${Object.values(assignments).flat().length} card(s) into the chosen zone and ${remaining.length} card(s) on the bottom of their library in ${request.bottomOrder==='chosen'?'the chosen':'a random'} order.`
    : request.declined ? `${label} declines to search their library.` : `${labelFor(request.libraryOwner)} shuffles their library.`];
  // EDHREC cluster 112 — an after-search atom that rides an OPTIONAL search
  // and lands only if the searcher searched (Tempt with Discovery's extra
  // land for the caster): a decline drops it, a search that found nothing
  // keeps it.
  const afterSearch = (request.afterSearchEffects || []).filter(e => !(e?.onlyIfSearched && request.declined));
  const finished = finishSearchSpell(next, request.card, request.spellController || controller, afterSearch,
    {...ctx,...(entrants.length === 1 ? {foundId:entrants[0].instanceId} : {}),...(request.exileOnResolve !== undefined ? {exileOnResolve:request.exileOnResolve} : {}),
      ...(request.rebound !== undefined ? {rebound:request.rebound} : {}),
      ...(request.targetCardId !== undefined ? {targetCardId:request.targetCardId} : {}),
      ...(request.targetEnteredAt !== undefined ? {targetEnteredAt:request.targetEnteredAt} : {}),
      ...(request.deferSpellDisposal ? {deferSpellDisposal:true} : {})});
  return !hasOpenRequest(finished) && finished.pendingSplice && !finished.pendingSplice.request
    ? advanceSpliceIfIdle(finished, ctx)
    : finished;
};

registerEntryTransaction('libraryEntry', completeLibraryEntry);

// All tutor finishes share the ordinary spell-disposal path, including copies,
// flashback and effects that shuffle or exile the resolving spell itself.
// The one permanent a search put onto the battlefield is the "it" and the "that
// land" of what is printed after it (Savage Order, Fabled Passage).
export const finishSearchSpell = (state, card, controller, afterSearchEffects = [], {foundId, ...ctx} = {}) => {
  const found = foundId ? findPermanent(state, foundId)?.card : null;
  return applyMutations(state, toMutations({effects:afterSearchEffects},{controller,sourceCard:card,state,...(found?{subject:found}:{})}),
    controller, {...ctx,resolvingCard:card});
};
