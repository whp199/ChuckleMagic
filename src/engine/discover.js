// EDHREC cluster 145 — discover N (CR 701.57): exile cards from the top of
// your library until you exile a nonland card with mana value N or less. You
// may cast it without paying its mana cost; if you don't, put it into your
// hand. Put the rest on the bottom of your library in a random order.
//
// Cascade's walk (resolutionCast.js) with the limit inclusive: the same
// free-cast window (`pendingResolutionCast`), which the practice seat answers
// through resolveAutomaticCastChoice and the human through the cast modal;
// finishResolutionCast reads `request.discover` to put the card not cast into
// the hand and to pay Hit the Mother Lode's Treasures.
import { zoneKey, labelFor, findPermanent } from './seats';
import { spellManaValue } from './delayedMana';
import { finishResolutionCast } from './resolutionCast';
import { reboundsOnResolution } from './rebound';
import { turnOrdinal } from './phases';
import { registerResumer } from './resumers';
import { effectiveStats } from './statics';

const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = w => (/^\d+$/.test(w) ? Number(w) : COUNT[String(w).toLowerCase()] ?? null);

/**
 * The discover sentences: "discover 5", "discover X, where X is that spell's
 * mana value" (Monstrous Vortex), "you may discover X, where X is that
 * creature's toughness" (Pantlaza), and Hit the Mother Lode's whole spell.
 */
export const discoverAtomOf = (sentence) => {
  const text = String(sentence || '').trim().replace(/\.$/, '');
  const fixed = text.match(/^(you may )?discover (\w+)$/i);
  if (fixed && count(fixed[2]) !== null) return { kind: 'discover', amount: count(fixed[2]), ...(fixed[1] ? { optional: true } : {}) };
  const x = text.match(/^(you may )?discover X, where X is that (spell's mana value|creature's toughness)$/i);
  if (x) return { kind: 'discover', amount: 'X', xFrom: /mana value/i.test(x[2]) ? 'subjectManaValue' : 'subjectToughness', ...(x[1] ? { optional: true } : {}) };
  return null;
};

/** Hit the Mother Lode: "Discover 10. If the discovered card's mana value is
 * less than 10, create a number of tapped Treasure tokens equal to the
 * difference." — one atom with its rider. */
