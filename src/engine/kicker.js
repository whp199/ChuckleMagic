// EDHREC cluster 537 — kicker in all its forms (CR 702.33). A leaf module:
// the printed kicker costs, the stamps a cast takes for the ones it paid, and
// the texts a kick rewrites. The compiler (abilities.js), the cast paths and
// the battlefield entry (mutations.js) read them from here.
//
//   isKicked     the spell was kicked at least once (CR 702.33d);
//   kickedWith   the printed kicker costs it paid, by cost ("Kicker {A} and/or
//                {B}", CR 702.33c: "if it was kicked with its {A} kicker");
//   timesKicked  how many kicker payments it made ("for each time it was
//                kicked": multikicker's count, or the and/or kickers paid).
//
// The stamps are the cast's: a copy of the spell carries them (CR 707.10), a
// spell that resolves into a permanent hands them to that entry, and any
// other entry, or the card anywhere else, has none.

const SENTENCES = /(?<=\.)(?<!\bNo\.)\s+/;
const KICKED_INSTEAD = /^If this spell was kicked, (?:instead ((?!.*\btarget\b).+?)|(.+?) instead( of one)?)\.?$/i;
const upperFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
const targetPhrases = s => String(s || '').match(/\btargets?\b/gi)?.length || 0;

// The kicked sentence written out in full against the sentence it replaces,
// or null for a wording outside this closed list.
const kickedSentence = (printed, clause, ofOne) => {
  // "it deals 4 damage", "that creature gets -6/-6 until end of turn", "that
  // player discards three cards", "those creatures get +2/+1 …": the printed
  // sentence's subject, the kicked sentence's predicate.
  const restated = clause.match(/^(it|that creature|those creatures|that player) (deals|gets?|discards) (.+)$/i);
  if (restated) {
    const verb = restated[2].toLowerCase();
    const base = printed.match(new RegExp(`^(.+?) (${verb}) (.+)$`, 'i'));
    if (!base) return null;
    let rest = restated[3];
    if (verb === 'deals') {
      const tail = base[3].match(/^(?:\d+) damage( to .+)$/i);
      // "it deals 4 damage" — to what the printed sentence names.
      if (/^\d+ damage$/i.test(rest)) { if (!tail) return null; rest += tail[1]; }
      // "it deals 5 damage to that creature" — the printed sentence's target.
      const that = rest.match(/^(\d+ damage) to that (?:creature|permanent|player)$/i);
      if (that) { if (!tail || !/^ to target /i.test(tail[1])) return null; rest = `${that[1]}${tail[1]}`; }
    }
    return `${base[1]} ${base[2]} ${rest}`;
  }
  // "the creature you control deals twice that much damage" (Chocobo Kick):
  // the printed bite, doubled.
  if (/^the creature you control deals twice that much damage$/i.test(clause)) {
    const bite = printed.match(/^(Target creature you control deals damage equal to) (its power to .+)$/i);
    return bite ? `${bite[1]} twice ${bite[2]}` : null;
  }
  // "create four of those tokens" — the printed tokens, that many.
  const tokens = clause.match(/^create (\w+) of those tokens$/i);
  if (tokens) {
    const base = printed.match(/^Create (?:an?|\w+) (.+? tokens?)$/i);
    return base ? `Create ${tokens[1].toLowerCase()} ${base[1].replace(/\btoken$/i, 'tokens')}` : null;
  }
  // "search your library for two basic land cards instead of one".
  if (ofOne) {
    const more = clause.match(/^search your library for (two|three) (.+?) cards$/i);
    const base = printed.match(/^Search your library for an? (.+?) card, reveal it, put it into your hand, then shuffle$/i);
    return more && base && more[2].toLowerCase() === base[1].toLowerCase()
      ? `Search your library for ${more[1].toLowerCase()} ${base[1]} cards, reveal them, put them into your hand, then shuffle` : null;
  }
  // "destroy that artifact if …", "put that permanent on the bottom of its
  // owner's library": the printed sentence's one target, the kicked verb.
  const that = clause.match(/^(.+? )that (?:artifact|creature|permanent|spell)( .+)?$/i);
  if (that) {
    const aimed = printed.match(/^(?:Return|Destroy|Exile|Counter|Tap) (target .+?)(?: to its owner['’]s hand| if .+)?$/i);
    return aimed && targetPhrases(printed) === 1 ? `${upperFirst(that[1])}${aimed[1]}${that[2] || ''}` : null;
  }
  // "put two of those cards into your hand" — of the cards the line looked at.
  const kept = clause.match(/^put (two|three) of those cards into your hand$/i);
  if (kept) return /^Put one of those cards into your hand$/i.test(printed) ? `Put ${kept[1].toLowerCase()} of those cards into your hand` : null;
  // A whole instruction of its own: "draw three cards", "put two +1/+1
  // counters on each creature you control".
  return /\b(?:it|that|those|this way)\b/i.test(clause) ? null : upperFirst(clause);
};

/**
 * "<effect>. If this spell was kicked, <effect> instead." (CR 702.33d): the
 * line as an unkicked spell reads it and as a kicked one does, or null. A
 * kicked spell has the text its kicked sentence writes in place of the
 * sentence before it; the two aim at the same number of targets, so the
 * targets a cast announces serve either.
 */
export const kickedInsteadTexts = (line) => {
  const sentences = String(line || '').trim().split(SENTENCES);
  const at = sentences.findIndex(s => KICKED_INSTEAD.test(s));
  if (at < 1 || sentences.some((s, i) => i !== at && /\bkick(?:ed|er)\b/i.test(s))) return null;
  const printed = sentences[at - 1].replace(/\.$/, ''), [, search, other, ofOne] = sentences[at].match(KICKED_INSTEAD), clause = search || other;
  const kicked = kickedSentence(printed, clause, !!ofOne);
  if (!kicked || targetPhrases(kicked) !== targetPhrases(printed)) return null;
  const line2 = middle => [...sentences.slice(0, at - 1), `${middle}.`, ...sentences.slice(at + 1)].join(' ');
  return { base: line2(printed), kicked: line2(kicked) };
};

/** The printed mana kicker costs, in order: one, or two for "Kicker {A} and/or {B}" (CR 702.33c). */
export const kickerCostTexts = (card) => {
  const m = String(card?.rulesText || '').match(/(?:^|\n)Kicker ((?:\{[^}]+\})+)(?: and\/or ((?:\{[^}]+\})+))?/i);
  return m ? [m[1], m[2]].filter(Boolean) : [];
};

/**
 * The kicker costs a cast's `kicked` names — `true` is every printed kicker,
 * a list is those printed indexes — or null when it names none the card has.
 */
export const kickedWithFor = (card, kicked) => {
  const costs = kickerCostTexts(card);
  if (!kicked || !costs.length) return null;
  if (kicked === true) return costs;
  if (!Array.isArray(kicked) || !kicked.length || new Set(kicked).size !== kicked.length ||
      kicked.some(i => !Number.isInteger(i) || i < 0 || i >= costs.length)) return null;
  return [...kicked].sort((a, b) => a - b).map(i => costs[i]);
};

/** The stamps of a cast that paid those kicker costs; two printed kickers are recorded by cost and counted. */
export const kickedStamps = (card, kickedWith) => ({ isKicked: true,
  ...(kickerCostTexts(card).length > 1 ? { kickedWith: [...kickedWith], timesKicked: kickedWith.length } : {}) });

/** A card as an unkicked cast holds it: no kick, no kickers paid. */
export const withoutKick = (card) => {
  if (!card || (card.isKicked === undefined && card.kickedWith === undefined)) return card;
  const bare = { ...card };
  delete bare.isKicked; delete bare.kickedWith;
  if (kickerCostTexts(card).length > 1) delete bare.timesKicked;
  return bare;
};

/** How many times the spell was kicked (CR 702.33d): multikicker's payments, the and/or kickers paid, or the one kick. */
export const kickCountOf = (card) => Math.max(0, Number(card?.timesKicked) || 0) || (card?.isKicked ? 1 : 0);

const COUNT_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const ENTRY_KEYWORD = /^(?:flying|first strike|double strike|trample|haste|vigilance|reach|menace|deathtouch|lifelink|fear|intimidate)$/i;
const KICKED_ENTRY = /^If this (?:creature|permanent|artifact|enchantment) was kicked(?: with its ((?:\{[^}]+\})+) kicker)?, it enters with (.+?)\.?$/i;

