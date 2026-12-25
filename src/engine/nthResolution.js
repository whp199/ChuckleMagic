// EDHREC cluster 146 — "If this is the second time this ability has resolved
// this turn, …" (Rumor Gatherer, Tannuk, Scythecat Cub, Nissa, Resurgent
// Animist, Ashling, Flame Dancer, Sephiroth, Fabled SOLDIER). The ability
// counts its own resolutions this turn — the source object's, so a permanent
// that leaves and comes back starts again — and the branch for the count
// joins the ability's effects, or replaces them ("… instead").
//
// abilities.js compiles the clause without its branches and parses each
// branch onto `ability.nthResolution`; the counting rung (resolution.js)
// stamps the count and hands the ability as it resolves this time back to the
// rungs, so each branch is served by whatever serves its effects.
import { findPermanent, zoneKey } from './seats';
import { turnOrdinal } from './phases';

const ORDINAL = { second: 2, third: 3, fourth: 4, fifth: 5 };
export const ORDINAL_WORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
const FIRST_RE = /\b(?:then )?if this is the (?:second|third|fourth|fifth) time this ability has resolved this turn, /i;
const BRANCH_RE = /\b(?:then )?if (?:this is|it['’]s) the (second|third|fourth|fifth) time(?: this ability has resolved this turn)?, /gi;

// EDHREC cluster 322 — the first time named too (Omnath, Locus of Creation:
// "…, you gain 4 life if this is the first time this ability has resolved
// this turn. If it's the second time, …"): the first time's effect is the
// base, and each later branch replaces it.
const FIRST_NAMED_RE = /^(.+?) if this is the first time this ability has resolved this turn\.\s+(?=if it['’]s the (?:second|third|fourth|fifth) time, )/i;

/** The clause's base sentences and its branches ({ n, text, instead }), or null. */
export const nthResolutionClause = (clause) => {
  const text = String(clause || '');
  const named = FIRST_NAMED_RE.exec(text);
  if (named) {
    const rest = text.slice(named[0].length), starts = [...rest.matchAll(BRANCH_RE)];
    if (!starts.length || starts[0].index !== 0) return null;
    return { baseClause: `${named[1].trim()}.`, firstOnly: true, branches: starts.map((m, k) => ({ n: ORDINAL[m[1].toLowerCase()],
      text: rest.slice(m.index + m[0].length, k + 1 < starts.length ? starts[k + 1].index : rest.length).trim(), instead: true })) };
  }
  const first = text.search(FIRST_RE);
  if (first <= 0) return null;
  const rest = text.slice(first);
  const starts = [...rest.matchAll(BRANCH_RE)];
  if (!starts.length || starts[0].index !== 0) return null;
  const branches = starts.map((m, k) => {
    const body = rest.slice(m.index + m[0].length, k + 1 < starts.length ? starts[k + 1].index : rest.length).trim();
    const instead = /\s+instead\.?$/i.test(body);
    return { n: ORDINAL[m[1].toLowerCase()], text: body.replace(/\s+instead(\.?)$/i, '$1'), instead };
  });
  return { baseClause: text.slice(0, first).trim(), branches };
};

/** The ability as it resolves the `ordinal`-th time this turn (its branches
 * kept as `nthBranches`, which nothing counts again). */
export const nthResolutionAbility = (ability, ordinal) => {
  const { nthResolution, ...base } = ability || {};
  const rest = { ...base, nthBranches: nthResolution || [] };
  const branches = (nthResolution || []).filter(b => b.n === ordinal);
  // "…if this is the first time" (Omnath, Locus of Creation) says nothing of a fourth.
  if (!branches.length) return { ...rest, nthOrdinal: ordinal, ...(ability?.nthFirstOnly && ordinal > 1 ? { effects: [], effectText: '' } : {}) };
  const instead = branches.some(b => b.instead);
  const extra = branches.flatMap(b => b.effects || []);
  const text = branches.map(b => b.text).join(' ');
  return { ...rest, nthOrdinal: ordinal, effects: instead ? extra : [...(rest.effects || []), ...extra],
    effectText: instead ? text : `${rest.effectText || ''} ${text}`.trim() };
};

/** Every way the ability can resolve: the first time and each counted branch. */
export const nthResolutionVariants = (ability) => !ability?.nthResolution?.length ? null
  : [1, ...new Set(ability.nthResolution.map(b => b.n))].map(n => nthResolutionAbility(ability, n));

const keyOf = (item) => String(item.card?.ability?.id ?? item.card?.ability?.raw ?? '');
const sourceOf = (state, item) => {
  const original = item.card?.originalCard, found = findPermanent(state, original?.instanceId);
  return found && (found.card.enteredAt ?? null) === (original?.enteredAt ?? null) ? found : null;
};

/**
 * Count this resolution: the ordinal, and the stamp that records it — as a
 * mutation, so a count decided before a question is asked (the human's
 * colour for Nissa's mana) lands with the answer.
 */
export const nthResolutionStamp = (state, item) => {
  const turn = turnOrdinal(state), key = keyOf(item), found = sourceOf(state, item);
  const onSource = found?.card.nthResolutions?.[key];
  // The source as it was when this triggered keeps the count so far when it
  // has since left (the other waiting triggers carry `nthBefore`).
  const original = item.card?.originalCard, atTrigger = original?.nthResolutions?.[key];
  const before = Math.max(onSource?.turn === turn ? onSource.count : 0, item.nthBefore?.turn === turn ? item.nthBefore.count : 0,
    atTrigger?.turn === turn ? atTrigger.count : 0);
  return { ordinal: before + 1, mutation: { type: 'NTH_RESOLUTION_STAMP', key, turn, count: before + 1, itemId: item.instanceId,
    sourceId: original?.instanceId ?? null, sourceEnteredAt: original?.enteredAt ?? null, sourceName: original?.name || item.card?.name || null } };
};

/**
 * Record a count. It lives on the source permanent while it is still the
 * object that triggered (`nthResolutions`, by ability) and on that ability's
 * other triggers still waiting (`nthBefore`), which keep it if the permanent
 * leaves.
 */
export const applyNthResolutionStamp = (state, m) => {
  const stamp = { turn: m.turn, count: m.count };
  const sibling = other => other.instanceId !== m.itemId && keyOf(other) === m.key && !!other.card?.originalCard &&
    other.card.originalCard.instanceId === m.sourceId && (other.card.originalCard.enteredAt ?? null) === (m.sourceEnteredAt ?? null);
  const next = { ...state, stack: (state.stack || []).map(other => sibling(other) ? { ...other, nthBefore: stamp } : other) };
  const found = findPermanent(next, m.sourceId);
  if (!found || (found.card.enteredAt ?? null) !== (m.sourceEnteredAt ?? null)) return next;
  const field = zoneKey(found.seat, 'Battlefield');
  return { ...next, [field]: next[field].map(c => c.instanceId === found.card.instanceId
    ? { ...c, nthResolutions: { ...(c.nthResolutions || {}), [m.key]: stamp } } : c) };
};

export const nthResolutionLine = (m) =>
  `[Trigger] "${m.sourceName}": the ${ORDINAL_WORD[m.count] || `${m.count}th`} time this ability has resolved this turn.`;

/** A trigger with branches resolved outside the rungs (the enactor, "Resolve
 * It Myself") is counted all the same. */
export const countedOutsideRungs = (state, item) => {
  if ((!item?.card?.isTrigger && !item?.card?.isAbility) || !item.card.ability?.nthResolution?.length) return state;
  const { mutation } = nthResolutionStamp(state, item);
  const next = applyNthResolutionStamp(state, mutation);
  return { ...next, logHistory: [...(next.logHistory || []), nthResolutionLine(mutation)] };
};

/** The ordinal this resolution would be, for a prompt. */
export const nthResolutionOrdinal = (state, item) =>
  (item?.card?.isTrigger || item?.card?.isAbility) && item.card.ability?.nthResolution?.length ? nthResolutionStamp(state, item).ordinal : null;

/** A question asked before the count could land carries it with its answers. */
export const carryNthResolutionStamp = (request, m) => Array.isArray(request?.optionMutations)
  ? { ...request, optionMutations: request.optionMutations.map(list => [...(list || []), m]) }
  : Array.isArray(request?.preMutations) ? { ...request, preMutations: [...request.preMutations, m] } : request;
