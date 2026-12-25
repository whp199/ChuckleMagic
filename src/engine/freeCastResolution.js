// EDHREC cluster 531 — the free casts off a search (the shapes are read in
// engine/freeCastShape.js). Each one finds its card as the trigger resolves
// and hands it to the resolution-cast window (`pendingResolutionCast`,
// engine/resolutionCast.js): the spell is cast right then, whatever its type,
// with X as 0, its targets chosen and its additional costs paid, and it waits
// on the stack above everything (CR 608.2g). The human answers the window
// through the cast modal and an engine seat through resolveAutomaticCastChoice
// (resolution.js runs it on the state returned here).
//
// A card the window offers waits in exile while the window is open, as
// cascade's does: stamped with a permission that lasts for this resolution
// only, face down and seen by its looker alone when it was only looked at.
// One that was never exiled by the effect (revealed on top of a library,
// looked at in a hand) is cast from where it was found, not from exile.
// finishResolutionCast files what was not cast: the bottom of a library in a
// random order (never logged), back on top of it (Powerbalance), back in its
// owner's hand (Silent-Blade Oni), or left in exile (Mind's Dilation, The Key
// to the Vault).
import { zoneKey, labelFor, seatIsHuman, isSeatId, isEliminated, findPermanent } from './seats';
import { spellManaValue } from './delayedMana';
import { finishResolutionCast } from './resolutionCast';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { creatureTypeNames } from './creatureTypeEffects';
import { commandersInZone } from './commandZone';
import { cardColors } from './colors';
import { shuffle } from '../services/gameEngine';
import { findCastShape } from './freeCastShape';

const nameOf = item => item.card.originalCard?.name || item.card.name;
const isLand = c => /\bland\b/i.test(c?.typeLine || '');
const manaValue = c => spellManaValue({ ...c, xValue: 0 });
const biggestFirst = (a, b) => manaValue(b) - manaValue(a);
const quoted = cards => cards.map(c => `"${c.name}"`).join(', ');
const toBottom = n => `${n} card${n === 1 ? ' goes' : 's go'} to the bottom in a random order`;
/** The spell that triggered the ability, its {X} counted (CR 202.3e), as it was cast. */
const spellManaValueOf = item => { const spell = item.triggerContext?.subject; return spell ? spellManaValue({ ...spell, xValue: spell.xValue ?? 0 }) : null; };
/** The player the combat damage was dealt to, while still in the game. */
const damagedSeat = (state, item) => { const seat = item.triggerContext?.payload?.defender; return isSeatId(seat) && !isEliminated(state, seat) ? seat : null; };
// `castFrom`: where a card the window only holds in exile was found (its cast
// is from there, resolutionCastPermission.js stagedCastFrom).
const stamp = (item, castFrom = null) => ({ by: item.controller, free: true, resolutionOnly: item.instanceId, sourceName: nameOf(item), ...(castFrom ? { castFrom } : {}) });
/** Face down, seen by its looker only (the hideaway marks, as Aetherworks Marvel's cards wait). */
const hidden = (item, card) => ({ ...card, faceDown: true, hideawayOf: (item.card.originalCard || item.card).instanceId, hiddenBy: item.controller });

/** The trigger leaves the stack with one line and nothing cast (the state-based check is due now, even at the end of Malcolm's deferred batch). */
const leave = (state, item, line, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
  logHistory: [...state.logHistory, line] }, [], item.controller, { ...ctx, resolvingCard: item.card, deferStateBasedActions: false });

/** The window over `cardIds` (offered in that order); with none, it closes at once and files the rest. */
const open = (state, item, request, ctx) => {
  const next = { ...state, pendingResolutionCast: { controller: item.controller, sourceItemId: item.instanceId, sourceCardName: nameOf(item), exiledIds: [], ...request } };
  return request.cardIds.length ? next : finishResolutionCast(next, null, ctx);
};

