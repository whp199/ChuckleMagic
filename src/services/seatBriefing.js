// What a seat's prompt says about the state of the table, in words: whose
// turn and step it is, how many cards everyone has left, the commander damage
// every seat has taken, and — during combat — who is attacking whom, for how
// much, and whether it kills.
//
// The actor prompt used to print a step's name and every battlefield, and
// left the model to notice that three of those creatures were attacking it.
// The numbers here are the engine's: the projected damage is the real combat
// resolution run on a copy of the board, so first strike, trample, infect,
// anthems and prevention are counted as they will be counted.
//
// Every fact in here is public. `state` is the asked seat's own view, in which
// it is the seat "ai" (`viewFor`).

import { computeStatics } from '../engine/statics';
import { getStats, hasKeywordWithStatics } from './rules';
import { isUnblockableAttacker } from './combat';
import { resolveCombatDamage } from './combatResolve';
import { defenderOf } from '../engine/attackers';
import { lossReasonOf } from '../engine/elimination';
import { commanderEntries } from '../engine/commandZone';
import { playerCountersOf } from '../engine/playerCounters';
import { protectionFrom } from '../engine/targeting';
import { loyaltyOf } from '../engine/planeswalkers';
import { isCombatStep, normalizeStep } from '../engine/phases';
import { findPermanent, liveSeats, seatsOf, zoneKey } from '../engine/seats';

const ME = 'ai';
const zoneOf = (state, seat, suffix) => state?.[zoneKey(seat, suffix)] || [];

const STEP_WORDS = {
  untap: 'untap step', upkeep: 'upkeep step', draw: 'draw step', main1: 'first main phase',
  beginCombat: 'beginning of combat step', declareAttackers: 'declare attackers step',
  declareBlockers: 'declare blockers step', combatDamage: 'combat damage step', endCombat: 'end of combat step',
  main2: 'second main phase', end: 'end step', cleanup: 'cleanup step'
};

/** "It is your turn, first main phase." / "It is Liliana's turn, declare blockers step." */
export const turnInWords = (state, nameOf) => {
  const step = STEP_WORDS[normalizeStep(state?.currentPhase)] || String(state?.currentPhase || 'turn');
  return `It is ${state?.activePlayer === ME ? 'your' : `${nameOf(state?.activePlayer)}'s`} turn, ${step}.`;
};

// A commander's id outlives its being in the command zone; the record keeps
// the card. A stolen or merged one is found on the battlefield.
const commanderNameOf = (state, id) => {
  for (const seat of seatsOf(state)) {
    const entry = commanderEntries(state[zoneKey(seat, 'CommandZone')]).find(e => e.commander.instanceId === id);
    if (entry) return { name: entry.commander.name, seat };
  }
  const found = findPermanent(state, id);
  if (found) return { name: found.card.name, seat: found.card.owner || found.seat };
  const seat = seatsOf(state).find(s => String(id).startsWith(`${s}_`));
  return { name: null, seat: seat || null };
};

/**
 * The lines under the life totals: cards left per seat, and the commander
 * damage every live seat has taken from each commander.
 */
export const seatFacts = (state, nameOf) => {
  const seats = [ME, ...liveSeats(state).filter(s => s !== ME)];
  const left = seats.map(s => `${s === ME ? 'You' : nameOf(s)}: library ${zoneOf(state, s, 'Library').length}, hand ${zoneOf(state, s, 'Hand').length}`).join(' | ');
  const taken = (seat) => Object.entries(state?.commanderDamage?.[seat] || {}).filter(([, n]) => Number(n) > 0).map(([id, n]) => {
    const from = commanderNameOf(state, id);
    const whose = from.seat === ME ? 'your' : from.seat ? `${nameOf(from.seat)}'s` : 'a';
    return `${n} from ${whose} ${from.name ? `"${from.name}"` : 'commander'}`;
  });
  const mine = taken(ME);
  const others = seats.slice(1).map(s => ({ s, rows: taken(s) })).filter(o => o.rows.length);
  return `Cards left — ${left}\nCommander damage taken (21 from one commander loses the game) — You: ${mine.join(', ') || 'none'}` +
    others.map(o => ` | ${nameOf(o.s)}: ${o.rows.join(', ')}`).join('');
};

// What decides whether a creature can be blocked, and what its damage does.
const COMBAT_KEYWORDS = ['flying', 'menace', 'fear', 'intimidate', 'shadow', 'skulk', 'horsemanship',
  'swampwalk', 'islandwalk', 'forestwalk', 'mountainwalk', 'plainswalk', 'nonbasic landwalk',
  'trample', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'infect', 'toxic'];

const traitsOf = (card, statics) => {
  const traits = isUnblockableAttacker(card, statics) ? ["can't be blocked"] : [];
  COMBAT_KEYWORDS.forEach(k => { if (hasKeywordWithStatics(card, k, statics)) traits.push(k); });
  let from = [];
  try { from = [...(protectionFrom(card, statics) || [])]; } catch { /* an unreadable grant says nothing */ }
  if (from.length && from.every(q => typeof q === 'string')) traits.push(`protection from ${from.join(' and ')}`);
  return traits;
};

/**
 * The combat in progress, resolved on a copy with the blocks as they stand:
 * the damage each seat would be dealt and the reason it would lose, or null
 * when the board cannot be read.
 */
