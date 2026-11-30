// EDHREC cluster 134 — the library dig at resolution (see libraryDigShape.js
// for the atom). A dig's data rides the LIBRARY_DIG park and the FINISH_DIG
// mutation:
//
//   {controller, sourceName, spec, lookedIds, picks:[[ids]…], restOrder,
//    stage:'slot<i>'|'order'|'finish', continuations, previousStack}
//
// `spec` is concrete — every X and chosen type already a number or a name — so
// a saved request and a replayed finish read the same cards. The looked-at
// cards stay in the library until the finish; the finish refuses when they are
// no longer its top (the commitLookOrder rule).
import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {matchesSearchFilter} from './abilities';
import {creatureCardHasType} from './creatureTypeEffects';
import {isAura} from './auras';
import {auraEntryPlan} from './auraEntry';

const isLand = c => /\bland\b/i.test(c?.typeLine || '');
const libraryOf = (state, side) => state[zoneKey(side, 'Library')] || [];
// EDHREC cluster 549 — whose library the dig reads: its controller's, or the
// opponent it names (`spec.from`, Tasha, Unholy Archmage's −6).
export const digLibrarySeat = data => data.spec?.from || data.controller;
const digLibrary = (state, data) => libraryOf(state, digLibrarySeat(data));

export const digCardMatches = (card, slot, statics) => matchesSearchFilter(card, slot.filter, statics) &&
  (!slot.creatureTypes || creatureCardHasType(card, slot.creatureTypes, statics)) &&
  (slot.mvMax === undefined || (Number(card.cmc) || 0) <= slot.mvMax);

// The cards looked at: the top N, or (reveal-until) the top through the first
// hit — the whole library when nothing hits, so every revealed card follows the
// rest (Hermit Druid with no basic land mills its library, as printed).
// EDHREC cluster 549 — "until N … cards are revealed": through the Nth hit,
// or the whole library when it holds fewer (CR 701.20a).
export const digLookedIds = (state, side, spec) => {
  const library = libraryOf(state, spec.from || side);
  if (!spec.until) return library.slice(0, spec.amount).map(c => c.instanceId);
  const statics = computeStatics(state), wanted = spec.count || 1;
  let hits = 0, hit = -1;
  for (let i = 0; i < library.length; i += 1) if (digCardMatches(library[i], spec.slots[0], statics) && ++hits === wanted) { hit = i; break; }
  return library.slice(0, hit < 0 ? library.length : hit + 1).map(c => c.instanceId);
};
export const digStillLooked = (state, data) => {
  const library = digLibrary(state, data);
  return data.lookedIds.length > 0 && data.lookedIds.every((id, i) => library[i]?.instanceId === id);
};

// A slot's legal cards: those it names, not taken by an earlier slot, and for
// the battlefield not an Aura with nothing to enchant (the resolveLookPick rule).
export const digLegal = (state, data, i) => {
  const side = data.controller, library = digLibrary(state, data), statics = computeStatics(state), slot = data.spec.slots[i];
  const taken = new Set(data.picks.slice(0, i).flat());
  return data.lookedIds.filter(id => !taken.has(id)).map(id => library.find(c => c.instanceId === id)).filter(Boolean)
    .filter(c => digCardMatches(c, slot, statics) && (slot.to !== 'battlefield' || !isAura(c) || auraEntryPlan(state, c, side).status !== 'blocked'))
    .map(c => c.instanceId);
};
export const digBounds = (state, data, i) => {
  const slot = data.spec.slots[i], legal = digLegal(state, data, i);
  const max = typeof slot.max === 'number' ? Math.min(slot.max, legal.length) : legal.length;
  return { legal, min: Math.min(slot.min, legal.length), max };
};
// The pick a slot makes with no choice to ask: every card for "put all", none
// after an earlier pick for "if you don't", none with nothing legal, all of
// them when the minimum takes every legal card. Null when a player chooses.
const autoPick = (state, data, i) => {
  const slot = data.spec.slots[i];
  if (slot.ifPreviousNone && data.picks.slice(0, i).some(p => p.length)) return [];
  const { legal, min } = digBounds(state, data, i);
  if (!legal.length) return [];
  if (slot.max === 'all' || min === legal.length) return legal;
  return null;
};
export const digRestIds = data => {
  const taken = new Set(data.picks.flat());
  return data.lookedIds.filter(id => !taken.has(id));
};
const orderNeeded = data => data.spec.rest.to === 'bottom' && data.spec.rest.order === 'chosen' && digRestIds(data).length > 1;

