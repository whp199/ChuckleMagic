// EDHREC cluster 401 — a card put onto the battlefield from its controller's
// hand or graveyard: a land (Bonny Pall, Clearcutter), an Aura or Equipment
// attached to the source (Danitha, Benalia's Hope), a Bird with a finality
// counter (Kastral, the Windcrested); and a land from the hand with an
// instruction for when none is put (Hakbal of the Surging Soul's "If you
// don't, draw a card").
//
// The cards are read when the question is asked, after the instructions
// printed before it (Bonny Pall's draw). A human picks among them (none, when
// the put is a "may"); an engine seat takes a graveyard's card before a
// hand's, the costliest first, and puts none only when none qualifies.
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor, findPermanent } from './seats';
import { registerResumer } from './resumers';
import { reboundsOnResolution } from './rebound';

export const ZONE_PUT_KEY = 'zonePut';

const ZONES = { hand: 'Hand', graveyard: 'Graveyard' };
const lineOf = c => String(c?.typeLine || '');
const isAura = c => /\bAura\b/.test(lineOf(c));

/** The source as it is now, when it is still the object that made the put. */
const liveSource = (state, source) => {
  const live = source?.instanceId ? findPermanent(state, source.instanceId)?.card : null;
  return live && (live.enteredAt ?? null) === (source.enteredAt ?? null) ? live : null;
};

/** Does `card` answer the put's card words ("land", "Aura or Equipment", "Bird creature")? */
export const zonePutMatches = (atom, card) => {
  const line = lineOf(card);
  if (atom.subtype && !new RegExp(`\\b${atom.subtype}\\b`, 'i').test(line.split('—')[1] || '')) return false;
  return atom.types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(line));
};

/** The cards `seat` may put, each with the zone it is in. */
export const zonePutPool = (state, seat, atom, source) => {
  // "attached to Danitha": an Aura needs her on the battlefield, and a creature to enchant.
  const host = atom.attachToSource ? liveSource(state, source) : null;
  const fits = c => !atom.attachToSource || !isAura(c) || (!!host && /\benchant (?:creature|permanent)\b/i.test(c.rulesText || ''));
  return atom.zones.flatMap(z => (state[zoneKey(seat, ZONES[z])] || []).filter(c => zonePutMatches(atom, c) && fits(c)).map(c => ({ ...c, fromZone: z })));
};

/** An engine seat's picks: a graveyard's cards before a hand's, the costliest first. */
export const zonePutPolicy = (pool, max) => [...pool]
  .sort((a, b) => Number(b.fromZone === 'graveyard') - Number(a.fromZone === 'graveyard') || (b.cmc || 0) - (a.cmc || 0))
  .slice(0, max);

// Filed as the resolution it is (a flashback spell exiled, a rebound spell set
// aside) even when a question paused it.
const finish = (state, item, ctx) => applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
  [], item.controller, { ...ctx, resolvingCard: item.card, ...(item.exileOnResolve ? { exileOnResolve: true } : {}),
    ...(item.exileScope ? { exileScope: item.exileScope } : {}), ...(reboundsOnResolution(item) ? { rebound: true } : {}) });

const settle = (state, item, p, ids, ctx) => {
  const zones = p.zones.map(z => state[zoneKey(p.seat, ZONES[z])] || []);
  const chosen = [...new Set(ids)].filter(id => p.cardIds.includes(id) && zones.some(cards => cards.some(c => c.instanceId === id))).slice(0, p.max);
  const names = chosen.map(id => `"${zones.flat().find(c => c.instanceId === id)?.name}"`).join(', ');
  const host = p.attachTo ? findPermanent(state, p.attachTo)?.card : null;
  // An Aura enters attached; an Equipment enters, then is attached.
  const cardOf = id => zones.flat().find(c => c.instanceId === id);
  const muts = chosen.length ? chosen.flatMap(cardId => [{ type: 'MOVE_CARD', cardId, to: 'battlefield', controller: p.seat,
    ...(p.tapped ? { tapped: true } : {}), ...(p.entryCounters ? { entryCounters: { ...p.entryCounters } } : {}),
    ...(host && isAura(cardOf(cardId)) ? { attachedTo: host.instanceId } : {}) },
    ...(host && !isAura(cardOf(cardId)) ? [{ type: 'ATTACH_TO_TARGET', attachmentId: cardId, hostId: host.instanceId, sourceName: p.sourceName }] : [])]) : (p.otherwise || []);
  const line = chosen.length
    ? `[Resolve] "${p.sourceName}": ${labelFor(p.seat)} puts ${names} onto the battlefield${p.tapped ? ' tapped' : ''}${host ? ` attached to "${host.name}"` : ''}.`
    : `[Resolve] "${p.sourceName}": ${labelFor(p.seat)} puts no card onto the battlefield.`;
  return finish(applyMutations({ ...state, logHistory: [...state.logHistory, line] }, muts, p.seat, { ...ctx, resolvingCard: null }), item, ctx);
};

registerResumer(ZONE_PUT_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const answer = answers.at(-1)?.answer;
    return settle(state, item, p, Array.isArray(answer) ? answer : [], ctx);
  }
}));

/**
 * Resolve the put `atom` of the item on the stack (the instructions printed
 * before it already applied); `otherwise` are the mutations of "If you
 * don't, …", applied when no card is put.
 */
export const resolveZonePut = (state, item, atom, { otherwise = [], ctx = {} } = {}) => {
  const seat = item.controller, source = item.card?.originalCard || item.card;
  const pool = zonePutPool(state, seat, atom, source);
  const host = atom.attachToSource ? liveSource(state, source) : null;
  const max = Math.max(0, Number(atom.max === 'X' ? item.card?.xValue : atom.max ?? 1) || 0);
  const p = { itemId: item.instanceId, seat, zones: atom.zones, cardIds: pool.map(c => c.instanceId), max,
    ...(atom.tapped ? { tapped: true } : {}), ...(atom.entryCounters ? { entryCounters: { ...atom.entryCounters } } : {}),
    ...(host ? { attachTo: host.instanceId } : {}), otherwise, sourceName: source?.name || 'The ability' };
  if (!pool.length || !max) return { handled: true, state: settle(state, item, p, [], ctx) };
  if (seatIsHuman(state, seat)) {
    const from = atom.zones.length > 1 ? 'your hand or graveyard' : `your ${atom.zones[0]}`;
    return { handled: true, state: { ...state, pendingResolutionChoice: {
      type: 'resolutionChoice', controller: seat, who: seat, audience: seat, sourceCardName: p.sourceName,
      resumeKey: ZONE_PUT_KEY, remainingSeats: [], answers: [], kind: 'cards', cards: pool,
      min: atom.optional ? 0 : Math.min(max, pool.length), max,
      prompt: `"${p.sourceName}": choose ${max === 1 ? `${/^[aeiou]/i.test(atom.label) ? 'an' : 'a'} ${atom.label}` : `up to ${max} ${atom.label}s`} from ${from} to put onto the battlefield${atom.otherwiseLabel ? ` (none: ${atom.otherwiseLabel})` : ''}.`,
      payload: p } } };
  }
  return { handled: true, state: settle(state, item, p, zonePutPolicy(pool, max).map(c => c.instanceId), ctx) };
};
