// EDHREC cluster 127 — Dauthi Voidwalker's "{T}, Sacrifice this creature:
// Choose an exiled card an opponent owns with a void counter on it. You may
// play it this turn without paying its mana cost."
//
// The void counters are put there by its replacement ("If a card would be put
// into an opponent's graveyard from anywhere, instead exile it with a void
// counter on it", graveyardReplacement.js). The chosen card gets a cast
// permission for this turn — free, lands included ("play") — which the ghost
// hand, both cast paths and the engine seat already read
// (abilities.js castableFromExile). Choosing is not targeting: the pool is
// read as the ability resolves. The human picks one; an engine seat takes the
// most expensive spell (a land only when there is nothing else).

import { opponentsOf, zoneKey, seatIsHuman, labelFor } from './seats';
import { normalizeCounters } from '../services/rules';
import { windowExpiry } from './phases';
import { registerResumer } from './resumers';

const poolFor = (state, controller, counter) => opponentsOf(state, controller).flatMap(seat =>
  (state[zoneKey(seat, 'Exile')] || []).filter(c => (normalizeCounters(c)[counter] || 0) > 0));

const grant = (state, item, cardId) => {
  const controller = item.controller;
  const sourceName = item.card?.originalCard?.name || item.card?.name || 'Dauthi Voidwalker';
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  let named = null;
  const next = { ...popped };
  for (const seat of opponentsOf(state, controller)) {
    const key = zoneKey(seat, 'Exile');
    if (!(next[key] || []).some(c => c.instanceId === cardId)) continue;
    next[key] = next[key].map(c => {
      if (c.instanceId !== cardId) return c;
      named = c.name;
      return { ...c, castPermission: { by: controller, free: true, includeLands: true, sourceName,
        expiresAfterTurn: windowExpiry(state, controller, 'endOfTurn') } };
    });
  }
  return { ...next, logHistory: [...(next.logHistory || []), named
    ? `[${sourceName}] ${labelFor(controller)} chooses "${named}" — they may play it this turn without paying its mana cost.`
    : `[${sourceName}] No exiled card with a void counter was chosen.`] };
};

registerResumer('voidPlay', (request) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload.itemId);
    if (!item) return state;
    const ids = answers.at(-1)?.answer;
    return grant(state, item, Array.isArray(ids) ? ids[0] : null);
  }
}));

// The engine seat's pick: the spell with the greatest mana value, a land
// only when the pool holds nothing else.
const aiPick = (pool) => [...pool].sort((a, b) =>
  Number(/\bland\b/i.test(a.typeLine || '')) - Number(/\bland\b/i.test(b.typeLine || '')) ||
  (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0] || null;

export const resolveVoidPlay = (state, item, shape) => {
  const counter = shape?.counter || 'void';
  const pool = poolFor(state, item.controller, counter);
  if (!pool.length) return { handled: true, state: grant(state, item, null) };
  if (!seatIsHuman(state, item.controller)) return { handled: true, state: grant(state, item, aiPick(pool)?.instanceId) };
  const sourceName = item.card?.originalCard?.name || item.card?.name || 'Dauthi Voidwalker';
  return { handled: true, state: { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', who: item.controller, audience: item.controller, controller: item.controller,
    sourceCardName: sourceName, cards: pool, min: 1, max: 1,
    prompt: `${sourceName} — choose an exiled card an opponent owns with a ${counter} counter on it. You may play it this turn without paying its mana cost.`,
    resumeKey: 'voidPlay', remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } } };
};
