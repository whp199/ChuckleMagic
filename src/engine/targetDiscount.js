// EDHREC cluster 550 — "This spell costs {N} less to cast if it targets
// <a kind of object>." (Price of Fame, Savage Stomp, Titanic Brawl, Luminous
// Rebuke, Mystical Dispute). A cost reduction read off the targets the caster
// announced (CR 601.2c), before the total cost is locked in (CR 601.2f): the
// discount is there when ANY of the spell's targets is of that kind. The kind
// is read whole — a permanent with these qualities, a spell on the stack —
// and a kind this cannot read refuses the line.
import { normalizeCounters, hasKeywordWithStatics } from '../services/rules';
import { effectiveTypeLine } from './replacements';
import { cardColors } from './colors';
import { creatureTypeNames } from './creatureTypeEffects';
import { spellManaValue } from './delayedMana';
import { zoneKey, asSeat, seatsOf } from './seats';
import { canTarget } from './targeting';

const COLORS = ['white', 'blue', 'black', 'red', 'green'];
const ADJECTIVES = ['tapped', 'attacking', 'blocking', 'legendary', 'nontoken', ...COLORS];
const KEYWORDS = ['flying'];

// "a tapped creature", "an attacking nontoken creature", "a blue permanent you
// don't control", "a Dinosaur you control", "a Mount or Vehicle you control",
// "a creature you control with a +1/+1 counter on it", "a creature token",
// "a permanent with mana value 1", "a blue spell", "a creature spell", "an
// attacking or tapped creature".
const readKind = (phrase) => {
  let t = String(phrase || '').trim().replace(/\.$/, '');
  const article = t.match(/^an? (.+)$/i);
  if (!article) return null;
  t = article[1];
  const kind = { adjectives: [], either: null, noun: null, subtypes: null, control: null, keyword: null, plusCounter: false, mv: null };
  const either = t.match(/^(attacking|tapped|blocking) or (attacking|tapped|blocking) (.+)$/i);
  if (either) { kind.either = [either[1].toLowerCase(), either[2].toLowerCase()]; t = either[3]; }
  for (;;) {
    const word = t.split(' ')[0];
    if (!ADJECTIVES.includes(word)) break;
    kind.adjectives.push(word);
    t = t.slice(word.length + 1);
  }
  const suffix = t.match(/^(.+?)((?: you control| you don['’]t control)?)((?: with (?:flying|a \+1\/\+1 counter on it|mana value \d+(?: or less)?))?)$/i);
  if (!suffix) return null;
  const [, noun, control, quality] = suffix;
  if (control) kind.control = /don/i.test(control) ? 'opponent' : 'you';
  if (quality) {
    const q = quality.trim().replace(/^with /i, '');
    if (KEYWORDS.includes(q.toLowerCase())) kind.keyword = q.toLowerCase();
    else if (/^a \+1\/\+1 counter on it$/i.test(q)) kind.plusCounter = true;
    else { const mv = q.match(/^mana value (\d+)( or less)?$/i); kind.mv = { n: Number(mv[1]), orLess: !!mv[2] }; }
  }
  const lower = noun.toLowerCase();
  if (['creature', 'permanent', 'creature token'].includes(lower)) kind.noun = lower;
  else if (['spell', 'creature spell'].includes(lower)) kind.noun = lower;
  // EDHREC cluster 550 (review) — "a creature card …" (Revoke Demise) is
  // refused: a spell that returns a card from a graveyard picks it as it
  // resolves here, so no target is announced to earn the discount.
  else if (lower === 'creature card') return null;
  else if (/^[A-Z][a-z]+(?: or [A-Z][a-z]+)?$/.test(noun)) { kind.noun = 'subtype'; kind.subtypes = noun.split(' or '); }
  else return null;
  const onStack = kind.noun.endsWith('spell');
  // What a spell cannot be.
  if (onStack && (kind.either || kind.control || kind.keyword || kind.plusCounter ||
    kind.adjectives.some(a => !COLORS.includes(a)))) return null;
  if (kind.mv && kind.mv.orLess) return null;
  if (kind.mv && onStack) return null;
  return kind;
};

/** The discount a line states, `{ amount, kind }`, or null for any other line (or a kind not read). */
export const targetDiscountOf = (line) => {
  const m = String(line || '').replace(/\([^)]*\)/g, '').trim().match(/^this spell costs \{(\d+)\} less to cast if it targets (.+?)\.?$/i);
  if (!m) return null;
  const kind = readKind(m[2]);
  return kind ? { amount: Number(m[1]), kind } : null;
};

const isA = (typeLine, word) => new RegExp(`\\b${word}\\b`, 'i').test(typeLine);

// The permanent, spell or card an id names, with where it is and who controls it.
const objectOf = (state, id) => {
  for (const seat of seatsOf(state)) {
    const card = (state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === id && !c.phasedOut);
    if (card) return { card, zone: 'battlefield', controller: seat };
  }
  const item = (state?.stack || []).find(i => i.instanceId === id || i.card?.instanceId === id);
  if (item && !item.card?.isAbility && !item.card?.isTrigger) return { card: item.card, zone: 'stack', controller: item.controller };
  return null;
};

const fits = (kind, object, side, map) => {
  if (!object) return false;
  const { card, zone, controller } = object;
  const typeLine = effectiveTypeLine(card, map);
  if (kind.noun.endsWith('spell')) { if (zone !== 'stack' || (kind.noun === 'creature spell' && !isA(typeLine, 'creature'))) return false; }
  else {
    if (zone !== 'battlefield') return false;
    if (kind.noun === 'creature' && !isA(typeLine, 'creature')) return false;
    if (kind.noun === 'creature token' && !(isA(typeLine, 'creature') && card.isToken)) return false;
    if (kind.noun === 'subtype' && !kind.subtypes.some(sub => isA(typeLine, sub) || creatureTypeNames(card, map).includes(sub))) return false;
  }
  const seat = asSeat(side, 'ai');
  if (kind.control === 'you' && controller !== seat) return false;
  if (kind.control === 'opponent' && controller === seat) return false;
  const has = word => word === 'tapped' ? !!card.tapped : word === 'attacking' ? !!card.attacking : word === 'blocking' ? !!card.blocking
    : word === 'legendary' ? isA(typeLine, 'legendary') : word === 'nontoken' ? !card.isToken : cardColors(card).has(word);
  if (!kind.adjectives.every(has)) return false;
  if (kind.either && !kind.either.some(has)) return false;
  if (kind.keyword && !hasKeywordWithStatics(card, kind.keyword, map)) return false;
  if (kind.plusCounter && !((normalizeCounters(card)['+1/+1'] || 0) > 0)) return false;
  if (kind.mv) { const mv = spellManaValue({ ...card, xValue: 0 }); if (kind.mv.orLess ? mv > kind.mv.n : mv !== kind.mv.n) return false; }
  return true;
};

// EDHREC cluster 550 (review) — with no target chosen yet, only what this
// spell, cast by this player, could be aimed at: a permanent it may target
// (not one with shroud, or an opponent's with hexproof), and another
// player's spell — a counter is not aimed at its caster's own.
const aimablePool = (spell, state, side, map) => {
  const seat = asSeat(side, 'ai');
  return [
    ...seatsOf(state).flatMap(owner => (state[zoneKey(owner, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && canTarget(spell, seat, c, owner, map, 'spell')).map(c => c.instanceId)),
    ...(state.stack || []).filter(i => i.controller !== seat).map(i => i.instanceId)
  ];
};

/**
 * The generic mana a target-keyed discount takes off `spell` for `side`.
 * `ids` are the announced targets; with none known yet (null) — an
 * affordability check before targets are chosen — the discount is taken
 * when something the spell could be aimed at is of that kind, and the cast
 * itself is then priced from the targets it names.
 */
export const targetDiscountFor = (spell, state, side, ids, map) => {
  if (!state) return 0;
  for (const line of String(spell?.rulesText || '').split('\n')) {
    const discount = targetDiscountOf(line);
    if (!discount) continue;
    const pool = ids ? [...ids] : aimablePool(spell, state, side, map);
    return pool.some(id => id !== spell.instanceId && fits(discount.kind, objectOf(state, id), side, map)) ? discount.amount : 0;
  }
  return 0;
};
