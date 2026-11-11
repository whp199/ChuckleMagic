// EDHREC cluster 544 — battles (CR 310), and the Sieges, the one battle type
// printed.
//
// A battle is a permanent that is neither a creature nor a player:
//   - it enters with defense counters equal to its printed defense (CR 310.4b,
//     a replacement — stamped in the entry chain beside a planeswalker's
//     loyalty), and its defense is the number of those counters (CR 310.4c);
//   - it has a PROTECTOR (CR 310.8). A Siege's controller chooses an opponent
//     as it enters (CR 310.11a: the as-enters player choice, asked of a human
//     before the permanent is on the battlefield). Any player but the
//     protector may attack it — its controller too — and the protector is the
//     defending player of a creature attacking it (CR 506.4d), so the
//     attacker carries the protector as `attackingPlayer` and the battle as
//     `attackingWalkerId`, the stamp a planeswalker attack already uses;
//   - damage dealt to it removes that many defense counters (CR 310.6);
//   - with no defense counters it is put into its owner's graveyard as a
//     state-based action, unless it is the source of an ability that has
//     triggered and not yet left the stack (CR 310.7);
//   - a Siege has "When the last defense counter is removed from this
//     permanent, exile it, then you may cast it transformed without paying
//     its mana cost." (CR 310.11b). The trigger is raised with the state
//     triggers the moment a Siege with its abilities has no defense left and
//     stamps the permanent `defeated`; its resolution exiles the Siege and
//     opens the resolution-cast window on the card, cast as its back face
//     (engine/castFaces.js reads the permission's `transformed`).
//
// A leaf: the entry chain, the attack declaration, the damage steps, the
// state-based actions and the table all ask here what a battle is.
import { normalizeCounters, getStats } from '../services/rules';
import { ownerOf } from './ownership';
import { seatsOf, liveSeats, zoneKey, opponentsOf, isSeatId, labelFor, findPermanent } from './seats';
import { canTransform, transformFace } from './transform';

const typeOf = card => String(card?.typeLine || '').toLowerCase();

export const isBattle = card => /\bbattle\b/.test(typeOf(card));
export const isSiege = card => isBattle(card) && /\bsiege\b/.test(typeOf(card));

/** Printed defense (Scryfall's `defense`, on the card or its front face), or 0 when it is not known. */
export const printedDefense = card => {
  const raw = card?.defense ?? card?.cardFaces?.[0]?.defense;
  const n = parseInt(String(raw ?? ''), 10);
  return Number.isNaN(n) ? 0 : Math.max(0, n);
};

export const defenseOf = card => normalizeCounters(card).defense || 0;

// The raw counters name a defense, none included (`normalizeCounters` drops a zero).
const statedDefense = card => !!card?.counters && typeof card.counters === 'object' && !Array.isArray(card.counters) && card.counters.defense !== undefined;

/**
 * Is this battle's defense established? A card whose printed defense was
 * never learned (a record cached before the field was read) carries no
 * defense counters and must not be swept as though it had lost them — the
 * rule a planeswalker's unknown loyalty follows.
 */
export const hasKnownDefense = card => printedDefense(card) > 0 || statedDefense(card);

/**
 * Stamp printed defense onto a battle entering the battlefield (CR 310.4b).
 * A battle whose counters already state a defense — none included, the raw
 * key read as a planeswalker's loyalty is — keeps it (a scenario's board).
 */
export const withStartingDefense = card => {
  if (!isBattle(card) || statedDefense(card) || !(printedDefense(card) > 0)) return card;
  return { ...card, counters: { ...normalizeCounters(card), defense: printedDefense(card) } };
};

/** Damage dealt to a battle removes that many defense counters (CR 310.6). */
export const damageBattle = (card, amount) => {
  if (!isBattle(card) || !(amount > 0)) return card;
  const counters = { ...normalizeCounters(card) };
  counters.defense = Math.max(0, (counters.defense || 0) - amount);
  return { ...card, counters };
};

/** The seat protecting this battle, or null. */
export const protectorOf = card => (isBattle(card) && isSeatId(card.protector) ? card.protector : null);

/** The players a battle's controller may name as its protector (CR 310.11a: a Siege's is an opponent). */
export const protectorCandidates = (state, controller) => opponentsOf(state, controller);

/**
 * An engine seat's protector: the opponent least able to block — the fewest
 * creatures, then the least power and toughness among them, then turn order.
 */
export const protectorChoice = (state, controller) => {
  const strength = seat => {
    const creatures = (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/.test(typeOf(c)));
    return [creatures.length, creatures.reduce((n, c) => { const s = getStats(c); return n + Math.max(0, s.power) + Math.max(0, s.toughness); }, 0)];
  };
  const seats = protectorCandidates(state, controller);
  return seats.map((seat, order) => ({ seat, order, strength: strength(seat) }))
    .sort((a, b) => a.strength[0] - b.strength[0] || a.strength[1] - b.strength[1] || a.order - b.order)[0]?.seat || null;
};

