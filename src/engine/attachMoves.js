// EDHREC cluster 540 — Auras and Equipment that move: the resolution of each
// attach instruction read in engine/attachMoveShape.js. A human chooses each
// attachment through a resolution choice over the permanents themselves; an
// engine seat puts what it would wear on its best wearer (its commander if
// it has one out, else its creature of the greatest power) and moves nothing
// onto anything else. Every move is the ATTACH_TO_TARGET mutation, which
// refuses an illegal attachment and leaves the permanent where it is.
import { applyMutations, continueEntryInstructions } from './mutations';
import { registerResumer } from './resumers';
import { reflexivePayoffAbility } from './abilities';
import { orderSimultaneousTriggers } from './events';
import { orderNewControllerTriggers } from './triggerOrder';
import { creatureTypeNames } from './creatureTypeEffects';
import { seatIsHuman, labelFor, liveSeats, findPermanent, zoneKey } from './seats';
import { computeStatics } from './statics';
import { reboundsOnResolution } from './rebound';
import { announcedTriggerSpec, zoneTargetLegal } from './zoneTargets';
import { attachMoveShape, attachmentsOf, canAttachPiece, canAttachPieceToPlayer, wearable, equippedPairs, bestWearer, attachPairSpecs, isEquipmentPiece, dugAttachAtom } from './attachMoveShape';

export const ATTACH_MOVE_KEY = 'attachMove';
export const ATTACH_DUG_KEY = 'attachDug';

const nameOf = item => item.card.originalCard?.name || item.card.name;
const quoted = cards => cards.map(c => `"${c.name}"`).join(', ');

// The item leaves the stack as the resolution it is (a spell to its
// graveyard, a flashback spell exiled), with these lines and mutations.
const leave = (state, item, lines, muts, ctx, extra = {}) => applyMutations(
  { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, ...lines] },
  muts, item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.exileScope ? { exileScope: item.exileScope } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}), ...extra });

const request = (item, cards, prompt, payload, { min = 0, max = cards.length } = {}) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: nameOf(item),
  cards, selectableIds: cards.map(c => c.instanceId), min, max, prompt, resumeKey: ATTACH_MOVE_KEY, remainingSeats: [], answers: [],
  payload: { itemId: item.instanceId, ...payload } });

// ---------------------------------------------------------------------------
// Ardenn, Intrepid Archaeologist — any number of the controller's Auras and
// Equipment onto the target permanent or player.

/** The announced target while it is still a legal one: a player, or the same permanent. */
const targetOf = (state, item) => {
  const id = item.targetCardId;
  if (!id || !zoneTargetLegal(state, announcedTriggerSpec(item), item.controller, id)) return null;
  if (liveSeats(state).includes(id)) return { player: id, label: labelFor(id) };
  const found = findPermanent(state, id);
  return found && (found.card.enteredAt ?? null) === (item.targetEnteredAt ?? null) ? { host: found.card, seat: found.seat, label: `"${found.card.name}"` } : null;
};

/** What the controller may move onto the target: each Aura and Equipment it controls that can legally be there and is not there already. */
const movable = (state, item, target) => {
  const side = item.controller, statics = computeStatics(state);
  return attachmentsOf(state, side, statics).filter(p => target.player
    ? p.attachedToPlayer !== target.player && canAttachPieceToPlayer(state, p, side, target.player, statics)
    : p.attachedTo !== target.host.instanceId && canAttachPiece(state, p, side, target.host, statics));
};

const settleAnyToTarget = (state, item, ids, ctx) => {
  const side = item.controller, name = nameOf(item), target = targetOf(state, item);
  const moved = target ? movable(state, item, target).filter(p => ids.includes(p.instanceId)) : [];
  if (!moved.length) return leave(state, item, [`"${name}": ${labelFor(side)} attaches nothing.`], [], ctx);
  return leave(state, item, [`"${name}": ${labelFor(side)} attaches ${quoted(moved)} to ${target.label}.`],
    moved.map(p => ({ type: 'ATTACH_TO_TARGET', attachmentId: p.instanceId, sourceName: name,
      ...(target.player ? { playerId: target.player } : { hostId: target.host.instanceId, anyHost: true }) })), ctx);
};