// ---------------------------------------------------------------------------
// Malcolm, Alluring Scoundrel — the counter and the draw, then the discard,
// then the discarded card cast from the graveyard with four chorus counters.

export const DISCARD_KEY = 'findCastDiscard';

// Malcolm as it is now, or as it last existed (CR 608.2h).
const countersOn = (state, item, type) => {
  const source = item.card.originalCard, live = findPermanent(state, source?.instanceId)?.card;
  const seen = live && (live.enteredAt ?? null) === (source.enteredAt ?? null) ? live : item.triggerContext?.sourceLastKnown || source;
  return Number(seen?.counters?.[type]) || 0;
};

const discardRequest = (state, item) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: nameOf(item),
  cards: state[zoneKey(item.controller, 'Hand')] || [], min: 1, max: 1, prompt: `"${nameOf(item)}": discard a card.`,
  resumeKey: DISCARD_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId }
});

const castDiscarded = (state, item, atom, cardId, ctx) => {
  const side = item.controller, name = nameOf(item);
  const discarded = applyMutations(state, [{ type: 'DISCARD', controller: side, amount: 1, cardIds: [cardId] }], side,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  const count = countersOn(discarded, item, atom.counterType);
  if (count < atom.min) return leave(discarded, item, `"${name}": ${count} ${atom.counterType} counter${count === 1 ? '' : 's'} — the discarded card is not cast.`, ctx);
  // The card where its discard put it: only from a graveyard is it cast.
  const card = (discarded[zoneKey(side, 'Graveyard')] || []).find(c => c.instanceId === cardId) ||
    Object.keys(discarded).filter(k => /Graveyard$/.test(k)).flatMap(k => discarded[k] || []).find(c => c.instanceId === cardId);
  if (!card || isLand(card)) return leave(discarded, item, `"${name}": ${card ? `"${card.name}" is a land card and` : 'the discarded card is in no graveyard and'} can't be cast.`, ctx);
  return open(discarded, item, { sourceZone: 'Graveyard', cardIds: [cardId], cleanup: 'stay',
    findCast: { cast: `"${name}": ${labelFor(side)} casts "${card.name}" from their graveyard.`, pass: `"${name}": ${labelFor(side)} does not cast "${card.name}".` } }, ctx);
};

/** After the counter and the draw (the FIND_CAST_DISCARD mutation): which card goes. */
export const continueDiscardCast = (state, itemId, ctx = {}) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId), atom = item && findCastShape(item.card?.ability);
  if (!atom) return state;
  const side = item.controller, hand = state[zoneKey(side, 'Hand')] || [];
  if (!hand.length) return leave(state, item, `"${nameOf(item)}": ${labelFor(side)} has no card to discard.`, ctx);
  if (seatIsHuman(state, side) && hand.length > 1) return { ...state, pendingResolutionChoice: discardRequest(state, item) };
  // An engine seat with the counters discards the card it will cast — its
  // spell of the greatest mana value; otherwise the card it values least.
  const count = countersOn(state, item, atom.counterType);
  const spells = count >= atom.min ? hand.filter(c => !isLand(c)).sort(biggestFirst) : [];
  if (spells.length || hand.length === 1) return castDiscarded(state, item, atom, (spells[0] || hand[0]).instanceId, ctx);
  const shed = applyMutations(state, [{ type: 'DISCARD', controller: side, amount: 1 }], side,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  return leave(shed, item, count >= atom.min ? `"${nameOf(item)}": ${labelFor(side)} discards no spell to cast.`
    : `"${nameOf(item)}": ${count} ${atom.counterType} counter${count === 1 ? '' : 's'} — the discarded card is not cast.`, ctx);
};

registerResumer(DISCARD_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), atom = item && findCastShape(item.card?.ability);
    const cardId = answers.at(-1)?.answer?.[0];
    if (!atom) return state;
    if (!(state[zoneKey(item.controller, 'Hand')] || []).some(c => c.instanceId === cardId)) return { ...state, pendingResolutionChoice: discardRequest(state, item) };
    return castDiscarded(state, item, atom, cardId, ctx);
  }
}));

