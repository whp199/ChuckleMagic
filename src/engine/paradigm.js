// EDHREC cluster 553 — paradigm, as its reminder text defines it (the Lesson
// sorceries Improvisation Capstone, Germination Practicum, Decorum
// Dissertation): "Paradigm (Then exile this spell. After you first resolve a
// spell with this name, you may cast a copy of it from exile without paying
// its mana cost at the beginning of each of your first main phases.)"
//
// Two parts, the rebound shape (engine/rebound.js) with cipher's copy:
//  · a spell with paradigm that RESOLVES is exiled instead of going to the
//    graveyard (mutations.js's disposal). Countered, or fizzled for want of a
//    legal target, it did not resolve: it goes to the graveyard as usual. A
//    copy ceases to exist (CR 707.10a);
//  · the first time a player resolves a spell with that name, a record names
//    the card exiled (state.paradigms, per player and name). A second one of
//    the same name is exiled and adds nothing. At the beginning of each of
//    that player's precombat main phases (the `firstMain` event) the record
//    triggers: they may cast a copy of the exiled card without paying its
//    mana cost (resolution.js, the resolution-cast window, cleanup
//    `removeCopies`). Once the card has left exile there is nothing to copy.
import { seatsOf, liveSeats, zoneKey, labelFor } from './seats';
import { ownerOf } from './ownership';

export const PARADIGM_LINE_RE = /^paradigm\.?$/i;
export const hasParadigm = card => !!card && /\b(?:instant|sorcery)\b/i.test(card.typeLine || '') &&
  String(card.rulesText || '').split('\n').some(line => PARADIGM_LINE_RE.test(line.replace(/\s*\([^)]*\)/g, '').trim()));

const sameName = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

/** The card a record names, if it is still in exile. */
export const paradigmCard = (state, record) => seatsOf(state).flatMap(s => state[zoneKey(s, 'Exile')] || [])
  .find(c => c.instanceId === record.cardId && !c.isCopy) || null;

/**
 * The resolved spell, exiled to its owner's exile; the record when it is the
 * first spell of its name its controller has resolved. `filed` is the card as
 * the disposal files it (its cast face restored).
 */
export const exileForParadigm = (state, filed, controller) => {
  const key = zoneKey(ownerOf(filed, controller), 'Exile');
  const card = { ...filed }; delete card.castPermission;
  const first = !(state.paradigms || []).some(r => r.controller === controller && sameName(r.name, card.name));
  return { ...state, [key]: [...(state[key] || []), card],
    ...(first ? { paradigms: [...(state.paradigms || []), { controller, name: card.name, cardId: card.instanceId }] } : {}),
    logHistory: [...(state.logHistory || []), first
      ? `[Paradigm] "${card.name}" resolves and is exiled — ${labelFor(controller)} may cast a copy of it at the beginning of each of their precombat main phases.`
      : `[Paradigm] "${card.name}" resolves and is exiled.`] };
};

/** The paradigm triggers due as `event` (a precombat main phase) begins. */
export const paradigmTriggersFor = (state, event, makeId) => {
  if (event.type !== 'firstMain' || !(state.paradigms || []).length) return { state, items: [] };
  const live = state.paradigms.filter(r => liveSeats(state).includes(r.controller));
  const items = live.filter(r => r.controller === event.controller && paradigmCard(state, r)).map(r => ({
    instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
    card: { instanceId: makeId('trigger'), name: `${r.name} Paradigm`, typeLine: 'Triggered Ability', isTrigger: true,
      paradigmCast: r, rulesText: 'You may cast a copy of the exiled card without paying its mana cost.' } }));
  return { state: live.length === state.paradigms.length ? state : { ...state, paradigms: live }, items };
};