// Fill every slot that needs no choice, and name the next stage a player
// answers: `slot<i>`, `order`, or `finish`.
export const nextDigStage = (state, data) => {
  let d = data;
  while (d.picks.length < d.spec.slots.length) {
    const auto = autoPick(state, d, d.picks.length);
    if (auto === null) return { ...d, stage: `slot${d.picks.length}` };
    d = { ...d, picks: [...d.picks, auto] };
  }
  return { ...d, stage: orderNeeded(d) && !d.restOrder ? 'order' : 'finish' };
};

// The practice and model seats' picks, one plain rule per slot: every legal
// card for "all" or "any number"; otherwise a land while the seat has fewer
// than four (a name not yet on its battlefield first), else the highest mana
// value, ties in looked order. A "may" is always taken. The chosen bottom
// order is the looked order.
export const digPolicy = (state, data) => {
  const side = data.controller, library = digLibrary(state, data);
  const field = state[zoneKey(side, 'Battlefield')] || [];
  const short = field.filter(c => !c.phasedOut && isLand(c)).length < 4;
  const onField = new Set(field.filter(isLand).map(c => c.name));
  let d = data;
  while (d.picks.length < d.spec.slots.length) {
    const i = d.picks.length, auto = autoPick(state, d, i);
    if (auto !== null) { d = { ...d, picks: [...d.picks, auto] }; continue; }
    const { legal, max } = digBounds(state, d, i);
    const cards = legal.map(id => library.find(c => c.instanceId === id));
    const rank = c => short && isLand(c) ? (onField.has(c.name) ? 1 : 2) * 1000 : (Number(c.cmc) || 0);
    const ranked = cards.map((c, n) => ({ c, n })).sort((a, b) => rank(b.c) - rank(a.c) || a.n - b.n).map(x => x.c.instanceId);
    d = { ...d, picks: [...d.picks, d.spec.slots[i].max === 'any' ? legal : ranked.slice(0, max)] };
  }
  return { ...d, restOrder: orderNeeded(d) ? digRestIds(d) : null, stage: 'finish' };
};

export const LIBRARY_DIG_KEY = 'libraryDig';
export const digRequest = (state, data) => {
  const library = digLibrary(state, data), card = id => library.find(c => c.instanceId === id);
  const base = { type: 'resolutionChoice', kind: 'cards', controller: data.controller, who: data.controller, audience: data.controller,
    sourceCardName: data.sourceName, resumeKey: LIBRARY_DIG_KEY, remainingSeats: [], answers: [], payload: data };
  if (data.stage === 'order') {
    const ids = digRestIds(data);
    return { ...base, cards: ids.map(card), min: ids.length, max: ids.length, orderCards: true,
      orderTitle: `${data.sourceName} — Order the Bottom`, orderInstruction: 'on the bottom of your library — your FIRST pick will be drawn first' };
  }
  const i = Number(data.stage.slice(4)), slot = data.spec.slots[i], taken = new Set(data.picks.flat());
  const { legal, min, max } = digBounds(state, data, i);
  const ids = data.lookedIds.filter(id => !taken.has(id));
  const typed = slot.creatureTypes?.length ? ` (${slot.creatureTypes.join(', ')})` : '';
  return { ...base, cards: ids.map(card), selectableIds: legal, min, max, orderCards: false,
    prompt: `${data.sourceName}: ${slot.text}${typed}. Choose ${min === max ? '' : min ? `${min} to ` : 'up to '}${max}.`,
    choiceDescription: legal.length < ids.length ? 'Cards this cannot take are dimmed.' : undefined };
};

