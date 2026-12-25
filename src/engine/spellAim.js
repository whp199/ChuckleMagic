// What a spell with one target may be aimed at. The player's picker, a
// computer seat's cast, the priority stops and the retargeting of a copy all
// ask here, so none of them can hold a spell to other targets than the rest
// (CR 115.1, 601.2c). Spells whose targets are announced another way, by
// modes, in groups, in a sequence or as a number of them, answer null.
import { additionalCostSpellTargetSpec, compileAbilities, compiledSpellTargetSpec, printedAims, graveyardVariableSpec, sequencedSpellTargetSpecs, soleModalClause, triggerTargetSpec, variableTargetSpec, fixedSpellTargetSpec } from './abilities';
import { isAura } from './auras';
import { getEffectTargetSpec, reanimateCandidates, targetedReanimateSpell } from './effects';
import { groupedTargetSpecs } from './groupedTargets';
import { computeStatics } from './statics';
import { findPermanent } from './seats';
import { noLegalTarget } from './words';
import { zoneTargetCandidates } from './zoneTargets';

/** The target description of a spell with one target, or null. */
export const spellAimSpec = (card) => {
  if (!card || card.isAbility || card.isTrigger || card.castFaceDown || card.isOverloaded || isAura(card)) return null;
  // A kicked cast may name another target ("instead"), ahead of the printed one.
  const kicked = card.isKicked ? compiledSpellTargetSpec(card) : null;
  const spec = kicked?.kickedTarget ? kicked : additionalCostSpellTargetSpec(card) || getEffectTargetSpec({ ...card }) || compiledSpellTargetSpec(card);
  return spec ? { ...spec, zone: spec.zone || 'battlefield', sourceCard: spec.sourceCard || card, ...(spec.side === 'own' ? { ownSideOnly: true } : {}),
    // "Copy target instant or sorcery spell with mana value 4 or less" (Expansion) is read off the card of the spell on the stack.
    ...(spec.zone === 'stack' && !spec.counterFilter && spec.legal ? { legal: (x, ...rest) => spec.legal(x?.card || x, ...rest) } : {}) } : null;
};

/** Is every target of this spell announced by a reader of its own? */
const aimedElsewhere = (card, state, controller) => !!(soleModalClause(card) || groupedTargetSpecs(card) || graveyardVariableSpec(card) || variableTargetSpec(card) ||
  sequencedSpellTargetSpecs(card) || targetedReanimateSpell(card) || fixedSpellTargetSpec(card, state, controller));

/** Everything the spell may be aimed at now; null when it has no single target of its own. */
export const spellAimCandidates = (state, card, controller, spec = spellAimSpec(card)) =>
  !spec || aimedElsewhere(card, state, controller) ? null : zoneTargetCandidates(state, spec, controller);

/**
 * A target the spell prints but has no way of its own to announce: its words,
 * when nothing legal is there for it, or null (CR 601.2c). What "if" makes
 * depend on something else is not looked at.
 */
export const missingPrintedAim = (state, card, controller) => {
  if (!card || card.isAbility || card.isTrigger || card.castFaceDown || card.isOverloaded || /\u2022/.test(card.rulesText || '') || !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '') || aimedElsewhere(card, state, controller)) return null;
  const said = compileAbilities(card).filter(a => a.kind === 'spell' && !a.modes?.length).map(a => a.raw).join(' ')
    .replace(/(^|[.\n] )(?:Then )?if [^.]*\./gi, '$1');
  const needed = (printedAims(said, card) || []).filter(spec => spec.min > 0), used = [];
  for (const spec of needed) {
    const pool = zoneTargetCandidates(state, { ...spec, zone: spec.zone || 'battlefield', sourceCard: card }, controller).filter(c => !spec.other || !used.includes(c.instanceId));
    if (pool.length < spec.min) return String(spec.hint || 'permanent').replace(/^target /i, '');
    if (pool.length === 1) used.push(pool[0].instanceId);
  }
  return null;
};

/**
 * Why the spell can't be cast at `targetId`, or null. A spell that needs a
 * target can't be cast without one (CR 601.2c): not with nothing to aim at,
 * and not at something its text does not name.
 */
