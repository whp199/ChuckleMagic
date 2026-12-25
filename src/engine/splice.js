// EDHREC cluster 559 — Splice (CR 702.47): casting-time reveal/cost/target
// planning, stack-item records, ordered resolution with CR 608.2b fizzle
// handling, practice AI policy, and Fell Beast's Shriek / Minamo's Meddling support.

import { parseSpliceSpec, canSpliceOntoSpell, soleEachOpponentTapGoad } from './spliceShape';
export { soleEachOpponentTapGoad };
import {
  compiledSpellEffects, compiledSpellTargetSpec, fixedSpellTargetSpec,
  sequencedSpellTargetSpecs, toMutations,
  soleChosenColorProtection, chosenColorProtectionWithRiders
} from './abilities';
import { protectionColorOptions } from './protectionColor';
import { zoneTargetCandidates, zoneTargetLegal } from './zoneTargets';
import { legalPlayerTargets, isLifeLocked } from './playerProtection';
import { fixedTargetLegal, fixedTargetCandidates } from './fixedTargets';
import { matchEffect, getEffectTargetSpec, targetedReanimateSpell } from './effects';
import { candidatesFor } from './abilityCosts';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import {
  zoneKey, seatsOf, opponentsOf, findPermanent, seatOfPermanent,
  seatIsHuman, isEliminated, labelFor
} from './seats';
import { registerResumer } from './resumers';
import { askEachSeat, hasOpenRequest } from './requests';
import { addCosts, solveManaPayment } from '../services/rules';

/** True when `card` has a supported splice cost and executable spell effects. */
export const spliceableCardSupported = (card) => {
  const spec = parseSpliceSpec(card);
  if (!spec || !spec.supported) return false;
  if (compiledSpellEffects(card).length > 0) return true;
  return !!matchEffect(card);
};

/** Cards in `controller`'s hand that can legally splice onto `hostCard`. */
export const spliceCandidates = (hostCard, state, controller) => {
  if (!hostCard || !state || !controller || hostCard.castFaceDown) return [];
  const hand = state[zoneKey(controller, 'Hand')] || [];
  return hand.filter(c => canSpliceOntoSpell(c, hostCard) && spliceableCardSupported(c));
};

/** Target specification for a splice card's own text, or null when untargeted. */
export const spliceTargetSpec = (spliceCard, state = null, controller = 'player', hostCard = null) => {
  if (!spliceCard) return null;
  const source = hostCard || spliceCard;
  const fixed = state ? fixedSpellTargetSpec(spliceCard, state, controller) : null;
  if (fixed) return { ...fixed, kind: 'fixedTargets', sourceCard: source };
  const seq = sequencedSpellTargetSpecs(spliceCard);
  if (seq) return { kind: 'sequenced', specs: seq, sourceCard: source };
  if (targetedReanimateSpell(spliceCard)) {
    const legendary = /\blegendary creature\b/i.test(spliceCard.rulesText || '');
    return {
      zone: 'graveyard',
      ownSideOnly: true,
      beneficialTarget: true,
      hint: legendary ? 'legendary creature card in your graveyard' : 'creature card in your graveyard',
      sourceCard: source,
      legal: (c) => /\bcreature\b/i.test(c?.typeLine || '') && (!legendary || /\blegendary\b/i.test(c?.typeLine || ''))
    };
  }
  const eff = matchEffect(spliceCard);
  if (eff?.id === 'recursion-to-hand' && /\btarget\b/i.test(spliceCard.rulesText || '')) {
    return {
      zone: 'graveyard',
      ownSideOnly: true,
      beneficialTarget: true,
      hint: 'creature card in your graveyard',
      sourceCard: source,
      legal: (c) => /\bcreature\b/i.test(c?.typeLine || '')
    };
  }
  const compiled = compiledSpellTargetSpec(spliceCard);
  if (compiled) return { ...compiled, sourceCard: source };
  const registry = getEffectTargetSpec(spliceCard);
  if (registry) return { zone: 'battlefield', ...registry, sourceCard: source };
  return null;
};

/** Legal target candidates for a single splice card cast onto `hostCard`. */
export const spliceTargetCandidates = (spliceCard, state, controller, hostCard = null) => {
  const spec = spliceTargetSpec(spliceCard, state, controller, hostCard);
  if (!spec || !state) return [];
  const source = hostCard || spliceCard;
  if (spec.kind === 'fixedTargets') return fixedTargetCandidates(state, spliceCard, controller);
  if (spec.zone === 'players') {
    return legalPlayerTargets(state, controller, source)
      .filter(s => !spec.opponentOnly || s !== controller)
      .map(s => ({ instanceId: s, name: labelFor(s), owner: s, isPlayerTarget: true }));
  }
  if (spec.zone === 'graveyard' || spec.zone === 'damageTargets' || spec.zone === 'stack') {
    return zoneTargetCandidates(state, { ...spec, sourceCard: source }, controller);
  }
  const statics = computeStatics(state);
  const seats = spec.ownSideOnly ? [controller] : spec.opponentOnly ? opponentsOf(state, controller) : seatsOf(state);
  return seats.flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && spec.legal(c, statics, state, controller, source) && canTarget(source, controller, c, seat, statics, 'spell')));
};

const targetIsLegalForSpec = (state, spec, controller, source, targetId, targetIds) => {
  if (!spec) return true;
  if (spec.kind === 'fixedTargets') {
    const ids = Array.isArray(targetIds) ? targetIds : (targetId ? [targetId] : []);
    if (ids.length < (spec.min ?? 1) || ids.length > (spec.max ?? ids.length)) return false;
    if (new Set(ids).size !== ids.length) return false;
    return ids.every(id => fixedTargetLegal(state, source, controller, id, spec));
  }
  if (!targetId) return false;
  if (spec.zone === 'graveyard') {
    const pool = zoneTargetCandidates(state, { ...spec, sourceCard: source }, controller);
    return pool.some(c => c.instanceId === targetId);
  }
  if (spec.zone === 'players') {
    return legalPlayerTargets(state, controller, source).includes(targetId) &&
      (!spec.opponentOnly || targetId !== controller);
  }
  if (spec.zone === 'damageTargets' || spec.zone === 'stack') {
    return zoneTargetLegal(state, { ...spec, sourceCard: source }, controller, targetId);
  }
  const found = findPermanent(state, targetId);
  if (!found || found.card.phasedOut) return false;
  const statics = computeStatics(state);
  if (spec.ownSideOnly && found.seat !== controller) return false;
  if (spec.opponentOnly && found.seat === controller) return false;
  if (!spec.legal(found.card, statics, state, controller, source)) return false;
  return canTarget(source, controller, found.card, found.seat, statics, 'spell');
};

