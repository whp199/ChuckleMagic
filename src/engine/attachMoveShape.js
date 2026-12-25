// EDHREC cluster 540 — Auras and Equipment that move. Each card of the family
// moves, fetches or re-attaches an Aura or Equipment outside the cast-or-equip
// path. What they share is read here: which permanents an effect may move,
// where each may legally go, and where an engine seat puts them.
//
// Attachment legality (CR 301.5, 303.4, 701.3): an Equipment is attached only
// to a creature and never to itself; an Aura moved by an effect does not
// target, but must be able to enchant its new object or player (its enchant
// ability, protection); an attach that would be illegal does not happen and
// the permanent stays where it is; attaching a permanent to what it is
// already on does nothing.
import { findPermanent, zoneKey, liveSeats } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { canAttachEquipment } from './equipment';
import { canEnchant, canEnchantPlayer } from './auras';
import { harmfulAura } from './auraEntry';
import { ownCommanderCreatures } from './commanderGrants';

const lineOf = (card, statics) => String(statics ? effectiveTypeLine(card, statics) : card?.typeLine || '');
export const isAuraPiece = (card, statics = null) => /\baura\b/i.test(lineOf(card, statics));
export const isEquipmentPiece = (card, statics = null) => /\bequipment\b/i.test(lineOf(card, statics));
const isCreature = (card, statics) => /\bcreature\b/i.test(lineOf(card, statics));

/** The stack item's source as it is now, while it is still the object that made the ability. */
export const liveSourceOf = (state, item) => {
  const source = item?.card?.originalCard || null, live = source?.instanceId ? findPermanent(state, source.instanceId)?.card : null;
  return live && !live.phasedOut && (live.enteredAt ?? null) === (source.enteredAt ?? null) ? live : null;
};

/**
 * "Enchanted creature" of the item's source: the creature it is on now, or
 * the one it was on as it left the battlefield (CR 608.2h), while that
 * creature is still there.
 */
export const sourceHostOf = (state, item) => {
  const seen = liveSourceOf(state, item) || item?.triggerContext?.sourceLastKnown || null;
  const host = seen?.attachedTo ? findPermanent(state, seen.attachedTo) : null;
  return host && !host.card.phasedOut ? host : null;
};

/** May `piece` (an Aura or Equipment `seat` controls or is putting onto the battlefield) be attached to the permanent `host`? */
export const canAttachPiece = (state, piece, seat, host, statics = computeStatics(state)) => {
  const found = host?.instanceId ? findPermanent(state, host.instanceId) : null;
  if (!found || found.card.phasedOut || found.card.instanceId === piece?.instanceId) return false;
  if (isEquipmentPiece(piece, statics)) return canAttachEquipment(piece, found.card, statics);
  return isAuraPiece(piece, statics) && canEnchant(piece, found.card, statics, { state, auraController: seat, hostController: found.seat });
};
/** …or to the player `player` (an Aura with enchant player only)? */
export const canAttachPieceToPlayer = (state, piece, seat, player, statics = computeStatics(state)) =>
  isAuraPiece(piece, statics) && !isEquipmentPiece(piece, statics) && liveSeats(state).includes(player) && canEnchantPlayer(piece, player, state, seat, statics);

/** The Auras and Equipment `seat` controls, in battlefield order. */
export const attachmentsOf = (state, seat, statics = computeStatics(state)) => (state[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && (isAuraPiece(c, statics) || isEquipmentPiece(c, statics)));

/**
 * An engine seat's creature for its attachments: its commander if it has one
 * out, else its creature of the greatest power (the first of equals).
 */
export const bestWearer = (state, seat, { among = null, statics = computeStatics(state) } = {}) => {
  const pool = (among || state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isCreature(c, statics));
  const commanders = new Set(ownCommanderCreatures(state, seat).map(c => c.instanceId));
  const power = c => Number(effectiveStats(state, c).power) || 0;
  return [...pool].sort((a, b) => Number(commanders.has(b.instanceId)) - Number(commanders.has(a.instanceId)) || power(b) - power(a))[0] || null;
};

/** The Equipment attached to creatures `seat` controls, whoever controls the Equipment, each with its creature. */
export const equippedPairs = (state, seat, statics = computeStatics(state)) => {
  const mine = new Map((state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isCreature(c, statics)).map(c => [c.instanceId, c]));
  return liveSeats(state).flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && c.attachedTo && mine.has(c.attachedTo) && isEquipmentPiece(c, statics)).map(c => ({ equipment: c, host: mine.get(c.attachedTo) })));
};

