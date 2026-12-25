// EDHREC — the change-the-target RUNG: a resolving spell (Bolt Bend, Redirect
// Lightning, Imp's Mischief, Deflecting Swat) points one target of the
// spell or ability it targeted somewhere else. The new target has to be
// legal for the ORIGINAL as its controller cast it (CR 115.7), so the
// candidates come from the copy rung's slot reader, which already answers
// that question for a copy's new targets; the change is written with the
// same patch a copy is written with, and the becomes-the-target listeners
// hear it. One occurrence is changed per resolution.
import { compiledSpellEffects, toMutations, soleModalClause, spreeInSteps } from './abilities';
import { resolveTargetedStackCopy } from './copyTriggerResolution';
import { changeTargetSpec,soleChangeTarget } from './changeTargetSpec';
import { copyTargetSlots, copyTargetCandidates, copyTargetPatch, copyTargetName } from './copyTargets';
import { aimedPolarity, POLARITY } from './polarity';
import { permanentValue } from './sequencedTargets';
import { findPermanent, seatIsHuman, isSeatId } from './seats';
import { applyMutations } from './mutations';
import { observeTargetEvents } from './targetEvents';
import { registerResumer } from './resumers';
import { threatScores } from './threat';

export const changeTargetForItem = item => {
  // EDHREC cluster 264 — the trigger form (Hydroelectric Specimen's entry).
  if(item?.card?.isTrigger)return item.card.ability?soleChangeTarget([item.card.ability]):null;
  const ordinary=soleChangeTarget(compiledSpellEffects(item?.card));if(ordinary)return ordinary;
  const modal=soleModalClause(item?.card);
  // Both modes of Return the Favor: the target is changed, then the other spell is copied. The copy's own targets are
  // chosen as it is made, so nobody is left with less than the printed order gives.
  if(item?.chosenModes?.length===2&&spreeInSteps(modal)==='copyAndChange'){
    const aim=(item.modeTargets||[]).find(t=>t.mode===0)?.targetId??null;
    return {...soleChangeTarget([modal.modes[1]]),then:{ability:modal.modes[0],targetId:aim}};
  }
  const mode=modal&&item.chosenModes?.length===1&&modal.modes[item.chosenModes[0]];
  return mode?soleChangeTarget([mode]):null;
};

const seatOfTarget = (state, id) => isSeatId(id) ? id : findPermanent(state, id)?.seat || null;

/**
 * Every (slot, candidate) change the original admits: a candidate the
 * original's controller could have chosen for that slot, other than the
 * one already there. Null when a slot's target structure is unreadable.
 */
export const changeTargetOptions = (state, original) => {
  const slots = copyTargetSlots(original);
  if (slots.some(slot => !slot.spec)) return null;
  return slots.flatMap((slot, index) => copyTargetCandidates(state, original, original.controller, slot)
    .filter(c => c.instanceId !== slot.id)
    .filter(c => !slots.some((other, j) => j !== index && other.id === c.instanceId &&
      (slot.distinct || (slot.distinctMode !== undefined && other.mode === slot.distinctMode))))
    .map(c => ({ index, currentId: slot.id, targetId: c.instanceId, ...(slot.mode !== undefined ? { mode: slot.mode } : {}) })));
};

// Play report 2026-09-22 — the player-aimed harms: Archon of Cruelty's "target
// opponent sacrifices …, discards a card, and loses 3 life" is one
// `opponentSequence` atom with no `target` field, so it read as UNKNOWN and a
// seat that Deflecting Swatted a trigger aimed at itself kept it there.
const PLAYER_HARMS = ['opponentSequence', 'damageUnlessSacrifice', 'millPlayer', 'randomDiscard', 'discard'];
export const polarityOf = (original) => {
  const effects = original.card?.ability?.effects || compiledSpellEffects(original.card).flatMap(a => a.effects || []);
  if (aimedPolarity(effects) === POLARITY.HARM || effects.some(e => ['damage', 'dividedDamage', 'destroy', 'exileTarget', 'bounce', ...PLAYER_HARMS].includes(e.kind))) return POLARITY.HARM;
  // A slot only an OPPONENT may fill is aimed at harm ("target opponent …").
  if (aimedPolarity(effects) === POLARITY.UNKNOWN && copyTargetSlots(original).some(slot => slot.spec?.opponentOnly)) return POLARITY.HARM;
  return aimedPolarity(effects);
};

/**
 * The AI's change, or null to leave the targets alone: harm goes to the most
 * valuable target that is not the AI's (the original's controller's own
 * permanents first), a gift comes home to the AI's most valuable permanent.
 */
