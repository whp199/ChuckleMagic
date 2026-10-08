// EDHREC cluster 420 — Ad Nauseam: "Reveal the top card of your library and
// put that card into your hand. You lose life equal to its mana value. You
// may repeat this process any number of times." Each round is done before the
// next is offered: the human is asked to repeat, with their life shown; an
// engine seat repeats while its life stays comfortable (more than 14) and its
// library lasts, at most ten cards in all.
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor } from './seats';
import { registerResumer } from './resumers';
import { reboundsOnResolution } from './rebound';
import { spellManaValue } from './delayedMana';
import { compiledSpellEffects } from './abilities';

export const AD_NAUSEAM_KEY = 'adNauseam';
const ENGINE_LIFE_FLOOR = 14, ENGINE_MAX = 10;

/** Ad Nauseam's loop, or null. */
export const adNauseamShape = card => {
  if (card?.isTrigger || card?.isAbility) return null;
  const abilities = compiledSpellEffects(card);
  return abilities.length === 1 && abilities[0].effects?.length === 1 && abilities[0].effects[0].kind === 'adNauseam' ? abilities[0].effects[0] : null;
};

const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

/** One round: the top card revealed into the hand, its mana value in life. */
const round = (state, item, ctx) => {
  const seat = item.controller, library = state[zoneKey(seat, 'Library')] || [];
  const top = library[0];
  if (!top) return { state, done: true };
  const mv = Math.max(0, Number(spellManaValue({ ...top, xValue: 0 })) || 0);
  const moved = { ...state, [zoneKey(seat, 'Library')]: library.slice(1), [zoneKey(seat, 'Hand')]: [...(state[zoneKey(seat, 'Hand')] || []), top],
    logHistory: [...(state.logHistory || []), `[Reveal] "${item.card?.name}": ${labelFor(seat)} reveals "${top.name}" and puts it into their hand.`] };
  return { state: mv ? applyMutations(moved, [{ type: 'CHANGE_LIFE', target: seat, amount: -mv }], seat, { ...ctx, resolvingCard: null, deferStateBasedActions: true }) : moved, done: false };
};

const ask = (state, item, count) => ({ ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options', controller: item.controller,
  who: item.controller, audience: item.controller, sourceCardName: item.card?.name || 'Ad Nauseam', choiceLabel: 'choice',
  choiceNote: `"${item.card?.name}": ${count} card${count === 1 ? '' : 's'} so far; you have ${Number(state[zoneKey(item.controller, 'Life')]) || 0} life. Repeat the process?`,
  labels: ['Repeat', 'Stop'], min: 1, max: 1, resumeKey: AD_NAUSEAM_KEY, remainingSeats: [], answers: [], payload: { itemId: item.instanceId, count } } });

/** The rung. */
export const resolveAdNauseam = (state, item, ctx = {}) => {
  let next = state, count = 0;
  for (;;) {
    const r = round(next, item, ctx);
    next = r.state;
    if (r.done) return finish(next, item, ctx);
    count++;
    if (!(next[zoneKey(item.controller, 'Library')] || []).length) return finish(next, item, ctx);
    if (seatIsHuman(next, item.controller)) return ask(next, item, count);
    if (count >= ENGINE_MAX || (Number(next[zoneKey(item.controller, 'Life')]) || 0) <= ENGINE_LIFE_FLOOR) return finish(next, item, ctx);
  }
};

registerResumer(AD_NAUSEAM_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === req.payload?.itemId);
    if (!item) return state;
    if (Number(answers.at(-1)?.answer) !== 0) return finish(state, item, ctx);
    const r = round(state, item, ctx);
    if (r.done || !(r.state[zoneKey(item.controller, 'Library')] || []).length) return finish(r.state, item, ctx);
    return ask(r.state, item, (req.payload.count || 0) + 1);
  }
}));