/** Normalize `action.splices` or `action.spliceIds` and validate eligibility. */
export const normalizeSplices = (hostCard, state, controller, action = {}) => {
  const rawList = Array.isArray(action?.splices)
    ? action.splices
    : Array.isArray(action?.spliceIds)
      ? action.spliceIds.map(cardId => ({ cardId }))
      : [];
  if (rawList.length === 0) return { ok: true, entries: [] };
  if (hostCard?.castFaceDown) {
    return { ok: false, reason: `Cannot splice onto face-down "${hostCard.name}".` };
  }
  const hand = state?.[zoneKey(controller, 'Hand')] || [];
  const seen = new Set();
  const entries = [];
  for (const raw of rawList) {
    const cardId = typeof raw === 'string' ? raw : raw?.cardId;
    if (!cardId || typeof cardId !== 'string') {
      return { ok: false, reason: 'Splice entry must specify a valid cardId in your hand.' };
    }
    if (seen.has(cardId)) {
      return { ok: false, reason: 'Each card in hand can be spliced onto a spell at most once (CR 702.47b).' };
    }
    seen.add(cardId);
    if (cardId === hostCard?.instanceId) {
      return { ok: false, reason: `"${hostCard.name}" cannot be spliced onto itself.` };
    }
    const spliceCard = hand.find(c => c.instanceId === cardId);
    if (!spliceCard) {
      return { ok: false, reason: `Splice card ${cardId} is not in ${labelFor(controller)}'s hand.` };
    }
    const spec = parseSpliceSpec(spliceCard);
    if (!spec) {
      return { ok: false, reason: `"${spliceCard.name}" does not have a splice ability.` };
    }
    if (!spec.supported) {
      return { ok: false, reason: `"${spliceCard.name}" has an unsupported splice cost (${spec.rawCost}).` };
    }
    if (!canSpliceOntoSpell(spliceCard, hostCard)) {
      const want = spec.scope === 'arcane' ? 'an Arcane spell' : 'an instant or sorcery spell';
      return { ok: false, reason: `"${spliceCard.name}" can only be spliced onto ${want}, not "${hostCard.name}".` };
    }
    if (!spliceableCardSupported(spliceCard)) {
      return { ok: false, reason: `"${spliceCard.name}"'s spliced spell effect is not supported by the engine.` };
    }
    entries.push({
      ...(typeof raw === 'object' && raw ? raw : {}),
      cardId,
      card: spliceCard,
      spec
    });
  }
  return { ok: true, entries };
};

/** Combined mana cost of all spliced entries, or null if none require mana. */
export const spliceManaCost = (entries = []) => {
  let sum = null;
  for (const entry of entries) {
    const cost = entry?.spec?.manaCost || parseSpliceSpec(entry?.card || entry)?.manaCost;
    if (cost) sum = sum ? addCosts(sum, cost) : cost;
  }
  return sum;
};

/**
 * Validate splice targets and non-mana splice costs (with non-overlapping resource reservations).
 * Auto-selects missing non-mana cost IDs when `autoFill` is true (e.g., AI actions).
 */
