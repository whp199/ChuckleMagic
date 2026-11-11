// 0.8.4 S18 — phasing (CR 702.26). Teferi's Protection, Slip Out the Back,
// Talon Gates of Madara.
//
// "While phased out, it's treated as though it doesn't exist." This engine
// has hundreds of scans over the battlefield arrays — statics, triggers,
// counts, SBAs, the AI's board reads — and teaching each to skip a flag is
// exactly the kind of change that ships half done. So a phased-out permanent
// is not flagged in place: it is MOVED to a holding zone per seat
// (`playerPhasedOut` / `aiPhasedOut` / `ai2PhasedOut` …) that nothing else
// reads, and moved back at the beginning of its controller's next untap step,
// before that step untaps (CR 702.26b — it untaps normally). The object
// itself is preserved whole: tapped state, counters, attachments, control
// stamps. Not a zone change: no leaves/enters event fires, freshOnEntry never
// runs, summoning sickness is untouched, a token survives it.
//
// Anything attached to a phased-out permanent phases out "indirectly"
// (702.26c) and phases in with it (702.26e) — an Aura or Equipment on any
// seat's battlefield travels in the same holding entry as its host and
// returns to the battlefield it left, which `phasedOutFrom` records. Without
// this the CR 704.5m sweep would bin every Aura the moment its host vanished.
//
// Combat flags are cleared on the way out: a permanent that phases out is
// removed from combat (702.26d), and a stale `attacking` on the way back
// would put it in the next combat's attacker list unasked.
//
// Four-seat series, wave 1: every battlefield and holding zone at the table
// is reached through the seat vocabulary (`seatsOf`, `zoneKey`); the side
// token is read with the 'player' bias this module always had (anything that
// is not a seat id or the legacy 'AI' token is the player's).

import { seatsOf, zoneKey, asSeat, labelFor } from './seats';
import {settleLinkedControl} from './linkedControl';
import {effectiveStats, computeStatics} from './statics';
import {hasKeywordWithStatics} from '../services/rules';

const seatFor = (side) => asSeat(side, 'player');
const fieldKeyFor = (side) => zoneKey(seatFor(side), 'Battlefield');
export const phasedKeyFor = (side) => zoneKey(seatFor(side), 'PhasedOut');

const WHO = (side) => labelFor(seatFor(side));

const clearCombat = (card) => {
  const next = { ...card };
  delete next.attacking;
  delete next.proposedAttack;
  delete next.attackingWalkerId;
  delete next.proposedWalkerId;
  delete next.blocking;
  delete next.blockedBy;
  return next;
};

/**
 * Phase out the permanents with these ids, wherever they sit, with
 * everything attached to them. Each permanent is held by the seat whose
 * battlefield it was on (its controller): that is whose untap step brings
 * it back. Returns { state, phased } — `phased` is the list of names moved,
 * empty when none of the ids was on a battlefield (nothing is invented).
 */
export const phaseOutPermanents = (state, ids, { log = true, until = null } = {}) => {
  const want = new Set((ids || []).filter(Boolean));
  if (want.size === 0) return { state, phased: [] };
  const seats = seatsOf(state);
  const fields = Object.fromEntries(seats.map(s => [s, [...(state[zoneKey(s, 'Battlefield')] || [])]]));
  const all = seats.flatMap(s => fields[s].map(c => ({ c, side: s })));
  // The direct set, then everything attached to it, to a fixed point (an
  // Aura on an Equipment on the creature).
  const direct = new Set(all.filter(x => want.has(x.c.instanceId)).map(x => x.c.instanceId));
  if (direct.size === 0) return { state, phased: [] };
  const moving = new Set(direct);
  let grew = true;
  while (grew) {
    grew = false;
    all.forEach(({ c }) => {
      if (!moving.has(c.instanceId) && c.attachedTo && moving.has(c.attachedTo)) {
        moving.add(c.instanceId);
        grew = true;
      }
    });
  }
  // Which holding zone: a directly phased permanent's own seat; an attachment
  // follows its host's zone (its host may be on another seat's battlefield).
  const zoneOf = (card) => {
    if (direct.has(card.instanceId)) return all.find(x => x.c.instanceId === card.instanceId).side;
    const host = all.find(x => x.c.instanceId === card.attachedTo);
    return host ? zoneOf(host.c) : all.find(x => x.c.instanceId === card.instanceId).side;
  };
  const held = Object.fromEntries(seats.map(s => [s, [...(state[zoneKey(s, 'PhasedOut')] || [])]]));
  const phased = [];
  const logs = [];
  seats.forEach(side => {
    fields[side] = fields[side].filter(c => {
      if (!moving.has(c.instanceId)) return true;
      const stats=effectiveStats(state,c);
      held[zoneOf(c)].push({ ...clearCombat(c), lastKnownPower:stats.power, lastKnownToughness:stats.toughness, phasedOut: true, phasedOutFrom: side,
        // EDHREC cluster 394 — held until its source leaves (Oubliette); only the direct one is tapped.
        ...(until ? { phasedOutUntil: { sourceId: until.sourceId, sourceEnteredAt: until.sourceEnteredAt ?? null, sourceName: until.sourceName || null,
          ...(until.tap && direct.has(c.instanceId) ? { tap: true } : {}) } } : {}) });
      phased.push(c.name);
      if (log) {
        logs.push(direct.has(c.instanceId)
          ? `[Phasing] ${WHO(side)}'s "${c.name}" phases out.`
          : `[Phasing] "${c.name}" phases out with the permanent it is attached to.`);
      }
      return false;
    });
  });
  const next = { ...state };
  seats.forEach(s => { next[zoneKey(s, 'Battlefield')] = fields[s]; });
  seats.forEach(s => { next[zoneKey(s, 'PhasedOut')] = held[s]; });
  next.logHistory = [...(state.logHistory || []), ...logs];
  return { state: settleLinkedControl(next), phased };
};