const discardThenCast = (state, item, atom, ctx) => {
  const side = item.controller, source = item.card.originalCard || item.card;
  const live = findPermanent(state, source.instanceId)?.card;
  return applyMutations(state, [
    // "put a chorus counter on it": on the object that triggered (CR 400.7).
    ...(live && (live.enteredAt ?? null) === (source.enteredAt ?? null) ? [{ type: 'ADD_COUNTER', cardId: live.instanceId, counterType: atom.counterType, amount: 1 }] : []),
    { type: 'DRAW_CARDS', controller: side, amount: 1 },
    // A draw that parks (a replacement's question) resumes the batch here.
    { type: 'FIND_CAST_DISCARD', itemId: item.instanceId }
  ], side, { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
};

// ---------------------------------------------------------------------------
// Sunbird's Invocation — the top X cards revealed, X the mana value of the
// spell cast; one spell of mana value X or less among them, the rest to the
// bottom in a random order.

const revealTopX = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), x = spellManaValueOf(item) ?? 0;
  const key = zoneKey(side, 'Library'), library = state[key] || [], taken = library.slice(0, Math.max(0, x));
  if (!taken.length) return leave(state, item, `[Reveal] "${name}": ${labelFor(side)} reveals no cards — ${library.length ? "that spell's mana value is 0" : 'the library is empty'}.`, ctx);
  const candidates = taken.filter(c => !isLand(c) && manaValue(c) <= x).sort(biggestFirst), ids = new Set(candidates.map(c => c.instanceId));
  const exile = zoneKey(side, 'Exile');
  return open({ ...state, [key]: library.slice(taken.length),
    [exile]: [...(state[exile] || []), ...taken.map(c => ids.has(c.instanceId) ? { ...c, castPermission: stamp(item, 'library') } : c)],
    logHistory: [...state.logHistory, `[Reveal] "${name}": ${labelFor(side)} reveals ${quoted(taken)} from the top of their library.`] },
  item, { libraryOwner: side, cardIds: candidates.map(c => c.instanceId), exiledIds: taken.map(c => c.instanceId), maxManaValueExclusive: x + 1,
    findCast: { cast: `"${name}": ${labelFor(side)} casts one of the revealed cards; ${toBottom(taken.length - 1)}.`,
      pass: `"${name}": ${labelFor(side)} casts none of them; ${toBottom(taken.length)}.` } }, ctx);
};

// ---------------------------------------------------------------------------
// The Key to the Vault — as many cards looked at as the combat damage dealt;
// a nonland card among them may be exiled, the rest go to the bottom in a
// random order, and the exiled card may be cast. The human is shown the cards
// and picks the one to exile, then answers the window over it (uncast, it
// stays exiled). An engine seat exiles the card it casts — the nonland card of
// the greatest mana value it can cast — or none.

export const EXILE_KEY = 'findCastExile';