export const validateAndPlanSplices = (hostCard, state, controller, action = {}, opts = {}) => {
  const { payment = null, reserved = {}, autoFill = true } = opts;
  const norm = normalizeSplices(hostCard, state, controller, action);
  if (!norm.ok) return norm;
  const entries = norm.entries;
  if (!entries.length) {
    return {
      ok: true, entries: [],
      reservedSacrificeIds: [], reservedReturnIds: [], reservedTapIds: [],
      reservedExileIds: [], reservedDiscardIds: [], lifeCost: 0
    };
  }

  const usedSac = new Set(reserved.sacrificeIds || []);
  const usedRet = new Set(reserved.returnIds || []);
  const usedTap = new Set(reserved.tapIds || []);
  const usedExile = new Set(reserved.exileIds || []);
  const usedDiscard = new Set(reserved.discardIds || []);
  const splicedHandIds = new Set(entries.map(e => e.cardId));
  const discardConflict = entries.find(e => usedDiscard.has(e.cardId));
  if (discardConflict) {
    return { ok: false, reason: `"${discardConflict.card.name}" cannot be both spliced and discarded or exiled from hand as a cost.` };
  }

  // Payment tapPlan conflicts
  const manaTapIds = new Set((payment?.tapPlan || []).filter(t => !t.preFloated || t.sacrifice).map(t => t.instanceId));
  const manaSacIds = new Set((payment?.tapPlan || []).filter(t => t.sacrifice).map(t => t.instanceId));

  const reservedLife = Number(reserved.lifeCost) || 0;
  let lifeCost = 0;
  const manaLife = Math.max(0, Number(payment?.lifePaid) || 0);
  const availableLife = (Number(state?.[zoneKey(controller, 'Life')]) || 0) - manaLife;
  const planned = [];

  for (const entry of entries) {
    const spliceCard = entry.card;
    // 1. Validate targets (CR 702.47b: required choices must be legal)
    const tSpec = spliceTargetSpec(spliceCard, state, controller, hostCard);
    if (tSpec) {
      if (tSpec.kind === 'fixedTargets') {
        const ids = Array.isArray(entry.targetCardIds) ? entry.targetCardIds : (entry.targetCardId ? [entry.targetCardId] : []);
        if (!targetIsLegalForSpec(state, tSpec, controller, hostCard, null, ids)) {
          return { ok: false, reason: `"${spliceCard.name}" requires ${tSpec.min} legal ${tSpec.types?.join(' or ') || 'target'}(s) when spliced.` };
        }
      } else if (!targetIsLegalForSpec(state, tSpec, controller, hostCard, entry.targetCardId, entry.targetCardIds)) {
        return { ok: false, reason: `"${spliceCard.name}" requires a legal ${tSpec.hint || 'target'} when spliced.` };
      }
    }

    // 2. Validate non-mana splice costs
    const extra = entry.spec.extraCosts || [];
    const entrySacIds = [];
    const entryRetIds = [];
    const entryTapIds = [];
    const entryExileIds = [];
    const entryDiscardIds = [];
    const entryOpponentGains = [];

    for (const atom of extra) {
      if (atom.kind === 'life') {
        lifeCost += atom.amount;
        if (isLifeLocked(state, controller)) {
          return { ok: false, reason: `"${spliceCard.name}": your life total cannot change, so you cannot pay ${atom.amount} life.` };
        }
        if (reservedLife + lifeCost > availableLife) {
          return { ok: false, reason: `"${spliceCard.name}": you do not have ${reservedLife + lifeCost} life available.` };
        }
      } else if (atom.kind === 'opponentLife') {
        const liveOpps = opponentsOf(state, controller).filter(s => !isEliminated(state, s));
        if (!liveOpps.length) {
          return { ok: false, reason: `"${spliceCard.name}": no live opponent to gain life.` };
        }
        let opp = entry.chosenPlayer;
        if (!opp && autoFill) {
          opp = [...liveOpps].sort((a, b) => (Number(state[zoneKey(b, 'Life')]) || 0) - (Number(state[zoneKey(a, 'Life')]) || 0))[0];
        }
        if (!opp || !liveOpps.includes(opp)) {
          return { ok: false, reason: `"${spliceCard.name}": choose a live opponent to gain ${atom.amount} life.` };
        }
        entryOpponentGains.push({ seat: opp, amount: atom.amount });
      } else if (atom.kind === 'sacrifice') {
        const count = atom.count ?? 1;
        const usedSet = atom.returnToHand ? usedRet : usedSac;
        const pool = candidatesFor(state, controller, atom, spliceCard)
          .filter(c => c.instanceId !== hostCard.instanceId && !usedSac.has(c.instanceId) && !usedRet.has(c.instanceId));
        const supplied = atom.returnToHand ? entry.returnIds ?? entry.sacrificeIds : entry.sacrificeIds;
        let chosen;
        if (Array.isArray(supplied)) {
          chosen = supplied;
        } else if (autoFill) {
          chosen = [...pool]
            .sort((a, b) => Number(!!b.tapped) - Number(!!a.tapped) || (Number(a.cmc) || 0) - (Number(b.cmc) || 0) || (Number(a.power) || 0) - (Number(b.power) || 0))
            .slice(0, count).map(c => c.instanceId);
        } else {
          chosen = [];
        }
        if (chosen.length !== count || new Set(chosen).size !== count || chosen.some(id => !pool.some(c => c.instanceId === id))) {
          const verb = atom.returnToHand ? 'return to hand' : 'sacrifice';
          return { ok: false, reason: `"${spliceCard.name}" splice cost requires ${count} ${atom.filter}(s) to ${verb}.` };
        }
        if (chosen.some(id => manaSacIds.has(id) || (!atom.returnToHand && manaTapIds.has(id)))) {
          return { ok: false, reason: `A permanent cannot pay both mana and "${spliceCard.name}"'s splice cost.` };
        }
        chosen.forEach(id => usedSet.add(id));
        if (atom.returnToHand) entryRetIds.push(...chosen);
        else entrySacIds.push(...chosen);
      } else if (atom.kind === 'tapOther') {
        const count = atom.count ?? 1;
        const pool = candidatesFor(state, controller, atom, spliceCard)
          .filter(c => c.instanceId !== hostCard.instanceId && !usedTap.has(c.instanceId) && !usedSac.has(c.instanceId) && !usedRet.has(c.instanceId));
        const supplied = entry.tapIds;
        let chosen;
        if (Array.isArray(supplied)) {
          chosen = supplied;
        } else if (autoFill) {
          chosen = [...pool]
            .sort((a, b) => Number(!!b.summoningSickness) - Number(!!a.summoningSickness) || (Number(a.power) || 0) - (Number(b.power) || 0))
            .slice(0, count).map(c => c.instanceId);
        } else {
          chosen = [];
        }
        if (chosen.length !== count || new Set(chosen).size !== count || chosen.some(id => !pool.some(c => c.instanceId === id))) {
          return { ok: false, reason: `"${spliceCard.name}" splice cost requires ${count} untapped ${atom.filter}(s) to tap.` };
        }
        if (chosen.some(id => manaTapIds.has(id))) {
          return { ok: false, reason: `A creature cannot be tapped both for mana and for "${spliceCard.name}"'s splice cost.` };
        }
        chosen.forEach(id => usedTap.add(id));
        entryTapIds.push(...chosen);
      } else if (atom.kind === 'exile') {
        const count = atom.count ?? 1;
        const pool = (state[zoneKey(controller, 'Graveyard')] || [])
          .filter(c => c.instanceId !== hostCard.instanceId && !usedExile.has(c.instanceId));
        const supplied = entry.exileIds;
        let chosen;
        if (Array.isArray(supplied)) {
          chosen = supplied;
        } else if (autoFill) {
          chosen = [...pool].sort((a, b) => (a.cmc || 0) - (b.cmc || 0)).slice(0, count).map(c => c.instanceId);
        } else {
          chosen = [];
        }
        if (chosen.length !== count || new Set(chosen).size !== count || chosen.some(id => !pool.some(c => c.instanceId === id))) {
          return { ok: false, reason: `"${spliceCard.name}" splice cost requires ${count} card(s) in your graveyard to exile.` };
        }
        chosen.forEach(id => usedExile.add(id));
        entryExileIds.push(...chosen);
      } else if (atom.kind === 'discard') {
        const count = atom.amount ?? 1;
        const pool = (state[zoneKey(controller, 'Hand')] || [])
          .filter(c => c.instanceId !== hostCard.instanceId && !splicedHandIds.has(c.instanceId) && !usedDiscard.has(c.instanceId) &&
            (!atom.filter || (atom.filter === 'land' && /\bland\b/i.test(c.typeLine || ''))));
        const supplied = entry.discardIds;
        let chosen;
        if (Array.isArray(supplied)) {
          chosen = supplied;
        } else if (autoFill) {
          chosen = [...pool].sort((a, b) => (a.cmc || 0) - (b.cmc || 0)).slice(0, count).map(c => c.instanceId);
        } else {
          chosen = [];
        }
        if (chosen.length !== count || new Set(chosen).size !== count || chosen.some(id => !pool.some(c => c.instanceId === id))) {
          return { ok: false, reason: `"${spliceCard.name}" splice cost requires ${count} card(s) to discard.` };
        }
        chosen.forEach(id => usedDiscard.add(id));
        entryDiscardIds.push(...chosen);
      }
    }

    planned.push({
      ...entry,
      sacrificeIds: entrySacIds,
      returnIds: entryRetIds,
      tapIds: entryTapIds,
      exileIds: entryExileIds,
      discardIds: entryDiscardIds,
      opponentGains: entryOpponentGains
    });
  }

  return {
    ok: true,
    entries: planned,
    reservedSacrificeIds: [...usedSac],
    reservedReturnIds: [...usedRet],
    reservedTapIds: [...usedTap],
    reservedExileIds: [...usedExile],
    reservedDiscardIds: [...usedDiscard],
    lifeCost
  };
};