/** Every permanent `side` controls (battlefields never mix here: a controlled permanent is on its controller's battlefield). */
export const phaseOutAllOf = (state, side, opts) =>
  phaseOutPermanents(state, (state?.[fieldKeyFor(side)] || []).map(c => c.instanceId), opts);

/**
 * EDHREC cluster 538 — the phasing keyword (CR 702.26a): the phased-in
 * permanents with phasing `side` controls, which phase out as its untap step
 * begins (services/gameEngine.js). A permanent that lost its abilities has none.
 */
export const phasingPermanentIds = (state, side) => {
  const field = state?.[fieldKeyFor(side)] || [];
  // No permanent at the table prints or grants the word: nothing to compute.
  if (!seatsOf(state).some(s => (state[zoneKey(s, 'Battlefield')] || []).some(c => /\bphasing\b/i.test(c.rulesText || '') || c.tempKeywordGrants?.length))) return [];
  const statics = computeStatics(state);
  return field.filter(c => !c.phasedOut && hasKeywordWithStatics(c, 'phasing', statics)).map(c => c.instanceId);
};

/**
 * The beginning of `side`'s untap step: everything that seat holds phases
 * in, back onto the battlefield it left, before the untap itself runs. Same
 * object when nothing is held.
 */
export const phaseInFor = (state, side) => {
  const key = phasedKeyFor(side);
  const held = state?.[key] || [];
  if (held.length === 0) return state;
  const seats = seatsOf(state);
  const fields = Object.fromEntries(seats.map(s => [s, [...(state[zoneKey(s, 'Battlefield')] || [])]]));
  const logs = [];
  // EDHREC cluster 394 — a permanent held until its source leaves stays held.
  const staying = held.filter(card => card.phasedOutUntil);
  if (staying.length === held.length) return state;
  held.filter(card => !card.phasedOutUntil).forEach(card => {
    const back = { ...card };
    // The battlefield it left. An entry stamped with no seat reads as the
    // player's, as it always did; one naming a seat not at this table goes
    // back to the holder's own battlefield rather than to a key nobody reads.
    const stamped = asSeat(back.phasedOutFrom, 'player');
    const from = seats.includes(stamped) ? stamped : seatFor(side);
    delete back.phasedOut;
    delete back.phasedOutFrom;
    delete back.lastKnownPower;
    delete back.lastKnownToughness;
    fields[from].push(back);
    logs.push(`[Phasing] "${card.name}" phases in.`);
  });
  const next = { ...state };
  seats.forEach(s => { next[zoneKey(s, 'Battlefield')] = fields[s]; });
  next[key] = staying;
  next.logHistory = [...(state.logHistory || []), ...logs];
  return next;
};

/**
 * EDHREC cluster 394 — "phases out until this enchantment leaves the
 * battlefield. Tap that creature as it phases in this way." (Oubliette): a
 * held permanent stamped `phasedOutUntil` phases in once its source is no
 * longer on the battlefield (a source that phased out has not left it), the
 * direct one tapped when the stamp says so. Read with the state-based
 * actions; the same object when nothing is released.
 */
export const settleLinkedPhasing = (state) => {
  const seats = seatsOf(state);
  if (!seats.some(s => (state[zoneKey(s, 'PhasedOut')] || []).some(c => c.phasedOutUntil))) return state;
  const present = until => seats.some(s => ['Battlefield', 'PhasedOut'].some(zone => (state[zoneKey(s, zone)] || [])
    .some(c => c.instanceId === until.sourceId && (c.enteredAt ?? null) === (until.sourceEnteredAt ?? null))));
  const fields = Object.fromEntries(seats.map(s => [s, [...(state[zoneKey(s, 'Battlefield')] || [])]]));
  const logs = [];
  let changed = false;
  const next = { ...state };
  seats.forEach(side => {
    const held = state[zoneKey(side, 'PhasedOut')] || [];
    const kept = held.filter(card => {
      if (!card.phasedOutUntil || present(card.phasedOutUntil)) return true;
      const back = { ...card, ...(card.phasedOutUntil.tap ? { tapped: true } : {}) };
      const stamped = asSeat(back.phasedOutFrom, 'player');
      const from = seats.includes(stamped) ? stamped : seatFor(side);
      delete back.phasedOut; delete back.phasedOutFrom; delete back.lastKnownPower; delete back.lastKnownToughness; delete back.phasedOutUntil;
      fields[from].push(back);
      logs.push(`[Phasing] "${card.name}" phases in${card.phasedOutUntil.tap ? ' tapped' : ''}${card.phasedOutUntil.sourceName ? ` — "${card.phasedOutUntil.sourceName}" left the battlefield` : ''}.`);
      changed = true;
      return false;
    });
    next[zoneKey(side, 'PhasedOut')] = kept;
  });
  if (!changed) return state;
  seats.forEach(s => { next[zoneKey(s, 'Battlefield')] = fields[s]; });
  next.logHistory = [...(state.logHistory || []), ...logs];
  return next;
};