/**
 * "If this creature was kicked[ with its {A} kicker], it enters with N
 * <type> counters on it[ and with <keyword>][ and with "<ability>"]" — a
 * replacement of how the permanent enters (CR 614.1c), read off one line:
 * the kicker it asks for (null for any kick), the counters, the keywords and
 * the quoted abilities it enters with, and `perEach` for a count the board
 * sizes ("for each nonbasic land your opponents control"). Null for a line
 * that is not one, or any part of whose list is not read.
 */
export const kickedEntryOf = (line) => {
  const m = String(line || '').replace(/\s*\([^)]*\)/g, '').trim().match(KICKED_ENTRY);
  if (!m) return null;
  const entry = { with: m[1] || null, counters: {}, keywords: [], quoted: [], perEach: null };
  for (const part of m[2].split(/ and with /i)) {
    const quote = part.match(/^"([^"]+)"$/);
    if (quote) { entry.quoted.push(quote[1]); continue; }
    if (ENTRY_KEYWORD.test(part)) { entry.keywords.push(part.toLowerCase()); continue; }
    const counted = part.match(/^(.+?) on it( for each nonbasic land your opponents control)?$/i);
    if (!counted) return null;
    for (const piece of counted[1].split(/ and /i)) {
      const c = piece.match(/^(an?|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:additional )?([a-z+/\d-]+) counters?$/i);
      const n = c && (COUNT_WORDS[c[1].toLowerCase()] ?? Number(c[1]));
      if (!c || !Number.isInteger(n) || n < 1) return null;
      entry.counters[c[2]] = (entry.counters[c[2]] || 0) + n;
    }
    if (counted[2]) entry.perEach = 'nonbasicLandOpponents';
  }
  return Object.keys(entry.counters).length || entry.keywords.length || entry.quoted.length ? entry : null;
};

/** Every such line a card prints, in order. */
export const kickedEntriesOf = (card) => String(card?.rulesText || '').split('\n').map(kickedEntryOf).filter(Boolean);

/** Whether this entry's kick was paid by the cast that is entering. */
export const kickedEntryApplies = (card, entry) => !!card?.isKicked && (!entry.with || (card.kickedWith || []).includes(entry.with));
