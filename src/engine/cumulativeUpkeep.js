// EDHREC cluster 554 — cumulative upkeep paid by doing something (CR 702.24a:
// "put an age counter on this permanent, then sacrifice it unless you pay
// [cost] for each age counter on it"). Braid of Fire's "—Add {R}", Phyrexian
// Soulgorger's "—Sacrifice a creature", Wall of Shards' "—An opponent gains
// 1 life", Karplusan Minotaur's "—Flip a coin" … are each done once per age
// counter. A payment is all or nothing (CR 118.3): N sacrifices or discards
// need N cards, a counter on "a creature an opponent controls" needs one to
// exist. Each time a payment names an opponent or their creature, the payer
// picks again — the human is asked once per age counter. The mana and life
// forms stay in upkeepPayments.js; this module is the action form's choices.
// A LEAF beside it: it reads state and returns mutations.

import { zoneKey, opponentsOf, labelFor } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';

const payment = item => item.card.upkeepPayment;
const sourceOf = (state, item) => (state[zoneKey(item.controller, 'Battlefield')] || []).find(c => c.instanceId === payment(item).cardId) || null;

/** The cards a sacrifice or a discard may take, or the choices each payment picks among (seats, or opposing creatures). */
export const cumulativeActionCandidates = (state, item) => {
  const cost = payment(item).cost, side = item.controller;
  if (cost.action === 'discard') return state[zoneKey(side, 'Hand')] || [];
  if (cost.action === 'sacrifice') {
    // The permanent itself is never offered: sacrificing it to pay for it is the "don't pay" answer with extra losses.
    const statics = computeStatics(state);
    return (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && c.instanceId !== payment(item).cardId &&
      new RegExp(`\\b${cost.cardType}\\b`, 'i').test(effectiveTypeLine(c, statics)));
  }
  if (cost.action === 'opponentLife' || cost.action === 'opponentToken') return opponentsOf(state, side);
  if (cost.action === 'opponentCounter') {
    const statics = computeStatics(state);
    return opponentsOf(state, side).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))));
  }
  return [];
};
/** How the human answers: a card set (sacrifice, discard), one pick per payment (an opponent or their creature), or a plain yes. */
export const cumulativeActionMode = cost => ['sacrifice', 'discard'].includes(cost?.action) ? 'cards'
  : ['opponentLife', 'opponentToken', 'opponentCounter'].includes(cost?.action) ? 'each' : 'plain';

/** Can the payment be made `age` times right now? */
export const cumulativeActionPayable = (state, item) => {
  const cost = payment(item).cost, n = payment(item).age, mode = cumulativeActionMode(cost);
  if (mode === 'cards') return cumulativeActionCandidates(state, item).length >= n;
  if (mode === 'each') return cumulativeActionCandidates(state, item).length > 0;
  if (cost.action === 'selfCounter') return !!sourceOf(state, item);
  return true;
};

/** A pick's name for the human's prompt. */
export const cumulativeActionLabel = (state, item, pick) => {
  const cost = payment(item).cost;
  if (cost.action === 'opponentLife') return `${labelFor(pick)} gains ${cost.amount} life`;
  if (cost.action === 'opponentToken') return `${labelFor(pick)} creates a ${cost.token.power}/${cost.token.toughness} ${cost.token.subtype}`;
  const owner = opponentsOf(state, item.controller).find(seat => (state[zoneKey(seat, 'Battlefield')] || []).some(c => c.instanceId === pick.instanceId));
  return `A +1/+1 counter on ${pick.name} (${labelFor(owner)})`;
};

/** The payment as mutations: `picks` are card ids (cards mode), one seat or creature id per payment (each mode), or nothing. */
export const cumulativeActionMutations = (state, item, picks = []) => {
  const cost = payment(item).cost, n = payment(item).age, side = item.controller, name = payment(item).sourceName;
  switch (cost.action) {
    case 'addMana': return [{ type: 'ADD_MANA', controller: side, mana: { [cost.color]: n } }];
    case 'draw': return [{ type: 'DRAW_CARDS', controller: side, amount: n }];
    case 'flip': return [{ type: 'COIN_FLIP', controller: side, count: n, sourceName: name }];
    case 'selfCounter': return [{ type: 'ADD_COUNTER', cardId: payment(item).cardId, counterType: cost.counterType, amount: n }];
    case 'sacrifice': return picks.map(id => ({ type: 'MOVE_CARD', cardId: id, to: 'graveyard', controller: side, sacrifice: true }));
    // An engine seat's discard is the applier's own shed heuristic; the human's is the cards it chose.
    case 'discard': return [{ type: 'DISCARD', controller: side, amount: n, ...(picks.length ? { cardIds: picks } : {}) }];
    case 'opponentLife': return picks.map(seat => ({ type: 'CHANGE_LIFE', target: seat, amount: cost.amount, isDamage: false }));
    case 'opponentToken': return picks.map(seat => ({ type: 'CREATE_TOKEN', controller: seat, amount: 1, name: `${cost.token.subtype} Token`,
      typeLine: `Token Creature — ${cost.token.subtype}`, power: cost.token.power, toughness: cost.token.toughness, color: cost.token.color, colors: cost.token.colors }));
    case 'opponentCounter': return picks.map(id => ({ type: 'ADD_COUNTER', cardId: id, counterType: cost.counterType, amount: 1 }));
    default: return [];
  }
};

/**
 * Whether a seat the engine answers for pays, and with what: the picks, or
 * null to let the permanent go. Free payments are made; a cost that grows
 * against the seat is paid while it is small — two sacrifices of cheaper
 * creatures, keeping five lands, a creature that survives its counters. The
 * opponent it helps is the one with the least life; the counter goes on
 * the weakest opposing creature.
 */
export const cumulativeActionPolicy = (state, item) => {
  if (!cumulativeActionPayable(state, item)) return null;
  const cost = payment(item).cost, n = payment(item).age, side = item.controller, source = sourceOf(state, item);
  const cards = cumulativeActionCandidates(state, item);
  switch (cost.action) {
    case 'addMana': return [];
    case 'flip': return n <= 3 ? [] : null;
    case 'draw': return n <= 3 && (state[zoneKey(side, 'Library')] || []).length > n + 7 ? [] : null;
    case 'selfCounter': return source && Number(effectiveStats(state, source).toughness) > n ? [] : null;
    case 'discard': return n <= 2 ? [] : null;
    case 'sacrifice': {
      const cheapest = [...cards].filter(c => !c.isCommander).sort((a, b) => Number(!!b.isToken) - Number(!!a.isToken) || (a.cmc || 0) - (b.cmc || 0)).slice(0, n);
      if (n > 2 || cheapest.length < n) return null;
      if (cost.cardType === 'land') return cards.length - n >= 5 ? cheapest.map(c => c.instanceId) : null;
      return cheapest.every(c => (c.cmc || 0) < (source?.cmc || 0)) ? cheapest.map(c => c.instanceId) : null;
    }
    case 'opponentLife': case 'opponentToken': {
      if (n > (cost.action === 'opponentLife' ? 4 : 2)) return null;
      const seat = [...cards].sort((a, b) => (state[zoneKey(a, 'Life')] || 0) - (state[zoneKey(b, 'Life')] || 0))[0];
      return Array(n).fill(seat);
    }
    case 'opponentCounter': {
      if (n > 2) return null;
      const weakest = [...cards].sort((a, b) => Number(effectiveStats(state, a).power) - Number(effectiveStats(state, b).power))[0];
      return Array(n).fill(weakest.instanceId);
    }
    default: return null;
  }
};