export const projectCombat = (state, staticsMap = null) => {
  try {
    const statics = staticsMap || computeStatics(state);
    const marks = seatsOf(state).flatMap(s => zoneOf(state, s, 'Battlefield')).filter(c => c.damageMarked > 0 || c.damageDeathtouch)
      .map(c => ({ instanceId: c.instanceId, total: c.damageMarked || 0, deathtouch: !!c.damageDeathtouch }));
    const damage = {};
    let now = { ...state, logHistory: [] }, step = { ...(state.pendingCombatDamage || {}) };
    for (let i = 0; i < 2 && step; i++) {
      const res = resolveCombatDamage(now, { priorMarked: marks, ...step, staticsMap: statics, preserveCombat: true });
      const batch = res.steps[0];
      batch.playerDamageByAttacker.forEach(hit => { damage[hit.defenderSeat] = (damage[hit.defenderSeat] || 0) + Math.max(0, Number(hit.amount) || 0); });
      now = batch.state;
      step = res.next;
    }
    return { damage, after: now };
  } catch {
    return null;
  }
};

const LOSS_WORDS = {
  life: () => 'its life reaches 0', poison: () => 'ten poison counters',
  commander: (loss) => `21 commander damage${loss.detail?.name ? ` from "${loss.detail.name}"` : ''}`
};

/**
 * The combat section, or '' outside combat and while nothing is attacking.
 * The attackers aimed at this seat come first, one line each with what decides
 * a block; the other fights are one line a seat.
 */
export const combatBrief = (state, nameOf, staticsMap = null) => {
  if (!isCombatStep(state?.currentPhase)) return '';
  const statics = staticsMap || computeStatics(state);
  const fights = new Map();
  for (const seat of liveSeats(state)) {
    for (const card of zoneOf(state, seat, 'Battlefield')) {
      if (!card?.attacking || card.phasedOut) continue;
      const defender = defenderOf(state, card, seat);
      if (!defender) continue;
      if (!fights.has(defender)) fights.set(defender, []);
      fights.get(defender).push({ card, seat });
    }
  }
  if (!fights.size) return '';

  const dealt = !!state.combatDamageComplete;
  const projected = dealt ? null : projectCombat(state, statics);
  const describe = ({ card, seat }, mine) => {
    const { power, toughness } = getStats(card, statics?.get?.(card.instanceId));
    const at = card.attackingWalkerId ? findPermanent(state, card.attackingWalkerId)?.card : null;
    const blockers = (card.blockedBy || []).map(id => findPermanent(state, id)?.card?.name).filter(Boolean);
    return [
      `"${card.name}" ${power}/${toughness}`,
      mine ? `controlled by ${seat === ME ? 'you' : nameOf(seat)}` : '',
      ...traitsOf(card, statics),
      at ? `attacking ${mine ? 'your' : 'the'} "${at.name}"${loyaltyOf(at) ? ` (${loyaltyOf(at)} loyalty)` : ''}` : '',
      (card.blockedBy || []).length ? `blocked${blockers.length ? ` by ${blockers.map(n => `"${n}"`).join(' and ')}` : ''}` : ''
    ].filter(Boolean).join(', ');
  };
  // Twelve identical Squirrels are one line and a number.
  const rows = (list, mine) => {
    const grouped = new Map();
    list.forEach(a => {
      const line = describe(a, mine), row = grouped.get(line) || { ids: [], n: 0 };
      row.n += 1; row.ids.push(a.card.instanceId);
      grouped.set(line, row);
    });
    return [...grouped].map(([line, { ids, n }]) => `${mine ? `[ID: ${ids.slice(0, 12).join(', ')}${ids.length > 12 ? ', …' : ''}] ` : ''}${line}${n > 1 ? ` (×${n})` : ''}`);
  };
  const outcome = (defender) => {
    if (dealt) return 'Combat damage has been dealt.';
    if (!projected) return '';
    const you = defender === ME, life = Number(state[zoneKey(defender, 'Life')]) || 0;
    const after = Number(projected.after[zoneKey(defender, 'Life')]) || 0;
    const poison = (playerCountersOf(projected.after, defender).poison || 0) - (playerCountersOf(state, defender).poison || 0);
    const declared = !!state.blocksDeclared || !!state.blocksDeclaredBy?.[defender];
    const loss = lossReasonOf(state, defender) ? null : lossReasonOf(projected.after, defender);
    const words = loss && (LOSS_WORDS[loss.reason]?.(loss) || loss.reason);
    return `${declared ? 'With the blocks as declared' : 'If nothing more is blocked'}, ${you ? 'you take' : `${nameOf(defender)} takes`} ${projected.damage[defender] || 0} damage` +
      ` (life ${life} -> ${after}${poison > 0 ? `, ${poison} more poison` : ''}). ` +
      (loss ? `LETHAL: ${you ? 'you lose the game' : `${nameOf(defender)} loses the game`} (${you ? words.replace('its life', 'your life') : words}).` : 'Not lethal.');
  };

  const lines = ['-- COMBAT NOW --'];
  if (fights.has(ME)) {
    lines.push('Attacking YOU:', ...rows(fights.get(ME), true), outcome(ME));
  } else lines.push('Nothing is attacking you.');
  for (const [defender, list] of fights) {
    if (defender === ME) continue;
    lines.push(`Attacking ${nameOf(defender)}: ${rows(list, false).join('; ')}. ${outcome(defender)}`);
  }
  return lines.filter(Boolean).join('\n');
};