/** Every battle on the table, with its controller: `[{ card, seat }]`. */
export const battlesOnTable = state => seatsOf(state).flatMap(seat =>
  (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && isBattle(c)).map(card => ({ card, seat })));

// A protector who has left the game protects nothing; the sweep names a new one first.
const live = (state, seat) => liveSeats(state).includes(seat);

/** The battles `side` may attack: every battle it does not protect (CR 310.8b), its own included. */
export const attackableBattles = (state, side) => battlesOnTable(state).filter(({ card }) => {
  const protector = protectorOf(card);
  return !!protector && protector !== side && live(state, protector);
});

/** The battle `id` names when `side` may attack it, as `{ card, seat, protector }`, or null. */
export const battleAttackTarget = (state, id, side) => {
  if (!id) return null;
  const hit = findPermanent(state, id);
  if (!hit || hit.card.phasedOut || !isBattle(hit.card)) return null;
  const protector = protectorOf(hit.card);
  if (!protector || protector === side || !live(state, protector)) return null;
  return { card: hit.card, seat: hit.seat, protector };
};

/** The defeat trigger of a Siege on the stack, by the permanent it came from. */
export const siegeDefeatPending = (state, card) => (state?.stack || []).some(item => item.card?.siegeDefeat?.cardId === card.instanceId &&
  (item.card.siegeDefeat.enteredAt ?? null) === (card.enteredAt ?? null));

/** CR 310.11b's trigger, as the stack item the state triggers raise. */
export const siegeDefeatTrigger = (card, controller, makeId) => ({
  instanceId: makeId('stack'), controller, isTrigger: true,
  card: { instanceId: makeId('trigger'), name: `${String(card.name).split(' // ')[0]} Defeated`, typeLine: 'Triggered Ability', manaCost: '', isTrigger: true, originalCard: card,
    siegeDefeat: { cardId: card.instanceId, enteredAt: card.enteredAt ?? null },
    rulesText: 'When the last defense counter is removed from this permanent, exile it, then you may cast it transformed without paying its mana cost.' }
});

/** A card cast transformed under a permission that says so (a defeated Siege's back face). */
export const castsTransformed = card => !!card && !card.castTransformed && !!card.castPermission?.transformed && canTransform(card);
export const transformedCastOf = card => (card?.castTransformed ? card : { ...transformFace(card, 1), castTransformed: true });

/**
 * State-based actions for battles. A battle whose protector may no longer
 * protect it (it left the game, or is now the battle's controller) gets a
 * new one, named by the engine's policy for every seat (CR 310.8e–f); a
 * battle with no defense counters that is not the source of a trigger still
 * on the stack is put into its owner's graveyard (CR 310.7). `triggers(card)`
 * says whether a Siege with no counters will still raise its defeat trigger
 * (it has its abilities and has not raised it): such a Siege waits for it.
 * Returns `{ state, changed, departures }`.
 */
export const sweepBattles = (state, { triggers = () => false } = {}) => {
  let updated = state, changed = false;
  const departures = [];
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Battlefield');
    for (const card of state[key] || []) {
      if (card.phasedOut || !isBattle(card)) continue;
      const candidates = protectorCandidates(updated, side);
      if (candidates.length && !candidates.includes(card.protector)) {
        const protector = protectorChoice(updated, side);
        updated = { ...updated, [key]: updated[key].map(c => c.instanceId === card.instanceId ? { ...c, protector } : c),
          logHistory: [...updated.logHistory, `[Battle] "${card.name}": ${labelFor(protector)} now protects it.`] };
        // It continues to be attacked (CR 310.8f): its new protector is the
        // defending player of the creatures attacking it.
        for (const seat of seatsOf(updated)) {
          const field = zoneKey(seat, 'Battlefield');
          if (seat !== protector && (updated[field] || []).some(c => c.attacking && c.attackingWalkerId === card.instanceId))
            updated = { ...updated, [field]: updated[field].map(c => c.attacking && c.attackingWalkerId === card.instanceId ? { ...c, attackingPlayer: protector } : c) };
        }
        changed = true;
      }
      if (!hasKnownDefense(card) || defenseOf(card) > 0 || siegeDefeatPending(updated, card) || triggers(card)) continue;
      const graveKey = zoneKey(ownerOf(card, side), 'Graveyard');
      updated = { ...updated, [key]: updated[key].filter(c => c.instanceId !== card.instanceId),
        ...(card.isToken ? {} : { [graveKey]: [...(updated[graveKey] || []), card] }),
        logHistory: [...updated.logHistory, `[SBA] "${card.name}" has no defense counters and is put into the graveyard.`] };
      departures.push({ card, side });
      changed = true;
    }
  }
  return { state: updated, changed, departures };
};
