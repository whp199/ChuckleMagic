// EDHREC cluster 131 — "the Ring tempts you" (CR 701.54).
//
// The Ring is an EMBLEM its seat gets the first time the Ring tempts it:
// `{id, controller, kind:'theRing', name:'The Ring', tempted}` in
// `state.emblems`, so saving, elimination, seat views and the scoreboard carry
// it like every other emblem. Each temptation counts; the level is the count,
// capped at four, and each level adds an ability to the seat's Ring-bearer:
//
//   1  it is legendary and can't be blocked by creatures with greater power;
//   2  whenever it attacks, draw a card, then discard a card;
//   3  whenever it becomes blocked by a creature, that creature's controller
//      sacrifices it at end of combat;
//   4  whenever it deals combat damage to a player, each opponent loses 3 life.
//
// The Ring-bearer is a STAMP on the chosen creature, `ringBearer: {controller}`
// (the nested `controller` is mirrored like every seat-valued field). It counts
// only while that creature sits on that seat's battlefield, not phased out:
// a zone change strips it (freshOnEntry), a change of control strips it at the
// control funnels, and every read checks the seat again.
//
// A leaf: seats and the emblem list only.
import { zoneKey, isEliminated } from './seats';
import { liveEmblems } from './artifactEmblem';

export const RING_ABILITY_TEXT = Object.freeze({
  1: "Your Ring-bearer is legendary and can't be blocked by creatures with greater power.",
  2: 'Whenever your Ring-bearer attacks, draw a card, then discard a card.',
  3: "Whenever your Ring-bearer becomes blocked by a creature, that creature's controller sacrifices it at end of combat.",
  4: 'Whenever your Ring-bearer deals combat damage to a player, each opponent loses 3 life.'
});

/** The seat's live Ring emblem, or null. */
export const ringOf = (state, seat) => liveEmblems(state || {}).find(e => e.kind === 'theRing' && e.controller === seat) || null;

/** How many times the Ring has tempted the seat. */
export const ringTempted = (state, seat) => ringOf(state, seat)?.tempted || 0;

/** The seat's Ring level: 0 to 4. */
export const ringLevel = (state, seat) => Math.min(4, ringTempted(state, seat));

/** Is this card, on `fieldSeat`'s battlefield, that seat's Ring-bearer? */
export const isRingBearer = (card, fieldSeat) => !!card && !card.phasedOut && card.ringBearer?.controller === fieldSeat;

/** The seat's Ring-bearer on its battlefield, or null. */
export const ringBearerOf = (state, seat) =>
  (state?.[zoneKey(seat, 'Battlefield')] || []).find(c => isRingBearer(c, seat)) || null;

const seatFields = (state) => Object.keys(state || {}).filter(key => /^(player|ai\d*)(Battlefield|PhasedOut)$/.test(key));

/**
 * The Ring tempts `seat`: the emblem is made or counted up, the old bearer's
 * stamp comes off and the chosen creature's goes on (`bearerId` null: the seat
 * controls no creature — the Ring tempts it all the same, and the old bearer
 * keeps its stamp).
 */
export const temptRing = (state, seat, bearerId, makeId) => {
  const emblems = state.emblems || [];
  const existing = emblems.find(e => e.kind === 'theRing' && e.controller === seat);
  const tempted = (existing?.tempted || 0) + 1;
  const nextEmblems = existing
    ? emblems.map(e => e === existing ? { ...e, tempted } : e)
    : [...emblems, { id: makeId('emblem'), controller: seat, kind: 'theRing', name: 'The Ring', tempted }];
  let next = { ...state, emblems: nextEmblems };
  let previousBearerId = null;
  // No creature chosen: the old bearer (phased out, or not a creature just
  // now) stays the bearer (CR 701.54a) — only the count rises.
  if (!bearerId) return { state: next, previousBearerId, tempted, level: Math.min(4, tempted) };
  for (const key of seatFields(next)) {
    const cards = next[key];
    if (!Array.isArray(cards) || !cards.some(c => c.ringBearer?.controller === seat || c.instanceId === bearerId)) continue;
    next = { ...next, [key]: cards.map(c => {
      if (c.ringBearer?.controller === seat) {
        if (c.instanceId !== bearerId) previousBearerId = c.instanceId;
        const stripped = { ...c };
        delete stripped.ringBearer;
        c = stripped;
      }
      return c.instanceId === bearerId && key === zoneKey(seat, 'Battlefield') ? { ...c, ringBearer: { controller: seat } } : c;
    }) };
  }
  return { state: next, previousBearerId, tempted, level: Math.min(4, tempted) };
};

