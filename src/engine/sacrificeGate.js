// EDHREC cluster 140 — the resolution-time sacrifice gate: "(You may)
// sacrifice another creature. (If you do,) <effect>", the effect sized by
// "that creature's power" (Disciple of Bolas, Disciple of Freyalise, Ruthless
// Technomancer). The creature is chosen as the ability resolves; its record
// is taken as it last existed, just before it moves (engine/lastKnown.js),
// and the effect reads it exactly as a sacrifice COST's record is read.
//
// "If you do, draw a card" (Sephiroth) is the same gate with a payoff that
// does not read the creature. The human is asked (min 0 for the "may", 1
// otherwise); an engine seat answers by policy (sacrificeGatePick).
//
// EDHREC cluster 294 — "When you do, <payoff>" (Grist's −2, Sorin's +1,
// Ziatora, Minsc & Boo's −2, Eden) is the REFLEXIVE gate: once the sacrifice
// is made, the payoff is a triggered ability of its own (CR 603.12), put on
// the stack with the creature's record and aimed as it goes there. On an
// activation as on a trigger; an instruction printed first ("Mill two
// cards. Then you may sacrifice this land.") happens before the choice.
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { toMutations } from './abilities';
import { lastKnownRecord } from './lastKnown';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { seatIsHuman, zoneKey, labelFor, opponentsOf } from './seats';
import { creatureTypeNames } from './creatureTypeEffects';
import { sacrificePreference, drawsPastLibrary, sizedStat, sacrificedSize, WORTH } from './sacrificePreference';

export const sacrificeGateOf = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'sacrificeGate' ? ability.effects[0] : null;

// EDHREC cluster 175 — the gate names its type ("a Food", The Goose Mother);
// "another creature" keeps its source out, any other filter may name it.
// EDHREC cluster 294 — "sacrifice this land" (Eden) offers the source alone.
const candidatesFor = (state, seat, sourceId, gate = null) => {
  const statics = computeStatics(state);
  const word = String(gate?.filter || 'creature').toLowerCase(), another = gate ? gate.another !== false : true;
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && (!another || c.instanceId !== sourceId) &&
    // EDHREC cluster 306 — "a token" (Chitterspitter) is the token flag: a copy keeps the copied type line.
    // EDHREC cluster 312 — "an artifact or creature" (Reactor Raid) is either type; a creature type a changeling has.
    // EDHREC cluster 339 — "another permanent" / "a permanent" (Vraska, Golgari Queen; Witherbloom Charm).
    (!gate?.self || c.instanceId === sourceId) && (word === 'permanent' || (word === 'token' ? !!c.isToken : new RegExp(`\\b(?:${word.split(' or ').join('|')})\\b`, 'i').test(effectiveTypeLine(c, statics)) ||
      (/^[a-z]+$/.test(word) && !['artifact', 'creature', 'enchantment', 'food', 'treasure', 'clue', 'land'].includes(word) && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
        creatureTypeNames(c, statics).some(t => t.toLowerCase() === word)))));
};
const NOUNS = { food: 'Food', treasure: 'Treasure', clue: 'Clue', artifact: 'artifact', creature: 'creature', enchantment: 'enchantment', token: 'token', 'artifact or creature': 'artifact or creature',
  permanent: 'permanent', 'creature or planeswalker': 'creature or planeswalker' };
// EDHREC cluster 339 — "another permanent", "another creature or planeswalker".
const gateNoun = gate => gate?.self ? `this ${gate.filter}` : gate?.another === false
  ? `${/^[aeiou]/i.test(gate.filter) ? 'an' : 'a'} ${NOUNS[gate.filter] || gate.filter[0].toUpperCase() + gate.filter.slice(1)}` : `another ${NOUNS[gate?.filter] || 'creature'}`;

const powerOf = (state, c) => Math.max(0, Number(effectiveStats(state, c).power) || 0);

/**
 * The engine seat's pick. An effect sized by the creature (the Disciples'
 * power) takes the smallest creature worth giving up (engine/
 * sacrificePreference.js), and a "may" only for one of size WORTH or more;
 * any other payoff ("If you do, draw a card", Sephiroth) gives up the least
 * valuable — a token weighed one power smaller — and a "may" only for one
 * that weighs 1 or less (a 1/1, a 2/2 token).
 */