export const discoverWithTreasuresOf = (wholeText) => {
  const m = String(wholeText || '').trim().match(/^discover (\d+)\. If the discovered card['’]s mana value is less than (\d+), create a number of tapped Treasure tokens equal to the difference\.?$/i);
  return m && m[1] === m[2] ? { kind: 'discover', amount: Number(m[1]), rider: { kind: 'treasureDifference' } } : null;
};

/** The one discover atom an ability or spell resolves, or null. */
export const soleDiscover = (effects) => {
  const list = Array.isArray(effects) ? effects : effects?.effects || [];
  return list.length === 1 && list[0]?.kind === 'discover' ? list[0] : null;
};

/** N for this resolution: printed, or read off the event's subject. */
export const discoverAmount = (atom, item, state = null) => {
  if (Number.isSafeInteger(atom?.amount)) return atom.amount;
  const subject = item?.triggerContext?.subject;
  if (!subject) return null;
  if (atom.xFrom === 'subjectManaValue') return spellManaValue({ ...subject, xValue: subject.xValue ?? 0 });
  if (atom.xFrom === 'subjectToughness') {
    // The creature as it is (counters, anthems), else as it last existed.
    const live = state ? findPermanent(state, subject.instanceId)?.card : null;
    const t = live && (live.enteredAt ?? null) === (subject.enteredAt ?? null) ? effectiveStats(state, live).toughness
      : Number(subject.lastKnownToughness ?? subject.toughness);
    return Number.isFinite(t) ? Math.max(0, t) : null;
  }
  return null;
};

/** Exile until a nonland card with mana value N or less, and open the window. */
export const beginDiscoverResolution = (state, item, amount, { rider = null } = {}) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller, key = zoneKey(side, 'Library'), library = state[key] || [];
  const index = library.findIndex(c => !/\bland\b/i.test(c.typeLine || '') && spellManaValue({ ...c, xValue: 0 }) <= amount);
  const taken = library.slice(0, index < 0 ? library.length : index + 1);
  const candidate = index >= 0 ? taken.at(-1) : null;
  const exile = zoneKey(side, 'Exile');
  const sourceCardName = item.card.originalCard?.name || item.card.name;
  const spell = !item.card.isAbility && !item.card.isTrigger && !item.card.isCopy;
  const request = {
    controller: side, libraryOwner: side, sourceItemId: item.instanceId, maxManaValueExclusive: amount + 1,
    sourceCardName, cardIds: candidate ? [candidate.instanceId] : [], exiledIds: taken.map(c => c.instanceId),
    discover: { amount, candidateId: candidate?.instanceId ?? null, candidateName: candidate?.name ?? null,
      candidateManaValue: candidate ? spellManaValue({ ...candidate, xValue: 0 }) : null, ...(rider ? { rider } : {}) },
    ...(spell ? { finishCard: item.card, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard', finishRebound: reboundsOnResolution(item) } : {})
  };
  const next = {
    ...state, [key]: library.slice(taken.length), pendingResolutionCast: request,
    [exile]: [...(state[exile] || []), ...taken.map(c => c === candidate
      ? { ...c, castPermission: { by: side, free: true, resolutionOnly: item.instanceId, sourceName: sourceCardName } } : c)],
    logHistory: [...state.logHistory, `[Discover] "${sourceCardName}": ${labelFor(side)} discovers ${amount} — exiles ${taken.length ? taken.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`]
  };
  return candidate ? next : finishResolutionCast(next);
};

// ---------------------------------------------------------------------------
// EDHREC cluster 145 (review) — "you may discover X … Do this only once each
// turn." (Pantlaza): every Dinosaur triggers; the once limits the discover,
// spent only when one is taken. It is the source object's: stamped on the
// permanent (while it is still the object that triggered, `enteredAt`) and on
// that object's other triggers waiting on the stack, which keep it if the
// permanent leaves.

const sourceOf = (state, item) => {
  const original = item.card?.originalCard, found = findPermanent(state, original?.instanceId);
  return found && (found.card.enteredAt ?? null) === (original?.enteredAt ?? null) ? found : null;
};
const sameSource = (a, b) => a.instanceId !== b.instanceId && !!a.card?.originalCard &&
  a.card.originalCard.instanceId === b.card?.originalCard?.instanceId &&
  (a.card.originalCard.enteredAt ?? null) === (b.card.originalCard.enteredAt ?? null);

/** This source already discovered this turn (its once is spent). */
export const discoverOnceSpent = (state, item, atom) => {
  if (!atom?.onceEachTurn) return false;
  const turn = turnOrdinal(state);
  return item.discoverSpentTurn === turn || sourceOf(state, item)?.card.discoveredTurn === turn;
};

/** Spend the once: on the source, and on its triggers still waiting. */
export const spendDiscoverOnce = (state, item, atom) => {
  if (!atom?.onceEachTurn) return state;
  const turn = turnOrdinal(state), found = sourceOf(state, item);
  const next = { ...state, stack: (state.stack || []).map(other => sameSource(other, item) ? { ...other, discoverSpentTurn: turn } : other) };
  if (!found) return next;
  const key = zoneKey(found.seat, 'Battlefield');
  return { ...next, [key]: next[key].map(c => c.instanceId === found.card.instanceId ? { ...c, discoveredTurn: turn } : c) };
};

/** A larger discover from the same source still waits below this one. */
export const largerDiscoverWaits = (state, item, amount) => (state.stack || []).some(other =>
  sameSource(other, item) && soleDiscover(other.card?.ability) &&
  (discoverAmount(soleDiscover(other.card.ability), other, state) ?? -1) > amount);

export const DISCOVER_MAY_KEY = 'discoverMay';

/** The human's "you may discover X", asked with the item on the stack. */
export const discoverMayRequest = (item, amount) => ({
  type: 'resolutionChoice', kind: 'options', controller: item.controller, who: item.controller, audience: item.controller,
  sourceCardName: item.card.originalCard?.name || item.card.name, choiceLabel: 'choice',
  choiceNote: `You may discover ${amount}.`, labels: [`Discover ${amount}`, 'Decline'],
  min: 1, max: 1, resumeKey: DISCOVER_MAY_KEY, remainingSeats: [], answers: [],
  payload: { itemId: item.instanceId, amount }
});

const dropItem = (state, item, line) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
  logHistory: [...state.logHistory, line] });

registerResumer(DISCOVER_MAY_KEY, (request) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item) return state;
    const atom = soleDiscover(item.card?.ability);
    const name = item.card.originalCard?.name || item.card.name;
    if (!atom || answers.at(-1)?.answer !== 0)
      return dropItem(state, item, `[May] "${name}": ${labelFor(item.controller)} declines — discover ${request.payload?.amount}.`);
    return beginDiscoverResolution(spendDiscoverOnce(state, item, atom), item, request.payload.amount, { rider: atom.rider || null });
  }
}));
