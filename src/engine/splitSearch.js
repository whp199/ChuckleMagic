// EDHREC cluster 151 — the searches whose finds are SPLIT (or all sent)
// between the hand and the graveyard:
//   Final Parting    "Search your library for two cards. Put one into your
//                    hand and the other into your graveyard. Then shuffle."
//   Jarad's Orders   "… for up to two creature cards and reveal them. Put one
//                    into your hand and the other into your graveyard. …"
//   Intuition        "… for three cards and reveal them. Target opponent
//                    chooses one. Put that card into your hand and the rest
//                    into your graveyard. …"
//   Gifts Ungiven    "… for up to four cards with different names and reveal
//                    them. Target opponent chooses two of those cards. Put
//                    the chosen cards into your graveyard and the rest into
//                    your hand. …"
//   Oriq Loremage    "{T}: Search your library for a card, put it into your
//                    graveyard, then shuffle. If it's an instant or sorcery
//                    card, put a +1/+1 counter on this creature."
//   Dina's Guidance  "… for a creature card, reveal it, put it into your
//                    hand or graveyard, then shuffle."
//
// Two questions, asked through the resolution-choice channel so any seat can
// be asked: the SEARCHER (the controller) picks from their library — as many
// as printed ("two cards" must find two if it can; "up to" and a typed
// search may find fewer, CR 701.19b) — then the CHOOSER (the controller, or
// the targeted opponent) picks which go where. An engine searcher takes its
// costliest legal cards (different names when printed); an engine chooser
// splits by policy: the controller keeps the cheaper card in hand and sends
// the costlier to the graveyard (the graveyard is where a reanimation deck
// wants it); an opponent sends the caster's best cards to whichever zone
// helps them least — the cheapest to the hand, the costliest to the
// graveyard. Then everything moves, the library is shuffled, and the search
// is recorded (LIBRARY_SEARCHED).
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor, opponentsOf, isEliminated } from './seats';
import { registerResumer } from './resumers';
import { matchesSearchFilter } from './abilities';
import { legalPlayerTargets } from './playerProtection';
import { reboundsOnResolution } from './rebound';
import { searchableCards, searchAgentOf } from './searchHosers';

export const SPLIT_SEARCH_KEY = 'splitSearch';

const sourceOf = item => item.card?.originalCard || item.card;
const byCost = (a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0);
// EDHREC cluster 246 — and the battlefield (Viewpoint Synchronization's two lands, tapped).
const zoneWord = z => (z === 'hand' ? 'hand' : z === 'battlefield' ? 'battlefield' : 'graveyard');

/** The library cards the search may find. */
// EDHREC cluster 316 — limited by Aven Mindcensor and Ashiok (engine/searchHosers.js).
const legalFinds = (state, seat, atom) => searchableCards(state, seat).filter(c => matchesSearchFilter(c, atom.filter));
const distinctNames = ids => new Set(ids.map(c => c.name)).size === ids.length;

/** How many the searcher must and may find. */
const findBounds = (atom, legal) => {
  const names = new Set(legal.map(c => c.name)).size;
  const reachable = atom.differentNames ? Math.min(names, legal.length) : legal.length;
  const max = Math.min(atom.count, reachable);
  const mustFind = !atom.upTo && atom.filter?.any && !atom.differentNames;
  return { min: mustFind ? max : 0, max };
};

/** The engine searcher: its costliest legal cards, distinct names when printed. */
// EDHREC cluster 314 — lands (Flare of Cultivation's two basics) take
// different names first, as Cultivate's searcher does.
const isLand = c => /\bland\b/i.test(c.typeLine || '');
const aiFinds = (legal, atom, max) => {
  const out = [];
  const sorted = [...legal].sort(byCost);
  const firsts = sorted.filter((c, i) => sorted.findIndex(o => o.name === c.name) === i);
  const order = legal.length && legal.every(isLand) ? [...firsts, ...sorted.filter(c => !firsts.includes(c))] : sorted;
  for (const c of order) {
    if (out.length >= max) break;
    if (atom.differentNames && out.some(o => o.name === c.name)) continue;
    out.push(c);
  }
  return out;
};

/**
 * Which found cards are CHOSEN (and so go to `chosenTo`), by the engine: the
 * cheapest to the hand, the costliest to the graveyard — the controller's
 * reanimation-minded split and an opponent's denial read the same way.
 */
