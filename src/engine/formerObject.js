// CR 400.7 — an object that changes zones becomes a new object with no
// memory of, or relation to, its previous existence. A permanent keeps its
// `instanceId` across zones here, so whatever still points at that id when the
// card enters again points at an object that is gone: an Aura or Equipment on
// it is attached to nothing (CR 704.5m, 704.5n), the attacker it blocked stays
// blocked by a creature that left combat (CR 506.4), and a spell or ability on
// the stack aimed at it has lost its target (CR 608.2b).
//
// The entry scrub (mutations.js freshOnEntry) clears what the CARD carried.
// This clears what the OTHERS carry: each link is moved to an id that names no
// object, so every reader sees what it sees when the permanent simply left.
import { seatsOf, zoneKey } from './seats';

/** The id the links to a permanent's earlier existence are moved to. */
export const formerObjectId = id => `${id}~former`;

const releaseCard = (c, id, former) => {
  const links = ['attachedTo', 'blocking'].filter(k => c[k] === id);
  const blocked = Array.isArray(c.blockedBy) && c.blockedBy.includes(id);
  if (!links.length && !blocked) return c;
  return { ...c, ...Object.fromEntries(links.map(k => [k, former])),
    ...(blocked ? { blockedBy: c.blockedBy.map(b => b === id ? former : b) } : {}) };
};

const releaseItem = (item, id, former) => {
  if (!item || typeof item !== 'object') return item;
  const swap = v => v === id ? former : v;
  const listed = Array.isArray(item.targetCardIds) && item.targetCardIds.includes(id);
  const grouped = Array.isArray(item.targetGroups) && item.targetGroups.some(g => g?.targetId === id);
  if (item.targetCardId !== id && !listed && !grouped) return item;
  return { ...item, ...(item.targetCardId === id ? { targetCardId: former } : {}),
    ...(listed ? { targetCardIds: item.targetCardIds.map(swap) } : {}),
    ...(grouped ? { targetGroups: item.targetGroups.map(g => g?.targetId === id ? { ...g, targetId: former } : g) } : {}) };
};

/** `state` with every link to the earlier existence of the card now entering released. */
export const releaseFormerObject = (state, id) => {
  if (!id) return state;
  const former = formerObjectId(id);
  let next = state;
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Battlefield'), field = state[key] || [];
    const released = field.map(c => c?.instanceId === id ? c : releaseCard(c, id, former));
    if (released.some((c, i) => c !== field[i])) next = { ...next, [key]: released };
  }
  const stack = state.stack || [], items = stack.map(item => releaseItem(item, id, former));
  if (items.some((item, i) => item !== stack[i])) next = { ...next, stack: items };
  return next;
};