const lookDamage = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), n = Math.max(0, Math.floor(Number(item.triggerContext?.payload?.damage) || 0));
  const key = zoneKey(side, 'Library'), library = state[key] || [], taken = library.slice(0, n);
  if (!taken.length) return leave(state, item, `[Look] "${name}": ${labelFor(side)} has no cards to look at.`, ctx);
  const looked = { ...state, logHistory: [...state.logHistory, `[Look] "${name}": ${labelFor(side)} looks at the top ${taken.length} card${taken.length === 1 ? '' : 's'} of their library.`] };
  if (seatIsHuman(state, side)) return { ...looked, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', controller: side, who: side, audience: side, sourceCardName: name,
    cards: taken, selectableIds: taken.filter(c => !isLand(c)).map(c => c.instanceId), min: 0, max: 1,
    prompt: `The top ${taken.length} card${taken.length === 1 ? '' : 's'} of your library. You may exile a nonland card from among them, then cast it without paying its mana cost; the rest go to the bottom in a random order.`,
    resumeKey: EXILE_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, lookedIds: taken.map(c => c.instanceId) } } };
  const candidates = taken.filter(c => !isLand(c)).sort(biggestFirst), ids = new Set(candidates.map(c => c.instanceId)), exile = zoneKey(side, 'Exile');
  return open({ ...looked, [key]: library.slice(taken.length),
    [exile]: [...(state[exile] || []), ...taken.map(c => ids.has(c.instanceId) ? { ...hidden(item, c), castPermission: stamp(item) } : hidden(item, c))] },
  item, { libraryOwner: side, lookCast: true, cardIds: candidates.map(c => c.instanceId), exiledIds: taken.map(c => c.instanceId),
    findCast: { cast: `"${name}": ${labelFor(side)} exiles a card and casts it; ${toBottom(taken.length - 1)}.`,
      pass: `"${name}": ${labelFor(side)} exiles no card; ${toBottom(taken.length)}.` } }, ctx);
};

registerResumer(EXILE_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const side = item.controller, name = nameOf(item), key = zoneKey(side, 'Library'), library = state[key] || [];
    const lookedIds = request.payload.lookedIds || [], taken = library.slice(0, lookedIds.length);
    if (!taken.every((c, i) => c.instanceId === lookedIds[i])) return leave(state, item, `"${name}": the cards looked at are gone — nothing is exiled.`, ctx);
    const chosen = taken.find(c => c.instanceId === answers.at(-1)?.answer?.[0] && !isLand(c)) || null;
    const rest = shuffle(taken.filter(c => c !== chosen));
    const filed = { ...state, [key]: [...library.slice(taken.length), ...rest] };
    if (!chosen) return leave(filed, item, `"${name}": ${labelFor(side)} exiles no card; ${toBottom(rest.length)}.`, ctx);
    const exile = zoneKey(side, 'Exile');
    return open({ ...filed, [exile]: [...(state[exile] || []), { ...chosen, castPermission: stamp(item) }],
      logHistory: [...state.logHistory, `"${name}": ${labelFor(side)} exiles "${chosen.name}"; ${toBottom(rest.length)}.`] },
    item, { cardIds: [chosen.instanceId], exiledIds: [chosen.instanceId], cleanup: 'remainExiled',
      findCast: { cast: `"${name}": ${labelFor(side)} casts "${chosen.name}".`, pass: `"${name}": ${labelFor(side)} does not cast "${chosen.name}"; it stays exiled.` } }, ctx);
  }
}));

// ---------------------------------------------------------------------------
// Descendants' Path and Powerbalance — the top card revealed. Descendants'
// Path casts a creature card that shares a creature type with a creature its
// controller controls, and any card not cast goes to the bottom. Powerbalance
// may reveal (the human is asked; an engine seat always does) and casts the
// card when its mana value is that of the opponent's spell; not cast, it
// stays on top.

export const REVEAL_KEY = 'findCastReveal';

const sharesCreatureType = (state, side, card) => {
  if (!/\bcreature\b/i.test(card.typeLine || '')) return false;
  const statics = computeStatics(state), mine = creatureTypeNames(card, statics);
  return (state[zoneKey(side, 'Battlefield')] || []).some(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
    creatureTypeNames(c, statics).some(type => mine.includes(type)));
};

