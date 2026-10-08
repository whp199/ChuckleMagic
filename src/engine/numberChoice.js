// EDHREC cluster 417 — a number chosen as a spell resolves: "Choose a number
// between 0 and 10. Destroy all creatures with power greater than or equal to
// the chosen number." (Expel the Interlopers). The human picks from the
// numbers, each labelled with how many creatures it destroys now; an engine
// seat picks the number that takes the most from the opposition for the least
// of its own, and the lowest such number on a tie never helps it, so the
// highest is taken. The creatures are read as the choice is made.
import { applyMutations } from './mutations';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { seatsOf, zoneKey, seatIsHuman, labelFor } from './seats';
import { registerResumer } from './resumers';
import { permanentValue } from './sequencedTargets';
import { reboundsOnResolution } from './rebound';
import { compiledSpellEffects } from './abilities';

export const NUMBER_WIPE_KEY = 'chooseNumberWipe';

/** The chosen-number wipe a spell prints, or null. */
export const numberWipeShape = card => {
  if (card?.isTrigger || card?.isAbility) return null;
  const abilities = compiledSpellEffects(card);
  const atom = abilities.length === 1 && abilities[0].effects?.length === 1 ? abilities[0].effects[0] : null;
  return atom?.kind === 'chooseNumberWipe' ? atom : null;
};

const victimsAt = (state, n) => {
  const statics = computeStatics(state);
  return seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && effectiveStats(state, c).power >= n)
    .map(card => ({ card, seat })));
};

/** An engine seat's number. */
export const numberWipePolicy = (state, controller, shape) => {
  const statics = computeStatics(state);
  let best = { n: shape.max, score: 0 };
  for (let n = shape.max; n >= shape.min; n--) {
    const score = victimsAt(state, n).reduce((sum, { card, seat }) => sum + (seat === controller ? -1.5 : 1) * permanentValue(card, statics), 0);
    if (score > best.score) best = { n, score };
  }
  return best.n;
};

const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

const destroyAt = (state, item, n, ctx) => {
  const victims = victimsAt(state, n), name = item.card?.name || 'The spell';
  const noted = { ...state, logHistory: [...(state.logHistory || []), `[Choice] ${labelFor(item.controller)} chooses ${n} for "${name}": ${victims.length ? victims.map(v => `"${v.card.name}"`).join(', ') : 'no creature'} ${victims.length === 1 ? 'has' : 'have'} power ${n} or greater.`] };
  const destroyed = victims.length ? applyMutations(noted, [{ type: 'DESTROY_ALL', filter: { cardIds: victims.map(v => v.card.instanceId) } }], item.controller,
    { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true }) : noted;
  return finish(destroyed, item, ctx);
};

/** The rung: ask the human, or answer for an engine seat. */
export const resolveNumberWipe = (state, item, shape, ctx = {}) => {
  if (!seatIsHuman(state, item.controller)) return destroyAt(state, item, numberWipePolicy(state, item.controller, shape), ctx);
  const numbers = Array.from({ length: shape.max - shape.min + 1 }, (_, i) => shape.min + i);
  return { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options', controller: item.controller, who: item.controller,
    audience: item.controller, sourceCardName: item.card?.name || 'Choose a number', choiceLabel: 'number',
    choiceNote: `"${item.card?.name}": choose a number; every creature with that much power or more is destroyed.`,
    labels: numbers.map(n => `${n} (${victimsAt(state, n).length} creature${victimsAt(state, n).length === 1 ? '' : 's'})`), min: 1, max: 1,
    resumeKey: NUMBER_WIPE_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, min: shape.min, max: shape.max } } };
};

registerResumer(NUMBER_WIPE_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === req.payload?.itemId);
    if (!item) return state;
    const index = Number(answers.at(-1)?.answer);
    const n = Number.isInteger(index) && index >= 0 && index <= req.payload.max - req.payload.min ? req.payload.min + index : req.payload.max;
    return destroyAt(state, item, n, ctx);
  }
}));
