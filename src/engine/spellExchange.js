// Play report 2026-11-29 — Perplexing Chimera: "Whenever an opponent casts a
// spell, you may exchange control of this creature and that spell. If you
// do, you may choose new targets for the spell. (If the spell becomes a
// permanent, you control that permanent.)"
//
// It compiled to nothing, so a model improvised every resolution and always
// declined ("changing control of a spell on the stack is not supported").
//
// CR 701.12 (exchange of control): the exchange happens only while both
// objects are still there and are controlled by different players — the
// Chimera on its controller's battlefield (the same object that triggered:
// one that left and came back is a new object) and the spell still on the
// stack, not countered. Then the spell's controller becomes the Chimera's
// controller: the spell resolves for them, a permanent spell enters under
// their control, and the card still goes to its OWNER's graveyard (the
// resolution code reads the stack item's controller and the card's owner,
// so the swap is one field). The Chimera goes to the spell's former
// controller with no duration — it is theirs until something else changes
// it, which is how it takes the next spell straight back.
//
// "You may choose new targets for the spell": one target occurrence may be
// moved to any target that is legal for the spell under its NEW controller —
// the change-the-target rung's options (changeTarget.js), which read the
// legality for the stack item's controller. Several occurrences of a
// multi-target spell are not re-chosen at once; keeping is always a legal
// answer to "may".
//
// A human is asked twice — exchange or not, then which new target — through
// resolution choices that survive a save. An engine seat exchanges when the
// spell aims harm at it that it can send somewhere else, or when the spell is
// worth at least the Chimera (mana value at least the Chimera's, and at
// least 3) and aims no harm at it that would stay there; it never hands over
// its commander. It then moves harm off itself (changeTarget's policy).
import { findPermanent, seatIsHuman, labelFor } from './seats';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { changeTargetOptions, aiChangeTarget, protectiveChangeTarget, polarityOf, applyChange } from './changeTarget';
import { copyTargetSlots, copyTargetName } from './copyTargets';
import { spellManaValue } from './delayedMana';
import { POLARITY } from './polarity';

export const spellExchangeShape = (ability) =>
  ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'exchangeSelfWithSpell' ? ability.effects[0] : null;

const isSpellEntry = (s) => !!s?.card && !s.card.isTrigger && !s.card.isAbility && !s.isTrigger && !s.isAbility;

/** The two objects of the exchange as they are now, each null when it can no longer take part. */
const readExchange = (state, item) => {
  const source = item.triggerContext?.sourceLastKnown || item.card.originalCard || item.card;
  const live = findPermanent(state, source.instanceId);
  const chimera = live && (live.card.enteredAt ?? null) === (source.enteredAt ?? null) && live.seat === item.controller ? live.card : null;
  const id = item.triggerContext?.payload?.stackInstanceId;
  const spell = (state.stack || []).find(s => s.instanceId !== item.instanceId && s.instanceId === id) || null;
  return { source, chimera, spell: spell && isSpellEntry(spell) && !spell.countered && spell.controller !== item.controller ? spell : null };
};

const seatOfTarget = (state, id) => findPermanent(state, id)?.seat || id;

/** Does `spell` aim harm at `seat` (a permanent of theirs or their face)? */
const harmsSeat = (state, spell, seat) => polarityOf(spell) === POLARITY.HARM &&
  copyTargetSlots(spell).some(slot => slot.id && seatOfTarget(state, slot.id) === seat);

/** The engine seat's answer to "you may exchange". */
export const aiTakesSpell = (state, spell, chimera, controller) => {
  if (!spell || !chimera || chimera.isCommander) return false;
  // Harm aimed at this seat that it can send elsewhere once the spell is its own.
  if (protectiveChangeTarget(state, spell, controller)) return true;
  if (harmsSeat(state, spell, controller)) return false;
  return spellManaValue({ ...spell.card, xValue: spell.xValue ?? spell.card.xValue ?? 0 }) >= Math.max(3, spellManaValue({ ...chimera, xValue: 0 }));
};

const pop = (state, item) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) });

/** Pop the trigger with a line, then the usual resolution line — the end of every path. */
const finish = (state, item, line, ctx) =>
  applyMutations({ ...pop(state, item), logHistory: [...(state.logHistory || []), line] }, [], item.controller, { ...ctx, resolvingCard: item.card });

const exchangeRequest = (state, item, chimera, spell) => ({
  type: 'resolutionChoice', kind: 'options', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: chimera.name, choiceLabel: 'answer',
  choiceNote: `${labelFor(spell.controller)} cast "${spell.card.name}". You may exchange control of "${chimera.name}" and that spell.`,
  labels: [`Exchange — you take "${spell.card.name}", ${labelFor(spell.controller)} takes "${chimera.name}"`, `Keep "${chimera.name}"`],
  min: 1, max: 1, resumeKey: 'spellExchange', remainingSeats: [], answers: [],
  payload: { itemId: item.instanceId, step: 'exchange' }
});

const retargetRequest = (state, item, spell, options) => ({
  type: 'resolutionChoice', kind: 'options', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: item.card.originalCard?.name || item.card.name, choiceLabel: 'new target',
  choiceNote: `You may choose a new target for "${spell.card.name}".`,
  labels: [...options.map(o => `Target ${o.index + 1}${o.mode !== undefined ? ` (mode ${o.mode + 1})` : ''}: ${copyTargetName(state, o.currentId)} → ${copyTargetName(state, o.targetId)}`),
    'Keep the current targets'],
  min: 1, max: 1, resumeKey: 'spellExchange', remainingSeats: [], answers: [],
  payload: { itemId: item.instanceId, step: 'retarget', options: [...options, { keep: true }] }
});

