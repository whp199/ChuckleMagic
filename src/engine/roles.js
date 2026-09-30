// EDHREC cluster 230 — the Role rule (CR 704.5y): if a permanent has more
// than one Role token attached to it that a player controls, each of those
// Roles but the newest (the greatest `enteredAt`) is put into its owner's
// graveyard — and, a token, ceases to exist there. The departure is announced
// like any Aura's, so Wicked Role's "put into a graveyard" trigger fires.
import { isRoleToken } from './roleShape';
import { emitPermanentLeft, orderSimultaneousTriggers } from './events';
import { seatsOf, zoneKey, findPermanent } from './seats';

export const sweepRedundantRoles = (state, ctx = {}) => {
  const groups = new Map();
  for (const side of seatsOf(state)) {
    for (const card of state[zoneKey(side, 'Battlefield')] || []) {
      if (card.phasedOut || !card.attachedTo || !isRoleToken(card)) continue;
      const key = `${card.attachedTo}|${side}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ card, side });
    }
  }
  const binned = [];
  for (const roles of groups.values()) {
    if (roles.length < 2) continue;
    const newest = roles.reduce((a, b) => ((b.card.enteredAt ?? 0) >= (a.card.enteredAt ?? 0) ? b : a));
    binned.push(...roles.filter(r => r !== newest));
  }
  if (!binned.length) return { state, changed: false };
  let next = { ...state };
  for (const { card, side } of binned) {
    const key = zoneKey(side, 'Battlefield');
    next[key] = (next[key] || []).filter(c => c.instanceId !== card.instanceId);
  }
  next.logHistory = [...(next.logHistory || []), ...binned.map(({ card }) =>
    `[Role] Token "${card.name}" is put into the graveyard and ceases to exist — a newer Role its controller controls is on "${findPermanent(state, card.attachedTo)?.card.name || 'that permanent'}".`)];
  for (const { card, side } of binned) {
    next = emitPermanentLeft(next, card, side, { ...ctx, beforeBattlefieldState: state }, { toGraveyard: true }).state;
  }
  return { state: orderSimultaneousTriggers(next, state.stack), changed: true };
};
