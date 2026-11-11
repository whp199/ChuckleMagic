// EDHREC cluster 531 — the free casts off a search. A triggered ability finds
// a card — revealed from the top of a library, exiled until a kind of card
// appears, looked at in a hand, just discarded, waiting in the command zone —
// or an activated one searches a library for it (Sunforger, cluster 540) —
// and its controller may cast it without paying its mana cost while the
// ability resolves (CR 608.2g). Each printed effect reads as ONE rung-only
// atom, `findCastFree`, naming the search (`find`) and what becomes of the
// cards not cast; engine/freeCastResolution.js runs the search and opens the
// resolution-cast window (`pendingResolutionCast`) on what it found.
//
// A leaf: imports nothing.

const clean = text => String(text || '').replace(/\([^)]*\)/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// `event` is the trigger the search reads its facts from: the spell cast
// (its mana value, its caster) or the combat damage (how much, to whom).
const READERS = [
  // Sunbird's Invocation.
  [/^reveal the top X cards of your library, where X is that spell's mana value\. you may cast a spell with mana value X or less from among cards revealed this way without paying its mana cost\. put the rest on the bottom of your library in a random order\.?$/i,
    { find: 'revealTopX', event: 'cast' }],
  // The Key to the Vault.
  [/^look at that many cards from the top of your library\. you may exile a nonland card from among them\. put the rest on the bottom of your library in a random order\. you may cast the exiled card without paying its mana cost\.?$/i,
    { find: 'lookDamage', event: 'combatDamage' }],
  // Descendants' Path.
  [/^reveal the top card of your library\. if it's a creature card that shares a creature type with a creature you control, you may cast it without paying its mana cost\. if you don't cast it, put it on the bottom of your library\.?$/i,
    { find: 'revealTop', filter: 'sharedCreatureType', rest: 'bottom' }],
  // Powerbalance.
  [/^you may reveal the top card of your library\. if you do, you may cast that card without paying its mana cost if the two spells have the same mana value\.?$/i,
    { find: 'revealTop', filter: 'sameManaValue', rest: 'top', optional: true, event: 'cast' }],
  // Mind's Dilation.
  [/^that player exiles the top card of their library\. if it's a nonland card, you may cast it without paying its mana cost\.?$/i,
    { find: 'exileTop', whose: 'caster', event: 'cast' }],
  // Jodah, the Unifier.
  [/^exile cards from the top of your library until you exile a legendary nonland card with lesser mana value\. you may cast that card without paying its mana cost\. put the rest on the bottom of your library in a random order\.?$/i,
    { find: 'exileUntil', until: 'legendaryLesser', event: 'cast' }],
  // Silent-Blade Oni.
  [/^look at that player's hand\. you may cast a spell from among those cards without paying its mana cost\.?$/i,
    { find: 'lookHand', event: 'combatDamage' }],
  // Gríma, Saruman's Footman.
  [/^that player exiles cards from the top of their library until they exile an instant or sorcery card\. you may cast that card without paying its mana cost\. then that player puts the exiled cards that weren't cast this way on the bottom of their library in a random order\.?$/i,
    { find: 'exileUntil', until: 'instantSorcery', whose: 'damaged', event: 'combatDamage' }],
  // Geode Golem.
  [/^you may cast your commander from the command zone without paying its mana cost\.?$/i,
    { find: 'commander' }],
  // EDHREC cluster 540 — Sunforger: the search of an activated ability.
  [/^search your library for a red or white instant card with mana value 4 or less and cast that card without paying its mana cost\. then shuffle\.?$/i,
    { find: 'search', colors: ['red', 'white'], types: ['instant'], maxManaValue: 4, on: 'activated' }]
];

/** The whole effect text of one of the family's triggers as its one atom, or null. */
export const findCastAtomOf = (text) => {
  const whole = clean(text);
  const hit = READERS.find(([re]) => re.test(whole));
  return hit ? { kind: 'findCastFree', ...hit[1], raw: whole } : null;
};

/**
 * Malcolm, Alluring Scoundrel: "put a chorus counter on it. Draw a card, then
 * discard a card. If there are four or more chorus counters on Malcolm, you
 * may cast the discarded card without paying its mana cost." — the head (the
 * counter, the draw, the discard) and the gated cast of the card discarded.
 */
export const discardCastOf = (text) => {
  const m = clean(text).match(/^(put an? ([\w+/-]+) counter on it\. draw a card, then discard a card\.) if there are (\w+) or more \2 counters on [^,.]+, you may cast the discarded card without paying its mana cost\.?$/i);
  const min = m && (COUNT[m[3].toLowerCase()] ?? (/^\d+$/.test(m[3]) ? Number(m[3]) : null));
  return m && min ? { head: m[1], atom: { kind: 'findCastFree', find: 'discarded', counterType: m[2].toLowerCase(), min, raw: clean(text) } } : null;
};

const EVENT_RE = { cast: /^whenever (?:you|an opponent|a player) casts?\b/i, combatDamage: /\bdeals combat damage to a player$/i };

/**
 * The search a triggered ability resolves, or null: its one `findCastFree`
 * atom (after Malcolm's counter, draw and discard), on a trigger whose event
 * carries the facts the search reads.
 */
export const findCastShape = (ability) => {
  const effects = ability?.effects || [], atom = effects.at(-1);
  if (atom?.kind !== 'findCastFree') return null;
  // EDHREC cluster 540 — Sunforger's search belongs to an activated ability (`on`).
  if (ability.kind !== (atom.on || 'triggered')) return null;
  if (atom.find === 'discarded') {
    const [counter, draw, discard] = effects;
    return effects.length === 4 && counter.kind === 'counter' && counter.counterType === atom.counterType && Number(counter.amount) === 1 &&
      draw.kind === 'draw' && Number(draw.amount) === 1 && discard.kind === 'discard' && Number(discard.amount) === 1 ? atom : null;
  }
  if (effects.length !== 1) return null;
  return !atom.event || EVENT_RE[atom.event].test(String(ability.trigger || '').trim()) ? atom : null;
};
