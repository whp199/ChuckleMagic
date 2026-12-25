// What a card says about the creature card it returns from a graveyard, beyond
// the return itself: which card may be chosen ("target nonlegendary creature
// card", "target Angel or Human creature card"), how it enters ("tapped",
// "with a -1/-1 counter on it", "under its owner's control") and the sentences
// about it that follow ("It gains haste.", "You gain life equal to that
// creature's toughness."). One reading for the spell, the trigger and the
// ability; a word it does not know leaves the whole text unread.
import { effectiveStats } from './statics';
import { findPermanent } from './seats';
import { spellManaValue } from './delayedMana';
import { effectiveTypeLine } from './replacements';

const COLORS = ['white', 'blue', 'black', 'red', 'green'];
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const OUTLAWS = ['Assassin', 'Mercenary', 'Pirate', 'Rogue', 'Warlock'];
const FOREVER = /^(?:It|That creature) gains ((?:indestructible|flying|trample|lifelink|menace|deathtouch|vigilance|first strike|double strike|hexproof|reach)(?:(?:,| and|, and) (?:indestructible|flying|trample|lifelink|menace|deathtouch|vigilance|first strike|double strike|hexproof|reach|haste))*)$/i;

// The words before "creature card".
const nounWords = (words, isCreatureType) => {
  const out = {};
  for (const word of words.trim().split(/,? or |, | /).filter(Boolean)) {
    const lower = word.toLowerCase(), non = /^non-?(.+)$/i.exec(word);
    if (lower === 'legendary') out.legendary = true;
    else if (lower === 'nonlegendary') out.legendary = false;
    else if (non && isCreatureType(non[1])) out.exceptSubtype = non[1];
    else if (COLORS.includes(lower)) out.colors = [...(out.colors || []), lower];
    else if (lower === 'artifact' || lower === 'enchantment') out.alsoType = lower;
    else if (lower === 'outlaw') out.subtypes = OUTLAWS;
    else if (isCreatureType(word)) out.subtypes = [...(out.subtypes || []), word];
    else return null;
  }
  return out;
};