export const aiChangeTarget = (state, original, controller, options) => {
  if (!options?.length) return null;
  const polarity = polarityOf(original);
  const valueOf = (id) => isSeatId(id) ? 0 : permanentValue(findPermanent(state, id)?.card || {});
  if (polarity === POLARITY.HARM) {
    const away = options.filter(o => seatOfTarget(state, o.targetId) !== controller);
    if (away.length === 0) return null;
    const theirs = away.filter(o => seatOfTarget(state, o.targetId) === original.controller);
    const pool = theirs.length ? theirs : away;
    // A PLAYER target goes to the biggest threat among the seats it may
    // reach (the table's own ranking), a permanent to the most valuable.
    const threat = new Map(threatScores(state, controller, { purpose: 'damage' }).map(row => [row.seat, row.score]));
    const rank = (id) => isSeatId(id) ? (threat.get(id) ?? -Infinity) : valueOf(id);
    const best = pool.sort((a, b) => rank(b.targetId) - rank(a.targetId))[0];
    // A harm aimed at ANOTHER player moves only to a bigger threat: shuffling
    // it between two opponents of equal standing gains this seat nothing.
    if (isSeatId(best.targetId) && isSeatId(best.currentId) && best.currentId !== controller &&
        rank(best.targetId) <= rank(best.currentId)) return null;
    return best;
  }
  if (polarity === POLARITY.GIFT) {
    const mine = options.filter(o => seatOfTarget(state, o.targetId) === controller);
    return mine.sort((a, b) => valueOf(b.targetId) - valueOf(a.targetId))[0] || null;
  }
  return null;
};

/**
 * EDHREC cluster 264 — Hydroelectric Specimen's "to this creature": an engine
 * seat takes the one change when it pulls harm off its own permanent or face,
 * or a gift off another seat's; anything else stays where it is.
 */
export const aiChangeTargetToSelf = (state, original, controller, options) => {
  const option = options?.[0];
  if (!option) return null;
  const polarity = polarityOf(original);
  if (polarity === POLARITY.HARM) return seatOfTarget(state, option.currentId) === controller ? option : null;
  if (polarity === POLARITY.GIFT) return seatOfTarget(state, option.currentId) !== controller ? option : null;
  return null;
};

const selfOptions = (state, original, selfId) => (changeTargetOptions(state, original) || []).filter(o => o.targetId === selfId);

/** Does `original` aim harm at `controller`'s permanent (or face) with somewhere else to send it? */
export const protectiveChangeTarget = (state, original, controller) => {
  if (!original || original.countered || original.controller === controller) return false;
  if (polarityOf(original) !== POLARITY.HARM) return false;
  const slots = copyTargetSlots(original);
  if (!slots.some(slot => seatOfTarget(state, slot.id) === controller)) return false;
  const options = changeTargetOptions(state, original) || [];
  return options.some(o => seatOfTarget(state, o.currentId) === controller && seatOfTarget(state, o.targetId) !== controller);
};

export const applyChange = (state, original, option) => {
  const ids = copyTargetSlots(original).map((slot, i) => i === option.index ? option.targetId : slot.id);
  const changed = { ...original, ...copyTargetPatch(original, ids, state) };
  return observeTargetEvents({ ...state, stack: state.stack.map(i => i === original ? changed : i) });
};

/** Pop the redirecting spell, apply its riders, file it — the same finish whichever way the change went. */
const finish = ({ state, item, card, controller, ctx, shape, popStack, line }) => {
  if (shape.then) return resolveTargetedStackCopy({ ...state, logHistory: [...state.logHistory, line] },
    { ...item, targetCardId: shape.then.targetId, card: { ...card, ability: shape.then.ability } }, ctx);
  const original = state.stack.find(i => i.instanceId === item.targetCardId);
  const riders = shape.riders.length
    ? toMutations({ effects: shape.riders }, { controller, sourceCard: card, targetId: original?.instanceId || item.targetCardId, state })
    : [];
  const popped = popStack(state);
  return { handled: true, state: applyMutations(
    { ...popped, logHistory: [...popped.logHistory, line] }, riders, controller, { ...ctx, resolvingCard: card, ...(/^\[Fizzle\]/.test(line) ? { fizzled: true } : {}) }) };
};

const settle = ({ state, item, card, controller, ctx, shape, popStack, option }) => {
  const original = state.stack.find(i => i.instanceId === item.targetCardId);
  if (!original) return finish({ state, item, card, controller, ctx, shape, popStack, line: `[Fizzle] "${card.name}" — its target has left the stack.` });
  if (!option) return finish({ state, item, card, controller, ctx, shape, popStack, line: `[Redirect] "${card.name}" leaves the targets of "${original.card.name}" as they are.` });
  const next = applyChange(state, original, option);
  return finish({ state: next, item, card, controller, ctx, shape, popStack,
    line: `[Redirect] "${card.name}" changes target ${option.index + 1} of "${original.card.name}" from "${copyTargetName(state, option.currentId)}" to "${copyTargetName(state, option.targetId)}".` });
};