const anyToTarget = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), target = targetOf(state, item);
  if (!target) return leave(state, item, [`[Fizzle] "${name}" has no legal target.`], [], ctx, { fizzled: true });
  const pieces = movable(state, item, target);
  if (!pieces.length) return leave(state, item, [`"${name}": ${labelFor(side)} has nothing to attach to ${target.label}.`], [], ctx);
  if (seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: request(item, pieces,
    `"${name}": choose any number of your Auras and Equipment to attach to ${target.player ? target.label : target.host.name}.`, { move: 'anyToTarget' }) };
  // An engine seat moves onto its own creature only, and never an Aura that would harm it.
  const mine = !!target.host && target.seat === side && /\bcreature\b/i.test(target.host.typeLine || '');
  return settleAnyToTarget(state, item, mine ? pieces.filter(wearable).map(p => p.instanceId) : [], ctx);
};

// ---------------------------------------------------------------------------
// Akiri, Fearless Voyager — "You may unattach an Equipment from a creature
// you control. If you do, tap that creature and it gains indestructible until
// end of turn." Nothing is targeted: the Equipment is chosen as the ability
// resolves, among those on its controller's creatures. An engine seat that
// activated it unattaches from its best wearer among the equipped.

const settleUnattach = (state, item, ids, ctx) => {
  const side = item.controller, name = nameOf(item);
  const pair = equippedPairs(state, side).find(p => p.equipment.instanceId === ids[0]);
  if (!pair) return leave(state, item, [`[May] "${name}": ${labelFor(side)} unattaches no Equipment.`], [], ctx);
  return leave(state, item, [`"${name}": ${labelFor(side)} unattaches "${pair.equipment.name}" from "${pair.host.name}", which is tapped and gains indestructible until end of turn.`], [
    { type: 'UNATTACH_EQUIPMENT', cardId: pair.equipment.instanceId, enteredAt: pair.equipment.enteredAt ?? null },
    { type: 'TAP_UNTAP_CARD', cardId: pair.host.instanceId, tapped: true },
    { type: 'GRANT_TEMP', cardIds: [pair.host.instanceId], flags: ['indestructible'] }], ctx);
};

const unattachFromCreature = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), pairs = equippedPairs(state, side);
  if (!pairs.length) return leave(state, item, [`"${name}": ${labelFor(side)} has no Equipment on a creature to unattach.`], [], ctx);
  if (seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: request(item, pairs.map(p => p.equipment),
    `"${name}": you may unattach an Equipment from a creature you control — that creature is tapped and gains indestructible until end of turn.`,
    { move: 'unattachFromCreature' }, { max: 1 }) };
  const wearer = bestWearer(state, side, { among: pairs.map(p => p.host) });
  return settleUnattach(state, item, [pairs.find(p => p.host.instanceId === wearer.instanceId).equipment.instanceId], ctx);
};

// ---------------------------------------------------------------------------
// Halvar, God of Battle and Blacksmith's Talent — a target Aura or Equipment
// onto a target creature. Each target is checked as the ability resolves
// (the same object, still what its words name, still targetable): with
// either one gone nothing moves (CR 608.2b). Halvar's "you may" is asked of
// a human then; an engine seat moves only what it would wear, onto its own.

/** The two announced targets while each is still legal: { piece, pieceSeat, host } (either may be null). */
const pairOf = (state, item) => {
  const [pieceSpec, hostSpec] = attachPairSpecs(item), side = item.controller;
  const same = (id, enteredAt, spec) => { const found = id ? findPermanent(state, id) : null;
    return found && (found.card.enteredAt ?? null) === (enteredAt ?? null) && zoneTargetLegal(state, spec, side, id) ? found : null; };
  const piece = same(item.attachPiece?.cardId, item.attachPiece?.enteredAt, pieceSpec), host = same(item.targetCardId, item.targetEnteredAt, hostSpec);
  return { piece: piece?.card || null, pieceSeat: piece?.seat || null, host: host?.card || null };
};

const settlePair = (state, item, accept, ctx) => {
  const side = item.controller, name = nameOf(item), { piece, pieceSeat, host } = pairOf(state, item);
  if (!accept || !piece || !host) return leave(state, item, [`[May] "${name}": ${labelFor(side)} attaches nothing.`], [], ctx);
  // The piece's own controller is the one that keeps it (an opponent's Aura on your creature stays theirs).
  return applyMutations(leave(state, item, [`"${name}": ${labelFor(side)} attaches "${piece.name}" to "${host.name}".`], [], ctx),
    [{ type: 'ATTACH_TO_TARGET', attachmentId: piece.instanceId, hostId: host.instanceId, anyHost: true, sourceName: name }], pieceSeat, { ...ctx, resolvingCard: null });
};