// The words after "the battlefield".
const entryWords = (words) => {
  const out = {};
  let rest = words;
  for (let m; rest; rest = rest.slice(m[0].length)) {
    if ((m = /^ tapped(?! and attacking)/i.exec(rest))) out.tapped = true;
    else if ((m = /^ under your control/i.exec(rest))) out.yours = true;
    else if ((m = /^ under its owner['’]s control/i.exec(rest))) out.ownersControl = true;
    else if ((m = /^ with (an?|one|two|three|four|five) (?:additional )?([\w+/-]+) counters? on it/i.exec(rest)))
      out.entryCounters = { ...out.entryCounters, [m[2].toLowerCase()]: COUNT[m[1].toLowerCase()] };
    else return null;
  }
  return out;
};

// One sentence about the returned creature, or one that aims at nothing.
const riderOf = (sentence, { parse, isCreatureType }) => {
  let m;
  if (/^(?:It|That creature) gains haste$/i.test(sentence)) return { putRiders: { haste: true } };
  if ((m = /^(Exile|Sacrifice) (?:it|that creature) at the beginning of the next end step$|^At the beginning of the next end step, (exile|sacrifice) (?:it|that creature)$/i.exec(sentence)))
    return { putRiders: { departure: (m[1] || m[2]).toLowerCase() } };
  if (/^If (?:it|that creature) would leave the battlefield, exile it instead of putting it anywhere else$/i.test(sentence)) return { leavesToExile: true };
  if (/^(?:It|That creature) gains "If this creature would leave the battlefield, exile it instead of putting it anywhere else\.?"$/i.test(sentence)) return { leavesToExile: true };
  if (/^(?:It|That creature) gains [\w, ]+ until your next turn$/i.test(sentence)) { const atoms = parse(`${sentence}.`);
    return atoms.length === 1 && atoms[0].kind === 'grantItUntilNextTurn' ? { after: atoms } : null; }
  if ((m = FOREVER.exec(sentence))) return { keywords: m[1].toLowerCase().split(/, and |, | and /) };
  if ((m = /^You (gain|lose) life equal to (?:its|that card['’]s|that creature['’]s) (mana value|power|toughness)$/i.exec(sentence)))
    return { after: [{ kind: 'returnedLife', sign: m[1].toLowerCase() === 'gain' ? 1 : -1, stat: m[2].toLowerCase(), raw: sentence }] };
  if ((m = /^If (?:it|that creature|that card)(?:['’]s| is) an? (?:([A-Z][a-z]+)|(legendary)(?: creature)?), (.+)$/.exec(sentence)) && (m[2] || isCreatureType(m[1]))) {
    const then = riderOf(m[3].replace(/^[a-z]/, c => c.toUpperCase()), { parse, isCreatureType });
    return then?.after ? { after: [{ kind: 'returnedIf', word: m[1] || m[2], then: then.after, raw: sentence }] } : null;
  }
  // "It", "that creature" is the creature this instruction is about: the same
  // words a creature would use of itself.
  if (/\btarget\b|"/i.test(sentence)) return null;
  const own = sentence.replace(/^(?:It|That creature) (?=(?:gains|gets|explores|fights|deals)\b)/i, 'This creature ')
    .replace(/\b(on|suspect|untap|transform) (?:it|that creature)\b/gi, '$1 this creature');
  const atoms = parse(`${own}.`);
  const plain = e => ['life', 'draw', 'token', 'counter', 'explore', 'suspect', 'takeInitiative', 'grantKeywordsSelf', 'selfPumpGrant', 'untapSelf', 'proliferate', 'ringTempts', 'amass', 'discard'].includes(e.kind) &&
    !e.optional && (e.kind !== 'counter' || /^this creature$/i.test(e.target || ''));
  return atoms.length && atoms.every(plain) ? { after: atoms } : null;
};

/**
 * "Return target creature card from your graveyard to the battlefield …" with
 * every word around it, as one `graveyardReturn` atom — or null when a word is
 * not known here, or when there is none beyond the plain return.
 */
export const parseCreatureReturn = (text, helpers) => {
  const [first, ...rest] = String(text || '').trim().replace(/\.$/, '').split(/\.\s+/);
  const m = /^(you may )?(?:return|put) (another |up to one )?target ((?:[\w-]+,? (?:or )?){0,4}?)creature card (?:with mana value (\d+) or less )?from (your|a) graveyard (?:to|onto) the battlefield(.*)$/i.exec(first || '');
  if (!m) return null;
  const noun = nounWords(m[3], helpers.isCreatureType), entry = entryWords(m[6]);
  if (!noun || !entry) return null;
  if (m[5].toLowerCase() === 'a' && !entry.yours && !entry.ownersControl) return null;
  // "Return target creature card … Proliferate.": two plain instructions, read
  // one by one elsewhere.
  if (!Object.keys(noun).length && !Object.keys(entry).some(k => k !== 'yours') && !rest.some(s => /\b(?:it|its|that (?:creature|card)(?:['’]s)?)\b/i.test(s))) return null;
  const out = { kind: 'graveyardReturn', filter: 'creature', destination: 'battlefield', optional: !!m[1], ...noun,
    ...(m[5].toLowerCase() === 'a' ? { anyGraveyard: true } : {}), ...(entry.ownersControl ? { ownersControl: true } : {}),
    ...(entry.tapped ? { tapped: true } : {}), ...(entry.entryCounters ? { entryCounters: entry.entryCounters } : {}),
    ...(m[4] ? { maxManaValue: Number(m[4]) } : {}), ...(/another/i.test(m[2] || '') ? { another: true } : {}), ...(/up to one/i.test(m[2] || '') ? { targetMin: 0 } : {}) };
  for (const sentence of rest) {
    const rider = riderOf(sentence, helpers);
    if (!rider) return null;
    if (rider.putRiders) out.putRiders = { ...out.putRiders, ...rider.putRiders };
    if (rider.leavesToExile) out.leavesToExile = true;
    if (rider.keywords) out.keywords = [...(out.keywords || []), ...rider.keywords];
    if (rider.after) out.after = [...(out.after || []), ...rider.after];
  }
  return { ...out, raw: String(text) };
};

// EDHREC cluster 538 — a changeling card is every creature type in every zone (CR 702.73a).
const changeling = card => /\b(?:creature|kindred)\b/i.test(card?.typeLine || '') &&
  (/(?:^|\n)changeling\b/i.test(card?.rulesText || '') || (card?.keywords || []).some(k => /^changeling$/i.test(k)));
/** Is a card, in whatever zone, of a creature type? */
export const isOfCreatureType = (card, word) => changeling(card) ||
  new RegExp(`\\b${word}\\b`, 'i').test(String(card?.typeLine || '').split(/\s+[—-]\s+/)[1] || '');
const isA = (card, word) => (/^legendary$/i.test(word) ? /\blegendary\b/i.test(card.typeLine || '') : isOfCreatureType(card, word));

/** Does a graveyard card answer the words before "creature card"? */
export const nounAllows = (shape, card, colorsOf) => {
  const line = String(card?.typeLine || '');
  return (shape.legendary === undefined || /\blegendary\b/i.test(line) === shape.legendary) &&
    (!shape.alsoType || new RegExp(`\\b${shape.alsoType}\\b`, 'i').test(line)) &&
    (!shape.colors || shape.colors.some(c => colorsOf(card).has(c)));
};

/** The fields of the move that brings it back. */
export const entryOverrides = (shape, sourceName) => ({
  ...(shape.entryCounters ? { entryCounters: shape.entryCounters } : {}),
  ...(shape.putRiders ? { putRiders: { ...shape.putRiders, sourceName } } : {}),
  ...(shape.leavesToExile ? { leavesToExile: { sourceName } } : {})
});

// What only a creature on the battlefield can do or be given.
const OF_THE_CREATURE = new Set(['counter', 'explore', 'suspect', 'grantKeywordsSelf', 'selfPumpGrant', 'untapSelf', 'grantItUntilNextTurn']);
/**
 * The sentences after the return, once the creature is on the battlefield: each
 * is read with that creature as "this creature", in the order printed. When it
 * could not enter or is gone again, `card` is what is known of it: the rest is
 * still done (CR 101.3, 608.2h: Reanimate costs its life all the same).
 */
export const applyAfterReturn = (state, shape, cardId, controller, sourceCard, { toMutations, applyMutations, ctx, card = null }) => {
  const live = findPermanent(state, cardId);
  if (!live && !card) return state;
  const known = live?.card || { ...card, counters: {}, tempPower: 0, tempToughness: 0 };
  let next = state;
  if (live && shape.keywords?.length) next = { ...next, [`${live.seat}Battlefield`]: next[`${live.seat}Battlefield`].map(c =>
    c.instanceId === cardId ? { ...c, permanentKeywords: [...new Set([...(c.permanentKeywords || []), ...shape.keywords])] } : c) };
  const run = (s, atom) => {
    const at = findPermanent(s, cardId), it = at?.card || known;
    if (!at && !live && OF_THE_CREATURE.has(atom.kind)) return s;
    if (atom.kind === 'returnedIf') return isA({ ...it, typeLine: effectiveTypeLine(it) }, atom.word) ? atom.then.reduce(run, s) : s;
    if (atom.kind === 'returnedLife') {
      const n = atom.stat === 'mana value' ? spellManaValue({ ...it, xValue: 0 }) : effectiveStats(s, it)[atom.stat];
      return n > 0 ? applyMutations(s, [{ type: 'CHANGE_LIFE', target: controller, amount: atom.sign * n, sourceName: sourceCard?.name }], controller, ctx) : s;
    }
    return applyMutations(s, toMutations({ effects: [atom] }, { controller, sourceCard: it, targetId: cardId, state: s }), controller, ctx);
  };
  return (shape.after || []).reduce(run, next);
};