/** Mutations paying all non-mana splice costs and logging the reveal. */
export const spliceCostMutations = (state, controller, entries = [], hostCard = null) => {
  if (!entries.length) return [];
  const muts = [];
  const names = entries.map(e => `"${e.card?.name || e.name}"`).join(', ');
  muts.push({
    type: 'LOG_MESSAGE',
    message: `[Splice] ${labelFor(controller)} reveals ${names} from hand and splices onto "${hostCard?.name || 'spell'}".`
  });
  for (const e of entries) {
    for (const id of e.tapIds || []) {
      muts.push({ type: 'TAP_UNTAP_CARD', cardId: id, tapped: true });
    }
    if ((e.sacrificeIds || []).length) {
      muts.push({ type: 'SACRIFICE_ALL', filter: { side: controller, cardIds: e.sacrificeIds } });
    }
    for (const id of e.returnIds || []) {
      muts.push({ type: 'MOVE_CARD', cardId: id, to: 'hand' });
    }
    for (const id of e.exileIds || []) {
      muts.push({ type: 'MOVE_CARD', cardId: id, to: 'exile' });
    }
    if ((e.discardIds || []).length) {
      muts.push({ type: 'DISCARD', controller, amount: e.discardIds.length, cardIds: e.discardIds });
    }
    const lifePaid = (e.spec?.extraCosts || []).filter(a => a.kind === 'life').reduce((n, a) => n + a.amount, 0);
    if (lifePaid > 0) {
      muts.push({ type: 'CHANGE_LIFE', target: controller, amount: -lifePaid });
    }
    for (const gain of e.opponentGains || []) {
      muts.push({ type: 'CHANGE_LIFE', target: gain.seat, amount: gain.amount });
    }
  }
  return muts;
};

/** Serializable stack-item splice records (CR 702.47a: cards stay in hand). */
export const stackSplicedRecords = (state, hostCard, controller, entries = []) => {
  if (!entries.length) return [];
  return entries.map(e => {
    const c = e.card;
    const tSpec = spliceTargetSpec(c, state, controller, hostCard);
    const tid = e.targetCardId ?? (Array.isArray(e.targetCardIds) ? e.targetCardIds[0] : null) ?? null;
    const tids = Array.isArray(e.targetCardIds) ? [...e.targetCardIds] : null;
    const perm = tid && !tSpec?.zone?.match(/graveyard|players|stack/) ? findPermanent(state, tid)?.card : null;
    const grave = tid && tSpec?.zone === 'graveyard'
      ? (state[zoneKey(controller, 'Graveyard')] || []).find(g => g.instanceId === tid)
      : null;
    const tidsEnteredAt = tids
      ? Object.fromEntries(tids.map(id => [id, findPermanent(state, id)?.card?.enteredAt ?? null]).filter(([, v]) => v !== null))
      : null;
    return {
      cardId: c.instanceId,
      name: c.name,
      manaCost: c.manaCost || '',
      typeLine: c.typeLine || '',
      rulesText: c.rulesText || '',
      keywords: [...(c.keywords || [])],
      targetCardId: tid,
      targetCardIds: tids,
      chosenModes: Array.isArray(e.chosenModes) ? [...e.chosenModes] : null,
      modeTargets: Array.isArray(e.modeTargets) ? e.modeTargets.map(m => ({ ...m })) : null,
      ...(perm ? { targetEnteredAt: perm.enteredAt ?? null } : {}),
      ...(grave?.graveyardObjectId != null ? { targetGraveyardObjectId: grave.graveyardObjectId } : {}),
      ...(tidsEnteredAt && Object.keys(tidsEnteredAt).length ? { targetCardIdsEnteredAt: tidsEnteredAt } : {})
    };
  });
};

// --- Resolution coordination ------------------------------------------------

