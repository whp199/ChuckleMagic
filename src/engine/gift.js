// EDHREC cluster 57 — gift (CR 702.174; Dawn's Truce, Into the Flood Maw).
//
// "Gift a card (You may promise an opponent a gift as you cast this spell.
// If you do, they draw a card before its other effects.)" The promise is a
// CAST-time decision: the human is asked before targeting (Tabletop's
// `giftChoice`), the practice seat answers by policy (services/dummyAi.js),
// and the answer rides the card onto the stack as `giftPromised` — a seat
// id, or `false` for "no gift" — the way `evoked` and `isKicked` do. The
// compiled spell reads the stamp: `compiledSpellEffects` resolves every
// "If the gift was promised, …" gate from it, so the target spec of a spell
// whose promised form aims elsewhere (Into the Flood Maw's "instead return
// target nonland permanent") follows the promise at cast and at resolution
// alike. The gift itself is delivered by the spell rung, before the spell's
// other mutations, to the promised opponent if they are still at the table.
//
// Scope: instants and sorceries. EDHREC cluster 240 — and permanents: the
// cast's promise rides the permanent spell onto the battlefield (a cast
// entry only; enterBattlefield re-stamps it), the gift is delivered by a
// "when it enters" trigger (`giftDelivery`), and the permanent's own "if the
// gift was (or wasn't) promised" sentences read the same stamp.

import { opponentsOf, isEliminated, seatsOf, isSeatId, labelFor } from './seats';

// EDHREC cluster 122 — "Gift an extra turn" (Perch Protection): the promised
// opponent takes an extra turn after this one.
// EDHREC cluster 240 — and "Gift an Octopus" (Octomancer): an 8/8 blue Octopus.
export const GIFT_RE = /^gift (?:a|an) (card|tapped fish|fish|food|treasure|extra turn|octopus)\b/i;

const KINDS = { card: 'card', 'tapped fish': 'tappedFish', fish: 'fish', food: 'food', treasure: 'treasure', 'extra turn': 'extraTurn', octopus: 'octopus' };

/** The gift a card prints, or null: `{ kind, label }` from its "Gift a …" line (reminder text ignored). */
export const giftOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = line.replace(/\s*\([^)]*\)\s*$/, '').trim().match(GIFT_RE);
    if (m) return { kind: KINDS[m[1].toLowerCase()], label: m[1].toLowerCase() };
  }
  return null;
};

/** The opponents a promise may be made to: every live opponent of the caster. */
export const giftRecipients = (state, controller) => opponentsOf(state, controller).filter(seat => !isEliminated(state, seat));

/** The seat a resolving spell's gift goes to — the promised opponent, if still at the table — else null. */
export const giftPromisedTo = (state, card) => {
  const to = card?.giftPromised;
  return isSeatId(to) && seatsOf(state).includes(to) && !isEliminated(state, to) ? to : null;
};

/** What the promised opponent receives, in words, for the prompt and the log. */
export const giftDescription = (gift) => ({
  card: 'draws a card', tappedFish: 'creates a tapped 1/1 blue Fish creature token', fish: 'creates a 1/1 blue Fish creature token',
  food: 'creates a Food token', treasure: 'creates a Treasure token', extraTurn: 'takes an extra turn after this one',
  octopus: 'creates an 8/8 blue Octopus creature token'
})[gift?.kind] || 'receives the gift';

const recipe = (kind, to, card, controller) => {
  if (kind === 'card') return { type: 'DRAW_CARDS', controller: to, amount: 1 };
  if (kind === 'extraTurn') return { type: 'ADD_EXTRA_TURN', seat: to, count: 1, controller, sourceName: card?.name || null };
  if (kind === 'tappedFish' || kind === 'fish') return { type: 'CREATE_TOKEN', controller: to, amount: 1, name: 'Fish Token',
    typeLine: 'Token Creature — Fish', power: '1', toughness: '1', color: 'blue', tapped: kind === 'tappedFish' };
  if (kind === 'food') return { type: 'CREATE_TOKEN', controller: to, amount: 1, name: 'Food Token', typeLine: 'Token Artifact — Food' };
  if (kind === 'octopus') return { type: 'CREATE_TOKEN', controller: to, amount: 1, name: 'Octopus Token',
    typeLine: 'Token Creature — Octopus', power: '8', toughness: '8', color: 'blue' };
  return { type: 'CREATE_TOKEN', controller: to, amount: 1, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure' };
};

/**
 * The gift's own mutations and log line for a resolving spell: empty when the
 * card prints no gift, none was promised, or the promised opponent has left.
 */
export const giftMutations = (state, card, controller) => {
  const gift = giftOf(card);
  const to = giftPromisedTo(state, card);
  if (!gift || !to) return { mutations: [], logs: [] };
  return { mutations: [recipe(gift.kind, to, card, controller)],
    logs: [`[Gift] "${card.name}": ${labelFor(controller)} promised ${labelFor(to)} a gift — ${labelFor(to)} ${giftDescription(gift)} before the spell's other effects.`] };
};

/** EDHREC cluster 240 — is this a permanent card (its gift delivered as it enters)? */
export const isPermanentGiftCard = card => !!giftOf(card) && !/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '');

/**
 * EDHREC cluster 240 — a permanent's gift, delivered by its "when it enters"
 * trigger: the gift to the promised opponent, if still at the table, as a
 * LOG_MESSAGE plus the recipe.
 */
export const permanentGiftMutations = (state, card, controller) => {
  const gift = giftOf(card);
  const to = giftPromisedTo(state, card);
  if (!gift || !to) return [];
  return [{ type: 'LOG_MESSAGE', message: `[Gift] "${card.name}": ${labelFor(controller)} promised ${labelFor(to)} a gift — ${labelFor(to)} ${giftDescription(gift)}.` },
    recipe(gift.kind, to, card, controller)];
};

/**
 * Resolve the "If the gift was promised, …" gates of one compiled ability
 * from the promise: a promised `instead` gate replaces the effect before it,
 * a promised plain gate adds its effects, an unpromised gate is dropped.
 */
export const resolveGiftGates = (ability, promised) => {
  if (!ability?.effects?.some(e => e.kind === 'giftGate')) return ability;
  const out = [];
  for (const e of ability.effects) {
    if (e.kind !== 'giftGate') { out.push(e); continue; }
    // EDHREC cluster 240 — "If the gift wasn't promised, …" (Nocturnal Hunger, Parting Gust).
    if (e.notPromised) { if (!promised) out.push(...e.then); continue; }
    if (!promised) continue;
    if (e.instead) out.pop();
    out.push(...e.then);
  }
  return { ...ability, effects: out };
};