const revealTop = (state, item, atom, ctx, answered = false) => {
  const side = item.controller, name = nameOf(item), key = zoneKey(side, 'Library'), library = state[key] || [], top = library[0];
  if (!top) return leave(state, item, `"${name}": ${labelFor(side)} has no card to reveal — the library is empty.`, ctx);
  if (atom.optional && !answered && seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'options', controller: side, who: side, audience: side, sourceCardName: name, choiceLabel: 'choice',
    choiceNote: 'You may reveal the top card of your library.', labels: ['Reveal the top card of your library', 'Decline'],
    min: 1, max: 1, resumeKey: REVEAL_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } };
  const revealed = `[Reveal] "${name}": ${labelFor(side)} reveals "${top.name}" from the top of their library`;
  const home = atom.rest === 'bottom' ? 'goes to the bottom of their library' : 'stays on top';
  const theirs = spellManaValueOf(item), mine = manaValue(top);
  const refusal = isLand(top) ? 'a land card is never cast'
    : atom.filter === 'sharedCreatureType' ? (sharesCreatureType(state, side, top) ? null : `it is not a creature card that shares a creature type with a creature ${labelFor(side)} controls`)
    : theirs === mine ? null : `its mana value is ${mine}, the spell's is ${theirs ?? 'unknown'}`;
  if (refusal) return leave({ ...state, [key]: atom.rest === 'bottom' ? [...library.slice(1), top] : library }, item, `${revealed} — ${refusal}; it ${home}.`, ctx);
  const exile = zoneKey(side, 'Exile');
  return open({ ...state, [key]: library.slice(1), [exile]: [...(state[exile] || []), { ...top, castPermission: stamp(item, 'library') }], logHistory: [...state.logHistory, `${revealed}.`] },
    item, { libraryOwner: side, cardIds: [top.instanceId], exiledIds: [top.instanceId], ...(atom.rest === 'top' ? { backTo: { zone: 'top', seat: side } } : {}),
      findCast: { cast: `"${name}": ${labelFor(side)} casts "${top.name}".`, pass: `"${name}": ${labelFor(side)} does not cast "${top.name}"; it ${home}.` } }, ctx);
};

registerResumer(REVEAL_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId), atom = item && findCastShape(item.card?.ability);
    if (!atom) return state;
    return answers.at(-1)?.answer === 0 ? revealTop(state, item, atom, ctx, true)
      : leave(state, item, `[May] "${nameOf(item)}": ${labelFor(item.controller)} declines to reveal.`, ctx);
  }
}));

// ---------------------------------------------------------------------------
// Mind's Dilation — the caster exiles the top card of their library; a
// nonland card may be cast, and stays exiled when it is not.

const exileTop = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), owner = item.triggerContext?.subjectController;
  if (!isSeatId(owner) || isEliminated(state, owner)) return leave(state, item, `"${name}": that player has left the game — nothing is exiled.`, ctx);
  const key = zoneKey(owner, 'Library'), library = state[key] || [], top = library[0];
  if (!top) return leave(state, item, `"${name}": ${labelFor(owner)} exiles nothing — the library is empty.`, ctx);
  const castable = !isLand(top), exile = zoneKey(owner, 'Exile');
  return open({ ...state, [key]: library.slice(1), [exile]: [...(state[exile] || []), castable ? { ...top, castPermission: stamp(item) } : top],
    logHistory: [...state.logHistory, `"${name}": ${labelFor(owner)} exiles "${top.name}" from the top of their library.`] },
  item, { cardIds: castable ? [top.instanceId] : [], exiledIds: [top.instanceId], cleanup: 'remainExiled',
    findCast: { cast: `"${name}": ${labelFor(side)} casts "${top.name}".`,
      pass: castable ? `"${name}": ${labelFor(side)} does not cast "${top.name}"; it stays exiled.` : `"${name}": "${top.name}" is a land card and stays exiled.` } }, ctx);
};

// ---------------------------------------------------------------------------
// Jodah, the Unifier and Gríma, Saruman's Footman — cards exiled from the top
// of a library until one of a kind appears: a legendary nonland card of
// lesser mana value than the spell cast, from its controller's library; an
// instant or sorcery card, from the damaged player's. That card may be cast;
// every other card exiled goes to the bottom of that library in a random order.

