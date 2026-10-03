// EDHREC cluster 279 — "The next time a source of your choice would deal
// damage to you this turn, prevent that damage. If damage is prevented this
// way, Deflecting Palm deals that much damage to that source's controller."
//
// The source is chosen as the spell resolves: a permanent an opponent
// controls, or a spell an opponent controls on the stack. A human picks from
// them; an engine seat takes an opponent's spell on the stack (the topmost),
// else the creature attacking it with the greatest power, else an opponent's
// creature with the greatest power. The shield is a prevention effect for the
// turn on damage from that source to its controller, used up by its payoff
// (engine/preventionRewards.js).
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { opponentsOf, seatIsHuman, zoneKey, labelFor } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';

export const CHOSEN_SOURCE_KEY = 'chosenSourceShield';

/** The sources `controller` may choose: opponents' permanents, then opponents' spells on the stack. */
export const chosenSourceCandidates = (state, item) => {
  const foes = opponentsOf(state, item.controller);
  const permanents = foes.flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut));
  const spells = (state.stack || []).filter(i => i.instanceId !== item.instanceId && foes.includes(i.controller) && !i.card?.isTrigger && !i.card?.isAbility)
    .map(i => i.card);
  return [...spells.reverse(), ...permanents];
};

const enginePick = (state, item, candidates) => {
  const spell = candidates.find(c => (state.stack || []).some(i => i.card?.instanceId === c.instanceId));
  if (spell) return spell;
  const statics = computeStatics(state), power = c => Number(effectiveStats(state, c).power) || 0;
  const creatures = candidates.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  const attackers = creatures.filter(c => c.attacking && c.attackingPlayer === item.controller);
  return [...attackers].sort((a, b) => power(b) - power(a))[0] || [...creatures].sort((a, b) => power(b) - power(a))[0] || candidates[0] || null;
};

const finish = (state, data, sourceId, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === data.itemId);
  if (!item) return state;
  const spell = item.card, chosen = chosenSourceCandidates(state, item).find(c => c.instanceId === sourceId);
  const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId) };
  return applyMutations(popped, chosen ? [
    { type: 'LOG_MESSAGE', message: `"${spell.name}": ${labelFor(item.controller)} chooses "${chosen.name}" as the source.` },
    { type: 'PREVENT_COMBAT_DAMAGE', controller: item.controller, source: spell.name, allDamage: true, scope: 'fromChosenSourceToYou', chosenSourceId: chosen.instanceId,
      reward: { ...data.reward, sourceCard: { instanceId: spell.instanceId, name: spell.name, typeLine: spell.typeLine, colors: spell.colors } } }
  ] : [{ type: 'LOG_MESSAGE', message: `"${spell.name}": there is no source to choose.` }], item.controller, { ...ctx, resolvingCard: spell });
};

registerResumer(CHOSEN_SOURCE_KEY, (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => finish(state, request.payload, Array.isArray(answers.at(-1)?.answer) ? answers.at(-1).answer[0] : null, ctx)
}));

export const resolveChosenSourceShield = (state, item, atom, ctx = {}) => {
  const candidates = chosenSourceCandidates(state, item), data = { itemId: item.instanceId, reward: atom.reward };
  if (!candidates.length || !seatIsHuman(state, item.controller)) return { handled: true, state: finish(state, data, enginePick(state, item, candidates)?.instanceId ?? null, ctx) };
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: item.card.name, cards: candidates, selectableIds: candidates.map(c => c.instanceId), min: 1, max: 1,
    prompt: `Choose the source: the next time it would deal damage to you this turn, that damage is prevented and dealt to its controller.`,
    resumeKey: CHOSEN_SOURCE_KEY, remainingSeats: [], answers: [], payload: data } } };
};