const buildPartSubItem = (item, partIndex) => {
  if (partIndex === 0) {
    const rest = { ...item };
    delete rest.spliced;
    return {
      ...rest,
      card: { ...item.card }
    };
  }
  const s = item.spliced[partIndex - 1];
  return {
    instanceId: `${item.instanceId}_sp_${partIndex}`,
    controller: item.controller,
    castBy: item.castBy ?? item.controller,
    castFrom: item.castFrom,
    castDuringOwnMain: !!item.castDuringOwnMain,
    countered: false,
    targetCardId: s.targetCardId ?? null,
    targetCardIds: s.targetCardIds ?? null,
    chosenModes: s.chosenModes ?? null,
    modeTargets: s.modeTargets ?? null,
    ...(Object.hasOwn(s, 'targetEnteredAt') ? { targetEnteredAt: s.targetEnteredAt } : {}),
    ...(Object.hasOwn(s, 'targetGraveyardObjectId') ? { targetGraveyardObjectId: s.targetGraveyardObjectId } : {}),
    card: {
      instanceId: item.card.instanceId,
      owner: item.card.owner,
      name: s.name,
      // CR 702.47a: the spell keeps the host's colors, mana cost, and types;
      // the spliced part supplies its own rulesText and keywords.
      manaCost: item.card.manaCost || '',
      typeLine: item.card.typeLine || 'Instant',
      colors: item.card.colors,
      color: item.card.color,
      rulesText: s.rulesText || '',
      keywords: s.keywords || [],
      isSpliceSlice: true
    }
  };
};

const partHasTargets = (subItem) => !!(
  subItem.targetCardId ||
  subItem.targetCardIds?.length ||
  subItem.modeTargets?.length
);

const partTargetsInvalid = (state, subItem, hostCard, allPartTargetsInvalid) => {
  if (!partHasTargets(subItem)) return false;
  if (subItem.card?.isSpliceSlice) {
    const spec = spliceTargetSpec(subItem.card, state, subItem.controller, hostCard);
    if (!spec) return false;
    if (spec.kind === 'fixedTargets') {
      const ids = subItem.targetCardIds || (subItem.targetCardId ? [subItem.targetCardId] : []);
      return !ids.some(id => fixedTargetLegal(state, hostCard, subItem.controller, id, spec));
    }
    if (spec.zone === 'graveyard') {
      const pool = zoneTargetCandidates(state, { ...spec, sourceCard: hostCard }, subItem.controller);
      const found = pool.find(c => c.instanceId === subItem.targetCardId);
      if (!found) return true;
      if (Object.hasOwn(subItem, 'targetGraveyardObjectId') && found.graveyardObjectId !== subItem.targetGraveyardObjectId) return true;
      return false;
    }
    return !targetIsLegalForSpec(state, spec, subItem.controller, hostCard, subItem.targetCardId, subItem.targetCardIds) ||
      (Object.hasOwn(subItem, 'targetEnteredAt') && (findPermanent(state, subItem.targetCardId)?.card.enteredAt ?? null) !== subItem.targetEnteredAt);
  }
  return allPartTargetsInvalid(state, subItem);
};

/**
 * Resolve a spell with `item.spliced` in order (host first, then each spliced card),
 * enforcing CR 608.2b across all announced targets and disposing the host spell once.
 */
export const resolveSpliceItem = (state, item, rawCtx, ops) => {
  const { allPartTargetsInvalid, disposeHost } = ops;
  const totalParts = 1 + (item.spliced?.length || 0);
  const parts = Array.from({ length: totalParts }, (_, i) => buildPartSubItem(item, i));

  // CR 608.2b: Check combined target legality before resolving any part.
  const targetedParts = parts.filter(partHasTargets);
  if (targetedParts.length > 0 && targetedParts.every(p => partTargetsInvalid(state, p, item.card, allPartTargetsInvalid))) {
    const popped = { ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) };
    const fizzledState = disposeHost(popped, item, { ...rawCtx, fizzled: true });
    return {
      handled: true,
      state: {
        ...fizzledState,
        logHistory: [...(fizzledState.logHistory || []), `[Fizzle] "${item.card.name}" resolves with no legal targets and does nothing.`]
      }
    };
  }

  return advanceSpliceFrom(state, item, 0, rawCtx, ops);
};

export const advanceSpliceFrom = (state, item, startIndex, rawCtx, ops) => {
  const { resolvePart, allPartTargetsInvalid, disposeHost } = ops;
  const totalParts = 1 + (item.spliced?.length || 0);
  let cur = state;

  for (let k = startIndex; k < totalParts; k++) {
    const subItem = buildPartSubItem(item, k);
    if (partHasTargets(subItem) && partTargetsInvalid(cur, subItem, item.card, allPartTargetsInvalid)) {
      cur = {
        ...cur,
        stack: (cur.stack || []).filter(s => s.instanceId !== item.instanceId && s.instanceId !== subItem.instanceId),
        logHistory: [...(cur.logHistory || []), `[Fizzle] "${subItem.card.name}" part has no legal targets and is skipped.`]
      };
      continue;
    }

    // Place subItem on stack in place of `item` (or at top for k > 0) so rungs see it.
    const withoutItem = (cur.stack || []).filter(s => s.instanceId !== item.instanceId && s.instanceId !== subItem.instanceId);
    const staged = { ...cur, stack: [...withoutItem, subItem] };
    const res = resolvePart(staged, subItem, { ...rawCtx, deferSpellDisposal: true, spliceParentItem: item, spliceIndex: k });

    if (res.handled && res.requests?.length) {
      const nextState = res.state
        ? { ...res.state, stack: (res.state.stack || []).filter(s => s.instanceId !== subItem.instanceId && s.instanceId !== item.instanceId) }
        : cur;
      return {
        handled: true,
        ...(k > 0 || res.state ? { state: nextState } : {}),
        requests: res.requests,
        splicePending: { item, nextIndex: k + 1, controller: item.controller }
      };
    }
    if (!res.handled || !res.state) {
      if (k === 0) return { handled: false };
      cur = { ...cur, stack: withoutItem };
      continue;
    }

    // Clean any leftover subItem/item from stack after part k
    cur = {
      ...res.state,
      stack: (res.state.stack || []).filter(s => s.instanceId !== subItem.instanceId && s.instanceId !== item.instanceId)
    };

    if (hasOpenRequest(cur)) {
      return {
        handled: true,
        state: {
          ...cur,
          pendingSplice: { item, nextIndex: k + 1, controller: item.controller }
        }
      };
    }
  }

  // All parts resolved — dispose host spell once (graveyard / exile / buyback hand)
  const popped = {
    ...cur,
    stack: (cur.stack || []).filter(s => s.instanceId !== item.instanceId),
    pendingSplice: null
  };
  const disposed = disposeHost(popped, item, rawCtx);
  return { handled: true, state: disposed };
};