const exileUntil = (state, item, atom, ctx) => {
  const side = item.controller, name = nameOf(item), owner = atom.owner || (atom.whose === 'damaged' ? damagedSeat(state, item) : side);
  if (!owner) return leave(state, item, `"${name}": the damaged player has left the game — nothing is exiled.`, ctx);
  const limit = atom.until === 'legendaryLesser' ? spellManaValueOf(item) ?? 0 : null;
  const wanted = limit === null ? c => /\b(?:instant|sorcery)\b/i.test(c.typeLine || '')
    : c => /\blegendary\b/i.test(c.typeLine || '') && !isLand(c) && manaValue(c) < limit;
  const key = zoneKey(owner, 'Library'), library = state[key] || [], index = library.findIndex(wanted);
  const taken = library.slice(0, index < 0 ? library.length : index + 1), found = index < 0 ? null : taken.at(-1), exile = zoneKey(owner, 'Exile');
  const kind = limit === null ? 'instant or sorcery card' : 'legendary nonland card with lesser mana value';
  return open({ ...state, [key]: library.slice(taken.length),
    [exile]: [...(state[exile] || []), ...taken.map(c => c === found ? { ...c, castPermission: stamp(item) } : c)],
    logHistory: [...state.logHistory, `"${name}": ${labelFor(owner)} exiles ${taken.length ? quoted(taken) : 'no cards'} from the top of their library.`] },
  item, { libraryOwner: owner, cardIds: found ? [found.instanceId] : [], exiledIds: taken.map(c => c.instanceId), ...(limit === null ? {} : { maxManaValueExclusive: limit }),
    findCast: { cast: `"${name}": ${labelFor(side)} casts "${found?.name}"; ${toBottom(taken.length - 1)}.`,
      pass: `"${name}": ${found ? `${labelFor(side)} does not cast "${found.name}"` : `no ${kind} was exiled`}; ${toBottom(taken.length)}.` } }, ctx);
};

// ---------------------------------------------------------------------------
// Silent-Blade Oni — the damaged player's hand, looked at by the Oni's
// controller alone: the human is shown it (a view-only card choice, never a
// log line), then answers the window over its spells; an engine seat goes
// straight to the window. The spells wait face down beside the hand while the
// window is open, and every one not cast is back in it, in its place.

export const HAND_KEY = 'findCastHand';

const lookHand = (state, item, ctx, shown = false) => {
  const side = item.controller, name = nameOf(item), seat = damagedSeat(state, item);
  if (!seat) return leave(state, item, `"${name}": the damaged player has left the game — no hand is looked at.`, ctx);
  const key = zoneKey(seat, 'Hand'), hand = state[key] || [];
  const line = `[Look] "${name}": ${labelFor(side)} looks at ${labelFor(seat)}'s hand`;
  if (!hand.length) return leave(state, item, `${line} — it is empty.`, ctx);
  if (!shown && seatIsHuman(state, side)) return { ...state, logHistory: [...state.logHistory, `${line}.`], pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', controller: side, who: side, audience: side, sourceCardName: name, cards: hand, min: 0, max: 0,
    prompt: `${labelFor(seat)}'s hand. You may cast a spell from among these cards without paying its mana cost.`,
    resumeKey: HAND_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } };
  const spells = hand.filter(c => !isLand(c)).sort(biggestFirst), ids = new Set(spells.map(c => c.instanceId)), exile = zoneKey(seat, 'Exile');
  return open({ ...state, [key]: hand.filter(c => !ids.has(c.instanceId)),
    [exile]: [...(state[exile] || []), ...spells.map(c => ({ ...hidden(item, c), castPermission: stamp(item, 'opponentHand') }))],
    ...(shown ? {} : { logHistory: [...state.logHistory, `${line}.`] }) },
  item, { cardIds: spells.map(c => c.instanceId), exiledIds: spells.map(c => c.instanceId), cleanup: 'remainExiled',
    backTo: { zone: 'hand', seat, order: hand.map(c => c.instanceId) },
    findCast: { cast: `"${name}": ${labelFor(side)} casts a spell from ${labelFor(seat)}'s hand.`, pass: `"${name}": ${labelFor(side)} casts no spell from ${labelFor(seat)}'s hand.` } }, ctx);
};

