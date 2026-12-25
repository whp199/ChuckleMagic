// EDHREC cluster 127 — instead of the graveyard (CR 614).
//
// Three kinds of replacement, read off the printed lines
// (graveyardReplacementShape.js):
//  · a card's own "If ~ would be put into a graveyard from anywhere, reveal ~
//    and shuffle it into its owner's library instead" (Blightsteel Colossus,
//    Darksteel Colossus, Nexus of Fate);
//  · a permanent's "… would be put into a graveyard from anywhere, exile it
//    instead" (Rest in Peace, Leyline of the Void, Dauthi Voidwalker with its
//    void counter, Valgavoth, Terror Eater);
//  · a permanent's "If a creature an opponent controls would die, exile it
//    instead" (Liesa, Forgotten Archangel; Gisa, Glorious Resurrector; The
//    Darkness Crystal, which gains 2 life for it).
//
// Where they apply. A DEATH asks deathDestination (deathDestination.js),
// which answers 'Exile' from `deathReplacementOf`, so the creature never dies
// and no dies trigger sees it; the death sites stamp the card they exile with
// `deathExileCard` (the void counter, the exiled-with link, the life to
// gain). Every other road to a graveyard — a spell resolving or countered, a
// discard, a mill, an Entomb, a death some site did not route — is settled
// after the fact by `applyGraveyardReplacements`, the first thing
// observeGraveyardArrivals does, before any graveyard observer looks: the
// card leaves the graveyard for exile or its owner's library and nothing sees
// it arrive. A Colossus's own shuffle is settled there even from a death, so a
// dies trigger can still see a sacrificed Colossus go.
//
// And the self-arrival triggers — "When Kozilek is put into a graveyard from
// anywhere, its owner shuffles their graveyard into their library", "When
// Vigor is put into a graveyard from anywhere, shuffle it into its owner's
// library" — are put on the stack by observeGraveyardArrivals
// (`selfArrivalItem`) and resolved by `resolveSelfArrival`.

import { seatsOf, zoneKey, findPermanent, labelFor, liveSeats } from './seats';
import { shuffle } from '../services/gameEngine';
import { selfShuffleLine, selfExileLine, selfArrivalAbilityOf } from './graveyardReplacementShape';
import { linesOf, sourcesAround, exileSourceFor, exileReplacement, deathReplacementOf, replacementStamp } from './graveyardReplacementCore';

export { deathReplacementOf, replacementStamp, deathExileCard } from './graveyardReplacementCore';

// Who controlled a card as it moved: a permanent's seat, a spell's caster;
// a card in a hand, a library or a graveyard is controlled by nobody.
const controllerBefore = (before, id) => findPermanent(before, id)?.seat ||
  (before?.stack || []).find(item => item?.card?.instanceId === id || item?.instanceId === id)?.controller || null;

/**
 * The replacement a card arriving in `owner`'s graveyard should have met,
 * or null: its own shuffle first (its owner's choice, CR 616.1, and the one
 * every player makes), then an exile source, then a death replacement a site
 * did not apply.
 */
export const graveyardReplacementOf = (before, after, card, owner, sources = sourcesAround(before, after)) => {
  if (linesOf(card).some(line => selfShuffleLine(line, card))) return { zone: 'Library', source: card };
  // EDHREC cluster 222 — the object as it was (a disturb back face on the
  // battlefield or the stack) exiles itself; the card that arrived is its
  // front face again, so its own lines no longer say so.
  const prior = before && (findPermanent(before, card.instanceId)?.card ||
    (before.stack || []).find(item => item?.card?.instanceId === card.instanceId && !item.card.isCopy)?.card);
  if ([card, prior].filter(Boolean).some(c => linesOf(c).some(line => selfExileLine(line, c))))
    return { zone: 'Exile', source: prior || card, seat: owner, gain: 0, counter: null, link: false };
  if (!sources.length) return null;
  const was = before ? findPermanent(before, card.instanceId) : null;
  if (was) {
    const dies = deathReplacementOf(before, was.card, was.seat, sources);
    if (dies) return dies;
  }
  const exile = exileSourceFor(sources, before || after, card, owner, controllerBefore(before, card.instanceId));
  return exile ? exileReplacement(exile) : null;
};

const GRAVEYARD_ONLY_FIELDS = ['graveyardFromBattlefieldTurn', 'graveyardArrivalId'];

// The mutation applier, handed over by mutations.js as it loads: this module is
// imported under it (graveyardArrivals.js), so importing it back would put a
// cycle in every module graph that starts here.
let applier = null;
export const setGraveyardReplacementApplier = (fn) => { applier = fn; };
const apply = (state, mutations, controller, ctx) => (applier ? applier(state, mutations, controller, ctx) : state);

/**
 * Settle every replacement on the cards that reached a graveyard between
 * `before` and `state`, and pay the life a replacement gave. Idempotent: a
 * settled card is no longer in the graveyard, a paid gain is unstamped.
 */