const ringItem = (state, seat, event, makeId, { tag, name, text, effects, extra = {} }) => {
  const emblem = ringOf(state, seat);
  return {
    instanceId: makeId('stack'), controller: seat, isTrigger: true, countered: false, targetCardId: null,
    triggerContext: { eventType: event.type, subjectController: event.controller, subject: event.subject || null, payload: event.payload || {} },
    card: {
      instanceId: makeId('trigger'), name, typeLine: 'Triggered Ability', isTrigger: true, deferredByResolution: true, rulesText: text,
      originalCard: { instanceId: emblem?.id || `ring_${seat}`, name: 'The Ring', typeLine: 'Emblem', rulesText: '' },
      ability: { id: `ring:${tag}`, kind: 'triggered', confidence: 'exact', costs: [], trigger: RING_ABILITY_TEXT[tag].split(',')[0], raw: text, effects },
      ...extra
    }
  };
};

/**
 * The Ring emblem's own triggers for one event (levels 2, 3 and 4). They go
 * on the stack and resolve through the existing rungs. An emblem is not a
 * permanent, so trigger doublers do not reach them.
 */
export const ringTriggersFor = (state, event, makeId) => {
  if (!state?.emblems?.length || !event) return { state, items: [] };
  const items = [];
  const seat = event.controller;
  if (!seat || isEliminated(state, seat)) return { state, items };
  const level = ringLevel(state, seat);
  if (level < 2) return { state, items };
  const subject = event.subject;
  const liveBearer = subject ? (state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === subject.instanceId) : null;
  if (event.type === 'attack' && liveBearer && isRingBearer(liveBearer, seat)) {
    items.push(ringItem(state, seat, event, makeId, { tag: 2, name: 'The Ring — Ring-bearer attacks', text: 'Draw a card, then discard a card.',
      effects: [{ kind: 'draw', amount: 1, who: 'you' }, { kind: 'discard', amount: 1, who: 'you' }] }));
  }
  if (event.type === 'becomesBlocked' && level >= 3 && liveBearer && isRingBearer(liveBearer, seat)) {
    for (const blockerId of (subject.blockedBy || liveBearer.blockedBy || [])) {
      const found = Object.keys(state).filter(k => /^(player|ai\d*)Battlefield$/.test(k))
        .map(k => (state[k] || []).find(c => c.instanceId === blockerId)).find(Boolean);
      if (!found) continue;
      items.push(ringItem(state, seat, event, makeId, { tag: 3, name: 'The Ring — Ring-bearer becomes blocked',
        text: "That creature's controller sacrifices it at end of combat.", effects: [],
        extra: { ringBlockSacrifice: { cardId: found.instanceId, enteredAt: found.enteredAt ?? null, blockerName: found.name } } }));
    }
  }
  if (event.type === 'combatDamageToPlayer' && level >= 4 && (event.payload?.damage ?? event.payload?.amount ?? 1) > 0 &&
      subject && isRingBearer(liveBearer || subject, seat)) {
    items.push(ringItem(state, seat, event, makeId, { tag: 4, name: 'The Ring — Ring-bearer deals combat damage',
      text: 'Each opponent loses 3 life.', effects: [{ kind: 'life', amount: -3, who: 'opponent', scope: 'each' }] }));
  }
  return { state, items };
};