/** Would an engine seat want `piece` on its own creature? Never an Aura that harms what it enchants. */
export const wearable = piece => !isAuraPiece(piece) || !harmfulAura(piece);

/**
 * Mantle of the Ancients' session, for an engine seat: every Equipment card,
 * and each Aura card the enchanted creature can wear and gains from.
 */
export const returnAttachedAim = (state, item, card) => {
  if (!isAuraPiece(card)) return true;
  const host = sourceHostOf(state, item);
  return !!host && wearable(card) && canEnchant(card, host.card, computeStatics(state), { state, auraController: item.controller, hostController: host.seat });
};

// ---------------------------------------------------------------------------
// The attach instructions. Each printed effect reads as ONE rung-only atom,
// `attachMove`, served by engine/attachMoves.js.

const clean = text => String(text || '').replace(/\([^)]*\)/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ').trim();

const READERS = [
  // Ardenn, Intrepid Archaeologist: any number of them, onto one target.
  [/^you may attach any number of auras and equipment you control to target permanent or player\.?$/i,
    { move: 'anyToTarget', optional: true, on: ['triggered'] }],
  // Halvar, God of Battle: a target Aura or Equipment on one of your creatures, onto a target creature of yours.
  [/^you may attach target aura or equipment attached to a creature you control to target creature you control\.?$/i,
    { move: 'targetToTarget', piece: 'onYourCreature', optional: true, on: ['triggered'] }],
  // Kor Outfitter: a target Equipment of yours, onto a target creature of yours.
  [/^you may attach target equipment you control to target creature you control\.?$/i,
    { move: 'targetToTarget', piece: 'yourEquipment', optional: true, on: ['triggered'] }],
  // Blacksmith's Talent: a target Equipment of yours, onto up to one target creature of yours.
  [/^attach target equipment you control to up to one target creature you control\.?$/i,
    { move: 'targetToTarget', piece: 'yourEquipment', upToOne: true, on: ['triggered'] }],
  // Inventory Management: each of them, onto a creature of yours.
  [/^for each aura and equipment you control, you may attach it to a creature you control\.?$/i,
    { move: 'eachToCreature', optional: true, on: ['spell'] }],
  // Akiri, Fearless Voyager: an Equipment off a creature, which is tapped and indestructible this turn.
  [/^you may unattach an equipment from a creature you control\. if you do, tap that creature and it gains indestructible until end of turn\.?$/i,
    { move: 'unattachFromCreature', optional: true, on: ['activated'] }]
];

/** The whole effect text of one of the family's attach instructions as its one atom, or null. */
export const attachMoveAtomOf = (text) => {
  const whole = clean(text);
  const hit = READERS.find(([re]) => re.test(whole));
  return hit ? { kind: 'attachMove', ...hit[1], raw: whole } : null;
};

/**
 * "Attach target Equipment you control to target creature you control" of a
 * trigger (Kor Outfitter) or of what "When you do," creates (Weapons Vendor):
 * the same two targets, one after the other. An activated ability has its own.
 */
export const aimedAttach = (effects) => effects?.length === 1 && effects[0].kind === 'attachToTarget' && effects[0].targets?.join() === 'Equipment you control,creature you control'
  ? [{ kind: 'attachMove', move: 'targetToTarget', piece: 'yourEquipment', ...(effects[0].optional ? { optional: true } : {}), on: ['triggered'], raw: effects[0].raw }] : effects;

/**
 * Gilgamesh's reflexive ability: one of the Equipment the dig put onto the
 * battlefield (`refs`, each permanent and its entry), onto a creature of the
 * printed type its controller controls.
 */
export const dugAttachAtom = (refs, hostType) => ({ kind: 'attachMove', move: 'oneOfToYours', refs, hostType, optional: true, on: ['triggered'],
  raw: `you may attach one of them to ${/^[aeiou]/i.test(hostType) ? 'an' : 'a'} ${hostType} you control` });

