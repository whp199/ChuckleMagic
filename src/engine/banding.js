// EDHREC cluster 121 — banding (CR 702.22), added at a user's request.
//
//   "Any creatures with banding, and up to one without, can attack in a band.
//    Bands are blocked as a group. If any creatures with banding you control
//    are blocking or being blocked by a creature, you divide that creature's
//    combat damage, not its controller, among any of the creatures it's being
//    blocked by or is blocking."
//
// Three pieces, each at the one place the rule acts:
//   the band      declared with the attackers (declareAttackers' `band`
//                 label): at least one creature with banding, at most one
//                 without, all attacking the same player or planeswalker.
//                 Its members carry one `bandId` for the rest of combat
//                 (CR 702.22e), cleared with the other combat stamps.
//   the block     when blocks are finished, a blocker of any member blocks
//                 every member (CR 702.22g) — `propagateBandBlocks`.
//   the damage    services/combat.js resolveCombatSide: a blocker that blocks
//                 a band deals its damage ONCE, divided among the members by
//                 the band's controller; an attacker blocked by a creature
//                 with banding has its damage divided among its blockers by
//                 the defending player (`protectiveDivision` for a seat the
//                 engine answers for; the damage modal for the human).
// "Bands with other" is not read: such a creature bands only as the one
// member without banding.

import { hasKeywordWithStatics } from '../services/rules';
import { liveSeats, zoneKey } from './seats';

export const hasBanding = (card, statics = null) => hasKeywordWithStatics(card, 'banding', statics);

/**
 * Why these declared attackers cannot be one band, or null when they can.
 * `members` are `{ card, defender, walkerId }` as declared.
 */
export const bandProblem = (members, statics = null) => {
  if (members.length < 2) return 'a band needs two or more attacking creatures';
  const withBanding = members.filter(m => hasBanding(m.card, statics)).length;
  if (withBanding === 0) return 'a band needs a creature with banding';
  if (members.length - withBanding > 1) return 'a band may include only one creature without banding';
  const aim = m => `${m.defender || ''}|${m.walkerId || ''}`;
  if (new Set(members.map(aim)).size > 1) return 'every creature in a band attacks the same player or planeswalker';
  return null;
};

/**
 * CR 702.22g — once blocks are declared, a creature blocking any member of an
 * attacking band blocks every member. Returns the state unchanged when no
 * band is blocked.
 */
export const propagateBandBlocks = (state) => {
  let next = state;
  for (const side of liveSeats(state)) {
    const key = zoneKey(side, 'Battlefield');
    const field = state[key] || [];
    const bands = new Map();
    for (const c of field) {
      if (!c.attacking || !c.bandId) continue;
      const blockers = bands.get(c.bandId) || [];
      for (const id of c.blockedBy || []) if (!blockers.includes(id)) blockers.push(id);
      bands.set(c.bandId, blockers);
    }
    if (![...bands.values()].some(b => b.length)) continue;
    let changed = false;
    const updated = field.map(c => {
      if (!c.attacking || !c.bandId) return c;
      const union = bands.get(c.bandId) || [];
      if (union.every(id => (c.blockedBy || []).includes(id))) return c;
      changed = true;
      return { ...c, blockedBy: [...union] };
    });
    if (changed) next = { ...next, [key]: updated };
  }
  if (next === state) return state;
  const lines = [];
  for (const side of liveSeats(next)) {
    const byBand = new Map();
    for (const c of next[zoneKey(side, 'Battlefield')] || []) if (c.attacking && c.bandId && c.blockedBy?.length) {
      byBand.set(c.bandId, [...(byBand.get(c.bandId) || []), c]);
    }
    for (const members of byBand.values()) if (members.length > 1)
      lines.push(`[Banding] The band of ${members.map(c => `"${c.name}"`).join(', ')} is blocked as a group.`);
  }
  return { ...next, logHistory: [...(next.logHistory || []), ...lines] };
};

/**
 * The division of `amount` damage among `targets` that loses the least for
 * the player whose creatures they are: every target takes up to one less than
 * lethal (an indestructible one takes any amount), and anything left over
 * lands on the least valuable one — one creature lost, never two.
 * `targets` are `{ cardId, lethal, value, indestructible }`; the answer is
 * `[{ cardId, amount }]` in the targets' order.
 */
export const protectiveDivision = (amount, targets) => {
  const out = targets.map(t => ({ cardId: t.cardId, amount: 0 }));
  if (!(amount > 0) || !targets.length) return out;
  let left = amount;
  const room = t => t.indestructible ? Infinity : Math.max(0, (Number(t.lethal) || 0) - 1);
  // Fill the roomiest first, so the fewest creatures are touched at all.
  const order = targets.map((t, i) => ({ t, i })).sort((a, b) => room(b.t) - room(a.t));
  for (const { t, i } of order) {
    if (left <= 0) break;
    const take = Math.min(left, room(t));
    out[i].amount += take;
    left -= take;
  }
  if (left > 0) {
    const cheapest = targets.map((t, i) => ({ t, i })).sort((a, b) => (a.t.value || 0) - (b.t.value || 0))[0];
    out[cheapest.i].amount += left;
  }
  return out;
};
