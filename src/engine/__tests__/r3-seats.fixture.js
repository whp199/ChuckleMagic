// The table of play-table.fixture.js with a few more printed cards on it, and
// whole turns that pass: what a computer seat's effect waits for is often
// somebody's next turn or a later end step.
import more from './fixtures/r3-seats-cards.json';
import base from './fixtures/effect-cards.json';
import * as fixture from './play-table.fixture';
import { zoneKey } from '../seats';
import { swapAction } from '../mirror';
import { compileAbilities } from '../abilities';
import { declareAttackers } from '../attackers';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { consumeDrawEvents } from '../events';
import { runCleanupStep } from '../cleanupStep';
import { fireUpkeepEndTriggers } from '../mutations';
import { advancePhaseWithDraws } from '../drawResolution';
import { declarationPending, normalizeStep, phaseTriggerEventFor, phaseTriggerKey } from '../phases';

Object.assign(base, more);
export * from './play-table.fixture';

/** One action of `seat`, named as the table names things: exchanged with the names for its view, checked and executed. */
export const act = (state, action, seat = 'ai') => fixture.act(state, swapAction(action, seat, 'ai'), seat);
const mainOf = (state, seat) => ({ ...state, priorityPlayer: seat });
const idsOf = (state, targets) => (targets || []).map(t => (fixture.SEATS.includes(t) || /^(?:player|ai\d?)_/.test(t) ? t : fixture.idOf(state, t)));
const aimed = (ids) => ({ ...(ids.length ? { targetCardId: ids[0] } : {}), ...(ids.length > 1 ? { targetCardIds: ids } : {}) });
/** `seat` casts the card of that name from its hand at the objects (names or ids) or seats, and it resolves. */
export const cast = (state, name, { targets, seat = 'ai', ...more } = {}) => fixture.settle(act(mainOf(state, seat),
  { type: 'CAST_SPELL', cardId: state[zoneKey(seat, 'Hand')].find(c => c.name === name).instanceId, ...aimed(idsOf(state, targets)), ...more }, seat));
/** `seat` activates the ability of that text of its permanent `name`, and it resolves. */
export const activate = (state, name, text, { targets, seat = 'ai', ...more } = {}) => {
  const source = state[zoneKey(seat, 'Battlefield')].find(c => c.name === name);
  const ability = compileAbilities(source).find(a => ['activated', 'loyalty', 'mana'].includes(a.kind) && text.test(a.raw));
  if (!ability) throw new Error(`"${name}" has no ability ${text}: ${compileAbilities(source).map(a => `${a.kind} ${a.raw}`).join(' | ')}`);
  return fixture.settle(act(mainOf(state, seat), { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...aimed(idsOf(state, targets)), ...more }, seat));
};

/** A planeswalker on the battlefield, with that much loyalty. */
export const walker = (name, owner, loyalty, over = {}) => fixture.card(name, owner, { counters: { loyalty }, ...over });
export const life = (state, seat) => state[zoneKey(seat, 'Life')];
/** The object of that instance id on any battlefield, or undefined. */
export const onTable = (state, id) => fixture.SEATS.flatMap(seat => state[zoneKey(seat, 'Battlefield')]).find(c => c.instanceId === id);

const CTX = { tokensData: {} };
/** Everybody passes on an empty stack: the step ends, and nobody declares an attack or a block. */
const nextStep = (s) => {
  const step = normalizeStep(s.currentPhase);
  if (step === 'declareAttackers' && declarationPending(s, s.activePlayer)) s = declareAttackers(s, s.activePlayer, [], CTX).state;
  if (step === 'declareBlockers') return s.blockTriggersFired ? resolveCombatDamageStep(s, {}, CTX) : finishBlockDeclarations({ ...s, blocksDeclared: true }, CTX);
  if (s.pendingCombatDamage) return resolveCombatDamageStep(s, {}, CTX);
  if (s.pendingTurnDrawEvent) s = consumeDrawEvents(s, CTX);
  if (s.stack.length) return s;
  if (s.currentPhase === 'cleanup') return runCleanupStep(s, CTX);
  const event = phaseTriggerEventFor(s.currentPhase), key = phaseTriggerKey(s);
  if (event && s.phaseTriggersFiredFor !== key) return { ...fireUpkeepEndTriggers(s, event, s.activePlayer, CTX).state, phaseTriggersFiredFor: key };
  return event === 'endStep' && !(s.extraEndSteps || 0) ? runCleanupStep(s, CTX) : advancePhaseWithDraws(s, CTX);
};
/** Turns pass, and what they trigger resolves, until it is that step of `seat`'s next turn. */
export const until = (state, seat, phase = 'main1') => {
  let s = state;
  for (let i = 0; i < 200; i++) {
    s = fixture.settle(nextStep(s));
    if (s.requests || s.unread || s.pendingResolutionChoice) return s;
    if (s.activePlayer === seat && s.currentPhase === phase) return fixture.settle(s);
  }
  throw new Error(`the ${phase} step of ${seat} did not come`);
};
/** Whether `seat` could cast the card called `name` from its hand now. */
export const castable = (state, seat, name) =>
  fixture.allowed(state, swapAction({ type: 'CAST_SPELL', cardId: state[zoneKey(seat, 'Hand')].find(c => c.name === name).instanceId }, seat, 'ai'), seat);
/** `seat` attacks `at` with the creature of that id, unblocked, and the damage is dealt. */
export const attackWith = (state, seat, id, at) => {
  let s = state;
  while (s.currentPhase !== 'declareAttackers') s = advancePhaseWithDraws(s, CTX);
  s = fixture.settle(declareAttackers(s, seat, [{ cardId: id, ...at }], CTX).state);
  while (!['combatDamage', 'endCombat', 'main2'].includes(s.currentPhase) || s.pendingCombatDamage) s = fixture.settle(nextStep(s));
  return s;
};
