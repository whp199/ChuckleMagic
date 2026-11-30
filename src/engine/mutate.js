// EDHREC cluster 551 — mutate (CR 702.140; 725, merged permanents): "Mutate
// {1}{G}{G} (If you cast this spell for its mutate cost, put it over or under
// target non-Human creature you own. They mutate into the creature on top
// plus all abilities from under it.)"
//
// An alternative cost that adds a target, awaken's shape (engine/awaken.js):
// the cast card carries the `mutating` stamp and its target `mutateTargetId`,
// a non-Human creature with the same owner as the spell (702.140a). As the
// spell resolves (mutations.js disposal), a target still legal is merged with
// rather than entered (702.140c): its controller puts the card on top or
// underneath — the human through a resolution choice ('mutateOrder'), an
// engine seat on top when the card's printed power is the greater
// (`mutateOnTop`). The merged permanent is the SAME object (725.2): its id,
// counters, damage, attachments, tapped state and summoning sickness stay; it
// has the topmost component's name, types, cost, power and toughness, and the
// abilities of every component — `rulesText` joined and keywords united for
// every reader, and `compileAbilities` compiling the pile card by card
// (`mergedPile`) so each component reads its own name. A target gone or no
// longer legal makes it an ordinary creature spell that enters (702.140b).
// "Whenever this creature mutates" is the `mutated` event (events.js).
// When the merged permanent leaves the battlefield, each component goes to
// that zone as its own card (725.3): every departure path files the object,
// and `settleMergedPiles` (the state-based sweep) puts its cards there in its
// place; a token component ceases to exist.

import { zoneKey, seatsOf, findPermanent } from './seats';
import { ownerOf } from './ownership';
import { computeStatics } from './statics';
import { creatureTypeNames, typeLineOf } from './creatureTypeEffects';
import { canTarget } from './targeting';

const MUTATE_LINE = /^mutate\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line the mutate keyword (the compiler, the coverage report)? */
export const isMutateLine = line => MUTATE_LINE.test(stripReminder(line));

/** The printed mutate cost ("{1}{G}{G}"), or null. */
export const mutateCostOf = card => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = MUTATE_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};
/** "a creature card with mutate", "if it has mutate". */
export const hasMutate = card => !!mutateCostOf(card);

// The topmost component's characteristics (725.2a); `rulesText` and
// `keywords` are every component's.
const TOP_FIELDS = ['id', 'oracleId', 'name', 'imageUrl', 'backImageUrl', 'typeLine', 'manaCost', 'cmc', 'power', 'toughness',
  'loyalty', 'defense', 'colors', 'color', 'isLegendary', 'layout', 'cardFaces', 'backRulesText'];
const CARD_FIELDS = [...TOP_FIELDS, 'rulesText', 'keywords', 'colorIdentity', 'instanceId', 'owner', 'isToken', 'isCommander'];

const pick = (card, fields) => Object.fromEntries(fields.filter(f => card?.[f] !== undefined).map(f => [f, card[f]]));
/** One component as the card it is: its printed fields, none of a permanent's state. */
const componentOf = card => pick(card, CARD_FIELDS);
export const pileText = pile => (pile || []).map(c => String(c.rulesText || '').trim()).filter(Boolean).join('\n');

/**
 * The merged permanent's components, topmost first — only while the object
 * still reads as them (a probe that rewrote `rulesText` compiles its own).
 */
export const mergedPile = card => Array.isArray(card?.mergedCards) && card.mergedCards.length > 1 &&
  card.rulesText === pileText(card.mergedCards) ? card.mergedCards : null;

/** The merged permanent over `pile`: the same object, the top's characteristics, every component's abilities. */
const composeMerged = (permanent, pile) => {
  const top = pile[0], out = { ...permanent };
  for (const f of TOP_FIELDS) { if (top[f] !== undefined) out[f] = top[f]; else delete out[f]; }
  out.rulesText = pileText(pile);
  out.keywords = [...new Set(pile.flatMap(c => c.keywords || []))];
  // A token only when every component is one: a card in the pile reaches its
  // zone, the departure paths file the object and the sweep drops the tokens.
  if (pile.every(c => c.isToken)) out.isToken = true; else delete out.isToken;
  // 903.3d — a commander in the pile makes the merged permanent a commander.
  if (pile.some(c => c.isCommander)) out.isCommander = true; else delete out.isCommander;
  out.mergedCards = pile;
  return out;
};