registerResumer('changeTarget', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const { itemId, options } = request.payload;
    const item = state.stack.find(i => i.instanceId === itemId);
    if (!item) return state;
    const shape = changeTargetForItem(item);
    if (!shape) return state;
    const pick = options[answers.at(-1)?.answer] || null;
    const original=state.stack.find(i=>i.instanceId===item.targetCardId);
    if(pick?.keep&&!shape.atom.optional||pick&&!pick.keep&&!changeTargetOptions(state,original)?.some(o=>JSON.stringify(o)===JSON.stringify(pick)))return state;
    const popStack = (s) => ({ ...s, stack: (s.stack || []).filter(i => i.instanceId !== itemId) });
    return settle({ state, item, card: item.card, controller: item.controller, ctx, shape, popStack, option: pick && pick.keep ? null : pick }).state;
  }
}));

/** The rung: called with the resolving redirect SPELL. */
export const resolveChangeTarget = ({ state, item, card, controller, ctx, popStack, shape }) => {
  const original = state.stack.find(i => i.instanceId === item.targetCardId);
  if (!original || original.countered) {
    return finish({ state, item, card, controller, ctx, shape, popStack, line: `[Fizzle] "${card.name}" — its target is no longer on the stack.` });
  }
  const every = changeTargetOptions(state, original);
  // An unreadable target structure belongs to manual resolution, not to a
  // successful no-op.
  if (every === null) return { handled: false };
  // EDHREC cluster 264 — "to this creature": the source is the one new target.
  const selfId = shape.atom.toSelf ? (card.originalCard || card).instanceId : null;
  const options = selfId ? every.filter(o => o.targetId === selfId) : every;
  if (options.length === 0) {
    return finish({ state, item, card, controller, ctx, shape, popStack, line: `[Redirect] "${card.name}" cannot change a target of "${original.card.name}" — nothing else is a legal target.` });
  }
  if (!seatIsHuman(state, controller)) {
    const pick = selfId ? aiChangeTargetToSelf(state, original, controller, options)
      : aiChangeTarget(state, original, controller, options) || (shape.atom.optional ? null : options[0]);
    return settle({ state, item, card, controller, ctx, shape, popStack, option: pick });
  }
  return {handled:true,state:{...state,pendingResolutionChoice:makeChangeTargetRequest(state,item,shape,options)}};
};

/**
 * EDHREC cluster 264 — the trigger rung (Hydroelectric Specimen): the spell
 * the trigger targets is stamped on the item as its stack id, then the same
 * rung runs. An engine seat that chose nothing yet takes the spell whose
 * change it wants, else the topmost (and keeps its targets). Null when no
 * spell is targeted.
 */
export const resolveTriggerChangeTarget = ({ state, item, card, controller, ctx, popStack, shape, candidates, chosenId }) => {
  const selfId = (card.originalCard || card).instanceId;
  let target = chosenId ? candidates.find(i => i.instanceId === chosenId || i.card?.instanceId === chosenId) || null : null;
  if (!target && !chosenId && !seatIsHuman(state, controller))
    target = [...candidates].reverse().find(c => aiChangeTargetToSelf(state, c, controller, selfOptions(state, c, selfId))) || candidates.at(-1) || null;
  if (!target) return null;
  const patched = { ...item, targetCardId: target.instanceId };
  const next = { ...state, stack: (state.stack || []).map(i => i.instanceId === item.instanceId ? patched : i) };
  return resolveChangeTarget({ state: next, item: patched, card, controller, ctx, popStack, shape });
};

const makeChangeTargetRequest=(state,item,shape,options)=>{
  const {card,controller}=item;
  const original=state.stack.find(i=>i.instanceId===item.targetCardId);
  const labels = options.map(o => `Target ${o.index + 1}${o.mode !== undefined ? ` (mode ${o.mode + 1})` : ''}: ${copyTargetName(state, o.currentId)} → ${copyTargetName(state, o.targetId)}`);
  const choices = shape.atom.optional ? [...options, { keep: true }] : options;
  return {
    type: 'resolutionChoice', kind: 'options', controller, who: controller, audience: controller,
    sourceCardName: card.name, choiceLabel: 'new target',
    choiceNote: `${shape.atom.mode === 'single' ? 'Change the target' : 'Choose a new target'} of ${original.card.name}.`,
    labels: shape.atom.optional ? [...labels, 'Keep the current targets'] : labels,
    min: 1, max: 1, resumeKey: 'changeTarget', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, options: choices }
  };
};

export const expectedChangeTargetRequest=(state,item)=>{
  if(!item||item.countered||item.card?.isAbility||item.card?.isTrigger)return null;
  const shape=changeTargetForItem(item),original=state.stack.find(i=>i.instanceId===item.targetCardId);
  if(!shape||!changeTargetSpec({effects:[shape.atom]},item.instanceId)?.legal(original,null,state))return null;
  const options=changeTargetOptions(state,original);
  return options?.length?makeChangeTargetRequest(state,item,shape,options):null;
};
