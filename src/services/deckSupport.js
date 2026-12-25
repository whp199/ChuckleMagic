// 0.101.0 — how much of a deck the rules engine plays, said before the match.
//
// THE PROBLEM THIS SOLVES. A card the engine does not play is the AI judge's
// to rule on, and in Practice Mode there is no judge: it does nothing on its
// own. Brew Night has said so since 0.96.0, card by card, but a deck pasted,
// saved or preset went straight from the home screen into a match with no
// word about it. This reads the same index (services/engineSupport.js, and
// its limits: a level is the result of a check, not proof that every
// interaction works) over a whole deck.
//
// FOUR ANSWERS, NEVER THREE. A card is played by the engine, or listed with
// a gap (`gaps`), or was never measured (`unmeasured`: too new for the list,
// or not legal in Commander) — or it could not be looked up (`unchecked`).
// The last is this file's own. The index names only the cards with a gap, so
// for a card it does not name the answer depends on the printing: its
// legality, its date, whether it is a reprint. A card the match cache stored
// before 0.101.0 has none of that, and a name nobody has looked up yet has
// nothing at all. Calling those supported would be a guess, so they are
// counted apart until the facts are in.
//
// PURE: the caller brings the index and the card records.

import { supportOf, SUPPORT_LABELS } from './engineSupport';
import { hasPrinting } from './scryfall';

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const isAre = (n) => (n === 1 ? 'is' : 'are');
const sum = (entries) => entries.reduce((n, entry) => n + entry.count, 0);
const byName = (a, b) => a.name.localeCompare(b.name);

/** Who rules on what the engine does not play: 'ai', or nobody — in 'practice' mode, or with no AI set up ('none'). */
export const judgeMode = (config) => (!config?.provider ? 'none' : config.provider === 'practice' ? 'practice' : 'ai');

// Worst first: a card the engine plays nothing of, then the smallest share.
const share = (entry) => (entry.level === 'none' ? -1 : entry.total ? entry.served / entry.total : 0);

/**
 * A deck against the index:
 *
 *   { total, gaps: [{ name, count, level, served?, total?, fault?, leader }],
 *     unmeasured: [{ name, count, leader }], unchecked: [{ … }],
 *     gapCount, unmeasuredCount, uncheckedCount }
 *
 * `cards` is the deck, a card a copy (`{ name }` is enough: a list nobody has
 * looked up yet is its names); the counts are copies, so they add up to
 * `total`. `leaders` names the commanders, who head the list. `recordOf`
 * reads a card's stored record by name, or null.
 */
export const summarizeDeckSupport = ({ cards, leaders = [], index, recordOf = () => null }) => {
  const entries = new Map();
  (cards || []).forEach(({ name }) => {
    const key = String(name || '').trim().toLowerCase();
    if (!key) return;
    if (entries.has(key)) entries.get(key).count += 1;
    else entries.set(key, { name, count: 1 });
  });
  const gaps = [];
  const unmeasured = [];
  const unchecked = [];
  let total = 0;
  for (const { name: asked, count } of entries.values()) {
    total += count;
    const record = recordOf(asked);
    const name = record?.name || asked;
    const support = supportOf({ ...(hasPrinting(record) ? record : {}), name }, index);
    // A list names a two-faced card by its front, the picker by both.
    const leader = leaders.some(wanted => same(wanted, name) || same(wanted, asked) || same(wanted, name.split(' // ')[0]));
    if (support.level === 'full') continue;
    const entry = { name, count, leader };
    if (support.level !== 'unknown') gaps.push({ ...entry, ...support });
    else (hasPrinting(record) ? unmeasured : unchecked).push(entry);
  }
  const leadersFirst = (a, b) => Number(b.leader) - Number(a.leader);
  gaps.sort((a, b) => leadersFirst(a, b) || share(a) - share(b) || byName(a, b));
  unmeasured.sort((a, b) => leadersFirst(a, b) || byName(a, b));
  unchecked.sort((a, b) => leadersFirst(a, b) || byName(a, b));
  return { total, gaps, unmeasured, unchecked, gapCount: sum(gaps), unmeasuredCount: sum(unmeasured), uncheckedCount: sum(unchecked) };
};

/**
 * The one line a deck slot shows. `final` is false while the deck, or a card
 * of it, is still being looked up: gaps already known are said ("so far"),
 * and nothing is claimed about the rest. '' when there is nothing to say.
 */
export const supportHeadline = (summary, { final = true } = {}) => {
  if (!summary?.total) return '';
  const { total, gaps, gapCount, unmeasuredCount, uncheckedCount } = summary;
  if (gapCount) {
    const leading = gaps.filter(gap => gap.leader).length;
    const who = leading > 1 ? ', including both commanders' : leading ? ', including the commander' : '';
    // The cards nobody can answer for are not in the count, so they are said beside it.
    const rest = !final ? ' so far' : uncheckedCount ? `; ${uncheckedCount} could not be checked` : unmeasuredCount ? `; ${unmeasuredCount} not measured` : '';
    return `${gapCount} of ${total} cards ${isAre(gapCount)} not fully supported${who}${rest}`;
  }
  if (!final) return '';
  // "Could not be checked" is about the connection, "not measured" about the cards.
  if (uncheckedCount) return `${uncheckedCount} of ${total} cards could not be checked`;
  if (unmeasuredCount) return `${unmeasuredCount} of ${total} cards ${isAre(unmeasuredCount)} not measured`;
  return total === 1 ? 'The rules engine plays this card itself.' : `The rules engine plays all ${total} cards itself.`;
};

/** What a gap means in this setup, in one sentence, and one more for cards with a known fault: those are played all the same. */
const unplayedMeaning = (judge) => {
  if (judge === 'ai') return 'The AI judge will rule on what the engine does not play.';
  const nothing = 'what the engine does not play does nothing on its own.';
  return judge === 'practice' ? `In Practice Mode, ${nothing}` : `No AI is connected, so ${nothing}`;
};
export const supportMeaning = (judge, gaps = []) => {
  const played = 'Cards with a known fault are played, but not quite as printed.', faults = gaps.filter(gap => gap.fault).length;
  if (!faults) return unplayedMeaning(judge);
  return faults === gaps.length ? played : `${unplayedMeaning(judge)} ${played}`;
};

/** A listed card's level in words: "Needs the AI judge", "Engine runs 2 of 3 parts", or what it is known to do wrongly. */
export const gapLabel = (gap) => (gap.fault ? `Known fault: ${gap.fault}` : gap.level === 'partial' && Number.isInteger(gap.total)
  ? `Engine runs ${gap.served} of ${gap.total} parts`
  : SUPPORT_LABELS[gap.level]);

/** A card with its copies: "Island", "20 × Relentless Rats". */
export const cardWithCount = ({ name, count }) => (count > 1 ? `${count} × ${name}` : name);

// With no connection a whole deck can be in one group: a dozen names, then a number.
const NAMED = 12;

/** A group of cards as one run of text: "A, B, 3 × C" — or its first dozen "and 40 more". */
export const cardRun = (entries) => {
  const names = entries.slice(0, NAMED).map(cardWithCount).join(', ');
  return entries.length > NAMED ? `${names} and ${entries.length - NAMED} more` : names;
};