/** A merged permanent over these components, `count` merges made (a scenario's capture). */
export const withPile = (permanent, pile, count = pile.length - 1) => ({ ...composeMerged(permanent, pile), mutateCount: Math.max(0, Number(count) || 0) });

/** `host` with `spell` merged on top or underneath (702.140c), mutated once more. */
export const mergeOnto = (host, spell, onTop) => {
  const pile = host.mergedCards?.length ? host.mergedCards : [componentOf(host)];
  const card = componentOf(spell);
  return { ...composeMerged(host, onTop ? [card, ...pile] : [...pile, card]), mutateCount: (Number(host.mutateCount) || 0) + 1 };
};

/** "the number of times this creature has mutated". */
export const mutateCountOf = card => Math.max(0, Number(card?.mutateCount) || 0);

// What the move put on the merged object in its new zone, carried by every
// card of it: the exile "until … leaves" link and its kin (Banishing Light
// returns them all), a permission to cast it, the turn it was put there.
const ZONE_LINKS = ['graveyardFromBattlefieldTurn', 'milledTurn', 'exiledBy', 'exiledWith', 'exiledWithName', 'linkedExile', 'exileReturnId',
  'livingDeathExile', 'castPermission', 'sacrificeArchive', 'castCostExile', 'faceDown'];

/**
 * The cards a merged object that left the battlefield becomes, in pile order
 * (725.3); a token is none. The card it began as keeps the object and its
 * own characteristics as they were when it merged — a copy, an animation or
 * a turned face then ends as the departure funnel ends it for any permanent
 * (events.js emitPermanentLeft); every other card is itself, with the links
 * the move put on the object.
 */
export const splitMerged = card => {
  const pile = card?.mergedCards;
  if (!Array.isArray(pile) || !pile.length) return [card];
  const links = pick(card, ZONE_LINKS);
  return pile.filter(c => !c.isToken).map(c => {
    if (c.instanceId !== card.instanceId) return { ...c, ...links };
    const own = { ...card };
    for (const f of CARD_FIELDS) { if (c[f] !== undefined) own[f] = c[f]; else delete own[f]; }
    delete own.mergedCards; delete own.mutateCount;
    return own;
  });
};
const splitNote = (card, parts, zone) => `[Mutate] "${card.name}" was ${card.mergedCards.length} cards: ${parts.length ? parts.map(p => `"${p.name}"`).join(', ') : 'no card'} ${parts.length === 1 ? 'is' : 'are'} put into the ${zone} separately${parts.length < card.mergedCards.length ? ' (a token ceases to exist)' : ''}.`;
/** The log line a split says, or null where the cards are hidden (a library, face down). */
export const mergedSplitNote = (card, parts, zone) => card?.mergedCards && !card.faceDown && !/library/i.test(zone) ? splitNote(card, parts, String(zone).toLowerCase()) : null;

const OFF_FIELD = ['Hand', 'Graveyard', 'Exile', 'Library'];
/**
 * 725.3 — a merged object in a hand, graveyard, exile or library is its
 * cards, each its own. `onlyId` narrows it to the object that just left
 * (the departure funnel, at once); without it, every zone (the state-based
 * sweep, for any path that filed the object some other way).
 */
export const settleMergedPiles = (state, onlyId = null) => {
  let next = state;
  for (const seat of seatsOf(state)) for (const zone of OFF_FIELD) {
    const key = zoneKey(seat, zone), cards = next?.[key];
    if (!Array.isArray(cards) || !cards.some(c => c?.mergedCards && (!onlyId || c.instanceId === onlyId))) continue;
    const notes = [];
    const split = cards.flatMap(c => {
      if (!c?.mergedCards || (onlyId && c.instanceId !== onlyId)) return [c];
      const parts = splitMerged(c), note = mergedSplitNote(c, parts, zone);
      if (note) notes.push(note);
      return parts;
    });
    next = { ...next, [key]: split, logHistory: [...(next.logHistory || []), ...notes] };
  }
  return next;
};