// A saved dig request is sound when its data is a well-formed dig on this
// seat's library, every earlier pick is one the rules allow at its slot, the
// stage is the one those picks lead to, and the request is the one the data
// builds.
// EDHREC cluster 349 — `attacking` (and the player it attacks, `defender`)
// and `grant`, keywords until end of turn (Winota).
// EDHREC cluster 555 — a grant until its controller's next turn, and entry
// counters with no mana value cap (Throne of the Dead Three).
const DIG_SLOT_KEYS = ['filter', 'min', 'max', 'to', 'tapped', 'ifPreviousNone', 'entryCounters', 'creatureTypes', 'mvMax', 'text', 'attacking', 'defender', 'grant', 'grantUntilNextTurn'];
const count = n => Number.isSafeInteger(n) && n >= 0;
export const validDigSpec = spec => !!spec && typeof spec === 'object' &&
  Object.keys(spec).every(k => ['amount', 'until', 'count', 'from', 'reveal', 'slots', 'rest'].includes(k)) &&
  (spec.until === true ? spec.amount === undefined && spec.slots?.length === 1 : spec.until === undefined && count(spec.amount) && spec.amount > 0) &&
  // EDHREC cluster 549 — a counted reveal, and an opponent's library whose cards only enter the battlefield.
  (spec.count === undefined || (spec.until === true && count(spec.count) && spec.count >= 1)) &&
  (spec.from === undefined || (spec.until === true && typeof spec.from === 'string' && spec.slots.every(s => s?.to === 'battlefield') && ['graveyard', 'bottom'].includes(spec.rest?.to))) &&
  ['none', 'picked', 'all'].includes(spec.reveal) && Array.isArray(spec.slots) && spec.slots.length > 0 && spec.slots.length <= 2 &&
  spec.slots.every(s => s && typeof s === 'object' && Object.keys(s).every(k => DIG_SLOT_KEYS.includes(k)) &&
    s.filter && typeof s.filter === 'object' && count(s.min) && (s.max === 'all' || s.max === 'any' || (count(s.max) && s.max >= 1)) &&
    ['hand', 'battlefield'].includes(s.to) && typeof s.text === 'string' &&
    (s.creatureTypes === undefined || (Array.isArray(s.creatureTypes) && s.creatureTypes.every(t => typeof t === 'string'))) &&
    (s.mvMax === undefined || count(s.mvMax)) &&
    (s.entryCounters === undefined || (s.to === 'battlefield' && s.entryCounters.type === '+1/+1' && count(s.entryCounters.amount) && (s.entryCounters.mvMax === undefined || count(s.entryCounters.mvMax)))) &&
    (s.grantUntilNextTurn === undefined || (s.grantUntilNextTurn === true && Array.isArray(s.grant))) &&
    (s.attacking === undefined || (s.attacking === true && s.to === 'battlefield')) && (s.defender === undefined || typeof s.defender === 'string') &&
    (s.grant === undefined || (s.to === 'battlefield' && Array.isArray(s.grant) && s.grant.every(k => typeof k === 'string')))) &&
  // EDHREC cluster 543 — a rest left in exile (Tezzeret, Master of the Bridge),
  // and a Treasure for each card of the rest put into the graveyard (Dihada).
  !!spec.rest && Object.keys(spec.rest).every(k => ['to', 'order', 'nonMatchingTo', 'perGraveyardToken'].includes(k)) &&
  ['bottom', 'graveyard', 'top', 'hand', 'shuffle', 'exile'].includes(spec.rest.to) && ['random', 'chosen'].includes(spec.rest.order) &&
  (spec.rest.nonMatchingTo === undefined || spec.rest.nonMatchingTo === 'hand') &&
  (spec.rest.perGraveyardToken === undefined || (spec.rest.perGraveyardToken === 'Treasure' && spec.rest.to === 'graveyard'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const validLibraryDigRequest = (state, request, seatIsHuman) => {
  const data = request?.payload;
  if (!data || request.type !== 'resolutionChoice' || request.kind !== 'cards' || !seatIsHuman(state, request.controller) ||
    request.who !== request.controller || request.audience !== request.controller || data.controller !== request.controller ||
    typeof data.sourceName !== 'string' || !validDigSpec(data.spec) || !Array.isArray(data.lookedIds) ||
    new Set(data.lookedIds).size !== data.lookedIds.length || !same(data.lookedIds, digLookedIds(state, data.controller, data.spec)) || data.spec.from === data.controller ||
    !Array.isArray(data.picks) || data.picks.length > data.spec.slots.length || data.restOrder !== null ||
    !Array.isArray(data.continuations) || !Array.isArray(data.previousStack) ||
    request.remainingSeats?.length !== 0 || request.answers?.length !== 0) return false;
  // Replay the picks slot by slot.
  let d = { ...data, picks: [] };
  for (const pick of data.picks) {
    const stepped = nextDigStage(state, d);
    if (stepped.picks.length > d.picks.length) {
      if (!same(stepped.picks[d.picks.length], pick)) return false;
      d = { ...d, picks: stepped.picks.slice(0, d.picks.length + 1) };
      continue;
    }
    const { legal, min, max } = digBounds(state, d, d.picks.length);
    if (!Array.isArray(pick) || new Set(pick).size !== pick.length || pick.length < min || pick.length > max || !pick.every(id => legal.includes(id))) return false;
    d = { ...d, picks: [...d.picks, pick] };
  }
  const stepped = nextDigStage(state, d);
  if (stepped.stage === 'finish' || stepped.stage !== data.stage || !same(stepped.picks, data.picks)) return false;
  const expected = digRequest(state, data);
  return ['kind', 'who', 'audience', 'min', 'max', 'orderCards', 'selectableIds'].every(k => same(request[k], expected[k])) &&
    request.cards?.length === expected.cards.length &&
    request.cards.every((c, i) => c?.instanceId === expected.cards[i]?.instanceId && c.name === expected.cards[i]?.name);
};