const targetToTarget = (state, item, atom, ctx) => {
  const side = item.controller, name = nameOf(item), { piece, pieceSeat, host } = pairOf(state, item);
  if (!piece && !host && (item.attachPiece || item.targetCardId)) return leave(state, item, [`[Fizzle] "${name}" has no legal target.`], [], ctx, { fizzled: true });
  if (!piece || !host) return leave(state, item, [`"${name}": ${!piece ? 'the Aura or Equipment is no longer a legal target' : 'no creature is targeted'} — nothing is attached.`], [], ctx);
  const possible = piece.attachedTo !== host.instanceId && canAttachPiece(state, piece, pieceSeat, host);
  if (!possible) return leave(state, item, [piece.attachedTo === host.instanceId ? `"${name}": "${piece.name}" is already attached to "${host.name}".`
    : `"${name}": "${piece.name}" can't be attached to "${host.name}".`], [], ctx);
  if (!atom.optional) return settlePair(state, item, true, ctx);
  if (seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'options', controller: side, who: side, audience: side, sourceCardName: name, choiceLabel: 'Attach',
    choiceNote: `Attach ${piece.name} to ${host.name}?`, labels: [`Attach ${piece.name}`, 'Leave as is'], min: 1, max: 1,
    resumeKey: ATTACH_MOVE_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, move: 'targetToTarget' } } };
  return settlePair(state, item, pieceSeat === side && wearable(piece), ctx);
};

// ---------------------------------------------------------------------------
// Armored Skyhunter and Gilgamesh, Master-at-Arms — an Equipment a library
// dig put onto the battlefield (the dig's finish calls this with what
// entered). Skyhunter's is attached to a creature its controller controls
// while the same ability resolves: a human is asked which (none declines),
// the rest of the effect parked behind the answer; an engine seat takes its
// best wearer. Gilgamesh's is a reflexive triggered ability (CR 603.12),
// which goes on the stack naming the Equipment that entered.

const deferredCtx = ctx => ({ ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });

export const attachDugEquipment = (state, data, enteredIds, ctx = {}) => {
  const side = data.controller, statics = computeStatics(state), field = state[zoneKey(side, 'Battlefield')] || [];
  const dug = field.filter(c => enteredIds.includes(c.instanceId) && !c.phasedOut && isEquipmentPiece(c, statics));
  if (!dug.length) return state;
  if (data.attach.reflexive) return applyMutations(state, [{ type: 'STACK_REFLEXIVE', controller: side, sourceCard: data.attach.source,
    ability: reflexivePayoffAbility([dugAttachAtom(dug.map(c => ({ cardId: c.instanceId, enteredAt: c.enteredAt ?? null })), data.attach.host)]) }], side, deferredCtx(ctx));
  const piece = dug[0], hosts = field.filter(c => canAttachPiece(state, piece, side, c, statics));
  if (!hosts.length) return state;
  if (seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', controller: side, who: side, audience: side, sourceCardName: data.sourceName,
    cards: hosts, selectableIds: hosts.map(c => c.instanceId), min: data.attach.must ? 1 : 0, max: 1,
    prompt: `"${data.sourceName}": ${data.attach.must ? '' : 'you may '}attach ${piece.name} to a creature you control.`,
    resumeKey: ATTACH_DUG_KEY, remainingSeats: [], answers: [],
    payload: { controller: side, sourceName: data.sourceName, equipmentId: piece.instanceId, continuations: [], previousStack: data.previousStack || [] } } };
  const wearer = bestWearer(state, side, { among: hosts, statics });
  return applyMutations(state, [{ type: 'ATTACH_TO_TARGET', attachmentId: piece.instanceId, hostId: wearer.instanceId, sourceName: data.sourceName }], side, deferredCtx(ctx));
};

/**
 * Zack Fair — "attach an Equipment that was attached to Zack Fair to that
 * creature" (the ATTACH_ONE_OF mutation): of the Equipment that were on it
 * (`refs`), those still on the battlefield as the same objects, under their
 * controller's control and able to equip the creature. One is attached; with
 * several, a human chooses and an engine seat takes the costliest.
 */
export const attachOneOf = (state, mut, side, ctx = {}) => {
  const statics = computeStatics(state), field = state[zoneKey(side, 'Battlefield')] || [], host = findPermanent(state, mut.hostId)?.card || null;
  const pieces = host ? (mut.refs || []).map(ref => field.find(c => c.instanceId === ref.cardId && (c.enteredAt ?? null) === (ref.enteredAt ?? null) && !c.phasedOut))
    .filter(c => c && isEquipmentPiece(c, statics) && canAttachPiece(state, c, side, host, statics)) : [];
  if (!pieces.length) return { ...state, logHistory: [...state.logHistory, `"${mut.sourceName || 'The ability'}": no Equipment that was attached to it can be attached.`] };
  if (pieces.length > 1 && seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', controller: side, who: side, audience: side, sourceCardName: mut.sourceName,
    cards: pieces, selectableIds: pieces.map(c => c.instanceId), min: 1, max: 1,
    prompt: `"${mut.sourceName}": choose the Equipment to attach to ${host.name}.`,
    resumeKey: ATTACH_DUG_KEY, remainingSeats: [], answers: [],
    payload: { controller: side, sourceName: mut.sourceName, hostId: host.instanceId, continuations: [], previousStack: state.stack || [] } } };
  const piece = [...pieces].sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0];
  return applyMutations(state, [{ type: 'ATTACH_TO_TARGET', attachmentId: piece.instanceId, hostId: host.instanceId, sourceName: mut.sourceName }], side, deferredCtx(ctx));
};