export const applyGraveyardReplacements = (before, state, ctx = {}) => {
  if (!before || !state) return state;
  let next = state;
  const logs = [];
  let sources = null;
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Graveyard');
    if (before[key] === next[key]) continue;
    const prev = new Set((before[key] || []).map(c => c.instanceId));
    const arrivals = (next[key] || []).filter(c => !prev.has(c.instanceId) && !c.isAbility && !c.isTrigger && !c.isCopy);
    for (const card of arrivals) {
      sources = sources || sourcesAround(before, state);
      const r = graveyardReplacementOf(before, state, card, side, sources);
      if (!r) continue;
      const bare = { ...card };
      GRAVEYARD_ONLY_FIELDS.forEach(field => delete bare[field]);
      next = { ...next, [key]: (next[key] || []).filter(c => c.instanceId !== card.instanceId) };
      if (r.zone === 'Library') {
        const lib = zoneKey(side, 'Library');
        next = { ...next, [lib]: shuffle([...(next[lib] || []), bare]) };
        logs.push(`[Replacement] ${labelFor(side)} reveals "${card.name}" and shuffles it into their library instead of putting it into a graveyard.`);
      } else {
        const ex = zoneKey(side, 'Exile');
        next = { ...next, [ex]: [...(next[ex] || []), replacementStamp(bare, r)] };
        logs.push(`[Replacement] "${card.name}" is exiled instead of being put into ${labelFor(side)}'s graveyard ("${r.source.name}")${r.counter ? `, with a ${r.counter} counter on it` : ''}.`);
      }
    }
  }
  const gains = [], tokens = [];
  for (const side of seatsOf(next)) {
    const ex = zoneKey(side, 'Exile');
    if (!(next[ex] || []).some(c => c.replacementGain || c.replacementToken)) continue;
    next = { ...next, [ex]: next[ex].map(c => {
      if (!c.replacementGain && !c.replacementToken) return c;
      if (c.replacementGain) gains.push(c.replacementGain);
      if (c.replacementToken) tokens.push(c.replacementToken);
      const bare = { ...c };
      delete bare.replacementGain;
      delete bare.replacementToken;
      return bare;
    }) };
  }
  // EDHREC cluster 472 — and the tokens owed for exiled tokens, which never reached exile.
  if ((next.pendingReplacementTokens || []).length) { tokens.push(...next.pendingReplacementTokens); next = { ...next }; delete next.pendingReplacementTokens; }
  if (logs.length) next = { ...next, logHistory: [...(next.logHistory || []), ...logs] };
  for (const gain of gains) {
    next = apply({ ...next, logHistory: [...(next.logHistory || []), `[Replacement] "${gain.sourceName}": ${labelFor(gain.seat)} gains ${gain.amount} life.`] },
      [{ type: 'CHANGE_LIFE', target: gain.seat, amount: gain.amount }], gain.seat, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  }
  // EDHREC cluster 472 — one token per card exiled this way, its replacement's controller's.
  for (const { seat, token: k, sourceName } of tokens) {
    if (!liveSeats(next).includes(seat)) continue;
    next = apply({ ...next, logHistory: [...(next.logHistory || []), `[Replacement] "${sourceName}": ${labelFor(seat)} creates a ${k.power}/${k.toughness} ${k.color} ${k.subtype} token.`] },
      [{ type: 'CREATE_TOKEN', controller: seat, name: `${k.subtype} Token`, typeLine: `Token Creature — ${k.subtype}`, power: k.power, toughness: k.toughness,
        color: k.color, amount: 1, rulesText: `${k.power}/${k.toughness} ${k.color} ${k.subtype} creature token.`, custom: true }], seat, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
  }
  return next;
};

/** The self-arrival trigger a card that reached a graveyard owes, or null. */
export const selfArrivalAbility = (card) => {
  for (const line of linesOf(card)) {
    const fields = selfArrivalAbilityOf(line, card);
    if (fields) return { ...fields, raw: line, effectText: line };
  }
  return null;
};

/** Its stack item, controlled by the card's owner (the card sits in their graveyard). */
export const selfArrivalItem = (card, owner, ability, makeId) => ({
  instanceId: makeId('stack'), controller: owner, isTrigger: true,
  card: { instanceId: makeId('trigger'), name: `${card.name} Graveyard Trigger`, typeLine: 'Triggered Ability', isTrigger: true,
    originalCard: card, ability, rulesText: ability.raw },
  triggerContext: { eventType: 'graveyardSelfArrival', subject: card, subjectController: owner }
});

/**
 * "… its owner shuffles their graveyard into their library" — whatever is in
 * it then; "… shuffle it into its owner's library" — only if the card is
 * still in that graveyard (a card that left is a new object, CR 400.7).
 */
export const resolveSelfArrival = (state, item, ctx = {}) => {
  const owner = item.controller;
  const card = item.card.originalCard;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  if (item.card.ability?.selfGraveyardArrival === 'graveyard') {
    return { handled: true, state: apply(popped, [{ type: 'SHUFFLE_ZONES_INTO_LIBRARY', controller: owner, zones: ['graveyard'], sourceName: card.name }], owner, { ...ctx, resolvingCard: null }) };
  }
  const key = zoneKey(owner, 'Graveyard');
  if (!(popped[key] || []).some(c => c.instanceId === card.instanceId)) {
    return { handled: true, state: { ...popped, logHistory: [...(popped.logHistory || []), `[Trigger] "${card.name}" is no longer in ${labelFor(owner)}'s graveyard — nothing is shuffled.`] } };
  }
  return { handled: true, state: apply(popped, [{ type: 'MOVE_CARD', cardId: card.instanceId, to: 'library' }, { type: 'SHUFFLE_LIBRARY', controller: owner }], owner, { ...ctx, resolvingCard: null }) };
};
