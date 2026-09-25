// EDHREC cluster 153 — "Whenever this creature attacks, defending player
// exiles two permanents they control." (Bane of Bala Ged). The DEFENDING
// player chooses which of their permanents go (the attack event's `defender`:
// the player attacked, or the controller of the planeswalker attacked). A
// human is asked through the resolution-choice channel; an engine seat gives
// up its least valuable permanents (`permanentValue`, tokens and cheap lands
// first). Fewer than the count on the board: all of them.
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor, isEliminated, isSeatId } from './seats';
import { registerResumer } from './resumers';
import { permanentValue } from './sequencedTargets';
import { computeStatics } from './statics';

export const DEFENDER_EXILE_KEY = 'defenderExile';

const sourceOf = item => item.card?.originalCard || item.card;
const poolOf = (state, seat) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut);

/** The engine seat's answer: its least valuable permanents. */
export const defenderExilePolicy = (state, seat, count) => {
  const statics = computeStatics(state);
  return [...poolOf(state, seat)].sort((a, b) => permanentValue(a, statics) - permanentValue(b, statics))
    .slice(0, count).map(c => c.instanceId);
};

const finish = (state, item, seat, ids, ctx) => {
  const pool = poolOf(state, seat), chosen = pool.filter(c => ids.includes(c.instanceId));
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, chosen.length
      ? `[Trigger] "${sourceOf(item).name}": ${labelFor(seat)} exiles ${chosen.map(c => `"${c.name}"`).join(', ')}.`
      : `[Trigger] "${sourceOf(item).name}": ${labelFor(seat)} has no permanent to exile.`] };
  return applyMutations(popped, chosen.length ? [{ type: 'DESTROY_ALL', filter: { side: seat, cardIds: chosen.map(c => c.instanceId) }, exile: true }] : [],
    item.controller, { ...ctx, resolvingCard: null });
};

registerResumer(DEFENDER_EXILE_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const pool = poolOf(state, p.seat), need = Math.min(p.count, pool.length);
    const answer = answers.at(-1)?.answer;
    const ids = [...new Set(Array.isArray(answer) ? answer : [])].filter(id => pool.some(c => c.instanceId === id));
    // The count is printed: fewer (while more remain) is asked again.
    if (ids.length !== need) return { ...state, pendingResolutionChoice: req };
    return finish(state, item, p.seat, ids, ctx);
  }
}));

/** Resolve the trigger on the stack. */
export const resolveDefenderExile = (state, item, atom, ctx = {}) => {
  const seat = item.triggerContext?.payload?.defender;
  if (!isSeatId(seat) || isEliminated(state, seat)) return applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, `[Trigger] "${sourceOf(item).name}": no defending player remains — nothing is exiled.`] }, [], item.controller, { ...ctx, resolvingCard: null });
  const count = Math.max(0, Number(atom.count) || 0), pool = poolOf(state, seat), need = Math.min(count, pool.length);
  if (need > 0 && seatIsHuman(state, seat)) {
    return { ...state, pendingResolutionChoice: {
      type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: seat, audience: seat,
      sourceCardName: sourceOf(item).name, resumeKey: DEFENDER_EXILE_KEY, remainingSeats: [], answers: [],
      cards: pool, min: need, max: need,
      prompt: `"${sourceOf(item).name}" attacks you: exile ${need === 1 ? 'a permanent' : `${need} permanents`} you control.`,
      payload: { itemId: item.instanceId, seat, count } } };
  }
  return finish(state, item, seat, need > 0 ? defenderExilePolicy(state, seat, need) : [], ctx);
};