// The human's answer (a creature for the Equipment, or an Equipment for the
// creature), then the rest of the resolving effect, the state-based check it
// deferred and the triggers it raised (as the dig's own finish does).
registerResumer(ATTACH_DUG_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, id = answers.at(-1)?.answer?.[0];
    let next = id ? applyMutations(state, [{ type: 'ATTACH_TO_TARGET', attachmentId: p.equipmentId || id, hostId: p.equipmentId ? id : p.hostId, sourceName: p.sourceName }], p.controller, deferredCtx(ctx))
      : { ...state, logHistory: [...state.logHistory, `[May] "${p.sourceName}": ${labelFor(p.controller)} attaches the Equipment to nothing.`] };
    next = continueEntryInstructions(next, p.continuations, { ...ctx, forceStackTriggers: true, deferTriggerAnnouncement: true });
    if (next.pendingResolutionChoice || next.pendingAsEntersChoice || next.pendingCardPick) return next;
    if (!p.continuations.at(-1)?.context?.deferStateBasedActions) next = applyMutations(next, [], p.controller, ctx);
    return orderNewControllerTriggers(orderSimultaneousTriggers(next, p.previousStack), p.previousStack);
  }
}));

/** Gilgamesh's reflexive ability: the Equipment still there, each with the creatures of the type it may go onto. */
const dugOptions = (state, item, atom) => {
  const side = item.controller, statics = computeStatics(state), field = state[zoneKey(side, 'Battlefield')] || [];
  const typed = field.filter(c => !c.phasedOut && creatureTypeNames(c, statics).includes(atom.hostType));
  return (atom.refs || []).map(ref => field.find(c => c.instanceId === ref.cardId && (c.enteredAt ?? null) === (ref.enteredAt ?? null) && !c.phasedOut && isEquipmentPiece(c, statics)))
    .filter(Boolean).map(piece => ({ piece, hosts: typed.filter(c => canAttachPiece(state, piece, side, c, statics)) })).filter(o => o.hosts.length);
};

const settleOneOf = (state, item, atom, pieceId, hostId, ctx) => {
  const side = item.controller, name = nameOf(item), option = dugOptions(state, item, atom).find(o => o.piece.instanceId === pieceId);
  if (!option) return leave(state, item, [`[May] "${name}": ${labelFor(side)} attaches nothing.`], [], ctx);
  if (!hostId && option.hosts.length > 1 && seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: request(item, option.hosts,
    `"${name}": choose the ${atom.hostType} to attach ${option.piece.name} to.`, { move: 'oneOfToYours', pieceId }, { min: 1, max: 1 }) };
  const host = option.hosts.find(c => c.instanceId === hostId) || (hostId ? null : option.hosts.length === 1 ? option.hosts[0] : bestWearer(state, side, { among: option.hosts }));
  if (!host) return leave(state, item, [`[May] "${name}": ${labelFor(side)} attaches nothing.`], [], ctx);
  return leave(state, item, [`"${name}": ${labelFor(side)} attaches "${option.piece.name}" to "${host.name}".`],
    [{ type: 'ATTACH_TO_TARGET', attachmentId: option.piece.instanceId, hostId: host.instanceId, sourceName: name }], ctx);
};

const oneOfToYours = (state, item, atom, ctx) => {
  const side = item.controller, name = nameOf(item), options = dugOptions(state, item, atom);
  if (!options.length) return leave(state, item, [`"${name}": ${labelFor(side)} has no ${atom.hostType} to attach the Equipment to.`], [], ctx);
  if (seatIsHuman(state, side)) return { ...state, pendingResolutionChoice: request(item, options.map(o => o.piece),
    `"${name}": you may attach one of these Equipment to ${/^[aeiou]/i.test(atom.hostType) ? 'an' : 'a'} ${atom.hostType} you control.`, { move: 'oneOfToYours' }, { max: 1 }) };
  // An engine seat: its costliest Equipment, onto its best wearer of the type.
  const pick = [...options].sort((a, b) => (Number(b.piece.cmc) || 0) - (Number(a.piece.cmc) || 0))[0];
  return settleOneOf(state, item, atom, pick.piece.instanceId, bestWearer(state, side, { among: pick.hosts }).instanceId, ctx);
};