registerResumer(HAND_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    return item ? lookHand(state, item, ctx, true) : state;
  }
}));

// ---------------------------------------------------------------------------
// Geode Golem — its controller's commander, cast from the command zone. The
// mana cost is waived and the commander tax, an additional cost, is still
// paid (CR 903.8): the cast paths charge it, and the cast counts toward it.

const castCommander = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item);
  const waiting = commandersInZone(state[zoneKey(side, 'CommandZone')]).map(entry => entry.commander).filter(c => !isLand(c));
  if (!waiting.length) return leave(state, item, `"${name}": ${labelFor(side)} has no commander in the command zone.`, ctx);
  return open(state, item, { sourceZone: 'Command', cardIds: waiting.map(c => c.instanceId), cleanup: 'stay',
    findCast: { cast: `"${name}": ${labelFor(side)} casts their commander from the command zone.`, pass: `"${name}": ${labelFor(side)} does not cast their commander.` } }, ctx);
};

// ---------------------------------------------------------------------------
// EDHREC cluster 540 — Sunforger: its controller's library is searched for a
// red or white instant card with mana value 4 or less, that card is cast, and
// the library is shuffled. The cards the search can find wait face down, seen
// by the searcher alone, while the window is open (the biggest offered first);
// every one not cast is back in the library before the shuffle, and a search
// that finds nothing still shuffles. Which cards waited is never logged.

const searchCast = (state, item, atom, ctx) => {
  const side = item.controller, name = nameOf(item), key = zoneKey(side, 'Library'), library = state[key] || [];
  const wanted = c => atom.types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(c.typeLine || '')) && manaValue(c) <= atom.maxManaValue &&
    atom.colors.some(color => cardColors(c).has(color));
  const found = library.filter(wanted).sort(biggestFirst), ids = new Set(found.map(c => c.instanceId)), exile = zoneKey(side, 'Exile');
  const searched = `[Search] "${name}": ${labelFor(side)} searches their library`;
  if (!found.length) return leave({ ...state, [key]: shuffle(library) }, item, `${searched}, casts no card and shuffles.`, ctx);
  return open({ ...state, [key]: library.filter(c => !ids.has(c.instanceId)),
    [exile]: [...(state[exile] || []), ...found.map(c => ({ ...hidden(item, c), castPermission: stamp(item, 'library') }))] },
  item, { cardIds: found.map(c => c.instanceId), exiledIds: found.map(c => c.instanceId), cleanup: 'remainExiled',
    backTo: { zone: 'top', seat: side }, shuffleBack: true,
    findCast: { cast: `${searched}, casts a card from it and shuffles.`, pass: `${searched}, casts no card and shuffles.` } }, ctx);
};

// ---------------------------------------------------------------------------

/** The rung: run the search and open the window (or leave the stack with nothing found). */
export const resolveFindCast = (state, item, atom, ctx = {}) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  if (atom.find === 'discarded') return discardThenCast(state, item, atom, ctx);
  if (atom.find === 'revealTopX') return revealTopX(state, item, ctx);
  if (atom.find === 'lookDamage') return lookDamage(state, item, ctx);
  if (atom.find === 'revealTop') return revealTop(state, item, atom, ctx);
  if (atom.find === 'exileTop') return exileTop(state, item, ctx);
  if (atom.find === 'exileUntil') return exileUntil(state, item, atom, ctx);
  if (atom.find === 'lookHand') return lookHand(state, item, ctx);
  if (atom.find === 'commander') return castCommander(state, item, ctx);
  if (atom.find === 'search') return searchCast(state, item, atom, ctx);
  return state;
};