export const resumePendingSplice = (state, rawCtx, ops) => {
  if (!state?.pendingSplice || state.pendingSplice.request || hasOpenRequest(state)) return state;
  const { item, nextIndex } = state.pendingSplice;
  const cleared = { ...state, pendingSplice: null };
  const res = advanceSpliceFrom(cleared, item, nextIndex, rawCtx, ops);
  if (res.handled && res.requests?.length) {
    const nextState = res.state || cleared;
    return {
      ...nextState,
      pendingSplice: {
        ...res.splicePending,
        request: res.requests[0]
      }
    };
  }
  return res.handled && res.state ? res.state : cleared;
};

// --- Blessed Breath inside splice (serializable color choice) ----------------

let _spliceRuntime = null;
export const registerSpliceRuntime = (runtime) => { _spliceRuntime = runtime; };

export const spliceColorChoiceRequest = (state, item, card, options, riderMutations, controller) => ({
  type: 'resolutionChoice',
  kind: 'options',
  who: controller,
  audience: controller,
  controller,
  sourceCardName: card.name,
  choiceKind: 'color',
  choiceLabel: 'choose a color for protection',
  prompt: `"${card.name}": choose a color for protection.`,
  labels: options.map(o => o.label),
  min: 1,
  max: 1,
  resumeKey: 'spliceChoice',
  remainingSeats: [],
  answers: [],
  payload: {
    itemId: item.instanceId,
    controller,
    sourceCardName: card.name,
    optionMutations: options.map(o => [...o.mutations, ...riderMutations]),
    continuations: []
  }
});

/** Rebuild the expected Blessed Breath / chosen-color splice request for capture verification. */
export const expectedSpliceColorChoiceRequest = (state, request) => {
  const pending = state?.pendingSplice;
  if (!pending?.item || !Number.isSafeInteger(pending.nextIndex) || pending.nextIndex < 1) return null;
  const partIndex = pending.nextIndex - 1;
  const subItem = buildPartSubItem(pending.item, partIndex);
  if (request?.payload?.itemId && subItem.instanceId !== request.payload.itemId) return null;
  const partCard = subItem.card;
  const controller = pending.item.controller;
  const withRiders = !partCard.isAbility ? chosenColorProtectionWithRiders(compiledSpellEffects(partCard)) : null;
  const shape = soleChosenColorProtection(compiledSpellEffects(partCard)) || withRiders?.shape;
  if (!shape) return null;
  const found = subItem.targetCardId ? findPermanent(state, subItem.targetCardId) : null;
  if (!found || found.card.phasedOut) return null;
  const riderMutations = withRiders ? toMutations({ effects: withRiders.riders }, { controller, sourceCard: partCard, state }) : [];
  const options = protectionColorOptions(state, controller, found.card, shape, { resolvingId: subItem.instanceId });
  return spliceColorChoiceRequest(state, subItem, partCard, options, riderMutations, controller);
};

registerResumer('spliceChoice', (request, ctx) => ({
  decide: () => [],
  settle: (state, answers) => {
    const answer = answers.at(-1)?.answer;
    const data = request.payload || {};
    const muts = data.optionMutations?.[answer];
    if (!Array.isArray(muts)) return { ...state, pendingResolutionChoice: request };
    let next = _spliceRuntime.applyMutations(
      { ...state, pendingResolutionChoice: null, logHistory: [...(state.logHistory || []), `${labelFor(data.controller)} chooses ${request.labels[answer]} for "${data.sourceCardName}".`] },
      muts,
      data.controller,
      { ...ctx, resolvingCard: null, deferStateBasedActions: true, forceStackTriggers: true }
    );
    if (Array.isArray(data.continuations) && data.continuations.length && _spliceRuntime.continueEntryInstructions) {
      next = _spliceRuntime.continueEntryInstructions(next, data.continuations, ctx);
    }
    return _spliceRuntime.resumePendingSplice(next, ctx);
  }
}));

// --- Fell Beast's Shriek ("Each opponent chooses a creature they control. Tap and goad the chosen creatures.") ---

const tapGoadCandidates = (state, seat) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
};

export const expectedEachOpponentTapGoadRequest = (state, item, seat, ctx = null) => {
  if (!item || !state) return null;
  const pool = tapGoadCandidates(state, seat);
  if (pool.length <= 1) return null;
  const sourceName = item.card?.originalCard?.name || item.card?.name || "Fell Beast's Shriek";
  const itemId = ctx?.spliceParentItem?.instanceId || item.instanceId;
  return {
    type: 'resolutionChoice',
    kind: 'cards',
    cards: pool,
    min: 1,
    max: 1,
    who: seat,
    audience: seat,
    controller: item.controller,
    sourceCardName: sourceName,
    choiceLabel: 'choose a creature you control to tap and goad',
    prompt: `"${sourceName}": choose a creature you control to tap and goad.`,
    payload: { itemId, controller: item.controller, sourceName, continuations: [] }
  };
};

const settleTapGoad = (state, answers, item, controller, ctx, applyMutationsFn, popFn) => {
  const sourceName = item?.card?.name || "Fell Beast's Shriek";
  const ids = (answers || []).map(a => Array.isArray(a.answer) ? a.answer[0] : a.answer).filter(Boolean);
  const muts = ids.flatMap(cardId => [
    { type: 'TAP_UNTAP_CARD', cardId, tapped: true },
    { type: 'GOAD', cardIds: [cardId], controller }
  ]);
  const line = ids.length
    ? `[Spell] "${sourceName}": ${ids.map(id => `"${findPermanent(state, id)?.card?.name || id}"`).join(', ')} tapped and goaded.`
    : `[Spell] "${sourceName}": no opponent controls a creature.`;
  const popped = popFn(state);
  return applyMutationsFn(
    { ...popped, logHistory: [...(popped.logHistory || []), line] },
    muts,
    controller,
    { ...ctx, resolvingCard: ctx.deferSpellDisposal ? null : item?.card }
  );
};