const aiChosen = (found, atom) => {
  const k = Math.min(atom.chosenCount, found.length);
  return [...found].sort(atom.chosenTo === 'hand' ? (a, b) => -byCost(a, b) : byCost).slice(0, k);
};

const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.exileScope ? { exileScope: item.exileScope } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

/** Everything is decided: the moves, the rider, the shuffle. */
const settleAll = (state, item, p, ctx) => {
  const seat = item.controller, atom = p.atom, source = sourceOf(item);
  const lib = state[zoneKey(seat, 'Library')] || [];
  const found = p.foundIds.map(id => lib.find(c => c.instanceId === id)).filter(Boolean);
  const chosen = new Set(p.chosenIds || []);
  const muts = [{ type: 'LIBRARY_SEARCHED', controller: seat }];
  const dest = c => (atom.chooser && chosen.has(c.instanceId) ? atom.chosenTo : atom.restTo);
  // The table reads the name of a card put into a hand only when the text reveals it.
  found.forEach(c => muts.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: dest(c), controller: seat, ...(dest(c) === 'battlefield' && atom.chosenTapped ? { tapped: true } : {}),
    ...(dest(c) === 'hand' && !atom.reveal ? { unrevealed: true } : {}) }));
  // Oriq Loremage's rider, read off the card it found.
  if (atom.foundRider && found.some(c => atom.foundRider.types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(c.typeLine || '')))) {
    const home = (state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === source.instanceId && (c.enteredAt ?? null) === (source.enteredAt ?? null));
    if (home) muts.push({ type: 'ADD_COUNTER', cardId: home.instanceId, counterType: atom.foundRider.counterType, amount: 1 });
  }
  muts.push({ type: 'SHUFFLE_LIBRARY', controller: seat });
  const named = cards => cards.map(c => `"${c.name}"`).join(', ');
  const toHand = found.filter(c => dest(c) === 'hand'), toGrave = found.filter(c => dest(c) === 'graveyard'), toField = found.filter(c => dest(c) === 'battlefield');
  const handPart = toHand.length ? (atom.reveal ? `${named(toHand)} into their hand` : `${toHand.length === 1 ? 'a card' : `${toHand.length} cards`} into their hand`) : '';
  const gravePart = toGrave.length ? `${named(toGrave)} into their graveyard` : '';
  const fieldPart = toField.length ? `${named(toField)} onto the battlefield${atom.chosenTapped ? ' tapped' : ''}` : '';
  const line = found.length
    ? `[Search] "${source.name}": ${labelFor(seat)}${atom.reveal ? ` reveals ${named(found)} and` : ''} puts ${[fieldPart, handPart, gravePart].filter(Boolean).join(' and ')}.`
    : `[Search] "${source.name}": ${labelFor(seat)} finds nothing.`;
  return finish(applyMutations({ ...state, logHistory: [...state.logHistory, line] }, muts, seat, { ...ctx, resolvingCard: null }), item, ctx);
};

const ask = (item, p, seat, extra) => ({
  type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: seat, audience: seat,
  sourceCardName: sourceOf(item).name, resumeKey: SPLIT_SEARCH_KEY, remainingSeats: [], answers: [], ...extra,
  payload: { ...p, seat, index: p.stage === 'search' ? 0 : 1 } });

