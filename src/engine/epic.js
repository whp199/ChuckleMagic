// EDHREC cluster 561 — Epic (CR 702.50):
// "Epic" represents two spell abilities:
//  1) On resolution (not if countered or fizzled), creates an enduring state on
//     the caster: "For the rest of the game, you can't cast spells."
//  2) "At the beginning of each of your upkeeps for the rest of the game, copy
//     this spell except for its epic ability. If the spell has any targets, you
//     may choose a new target for the copy."
// Also handles Undying Flames's body ("Exile cards from the top of your library
// until you exile a nonland card. Undying Flames deals damage to any target
// equal to that card's mana value.").
import { zoneKey, labelFor, seatIsHuman, liveSeats, isEliminated, asSeat, findPermanent } from './seats';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { spellManaValue } from './delayedMana';
import { compiledSpellTargetSpec } from './abilities';
import { zoneTargetCandidates, zoneTargetLegal } from './zoneTargets';
import { applyMutations } from './mutations';
import { emitSpellCopy } from './events';
import { registerResumer } from './resumers';
import { generateInstanceId } from '../services/gameEngine';

export const EPIC_LINE_RE = /^epic(?:\s*\([^)]*\))?\.?$/i;

/** True when `card` is an instant/sorcery with the Epic keyword (not an epic copy). */
export const hasEpic = card => !!card && !card.withoutEpic && /\b(?:instant|sorcery)\b/i.test(card.typeLine || '') && (
  String(card.rulesText || '').split('\n').some(l => EPIC_LINE_RE.test(l.trim())) ||
  (Array.isArray(card.keywords) && card.keywords.some(k => /^epic$/i.test(String(k || '').trim())))
);

/** Strip the Epic ability from a card template so upkeep copies do not grant Epic again. */
export const stripEpicFromCard = card => {
  const cleanedText = String(card?.rulesText || '').split('\n')
    .filter(l => !EPIC_LINE_RE.test(l.trim()))
    .join('\n')
    .trim();
  const clean = {
    ...card,
    rulesText: cleanedText,
    keywords: Array.isArray(card?.keywords) ? card.keywords.filter(k => !/^epic$/i.test(String(k || '').trim())) : [],
    withoutEpic: true,
    isCopy: true
  };
  delete clean.castFrom;
  delete clean.castManaSpent;
  delete clean.targetCardId;
  delete clean.targetCardIds;
  delete clean.targetEnteredAt;
  delete clean.castPermission;
  delete clean.exileOnResolve;
  delete clean.exileScope;
  return clean;
};

/** Non-null refusal reason when `side` is locked from casting spells by Epic. */
export const epicLockReason = (state, side) => (side && (state?.epicSpells || []).some(r => r.controller === side))
  ? "Epic: you can't cast spells for the rest of the game."
  : null;

/** Record an enduring Epic lock + upkeep copy trigger for `controller` upon spell resolution. */
export const recordEpicSpell = (state, resolvingCard, controller, makeId, targetInfo = {}) => {
  const caster = asSeat(controller, 'player');
  if (!hasEpic(resolvingCard) || isEliminated(state, caster)) return state;
  const record = {
    controller: caster,
    epicId: makeId('epic'),
    sourceName: resolvingCard.name,
    card: stripEpicFromCard(resolvingCard),
    ...(targetInfo.targetCardId ? { targetCardId: targetInfo.targetCardId } : {}),
    ...(targetInfo.targetEnteredAt !== undefined ? { targetEnteredAt: targetInfo.targetEnteredAt } : {})
  };
  return {
    ...state,
    epicSpells: [...(state.epicSpells || []), record],
    logHistory: [
      ...(state.logHistory || []),
      `[Epic] "${resolvingCard.name}" resolves — ${labelFor(caster)} can't cast spells for the rest of the game and will copy it at each of their upkeeps.`
    ]
  };
};

/** Collect Epic upkeep copy triggers as `event.controller`'s upkeep begins. */
export const epicTriggersFor = (state, event, makeId) => {
  if (event?.type !== 'upkeep' || !(state?.epicSpells || []).length) return { state, items: [] };
  const live = state.epicSpells.filter(r => liveSeats(state).includes(r.controller));
  const due = live.filter(r => r.controller === event.controller);
  const nextState = live.length === state.epicSpells.length ? state : { ...state, epicSpells: live };
  const items = due.map(r => {
    const sourceName = r.sourceName || r.card?.name || 'Epic';
    return {
      instanceId: makeId('stack'),
      controller: r.controller,
      isTrigger: true,
      card: {
        instanceId: makeId('trigger'),
        owner: r.controller,
        name: `${sourceName} — Epic`,
        typeLine: 'Triggered Ability',
        isTrigger: true,
        epicTrigger: { ...r, sourceName },
        rulesText: `Copy ${sourceName} except for its epic ability. You may choose a new target for the copy.`
      }
    };
  });
  return { state: nextState, items };
};