/** The attach instruction an ability resolves, or null: its one `attachMove` atom, on the kind of ability that prints it. */
export const attachMoveShape = (ability) => {
  const effects = ability?.effects || [], atom = effects[0];
  return effects.length === 1 && atom.kind === 'attachMove' && atom.on.includes(ability.kind) ? atom : null;
};

/**
 * Ardenn's target, announced as the trigger goes on the stack: any permanent
 * or player. An engine seat names its best wearer; with no creature, itself
 * (and then attaches nothing).
 */
export const attachMoveTargetSpec = (ability, sourceCard) => attachMoveShape(ability)?.move === 'anyToTarget'
  ? { zone: 'damageTargets', anyPermanent: true, hint: 'permanent or player', sourceCard, entryIdentity: true, beneficialTarget: true,
    aim: (state, item, c) => c.instanceId === (bestWearer(state, item.controller)?.instanceId || item.controller) }
  : null;

// ---------------------------------------------------------------------------
// Two targets with different words (Halvar, God of Battle; Blacksmith's
// Talent): the Aura or Equipment first, then the creature, announced one
// after the other as the trigger goes on the stack. The first is kept on the
// item as `attachPiece` (the permanent and its entry), the second as the
// item's target.

/** The first target's words: the piece that moves. */
const pieceSpec = (atom, item, sourceCard) => {
  const side = item.controller, onMine = atom.piece === 'onYourCreature';
  return { zone: 'battlefield', sourceCard, attachStep: 'piece', ...(onMine ? {} : { ownSideOnly: true }),
    hint: onMine ? 'Aura or Equipment attached to a creature you control' : 'Equipment you control',
    legal: (card, statics, state) => {
      if (!onMine) return isEquipmentPiece(card, statics);
      const host = card.attachedTo && state ? findPermanent(state, card.attachedTo) : null;
      return (isAuraPiece(card, statics) || isEquipmentPiece(card, statics)) && !!host && host.seat === side && isCreature(host.card, statics);
    } };
};
/** The second target's words: the creature it goes onto. */
const hostSpec = (atom, sourceCard) => ({ zone: 'battlefield', sourceCard, attachStep: 'host', ownSideOnly: true, entryIdentity: true, beneficialTarget: true,
  hint: atom.upToOne ? 'up to one creature you control' : 'creature you control', ...(atom.upToOne ? { min: 0, max: 1 } : {}),
  legal: (card, statics) => isCreature(card, statics) });

/** Both specs of a two-target attach, in printed order, or null. */
export const attachPairSpecs = (item, sourceCard = item?.triggerContext?.sourceLastKnown || item?.card?.originalCard) => {
  const atom = attachMoveShape(item?.card?.ability);
  return atom?.move === 'targetToTarget' ? [pieceSpec(atom, item, sourceCard), hostSpec(atom, sourceCard)] : null;
};
/** The spec the item's announcement is waiting on: the piece, then the creature. */
export const attachPairSpec = (item) => { const specs = attachPairSpecs(item); return specs ? specs[item.attachPiece ? 1 : 0] : null; };

/**
 * An engine seat's two targets, from the pieces and creatures it may aim at:
 * a piece it would wear that is not yet on its best wearer, onto that
 * wearer. With no such move it still names what it must (CR 603.3d) — the
 * first piece and the creature it is on — and moves nothing as it resolves.
 */
export const attachPairPolicy = (state, item, pieces, hosts) => {
  const atom = attachMoveShape(item.card.ability), side = item.controller, statics = computeStatics(state);
  const ref = c => ({ cardId: c.instanceId, enteredAt: c.enteredAt ?? null });
  const wearer = bestWearer(state, side, { among: hosts, statics });
  const seatOf = c => findPermanent(state, c.instanceId)?.seat;
  const move = wearer && pieces.find(p => seatOf(p) === side && wearable(p) && p.attachedTo !== wearer.instanceId && canAttachPiece(state, p, side, wearer, statics));
  if (move) return { attachPiece: ref(move), targetCardId: wearer.instanceId, targetEnteredAt: wearer.enteredAt ?? null };
  const first = pieces[0], host = hosts.find(h => h.instanceId === first.attachedTo) || hosts[0] || null;
  if (atom.upToOne || !host) return { attachPiece: ref(first), targetCardId: null, targetCardIds: [] };
  return { attachPiece: ref(first), targetCardId: host.instanceId, targetEnteredAt: host.enteredAt ?? null };
};