export const sacrificeGatePick = (state, seat, gate, sourceId) => {
  const cands = candidatesFor(state, seat, sourceId, gate);
  if (gate.reflexive) return reflexivePick(state, seat, gate, sourceId, cands);
  const prefer = sacrificePreference(gate.then, state, seat);
  if (prefer) {
    const best = [...cands].sort(prefer)[0];
    // Never the commander, and never a draw the library cannot pay; a
    // mandatory gate takes the comparator's answer, which ranks what the
    // library can pay first.
    if (!best || (gate.optional && (best.isCommander || drawsPastLibrary(gate.then, state, seat, best) ||
      (sizedStat(gate.then) && sacrificedSize(gate.then, state, best) < WORTH)))) return null;
    return best;
  }
  const broad = /\bpermanent\b|\bplaneswalker\b/.test(String(gate.filter || ''));
  const weights = new Map(cands.map(c => [c.instanceId, broad ? broadWeight(state, seat, c) : powerOf(state, c) - (c.isToken ? 1 : 0)]));
  const weight = c => weights.get(c.instanceId);
  const cheapest = [...cands].sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) ||
    weight(a) - weight(b) || Number(!a.isToken) - Number(!b.isToken))[0];
  if (!cheapest || (gate.optional && (cheapest.isCommander || weight(cheapest) > 1))) return null;
  return cheapest;
};

// EDHREC cluster 339 — what a permanent of any type is worth giving up to a
// broad gate ("another permanent", Vraska, Golgari Queen; "another creature
// or planeswalker", Tevesh Szat): a creature by its power (a token one
// less), a noncreature token least, a land only past a seventh, a
// planeswalker by its loyalty, anything else by its mana value.
const broadWeight = (state, seat, c) => {
  const statics = computeStatics(state), type = effectiveTypeLine(c, statics);
  if (/\bcreature\b/i.test(type)) return powerOf(state, c) - (c.isToken ? 1 : 0);
  if (c.isToken) return -1;
  if (/\bland\b/i.test(type)) return (state[zoneKey(seat, 'Battlefield')] || []).filter(x => /\bland\b/i.test(effectiveTypeLine(x, statics))).length > 7 ? 1 : 4;
  if (/\bplaneswalker\b/i.test(type)) return 3 + (Number(c.counters?.loyalty) || 0);
  return 2 + (Number(c.cmc) || 0);
};

// EDHREC cluster 294 — the reflexive payoff's worth to an engine seat: an
// opponent's creature or planeswalker to destroy (worth more than what it
// gives up), a card in its graveyard to return, or damage, which always has a
// face to hit. Anything else is taken.
const valueOf = (state, c) => (Number(c.cmc) || 0) + powerOf(state, c);
const removalTargets = (state, seat, atom) => {
  const words = String(atom.target || '').toLowerCase().match(/\b(creature|planeswalker|artifact|enchantment|land|permanent)\b/g) || ['permanent'];
  const statics = computeStatics(state);
  return opponentsOf(state, seat).flatMap(s => state[zoneKey(s, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    words.some(w => w === 'permanent' || new RegExp(`\\b${w}\\b`, 'i').test(effectiveTypeLine(c, statics))));
};
const reflexivePick = (state, seat, gate, sourceId, cands) => {
  const weight = c => powerOf(state, c) - (c.isToken ? 1 : 0);
  const cheapest = [...cands].sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) || weight(a) - weight(b) ||
    Number(!a.isToken) - Number(!b.isToken))[0];
  const first = gate.then[0] || {};
  if (['destroy', 'exileTarget', 'bounce'].includes(first.kind)) {
    const best = Math.max(-1, ...removalTargets(state, seat, first).map(c => valueOf(state, c)));
    return cheapest && (!gate.optional || (!cheapest.isCommander && valueOf(state, cheapest) < best)) ? cheapest : null;
  }
  if (['regrowth', 'graveyardReturn'].includes(first.kind)) {
    // Eden's land comes back worth it only for a nonland permanent card.
    const graveyard = (state[zoneKey(seat, 'Graveyard')] || []).filter(c => c.instanceId !== sourceId &&
      !/\bland\b/i.test(c.typeLine || '') && /\b(?:creature|artifact|enchantment|planeswalker|battle)\b/i.test(c.typeLine || ''));
    return cheapest && (!gate.optional || graveyard.some(c => (Number(c.cmc) || 0) >= 2)) ? cheapest : null;
  }
  // Sized by the creature (Ziatora, Minsc & Boo): the sacrifice preference.
  const prefer = sacrificePreference(gate.then, state, seat);
  if (prefer) {
    const best = [...cands].sort(prefer)[0];
    if (!best || (gate.optional && (best.isCommander || (sizedStat(gate.then) && sacrificedSize(gate.then, state, best) < WORTH)))) return null;
    return best;
  }
  return cheapest && (!gate.optional || (!cheapest.isCommander && weight(cheapest) <= 1)) ? cheapest : null;
};