/** The chooser, once the finds are known. */
const chooseStage = (state, item, p, ctx) => {
  const atom = p.atom, lib = state[zoneKey(item.controller, 'Library')] || [];
  const found = p.foundIds.map(id => lib.find(c => c.instanceId === id)).filter(Boolean);
  if (!atom.chooser || !found.length) return settleAll(state, item, { ...p, chosenIds: [] }, ctx);
  // Dina's Guidance: the one card found, to the hand or to the graveyard; an engine seat keeps it.
  if (atom.either) return seatIsHuman(state, item.controller) ? { ...state, pendingResolutionChoice: ask(item, { ...p, stage: 'choose' }, item.controller, {
    kind: 'options', labels: ['Put it into your hand', 'Put it into your graveyard'], min: 1, max: 1,
    prompt: `"${sourceOf(item).name}": where do you put "${found[0].name}"?` }) } : settleAll(state, item, { ...p, chosenIds: [] }, ctx);
  const k = Math.min(atom.chosenCount, found.length);
  // Everything goes one way: nothing to choose.
  if (k === found.length) return settleAll(state, item, { ...p, chosenIds: found.map(c => c.instanceId) }, ctx);
  const chooser = atom.chooser === 'you' ? item.controller : p.chooserSeat;
  if (seatIsHuman(state, chooser)) {
    return { ...state, pendingResolutionChoice: ask(item, { ...p, stage: 'choose' }, chooser, {
      cards: found, min: k, max: k,
      prompt: atom.chosenTo === 'battlefield'
        ? `"${sourceOf(item).name}": choose ${k === 1 ? 'the card' : `${k} cards`} to put onto the battlefield${atom.chosenTapped ? ' tapped' : ''} — the rest go to your ${zoneWord(atom.restTo)}.`
        : `"${sourceOf(item).name}": choose ${k === 1 ? 'the card' : `${k} cards`} to put into ${chooser === item.controller ? 'your' : `${labelFor(item.controller)}'s`} ${zoneWord(atom.chosenTo)} — the rest go to the ${zoneWord(atom.restTo)}.` }) };
  }
  const chosenIds = aiChosen(found, atom).map(c => c.instanceId);
  return settleAll(state, item, { ...p, chosenIds }, ctx);
};

registerResumer(SPLIT_SEARCH_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const answer = answers.at(-1)?.answer, ids = [...new Set(Array.isArray(answer) ? answer : [])];
    if (p.stage === 'search') {
      const legal = legalFinds(state, item.controller, p.atom), { min, max } = findBounds(p.atom, legal);
      const picked = ids.map(id => legal.find(c => c.instanceId === id)).filter(Boolean).slice(0, max);
      // An answer the search cannot accept is asked again.
      if (picked.length < min || (p.atom.differentNames && !distinctNames(picked))) return { ...state, pendingResolutionChoice: req };
      return chooseStage(state, item, { ...p, stage: 'choose', foundIds: picked.map(c => c.instanceId) }, ctx);
    }
    if (p.atom.either) return settleAll(state, item, { ...p, chosenIds: answer === 1 ? p.foundIds : [] }, ctx);
    const valid = ids.filter(id => p.foundIds.includes(id));
    const k = Math.min(p.atom.chosenCount, p.foundIds.length);
    if (valid.length !== k) return { ...state, pendingResolutionChoice: req };
    return settleAll(state, item, { ...p, chosenIds: valid }, ctx);
  }
}));

/** Resolve the split search on the stack. */
export const resolveSplitSearch = (state, item, atom, ctx = {}) => {
  const seat = item.controller, source = sourceOf(item);
  // "Target opponent chooses": the spell's target, still a legal opponent.
  let chooserSeat = null;
  if (atom.chooser === 'targetOpponent') {
    chooserSeat = item.targetCardId;
    if (!chooserSeat || isEliminated(state, chooserSeat) || !opponentsOf(state, seat).includes(chooserSeat) ||
        !legalPlayerTargets(state, seat, source).includes(chooserSeat)) {
      return { handled: true, state: finish({ ...state, logHistory: [...state.logHistory,
        `[Fizzle] "${source.name}": its target opponent can no longer be targeted — nothing is searched.`] }, item, { ...ctx, fizzled: true }) };
    }
  }
  const legal = legalFinds(state, seat, atom), { min, max } = findBounds(atom, legal);
  // EDHREC cluster 319 — under an opponent's Opposition Agent the finds are
  // the policy's, and every one is exiled for the Agent's controller.
  const agent = searchAgentOf(state, seat);
  if (agent) {
    const found = max > 0 ? aiFinds(legal, atom, max) : [];
    const muts = [{ type: 'LIBRARY_SEARCHED', controller: seat }, ...found.map(c => ({ type: 'AGENT_EXILE', cardId: c.instanceId, owner: seat, agent })),
      { type: 'SHUFFLE_LIBRARY', controller: seat }];
    return { handled: true, state: finish(applyMutations(state, muts, seat, { ...ctx, resolvingCard: null }), item, ctx) };
  }
  const p = { itemId: item.instanceId, atom, chooserSeat, stage: 'search', foundIds: [] };
  if (max > 0 && seatIsHuman(state, seat)) {
    return { handled: true, state: { ...state, pendingResolutionChoice: ask(item, p, seat, {
      cards: legal, min, max,
      prompt: `"${source.name}": search your library for ${atom.upTo ? `up to ${atom.count}` : atom.count} card${atom.count === 1 ? '' : 's'}${atom.differentNames ? ' with different names' : ''}.` }) } };
  }
  const found = max > 0 ? aiFinds(legal, atom, max) : [];
  return { handled: true, state: chooseStage(state, item, { ...p, stage: 'choose', foundIds: found.map(c => c.instanceId) }, ctx) };
};