export const spellAimProblem = (state, card, controller, targetId = null) => {
  const spec = spellAimSpec(card), legal = spellAimCandidates(state, card, controller, spec);
  if (card && !card.isOverloaded && !card.castFaceDown && !/\u2022/.test(card.rulesText || '') && targetedReanimateSpell(card) && !graveyardVariableSpec(card)) {
    const pool = reanimateCandidates(state, card, controller);
    if (!pool.length) return `"${card.name}" needs a target creature card in a graveyard it can reach, and there is none.`;
    return !targetId || pool.some(c => c.instanceId === targetId) ? null : `"${card.name}" targets a creature card in a graveyard, and that is not one it can target.`;
  }
  if (!legal && !spec) {
    const missing = missingPrintedAim(state, card, controller);
    return missing ? noLegalTarget(`"${card.name}"`, missing) : null;
  }
  if (!legal || (!targetId && (spec.min === 0 || spec.optional))) return null;
  const what = String(spec.hint || 'permanent').replace(/^(?:destroy |exile )?target /i, '');
  if (!legal.length) return noLegalTarget(`"${card.name}"`);
  // One that names none has it chosen for it (defaultSpellAim), or as it resolves.
  if (!targetId) return null;
  return legal.some(c => c.instanceId === targetId) ? null : `"${card.name}" targets ${what}, and that is not one it can target.`;
};

/**
 * What a spell needs one of as its target, when the cast names none, for a
 * permanent and for "any target"; null when that is no fault. The target is
 * part of casting it (CR 601.2c): without one the spell resolves with nothing
 * to do, or deals its damage to nobody. Players, cards in graveyards and
 * spells on the stack are not looked at, those are chosen for the seat. The
 * other seats' come first, and lands last.
 */
export const unnamedSpellTargets = (state, card, controller, targetId = null) => {
  const spec = targetId ? null : spellAimSpec(card);
  if (!['battlefield', 'damageTargets'].includes(spec?.zone) || spec.min === 0 || spec.optional) return null;
  const place = c => (/\bLand\b/.test(c.typeLine || '') ? 2 : 0) + (c.owner === controller ? 1 : 0);
  return spellAimCandidates(state, card, controller, spec)?.slice().sort((a, b) => place(a) - place(b)) ?? null;
};

/**
 * `spellAimProblem` with the X it is cast for, once that is chosen: "with mana value X
 * or less" and "with power X" hold the target to it (CR 601.2b, 601.2c).
 */
export const spellXAimProblem = (state, card, controller, targetId, xValue) => {
  if (!targetId || spellAimProblem(state, card, controller, targetId) || !spellAimProblem(state, { ...card, xValue, xChosen: true }, controller, targetId)) return null;
  return `"${card.name}" with X = ${xValue} can't target "${findPermanent(state, targetId)?.card?.name || (state?.stack || []).find(i => i.instanceId === targetId)?.card?.name || 'that'}".`;
};

/** A target description held to the X that was chosen for it; as it is while none is. */
export const aimWithX = (spec, source, x) => !spec?.legal || !Number.isSafeInteger(x) ? spec :
  { ...spec, legal: (c, statics, state, you) => spec.legal(c, statics, state, you, { ...source, xValue: x, xChosen: true }) };
/** Is the permanent an ability is aimed at one the X paid does not allow ("with power X or less", Aryel)? */
export const abilityXAimProblem = (state, ability, source, controller, targetId, x) => {
  const spec = triggerTargetSpec(ability, source), found = targetId && spec?.legal && (!spec.zone || spec.zone === 'battlefield') ? findPermanent(state, targetId) : null;
  return !!found && !aimWithX(spec, source, x).legal(found.card, computeStatics(state), state, controller);
};

/** The topmost spell it may be aimed at, for a computer seat that named none. */
export const defaultSpellAim = (state, card, controller) => {
  const spec = spellAimSpec(card);
  return spec?.zone === 'stack' ? spellAimCandidates(state, card, controller, spec)?.at(-1)?.instanceId ?? null : null;
};