export const resolveEachOpponentTapGoad = (state, item, ctx, ops) => {
  const { applyMutations: applyFn, popStack } = ops;
  const controller = item.controller;
  const opponents = opponentsOf(state, controller).filter(s => !isEliminated(state, s));
  const result = askEachSeat(state, opponents, {
    resumeKey: 'eachOpponentTapGoad',
    controller,
    decide: (s, seat) => {
      const pool = tapGoadCandidates(s, seat);
      if (pool.length === 0) return [];
      if (pool.length === 1) return [pool[0].instanceId];
      if (seatIsHuman(s, seat)) {
        const expected = expectedEachOpponentTapGoadRequest(s, item, seat, ctx);
        return { ask: expected };
      }
      // AI opponent chooses its weakest/least valuable creature to be tapped and goaded.
      const sorted = [...pool].sort((a, b) =>
        Number(!!b.tapped) - Number(!!a.tapped) ||
        (Number(effectiveStats(s, a).power) || 0) - (Number(effectiveStats(s, b).power) || 0) ||
        (Number(a.cmc) || 0) - (Number(b.cmc) || 0)
      );
      return [sorted[0].instanceId];
    },
    settle: (s, answers) => settleTapGoad(s, answers, item, controller, ctx, applyFn, popStack)
  });

  if (result.request) {
    return {
      handled: true,
      state: { ...result.state, pendingResolutionChoice: result.request }
    };
  }
  return { handled: true, state: result.state };
};

registerResumer('eachOpponentTapGoad', (request, ctx) => ({
  decide: (s, seat) => {
    const stackMatch = (s.stack || []).find(i => i.instanceId === request.payload?.itemId);
    const parent = stackMatch || s.pendingSplice?.item;
    const item = parent ? { ...parent, card: { ...parent.card, name: request.sourceCardName || parent.card?.name } } : null;
    const pool = tapGoadCandidates(s, seat);
    if (pool.length === 0) return [];
    if (pool.length === 1) return [pool[0].instanceId];
    if (seatIsHuman(s, seat)) {
      return { ask: expectedEachOpponentTapGoadRequest(s, item || { controller: request.controller, card: { name: request.sourceCardName } }, seat) };
    }
    const sorted = [...pool].sort((a, b) =>
      Number(!!b.tapped) - Number(!!a.tapped) ||
      (Number(effectiveStats(s, a).power) || 0) - (Number(effectiveStats(s, b).power) || 0)
    );
    return [sorted[0].instanceId];
  },
  settle: (s, answers) => {
    const data = request.payload || {};
    const parent = (s.stack || []).find(i => i.instanceId === data.itemId) || s.pendingSplice?.item || { instanceId: data.itemId, controller: data.controller, card: { name: data.sourceName } };
    const item = { ...parent, card: { ...parent.card, name: data.sourceName || parent.card?.name } };
    const cleared = { ...s, pendingResolutionChoice: null };
    let next = settleTapGoad(
      cleared,
      answers,
      item,
      data.controller,
      { ...ctx, ...(cleared.pendingSplice ? { deferSpellDisposal: true } : {}) },
      _spliceRuntime.applyMutations,
      st => ({ ...st, stack: (st.stack || []).filter(i => i.instanceId !== item.instanceId) })
    );
    if (Array.isArray(data.continuations) && data.continuations.length && _spliceRuntime.continueEntryInstructions) {
      next = _spliceRuntime.continueEntryInstructions(next, data.continuations, ctx);
    }
    return cleared.pendingSplice ? _spliceRuntime.resumePendingSplice(next, ctx) : next;
  }
}));

// --- Practice AI Policy -----------------------------------------------------

const beneficialSpliceTarget = (spliceCard, state, controller, hostCard) => {
  const pool = spliceTargetCandidates(spliceCard, state, controller, hostCard);
  const tSpec = spliceTargetSpec(spliceCard, state, controller, hostCard);
  if (!tSpec || !pool.length) return null;
  if (tSpec.zone === 'graveyard') {
    return [...pool].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0]?.instanceId || null;
  }
  if (tSpec.zone === 'players') {
    return pool.find(p => p.instanceId === controller)?.instanceId || null;
  }
  const own = pool.filter(c => seatOfPermanent(state, c.instanceId) === controller);
  if (!own.length) return null;
  return [...own].sort((a, b) => (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0].instanceId;
};

const harmfulSpliceTarget = (spliceCard, state, controller, hostCard) => {
  const pool = spliceTargetCandidates(spliceCard, state, controller, hostCard);
  const tSpec = spliceTargetSpec(spliceCard, state, controller, hostCard);
  if (!tSpec || !pool.length) return null;
  if (tSpec.zone === 'players') {
    const opp = pool.filter(p => p.instanceId !== controller);
    return opp[0]?.instanceId || null;
  }
  if (tSpec.zone === 'damageTargets') {
    const oppFace = pool.find(p => p.isPlayerTarget && p.instanceId !== controller);
    const oppCre = pool.filter(p => !p.isPlayerTarget && seatOfPermanent(state, p.instanceId) !== controller)
      .sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
    return oppCre?.instanceId || oppFace?.instanceId || null;
  }
  const opp = pool.filter(c => seatOfPermanent(state, c.instanceId) !== controller);
  if (!opp.length) return null;
  return [...opp].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0].instanceId;
};