const pushEpicCopy = (state, itemId, targetPick, ctx = {}) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  const record = item?.card?.epicTrigger;
  if (!item || !record) return state;
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  if (item.countered || isEliminated(popped, item.controller)) return popped;
  const copyCard = {
    ...record.card,
    instanceId: generateInstanceId('epic_copy'),
    owner: item.controller,
    isCopy: true,
    withoutEpic: true
  };
  const spec = compiledSpellTargetSpec(copyCard);
  if (spec && !targetPick) {
    return {
      ...popped,
      logHistory: [...(popped.logHistory || []), `[Epic] "${record.sourceName}": no legal target for the copy — nothing happens.`]
    };
  }
  const targetId = targetPick?.instanceId || null;
  const copyItem = {
    instanceId: generateInstanceId('copy'),
    controller: item.controller,
    isCopy: true,
    card: copyCard,
    ...(targetId ? { targetCardId: targetId } : {}),
    ...(targetPick && !targetPick.isPlayerTarget ? { targetEnteredAt: targetPick.enteredAt ?? null } : {})
  };
  const targetNote = targetPick ? ` targeting ${targetPick.isPlayerTarget ? labelFor(targetPick.instanceId) : `"${targetPick.name}"`}` : '';
  const withCopy = {
    ...popped,
    stack: [...popped.stack, copyItem],
    logHistory: [...(popped.logHistory || []), `[Epic] ${labelFor(item.controller)} copies "${record.sourceName}"${targetNote}.`]
  };
  return emitSpellCopy(withCopy, copyItem, ctx);
};

const epicAiTargetPick = (state, controller, copyCard, spec, candidates, originalTargetId) => {
  if (!candidates.length) return null;
  // For Eternal Dominion (opponentOnly) / Neverending Torment (players): aim at an opponent.
  if (spec.zone === 'players') {
    const foes = candidates.filter(c => c.instanceId !== controller);
    const pool = foes.length ? foes : candidates;
    return [...pool].sort((a, b) =>
      (state[zoneKey(b.instanceId, 'Library')] || []).length - (state[zoneKey(a.instanceId, 'Library')] || []).length ||
      (state[zoneKey(a.instanceId, 'Life')] || 0) - (state[zoneKey(b.instanceId, 'Life')] || 0)
    )[0];
  }
  // For damageTargets (Undying Flames): aim at opponents or opposing creatures, never own face/creatures if opponents exist.
  const foes = candidates.filter(c => (c.isPlayerTarget ? c.instanceId !== controller : c.owner !== controller));
  const pool = foes.length ? foes : candidates;
  const players = pool.filter(c => c.isPlayerTarget).sort((a, b) => (state[zoneKey(a.instanceId, 'Life')] || 0) - (state[zoneKey(b.instanceId, 'Life')] || 0));
  if (players.length) return players[0];
  return (originalTargetId && pool.find(c => c.instanceId === originalTargetId)) || pool[0];
};

const epicTargetCandidates = (state, item) => {
  const record = item?.card?.epicTrigger;
  if (!record) return [];
  const copyCard = { ...record.card, owner: item.controller, isCopy: true, withoutEpic: true };
  const spec = compiledSpellTargetSpec(copyCard);
  if (!spec) return [];
  return zoneTargetCandidates(state, { ...spec, sourceCard: copyCard }, item.controller);
};

registerResumer('epicCopyTarget', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const index = answers.at(-1)?.answer;
    const item = (state.stack || []).find(i => i.instanceId === request.payload.itemId);
    if (!item) return state;
    const candidates = epicTargetCandidates(state, item);
    const pickedId = request.payload.candidateIds?.[index];
    const pick = candidates.find(c => c.instanceId === pickedId) || null;
    if (!pick && candidates.length) {
      return { ...state, pendingResolutionChoice: expectedEpicTargetRequest(state, item) };
    }
    return pushEpicCopy(state, item.instanceId, pick, ctx);
  }
}));

/** Rebuild the human's Epic copy target choice request for save/reload verification. */
export const expectedEpicTargetRequest = (state, item) => {
  const record = item?.card?.epicTrigger;
  if (!item?.card?.isTrigger || item.countered || !record || !seatIsHuman(state, item.controller)) return null;
  const candidates = epicTargetCandidates(state, item);
  if (!candidates.length) return null;
  const originalId = record.targetCardId || null;
  const rank = c => c.instanceId === originalId ? 0 : (c.isPlayerTarget ? c.instanceId !== item.controller : c.owner !== item.controller) ? 1 : 2;
  const ordered = [...candidates].sort((a, b) => rank(a) - rank(b));
  const labelForCandidate = c => {
    const base = c.isPlayerTarget ? labelFor(c.instanceId) : `${c.name} (${labelFor(c.owner)})`;
    return c.instanceId === originalId ? `${base} (original target)` : base;
  };
  const sourceName = record.sourceName || record.card?.name || 'Epic';
  return {
    type: 'resolutionChoice',
    kind: 'options',
    controller: item.controller,
    who: item.controller,
    audience: item.controller,
    sourceCardName: sourceName,
    choiceLabel: 'Epic copy target',
    choiceNote: `Choose a target for the Epic copy of "${sourceName}".`,
    labels: ordered.map(labelForCandidate),
    min: 1,
    max: 1,
    resumeKey: 'epicCopyTarget',
    remainingSeats: [],
    answers: [],
    payload: { itemId: item.instanceId, candidateIds: ordered.map(c => c.instanceId) }
  };
};

