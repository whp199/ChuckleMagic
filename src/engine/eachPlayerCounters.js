// EDHREC cluster 427 — "each player may put two +1/+1 counters on a creature
// they control": Agitator Ant goads each creature that had counters put on it
// this way; Orzhov Advokist keeps each player who took them from attacking
// its controller or their planeswalkers until its controller's next turn.
// Every seat answers in turn order — a human picks one of their creatures or
// none; an engine seat takes its most powerful creature — and the counters
// go on together, then the rider.
import { askEachSeat, ask } from './requests';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { liveSeats, seatIsHuman, zoneKey, isEliminated, labelFor } from './seats';
import { windowExpiry } from './phases';

const KEY = 'eachPlayerCounters';
const creaturesOf = (state, seat) => {
  const statics = computeStatics(state);
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
};
const alive = (state, item) => (state.stack || []).some(i => i.instanceId === item.instanceId);
const sourceName = item => item.card.originalCard?.name || item.card.name;

const callbacks = (item, shape, ctx) => ({
  decide: (state, seat) => {
    const cards = creaturesOf(state, seat);
    if (!cards.length || !alive(state, item)) return [];
    if (!seatIsHuman(state, seat)) {
      const best = [...cards].sort((a, b) => (Number(effectiveStats(state, b).power) || 0) - (Number(effectiveStats(state, a).power) || 0))[0];
      return [best.instanceId];
    }
    return ask({ type: 'resolutionChoice', kind: 'cards', cards, min: 0, max: 1, who: seat, audience: seat, controller: item.controller,
      sourceCardName: sourceName(item), choiceLabel: `put ${shape.amount} ${shape.counterType} counters on a creature you control`,
      prompt: `"${sourceName(item)}": you may put ${shape.amount} ${shape.counterType} counters on a creature you control${shape.rider === 'goad'
        ? ' — it is goaded' : shape.rider === 'cantAttackYou' ? ` — then your creatures can't attack ${labelFor(item.controller)} or their planeswalkers until their next turn` : ''}.`,
      resumeKey: KEY, remainingSeats: [], answers: [], payload: { item, shape } });
  },
  settle: (state, answers) => {
    if (!alive(state, item)) return state;
    const picks = answers.filter(a => !isEliminated(state, a.seat)).map(a => ({ seat: a.seat, id: (a.answer || [])[0] }))
      .filter(p => p.id && creaturesOf(state, p.seat).some(c => c.instanceId === p.id));
    const popped = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
      logHistory: [...(state.logHistory || []), ...liveSeats(state).map(seat => {
        const pick = picks.find(p => p.seat === seat);
        const name = pick ? creaturesOf(state, seat).find(c => c.instanceId === pick.id)?.name : null;
        return `[Choice] ${labelFor(seat)} ${name ? `puts ${shape.amount} ${shape.counterType} counters on "${name}"` : 'puts no counters'} for "${sourceName(item)}".`;
      })] };
    // Orzhov Advokist: each player who did, other than its controller, until
    // its controller's next turn (statics.js reads the lock).
    const locked = shape.rider === 'cantAttackYou' ? picks.filter(p => p.seat !== item.controller).map(p => ({ seat: p.seat, protect: item.controller,
      untilOrdinal: windowExpiry(state, item.controller, 'endOfNextTurn'), sourceName: sourceName(item) })) : [];
    const withLocks = locked.length ? { ...popped, attackLocks: [...(popped.attackLocks || []), ...locked] } : popped;
    return applyMutations(withLocks, [
      ...picks.map(p => ({ type: 'ADD_COUNTER', cardId: p.id, counterType: shape.counterType, amount: shape.amount })),
      ...(shape.rider === 'goad' && picks.length ? [{ type: 'GOAD', cardIds: picks.map(p => p.id), controller: item.controller }] : [])
    ], item.controller, { ...ctx, resolvingCard: null });
  }
});

registerResumer(KEY, (request, ctx) => callbacks(request.payload.item, request.payload.shape, ctx));

/** The rung: every seat in turn order, then the counters together. */
export const resolveEachPlayerCounters = (state, item, shape, ctx = {}) => {
  const walk = askEachSeat(state, liveSeats(state), { ...callbacks(item, shape, ctx), resumeKey: KEY, controller: item.controller });
  return { handled: true, state: walk.request ? { ...walk.state, pendingResolutionChoice: walk.request } : walk.state };
};