const planSingleAiSplice = (state, spliceCard, hostCard, controller) => {
  // Through the Breach only if AI has a creature card in hand to put onto battlefield
  if (/put a creature card from your hand onto the battlefield/i.test(spliceCard.rulesText || '')) {
    const creatures = (state[zoneKey(controller, 'Hand')] || []).filter(c =>
      c.instanceId !== hostCard.instanceId && c.instanceId !== spliceCard.instanceId && /\bcreature\b/i.test(c.typeLine || ''));
    if (!creatures.length) return null;
  }
  // Hideous Laughter only if opponents have more creatures / power than we lose
  if (/all creatures get -2\/-2/i.test(spliceCard.rulesText || '')) {
    const ownSmall = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => /\bcreature\b/i.test(c.typeLine || '') && effectiveStats(state, c).toughness <= 2).length;
    const oppSmall = opponentsOf(state, controller).flatMap(s => state[zoneKey(s, 'Battlefield')] || []).filter(c => /\bcreature\b/i.test(c.typeLine || '') && effectiveStats(state, c).toughness <= 2).length;
    if (oppSmall <= ownSmall) return null;
  }
  // Torrent of Stone (sacrifice 2 Mountains) only with plenty of lands (>=6)
  if (/sacrifice two mountains/i.test(spliceCard.rulesText || '')) {
    const lands = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || ''));
    if (lands.length < 6) return null;
  }
  // Roar of Jukai only if controlling a Forest and a creature is blocked
  if (/each blocked creature gets \+2\/\+/i.test(spliceCard.rulesText || '')) {
    const hasBlocked = (state[zoneKey(controller, 'Battlefield')] || []).some(c => c.attacking && (c.blockedBy || []).length > 0);
    const hasForest = (state[zoneKey(controller, 'Battlefield')] || []).some(c => !c.phasedOut && /\bforest\b/i.test(effectiveTypeLine(c, computeStatics(state))));
    if (!hasBlocked || !hasForest) return null;
  }

  const tSpec = spliceTargetSpec(spliceCard, state, controller, hostCard);
  if (!tSpec) return { cardId: spliceCard.instanceId };

  if (tSpec.kind === 'fixedTargets' && tSpec.action === 'exchangeControl') {
    const ownLand = (state[zoneKey(controller, 'Battlefield')] || []).find(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || '') && canTarget(hostCard, controller, c, controller, computeStatics(state)));
    const oppLand = opponentsOf(state, controller).flatMap(s => (state[zoneKey(s, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || '') && canTarget(hostCard, controller, c, s, computeStatics(state))))[0];
    if (!ownLand || !oppLand) return null;
    return { cardId: spliceCard.instanceId, targetCardIds: [ownLand.instanceId, oppLand.instanceId] };
  }

  const isBeneficial = /protection|gains shroud|gains flying|\+\d+\/\+\d+|from your graveyard/i.test(spliceCard.rulesText || '') || tSpec.ownSideOnly;
  const targetId = isBeneficial
    ? beneficialSpliceTarget(spliceCard, state, controller, hostCard)
    : harmfulSpliceTarget(spliceCard, state, controller, hostCard);
  if (!targetId) return null;
  return { cardId: spliceCard.instanceId, targetCardId: targetId };
};

/**
 * Choose beneficial, affordable splices for Practice AI (`dummyAi.js`).
 */
export const chooseAiSplices = (state, hostCard, controller, baseCost, pool, availableSources, solveCtx = {}, hostSelection = {}) => {
  const candidates = spliceCandidates(hostCard, state, controller);
  if (!candidates.length) return [];
  const chosen = [];
  const reserved = {
    sacrificeIds: [...(solveCtx.reservedSacrificeIds || []), ...(hostSelection.sacrificeIds || [])],
    tapIds: [...(solveCtx.reservedTapIds || []), ...(hostSelection.tapIds || [])],
    exileIds: [...(solveCtx.reservedExileIds || []), ...(hostSelection.exileIds || [])],
    returnIds: [...(hostSelection.returnIds || [])],
    discardIds: [...(hostSelection.discardIds || [])]
  };
  const x = Math.max(0, Number(hostSelection.xValue) || 0);

  for (const spliceCard of candidates) {
    const plan = planSingleAiSplice(state, spliceCard, hostCard, controller);
    if (!plan) continue;
    const trial = [...chosen, plan];
    const check = validateAndPlanSplices(hostCard, state, controller, { splices: trial }, { reserved, autoFill: true });
    if (!check.ok) continue;
    const spMana = spliceManaCost(check.entries);
    const nextCost = spMana ? addCosts(baseCost, spMana) : baseCost;
    const nextSolveCtx = {
      ...solveCtx,
      life: (Number(solveCtx.life ?? state?.[zoneKey(controller, 'Life')]) || 0) - check.lifeCost,
      reservedSacrificeIds: [...reserved.sacrificeIds, ...check.reservedSacrificeIds, ...check.reservedReturnIds],
      reservedTapIds: [...reserved.tapIds, ...check.reservedTapIds],
      reservedExileIds: [...reserved.exileIds, ...check.reservedExileIds]
    };
    const pay = solveManaPayment(nextCost, pool, availableSources, x, nextSolveCtx);
    if (!pay.ok) continue;
    // Also verify non-mana splice costs don't conflict with the mana payment
    const finalCheck = validateAndPlanSplices(hostCard, state, controller, { splices: trial }, { payment: pay, reserved, autoFill: true });
    if (!finalCheck.ok) continue;
    chosen.push(plan);
  }
  return chosen;
};

/** Prompt rows for model seats (`gemini.js`) describing splice cards in hand. */
export const geminiSpliceRows = (state, controller = 'ai') => {
  const hand = state?.[zoneKey(controller, 'Hand')] || [];
  const rows = [];
  for (const card of hand) {
    const spec = parseSpliceSpec(card);
    if (!spec || !spec.supported || !spliceableCardSupported(card)) continue;
    const scopeText = spec.scope === 'arcane' ? 'an Arcane spell' : 'an instant or sorcery spell';
    rows.push(
      `[ID: ${card.instanceId}] "${card.name}": splice onto ${spec.scope === 'arcane' ? 'Arcane' : 'instant or sorcery'} ${spec.rawCost} — ` +
      `when casting ${scopeText}, you may add "splices": [{"cardId": "${card.instanceId}"${spliceTargetSpec(card, state, controller) ? ', "targetCardId": "<target id>"' : ''}}] to that CAST_SPELL to reveal this card (it stays in hand) and add its effect.`
    );
  }
  return rows;
};