// The pick applied: the record first (as it last existed), the sacrifice,
// then the effect reading it — one batch, the source still named.
// EDHREC cluster 312 — a spell's gate (Reactor Raid) logs as the spell it is.
const kindLabel = item => item.card.isTrigger ? 'Trigger' : item.card.isAbility ? 'Ability' : 'Spell';
const finish = (state, item, gate, pickId, ctx) => {
  const seat = item.controller;
  const source = item.card.originalCard || item.card;
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  const pick = pickId ? candidatesFor(state, seat, source.instanceId, gate).find(c => c.instanceId === pickId) : null;
  if (!pick) {
    return applyMutations({ ...popped, logHistory: [...popped.logHistory,
      `[${kindLabel(item)}] "${source.name}": ${labelFor(seat)} ${gate.optional ? 'sacrifices nothing' : `has no ${gate.another === false ? gateNoun(gate).replace(/^an? |^this /, '') : gateNoun(gate).replace(/^another/, 'other')} to sacrifice`}.`] },
    [], seat, { ...ctx, resolvingCard: item.card });
  }
  const record = lastKnownRecord(state, pick, seat);
  // EDHREC cluster 294 — the reflexive payoff triggers with the record.
  const payoff = gate.reflexive ? [{ kind: 'reflexive', effects: gate.then, raw: reflexiveRaw(gate) }] : gate.then;
  const then = toMutations({ effects: payoff }, { controller: seat, sourceCard: source, state, costPaid: { sacrificed: [record] } });
  const stat = sizedStat(gate.then);
  return applyMutations({ ...popped, logHistory: [...popped.logHistory,
    `[${kindLabel(item)}] "${source.name}": ${labelFor(seat)} sacrifices "${pick.name}"${stat ? ` (${stat} ${record[stat]})` : ''}.`] },
  [{ type: 'MOVE_CARD', cardId: pick.instanceId, to: 'graveyard', controller: seat, sacrifice: true }, ...then],
  seat, { ...ctx, resolvingCard: item.card });
};

registerResumer('sacrificeGate', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const ids = answers.at(-1)?.answer, data = request.payload;
    const declined = data.gate?.optional && Array.isArray(ids) && ids.length === 0;
    if (!declined && (!Array.isArray(ids) || ids.length !== 1 || !(data.candidateIds || []).includes(ids[0]))) return { ...state, pendingResolutionChoice: request };
    // A pick that has left meanwhile is asked again from what remains.
    const source = data.item?.card?.originalCard || data.item?.card;
    const remaining = candidatesFor(state, data.item.controller, source?.instanceId, data.gate);
    if (!declined && !remaining.some(c => c.instanceId === ids[0]) && remaining.length)
      return { ...state, pendingResolutionChoice: { ...request, cards: remaining, answers: [], payload: { ...data, candidateIds: remaining.map(c => c.instanceId) } } };
    return finish(state, data.item, data.gate, declined ? null : ids[0], ctx);
  } }));

const reflexiveRaw = gate => {
  const at = String(gate.raw || '').search(/\bwhen you do,/i);
  return at === -1 ? null : gate.raw.slice(at).replace(/^when/i, 'When');
};

export const resolveSacrificeGate = (state, item, gate, ctx = {}) => {
  const seat = item.controller;
  const source = item.card.originalCard || item.card;
  // EDHREC cluster 294 — the instruction printed before the gate (Eden's
  // "Mill two cards.") happens first, so the choice sees what it did.
  if (gate.pre?.length && !item.gatePreDone) {
    item = { ...item, gatePreDone: true };
    const marked = { ...state, stack: (state.stack || []).map(i => i.instanceId === item.instanceId ? item : i) };
    state = applyMutations(marked, toMutations({ effects: gate.pre }, { controller: seat, sourceCard: source, state: marked }), seat,
      { ...ctx, resolvingCard: null, forceStackTriggers: true });
  }
  const cands = candidatesFor(state, seat, source.instanceId, gate);
  if (!cands.length || !seatIsHuman(state, seat)) {
    const pick = cands.length ? sacrificeGatePick(state, seat, gate, source.instanceId) : null;
    return { handled: true, state: finish(state, item, gate, pick?.instanceId || null, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: {
    type: 'resolutionChoice', kind: 'cards', cards: cands, min: gate.optional ? 0 : 1, max: 1,
    controller: seat, who: seat, audience: seat, sourceCardName: source.name,
    choiceLabel: gate.optional ? `you may sacrifice ${gateNoun(gate)}` : `sacrifice ${gateNoun(gate)}`,
    prompt: `"${source.name}": ${gate.optional ? 'you may sacrifice' : 'sacrifice'} ${gateNoun(gate)}.${gate.reflexive ? ` ${reflexiveRaw(gate)}` : sizedStat(gate.then) ? ` X is its ${sizedStat(gate.then)}.` : ''}`,
    resumeKey: 'sacrificeGate', remainingSeats: [], answers: [],
    payload: { item, gate, candidateIds: cands.map(c => c.instanceId) } } } };
};