/** The request a human controller is shown at `item`'s current step, or null — capture checks a saved one against it. */
export const expectedSpellExchangeRequest = (state, item) => {
  if (!item?.card?.isTrigger || !spellExchangeShape(item.card.ability) || !seatIsHuman(state, item.controller)) return null;
  if (item.spellExchange === 'retarget') {
    const spell = (state.stack || []).find(s => s.instanceId === item.triggerContext?.payload?.stackInstanceId);
    const options = spell && spell.controller === item.controller ? changeTargetOptions(state, spell) : null;
    return options?.length ? retargetRequest(state, item, spell, options) : null;
  }
  if (item.spellExchange) return null;
  const { chimera, spell } = readExchange(state, item);
  return chimera && spell ? exchangeRequest(state, item, chimera, spell) : null;
};

/** Make the exchange; the trigger stays on the stack for the new-target step. */
const makeExchange = (state, item, chimera, spell, ctx) => {
  const from = spell.controller, to = item.controller;
  const swapped = { ...state, stack: state.stack.map(s => s.instanceId === spell.instanceId ? { ...s, controller: to }
    : s.instanceId === item.instanceId ? { ...s, spellExchange: 'retarget' } : s),
    logHistory: [...(state.logHistory || []), `[Exchange] ${labelFor(to)} and ${labelFor(from)} exchange control of "${chimera.name}" and the spell "${spell.card.name}" — ${labelFor(to)} now controls "${spell.card.name}".`] };
  // No `resolvingCard` here: the trigger is still on the stack for its new-target step.
  return applyMutations(swapped, [{ type: 'GAIN_CONTROL', cardId: chimera.instanceId, controller: from }], to, { ...ctx, resolvingCard: null });
};

/** The new-target step, then the trigger leaves the stack. */
const settleRetarget = (state, item, option, ctx) => {
  const spell = (state.stack || []).find(s => s.instanceId === item.triggerContext?.payload?.stackInstanceId);
  if (!spell || !option || option.keep) return finish(state, item, `[Exchange] "${spell?.card.name || 'The spell'}" keeps its targets.`, ctx);
  const changed = applyChange(state, spell, option);
  return finish(changed, item, `[Exchange] "${spell.card.name}": target ${option.index + 1} changes from "${copyTargetName(state, option.currentId)}" to "${copyTargetName(state, option.targetId)}".`, ctx);
};

const retargetStep = (state, item, ctx) => {
  const live = (state.stack || []).find(i => i.instanceId === item.instanceId) || item;
  const spell = (state.stack || []).find(s => s.instanceId === item.triggerContext?.payload?.stackInstanceId);
  const options = spell && spell.controller === item.controller ? changeTargetOptions(state, spell) : null;
  if (!options?.length) return finish(state, live, `[Exchange] "${spell?.card.name || 'The spell'}" keeps its targets.`, ctx);
  if (seatIsHuman(state, item.controller)) return { ...state, pendingResolutionChoice: retargetRequest(state, live, spell, options) };
  return settleRetarget(state, live, aiChangeTarget(state, spell, item.controller, options), ctx);
};

/** The rung: called with the resolving Chimera trigger. Returns the next state. */
export const resolveSpellExchange = (state, item, ctx = {}) => {
  const { source, chimera, spell } = readExchange(state, item);
  if (item.spellExchange === 'retarget') return retargetStep(state, item, ctx);
  if (!chimera) return finish(state, item, `[Trigger] "${source.name}": it is no longer on the battlefield under ${labelFor(item.controller)}'s control — no exchange.`, ctx);
  if (!spell) return finish(state, item, `[Trigger] "${source.name}": the spell is no longer on the stack — no exchange.`, ctx);
  const answer = item.spellExchange || (seatIsHuman(state, item.controller) ? null : aiTakesSpell(state, spell, chimera, item.controller) ? 'take' : 'keep');
  if (!answer) return { ...state, pendingResolutionChoice: exchangeRequest(state, item, chimera, spell) };
  if (answer === 'keep') return finish(state, item, `[Trigger] "${source.name}": ${labelFor(item.controller)} keeps "${chimera.name}" — no exchange.`, ctx);
  const exchanged = makeExchange(state, item, chimera, spell, ctx);
  return retargetStep(exchanged, { ...item, spellExchange: 'retarget' }, ctx);
};

registerResumer('spellExchange', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const { itemId, step, options } = request.payload || {};
    const item = (state.stack || []).find(i => i.instanceId === itemId);
    if (!item || !spellExchangeShape(item.card?.ability)) return state;
    const pick = answers.at(-1)?.answer;
    if (step === 'retarget') {
      const option = options?.[pick] || null;
      const spell = (state.stack || []).find(s => s.instanceId === item.triggerContext?.payload?.stackInstanceId);
      const live = spell ? changeTargetOptions(state, spell) || [] : [];
      if (option && !option.keep && !live.some(o => JSON.stringify(o) === JSON.stringify(option))) return state;
      return settleRetarget(state, item, option, ctx);
    }
    if (pick !== 0 && pick !== 1) return state;
    const patched = { ...item, spellExchange: pick === 0 ? 'take' : 'keep' };
    return resolveSpellExchange({ ...state, stack: state.stack.map(i => i.instanceId === itemId ? patched : i) }, patched, ctx);
  }
}));
