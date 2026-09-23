// EDHREC cluster 132 — the live attack and block caps: Silent Arbiter ("No
// more than one creature can attack each combat." / "…can block each
// combat."), Crawlspace ("…can attack you…"), The Eternal Wanderer ("…can
// attack The Eternal Wanderer…"), Mirri, Weatherlight Duelist (its tapped
// cap, and its attack trigger's "each opponent can't block with more than one
// creature this combat", kept on `state.blockLimits`).
import { zoneKey, seatsOf, opponentsOf, labelFor } from './seats';
import { computeStatics } from './statics';
import { attackLimitOf, blockLimitOf } from './combatLimitShape';

const printedLines = card => String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(s => s.trim()).filter(Boolean);
const liveSources = (state, statics) => seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
  .filter(c => !c.phasedOut && !statics?.get?.(c.instanceId)?.losesAbilities).map(source => ({ seat, source })));

/** The attack caps in force: [{ max, scope: 'all'|'you'|'self', defender, walkerId, name }]. */
export const liveAttackLimits = (state, statics = computeStatics(state)) => {
  const out = [];
  for (const { seat, source } of liveSources(state, statics)) {
    for (const line of printedLines(source)) {
      const limit = attackLimitOf(line, source);
      if (!limit || (limit.whileSelfTapped && !source.tapped)) continue;
      out.push({ max: limit.max, scope: limit.scope, defender: seat, walkerId: limit.scope === 'self' ? source.instanceId : null, name: source.name });
    }
  }
  return out;
};

// "Attack you" is the player, not a planeswalker they control.
const counted = (limit, aim) => limit.scope === 'all' ||
  (limit.scope === 'you' && aim.defender === limit.defender && !aim.walkerId) ||
  (limit.scope === 'self' && aim.walkerId === limit.walkerId);

/**
 * Would one more attacker aimed at `next` ({ defender, walkerId }) break a
 * cap, with `placed` already declared this combat? The refusal, or null.
 */
export const attackLimitError = (limits, placed, next) => {
  for (const limit of limits || []) {
    if (!counted(limit, next)) continue;
    if (placed.filter(p => counted(limit, p)).length + 1 <= limit.max) continue;
    const whom = limit.scope === 'all' ? '' : limit.scope === 'you' ? `${labelFor(limit.defender)} ` : `"${limit.name}" `;
    return `"${limit.name}": no more than ${limit.max} creature${limit.max > 1 ? 's' : ''} can attack ${whom}each combat.`;
  }
  return null;
};

/**
 * How many more creatures `defender` may block with this combat: Silent
 * Arbiter's cap is the whole combat's (less the creatures other seats have
 * already blocked with), Mirri's is each opponent's own. Infinity when none.
 * -> { room, name }
 */
export const blockRoomFor = (state, defender, statics = computeStatics(state)) => {
  let room = Infinity, name = null;
  const elsewhere = seatsOf(state).filter(s => s !== defender)
    .reduce((n, s) => n + (state[zoneKey(s, 'Battlefield')] || []).filter(c => c.blocking).length, 0);
  for (const { source } of liveSources(state, statics)) {
    for (const line of printedLines(source)) {
      const limit = blockLimitOf(line);
      if (limit && Math.max(0, limit.max - elsewhere) < room) { room = Math.max(0, limit.max - elsewhere); name = source.name; }
    }
  }
  // Kept for the combat they were made in: the step machine clears them as
  // the next combat begins and at the turn's end (no positional turn key, so
  // a seat-swapped view reads them too).
  for (const r of state?.blockLimits || []) {
    if (!opponentsOf(state, r.controller).includes(defender) || r.max >= room) continue;
    room = r.max; name = r.sourceName || null;
  }
  return { room, name };
};

export const blockLimitLive = (state, defender) => Number.isFinite(blockRoomFor(state, defender).room);

export const blockRoomError = (state, defender, count) => {
  const { room, name } = blockRoomFor(state, defender);
  if (count <= room) return null;
  return room === 0 ? `"${name}": no more creatures can block this combat.`
    : `"${name}": no more than ${room} creature${room === 1 ? '' : 's'} can block this combat.`;
};