/** The ids of the cards a merged permanent is, its own first among them — what "return it" finds (none for a token). */
export const mergedCardIds = card => Array.isArray(card?.mergedCards) ? card.mergedCards.filter(c => !c.isToken).map(c => c.instanceId) : [card?.instanceId].filter(Boolean);

/** A copy of a mutating creature spell as the token it becomes as it merges (CR 707.10, 111.13). */
export const mutateTokenOf = copy => {
  const token = { ...copy, isToken: true };
  delete token.isCopy; delete token.mutating; delete token.mutateTargetId;
  return token;
};

/**
 * A stable key for each component's abilities (activation limits, exhaust):
 * the card a permanent began as numbers its abilities as before it merged,
 * every other card by its own id.
 */
export const componentAbilityKey = (permanent, component) => component?.instanceId && component.instanceId !== permanent?.instanceId ? `c.${component.instanceId}.` : '';

/** A non-Human creature on the battlefield (702.140a), face up. */
const mutableCreature = (card, statics) => !!card && !card.phasedOut && !card.faceDown &&
  /\bcreature\b/i.test(typeLineOf(card, statics)) && !creatureTypeNames(card, statics).includes('Human');

/**
 * The creatures `spell` may mutate onto for `caster`: non-Human creatures
 * with the same owner as the spell that it can target, on any battlefield.
 * `{ card, seat }` each.
 */
export const mutateHosts = (state, spell, caster, statics = computeStatics(state)) => {
  const owner = ownerOf(spell, caster);
  return seatsOf(state).flatMap(seat => (state?.[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => mutableCreature(c, statics) && ownerOf(c, seat) === owner && canTarget(spell, caster, c, seat, statics))
    .map(card => ({ card, seat })));
};

/** Mutate is offered while the caster has a creature to target. */
export const mutateAvailable = (card, state, caster) => !!mutateCostOf(card) && mutateHosts(state, card, caster).length > 0;

/** The target as the spell resolves, if it is still legal (702.140b): `{ card, seat }` or null. */
export const mutateHostNow = (state, spell, caster) => {
  const found = spell?.mutateTargetId ? findPermanent(state, spell.mutateTargetId) : null;
  return found && mutateHosts(state, spell, caster).some(h => h.card.instanceId === found.card.instanceId) ? found : null;
};

const printedPower = card => { const n = Number(card?.power); return Number.isFinite(n) ? n : 0; };
/**
 * An engine seat's host: its own creature with the greatest power, then
 * toughness, the longest on the battlefield first. `statsOf(card)` is the
 * caller's effective stats.
 */
export const bestMutateHost = (state, spell, caster, statsOf) => {
  const own = mutateHosts(state, spell, caster).filter(h => h.seat === caster).map(h => h.card);
  const score = c => { const s = statsOf(c) || {}; return [Number(s.power) || 0, Number(s.toughness) || 0, -(Number(c.enteredAt) || 0)]; };
  return [...own].sort((a, b) => { const x = score(a), y = score(b); return (y[0] - x[0]) || (y[1] - x[1]) || (y[2] - x[2]); })[0] || null;
};
/** An engine seat's order: on top when the card's printed power is greater than the creature's. */
export const mutateOnTop = (spell, host) => printedPower(spell) > printedPower(host);

/** The commander a merged permanent is (903.3d): its commander card, or itself. */
export const commanderCardOf = card => (Array.isArray(card?.mergedCards) && card.mergedCards.find(c => c.isCommander)) || card;

/** The cards under a merged permanent's top, for its tile. */
export const cardsUnder = card => Array.isArray(card?.mergedCards) ? card.mergedCards.slice(1) : [];