/** Resolve an Epic upkeep trigger (`item.card.epicTrigger`). */
export const resolveEpicTrigger = (state, item, ctx = {}) => {
  const record = item?.card?.epicTrigger;
  if (!record) return { handled: false };
  if (item.countered || isEliminated(state, item.controller)) {
    return { handled: true, state: pushEpicCopy(state, item.instanceId, null, ctx) };
  }
  const copyCard = { ...record.card, owner: item.controller, isCopy: true, withoutEpic: true };
  const spec = compiledSpellTargetSpec(copyCard);
  if (!spec) {
    return { handled: true, state: pushEpicCopy(state, item.instanceId, null, ctx) };
  }
  const candidates = zoneTargetCandidates(state, { ...spec, sourceCard: copyCard }, item.controller);
  if (!candidates.length) {
    return { handled: true, state: pushEpicCopy(state, item.instanceId, null, ctx) };
  }
  if (seatIsHuman(state, item.controller)) {
    const request = expectedEpicTargetRequest(state, item);
    return { handled: true, state: { ...state, pendingResolutionChoice: request } };
  }
  const pick = epicAiTargetPick(state, item.controller, copyCard, spec, candidates, record.targetCardId);
  return { handled: true, state: pushEpicCopy(state, item.instanceId, pick, ctx) };
};

/**
 * Resolve Undying Flames's spell body:
 * "Exile cards from the top of your library until you exile a nonland card.
 *  Undying Flames deals damage to any target equal to that card's mana value."
 */
export const resolveUndyingFlames = (state, item, ctx = {}) => {
  const card = item?.card;
  const controller = asSeat(item?.controller, 'ai');
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const targetId = item?.targetCardId;
  const spec = { zone: 'damageTargets', hint: 'any target', sourceCard: card };
  const targetOk = !!targetId && zoneTargetLegal(popped, spec, controller, targetId) && (
    liveSeats(popped).includes(targetId) ||
    (() => {
      const hit = findPermanent(popped, targetId);
      return !!hit && (item.targetEnteredAt === undefined || (hit.card.enteredAt ?? null) === item.targetEnteredAt);
    })()
  );
  if (!targetOk) {
    return {
      handled: true,
      state: applyMutations({
        ...popped,
        logHistory: [...(popped.logHistory || []), `[Fizzle] "${card.name}" has no legal target.`]
      }, [], controller, { ...ctx, resolvingCard: card, fizzled: true })
    };
  }
  const libKey = zoneKey(controller, 'Library');
  const lib = popped[libKey] || [];
  const exiled = [];
  let hit = null;
  let idx = 0;
  const statics = computeStatics(popped);
  while (idx < lib.length) {
    const top = lib[idx++];
    exiled.push(top);
    if (!/\bland\b/i.test(effectiveTypeLine(top, statics))) {
      hit = top;
      break;
    }
  }
  const logLines = exiled.length
    ? [`[Undying Flames] ${labelFor(controller)} exiles ${exiled.map(c => `"${c.name}"`).join(', ')} from the top of their library.`]
    : [`[Undying Flames] ${labelFor(controller)}'s library is empty.`];
  const mv = hit ? spellManaValue({ ...hit, xValue: 0 }) : 0;
  const targetIsPlayer = liveSeats(popped).includes(targetId);
  const muts = [
    ...exiled.map(ex => ({ type: 'MOVE_CARD', cardId: ex.instanceId, to: 'exile' })),
    ...(hit && mv > 0 ? [
      targetIsPlayer
        ? { type: 'CHANGE_LIFE', target: targetId, amount: -mv, isDamage: true, sourceCard: card, sourceSide: controller }
        : { type: 'DAMAGE_CREATURE', cardId: targetId, amount: mv, sourceCard: card, sourceSide: controller, sourceName: card.name }
    ] : [])
  ];
  if (hit) {
    logLines.push(`[Undying Flames] "${hit.name}" has mana value ${mv}; "${card.name}" deals ${mv} damage.`);
  }
  const next = { ...popped, logHistory: [...(popped.logHistory || []), ...logLines] };
  return {
    handled: true,
    state: applyMutations(next, muts, controller, {
      ...ctx,
      resolvingCard: card,
      targetCardId: targetId,
      targetCardIds: [targetId]
    })
  };
};