// ---------------------------------------------------------------------------
// Inventory Management — "For each Aura and Equipment you control, you may
// attach it to a creature you control." Nothing is targeted. A human is
// asked piece by piece, in battlefield order, for the creature each goes
// onto (none leaves it where it is), each move made before the next is
// asked; an engine seat puts every piece it would wear on its best wearer.

/** The creatures of `side` that `piece` may move onto: legal, and not the one it is on. */
const movesFor = (state, side, piece, statics) => (state[zoneKey(side, 'Battlefield')] || [])
  .filter(c => /\bcreature\b/i.test(c.typeLine || '') && c.instanceId !== piece.attachedTo && canAttachPiece(state, piece, side, c, statics));

const askEach = (state, item, queue, ctx) => {
  const side = item.controller, name = nameOf(item), statics = computeStatics(state), field = state[zoneKey(side, 'Battlefield')] || [];
  for (let i = 0; i < queue.length; i++) {
    const piece = field.find(c => c.instanceId === queue[i] && !c.phasedOut), hosts = piece ? movesFor(state, side, piece, statics) : [];
    if (!hosts.length) continue;
    return { ...state, pendingResolutionChoice: request(item, hosts, `"${name}": you may attach ${piece.name} to a creature you control.`,
      { move: 'eachToCreature', pieceId: piece.instanceId, queue: queue.slice(i + 1) }, { max: 1 }) };
  }
  return leave(state, item, [`"${name}": ${labelFor(side)} has finished attaching.`], [], ctx);
};

const eachToCreature = (state, item, ctx) => {
  const side = item.controller, name = nameOf(item), statics = computeStatics(state), pieces = attachmentsOf(state, side, statics);
  if (seatIsHuman(state, side)) return askEach(state, item, pieces.map(p => p.instanceId), ctx);
  const wearer = bestWearer(state, side, { statics });
  const moved = wearer ? pieces.filter(p => wearable(p) && movesFor(state, side, p, statics).some(c => c.instanceId === wearer.instanceId)) : [];
  if (!moved.length) return leave(state, item, [`"${name}": ${labelFor(side)} attaches nothing.`], [], ctx);
  return leave(state, item, [`"${name}": ${labelFor(side)} attaches ${quoted(moved)} to "${wearer.name}".`],
    moved.map(p => ({ type: 'ATTACH_TO_TARGET', attachmentId: p.instanceId, hostId: wearer.instanceId, sourceName: name })), ctx);
};

registerResumer(ATTACH_MOVE_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const answer = answers.at(-1)?.answer, ids = Array.isArray(answer) ? answer : [];
    if (p.move === 'targetToTarget') return settlePair(state, item, answer === 0, ctx);
    if (p.move === 'eachToCreature') {
      const moved = ids[0] ? applyMutations(state, [{ type: 'ATTACH_TO_TARGET', attachmentId: p.pieceId, hostId: ids[0], sourceName: nameOf(item) }], item.controller,
        { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true }) : state;
      return askEach(moved, item, p.queue || [], ctx);
    }
    if (p.move === 'oneOfToYours') { const atom = attachMoveShape(item.card?.ability);
      return atom ? settleOneOf(state, item, atom, p.pieceId || ids[0] || null, p.pieceId ? ids[0] || null : null, ctx) : state; }
    if (p.move === 'anyToTarget') return settleAnyToTarget(state, item, ids, ctx);
    if (p.move === 'unattachFromCreature') return settleUnattach(state, item, ids, ctx);
    return state;
  }
}));

/** Resolve the attach instruction `atom` of the item on the stack. */
export const resolveAttachMove = (state, item, atom, ctx = {}) => {
  if (atom.move === 'anyToTarget') return { handled: true, state: anyToTarget(state, item, ctx) };
  if (atom.move === 'unattachFromCreature') return { handled: true, state: unattachFromCreature(state, item, ctx) };
  if (atom.move === 'targetToTarget') return { handled: true, state: targetToTarget(state, item, atom, ctx) };
  if (atom.move === 'oneOfToYours') return { handled: true, state: oneOfToYours(state, item, atom, ctx) };
  if (atom.move === 'eachToCreature') return { handled: true, state: eachToCreature(state, item, ctx) };
  return { handled: false, state };
};

export { attachMoveShape };
