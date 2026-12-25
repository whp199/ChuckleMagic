// EDHREC cluster 59 — hand-to-battlefield puts (Sneak Attack, Elvish Piper,
// Quicksilver Amulet, Through the Breach).
//
// "You may put a creature card from your hand onto the battlefield." Which
// card is the controller's decision (CR 603.3c "may"): the human is asked
// through the hand pick, the practice seat answers by the policy below. The
// riders Sneak Attack prints — "That creature gains haste. Sacrifice the
// creature at the beginning of the next end step." — ride the put onto the
// ENTRY path (mutations.js enterBattlefield's `putRiders` override), which
// stamps `putHaste` (read by hasKeyword, the dash stamp's twin) and a
// delayed-departure record keyed by `putId`, so the departure names THIS
// object and a creature that left and came back is not the one it means
// (CR 400.7). Elvish Piper's put carries neither rider.
import { getStats } from '../services/rules';
import { zoneKey } from './seats';

const PERMANENT_TYPES = ['artifact', 'creature', 'enchantment', 'planeswalker', 'land', 'battle'];

const COLOR_LETTERS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const TYPE_WORDS = new Set([...PERMANENT_TYPES, 'permanent', 'legendary', 'basic', 'snow', 'instant', 'sorcery', 'kindred']);

/**
 * Does a card carry one of a put's printed types? "permanent" is any
 * permanent type.
 *
 * EDHREC cluster 543 — a type of several words needs every one of them: "a
 * Vampire creature card" is a creature that is a Vampire (Sorin, Imperious
 * Bloodlord), "a Goblin permanent card" a permanent that is a Goblin (Goblin
 * Lackey), "a green creature card" a creature that is green. A subtype word
 * is read off the type line, and a changeling has every creature type.
 */
export const putTypeMatches = (card, types) => {
  const line = String(card?.typeLine || '').toLowerCase();
  const changeling = (card?.keywords || []).some(k => String(k).toLowerCase() === 'changeling') && /\b(?:creature|kindred)\b/.test(line);
  const colors = new Set(card?.colors || []);
  const word = w => w === 'permanent' ? PERMANENT_TYPES.some(p => line.includes(p))
    // An artifact, a legendary permanent or a Saga (CR 700.6, Thran Temporal Gateway); "a multicolored creature card" (Dragon Arch).
    : w === 'historic' ? /\b(?:artifact|legendary|saga)\b/.test(line)
    : w === 'multicolored' ? colors.size > 1 : w === 'monocolored' ? colors.size === 1 : w === 'colorless' ? colors.size === 0
    : COLOR_LETTERS[w] ? (card?.colors || []).includes(COLOR_LETTERS[w])
    : line.includes(w) || (changeling && !TYPE_WORDS.has(w));
  // "A blue or red creature card" (Mindwrack Liege): a creature card either way.
  const list = (types || []).map(t => String(t).toLowerCase()), noun = /^\S+ (creature|permanent)$/.exec(list.at(-1) || '')?.[1];
  return list.map(t => (noun && COLOR_LETTERS[t] ? `${t} ${noun}` : t)).some(t => t.split(' ').filter(Boolean).every(word));
};

/**
 * The hand cards a put shape may choose from: any of the printed types, and
 * — EDHREC cluster 119, Anticausal Vestige — at most the mana value the
 * shape caps it at ("less than or equal to the number of lands you control").
 */
export const putCandidates = (state, controller, shape) => {
  const lands = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || '')).length;
  // EDHREC cluster 150 — a cap the rung read off the event (Kodama: the
  // entering permanent's mana value), carried as a number.
  const cap = shape?.mvMax === 'landsYouControl' ? lands : Number.isFinite(shape?.mvCap) ? shape.mvCap : Infinity;
  return (state[zoneKey(controller, 'Hand')] || [])
    .filter(c => putTypeMatches(c, shape?.types) && (Number(c.cmc) || 0) <= cap);
};

/** The riders a put shape stamps on the entering card, or null when it prints none. */
export const putRidersOf = (shape, sourceName, sourceId = null) => (shape?.haste || shape?.departure || shape?.attacking || shape?.artifactCounters || (shape?.putBy && sourceId))
  ? { ...(shape.haste ? { haste: true } : {}), ...(shape.departure ? { departure: shape.departure } : {}),
    // EDHREC cluster 391 — Oviya's two +1/+1 counters on an artifact it puts.
    ...(shape.artifactCounters ? { artifactCounters: shape.artifactCounters } : {}),
    // EDHREC cluster 350 — tapped and attacking (Ilharg); the rung names whom.
    ...(shape.attacking ? { attacking: true } : {}),
    // EDHREC cluster 150 — "put onto the battlefield with this ability"
    // (Kodama of the East Tree): the entry remembers which source put it.
    ...(shape.putBy && sourceId ? { putBy: { sourceId } } : {}), sourceName }
  : null;

/**
 * The practice seat's pick: the costliest card, then the hardest hitter — a
 * put cheats mana, so the card that costs most is the one worth cheating.
 */
export const aiPutPick = (cards) => [...(cards || [])].sort((a, b) =>
  ((b.cmc || 0) - (a.cmc || 0)) || (getStats(b).power - getStats(a).power))[0] || null;

/**
 * EDHREC cluster 150 — a put the walk (engine/handPutWalk.js) serves: SEVERAL
 * cards ("any number of", "up to N") or a putter other than the controller
 * ("each opponent may put", "each other player may put"), as the LAST atom,
 * after atoms that emit on their own (Ugin's −10 gains and draws first).
 * `{ pre, put }` or null.
 */
export const handPutWalkShape = (ability) => {
  const effects = ability?.effects || [];
  const put = effects[effects.length - 1];
  if (put?.kind !== 'putFromHand') return null;
  if (put.count === undefined && (!put.putter || put.putter === 'you')) return null;
  const pre = effects.slice(0, -1);
  const plain = e => (e.kind === 'life' && Number.isFinite(e.amount) && e.amount > 0 && (!e.who || e.who === 'you')) ||
    (e.kind === 'draw' && Number.isInteger(e.amount) && e.amount > 0 && (!e.who || e.who === 'you') && !e.variable);
  return pre.every(plain) ? { pre, put } : null;
};

/** The practice seat's picks: the costliest first, as many as the put allows. */
export const aiPutPicks = (cards, max) => [...(cards || [])].sort((a, b) =>
  ((b.cmc || 0) - (a.cmc || 0)) || (getStats(b).power - getStats(a).power)).slice(0, Math.max(0, max));
