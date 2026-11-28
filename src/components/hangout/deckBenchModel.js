// src/components/hangout/deckBenchModel.js — what the deck bench says about
// the deck, worked out as plain values (0.96.0).
//
// THE PROBLEM THIS SOLVES. The bench is the one corner of Brew Night that is
// nearly all numbers and sentences: a count, a price against a budget, how
// fresh the deck is, four lights, a curve, the rows still short, a hundred
// lines of cards — and the finish dialog says most of them again. Written
// into the components they are a dozen little formatters inside JSX, each
// free to round a dollar its own way, and none of them testable without a
// browser. So every word and every bar the bench draws is worked out HERE,
// from the readings `brew` already carries (deckRules.js did the arithmetic;
// nothing below counts a card a second time), and the components only draw.
//
// Three rules the sentences keep:
//
//   * A PRICE IS "ABOUT". Scryfall's prices are a day old and approximate,
//     so a total is never written as if it were a till receipt — and a card
//     with no price is named beside the total, never counted as nothing.
//   * UNKNOWN STAYS UNKNOWN. A light is 'ok', 'bad' or 'unverified' exactly
//     as the service said; an engine mark is drawn only once the index has
//     loaded, because before that every card reads "not measured" and a
//     bench full of question marks would be a lie about the app, not the deck.
//   * NOTHING BY COLOUR ALONE. Every state here comes back as a word (and
//     the component adds an icon); the tones are an accent on top.
//   * RULE 0 IS NOT A FAULT (0.97.0). A card in by the table's leave is
//     neither blocking nor unknown: the legality light has a state of its
//     own for it ('rule0'), its sentences go in a bucket of their own, and
//     its row says what the table agreed to — never "illegal" as if the
//     player had made a mistake. With Rule 0 off the same card is what the
//     light is red about, and the way out names Rule 0 as one of the two.
//
// Plain .js: helpers cannot be exported from a .jsx beside a component.

import { ROLES } from '../../services/hangoutTypes';
import { frontNameOf, isBasicLand, isLand, priceOf } from '../../services/cardCatalogue';
import {
  CONSTRAINT_KINDS, DECK_SIZE, admitCard, backgroundOf, commanderOf, copyLimit, deckCardsOf, normalizeConstraints, outsideNotes, ruleZeroOn,
  supportLevelOf
} from '../../services/hangoutConstraints';
import { commandPair, takesSecondCommander } from '../../engine/commanderPermission';
import { formatUsd, supportMark } from './cardFace';

const listOf = (value) => (Array.isArray(value) ? value : []);
const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const counted = (n, word) => `${grouped(n)} ${word}${n === 1 ? '' : 's'}`;
const joined = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const clamp01 = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
const centsOf = (amount) => Math.round((Number(amount) || 0) * 100);
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || '';

/** How many cards a Commander deck holds — the number every count on the bench is read against. */
export const FULL_DECK = DECK_SIZE;

// ─── Roles and types ────────────────────────────────────────────────────────

/** One short word a role: what the chip on a deck row says. */
export const ROLE_WORDS = Object.freeze({
  land: 'Land', ramp: 'Ramp', draw: 'Draw', removal: 'Removal', wipe: 'Wipe', theme: 'Theme', win: 'Win', other: 'Other'
});

// What a row of the list is headed when the skeleton has no row of that name
// (no theme in the brief; the cards filed under nothing in particular).
const ROLE_HEADINGS = Object.freeze({
  land: 'Lands', ramp: 'Ramp', draw: 'Card draw', removal: 'Removal', wipe: 'Board wipes', win: 'Ways to win',
  theme: 'On theme', other: 'Everything else'
});

// The list reads as a decklist does: what the deck is about first, the jobs
// after it, the lands — a third of the deck, most of them basics — last.
const ROLE_ORDER = Object.freeze(['theme', 'ramp', 'draw', 'removal', 'wipe', 'win', 'other', 'land']);

const TYPE_TESTS = Object.freeze([
  ['creature', /\bCreature\b/], ['planeswalker', /\bPlaneswalker\b/], ['instant', /\bInstant\b/],
  ['sorcery', /\bSorcery\b/], ['artifact', /\bArtifact\b/], ['enchantment', /\bEnchantment\b/]
]);
const TYPE_ORDER = Object.freeze(['creature', 'planeswalker', 'instant', 'sorcery', 'artifact', 'enchantment', 'other', 'land']);
const TYPE_HEADINGS = Object.freeze({
  creature: 'Creatures', planeswalker: 'Planeswalkers', instant: 'Instants', sorcery: 'Sorceries',
  artifact: 'Artifacts', enchantment: 'Enchantments', other: 'Everything else', land: 'Lands'
});

/** One type a card, as the deck's own arithmetic files it: a land is a land, an artifact creature is a creature. */
export const typeOfCard = (card) => {
  if (isLand(card)) return 'land';
  const found = TYPE_TESTS.find(([, test]) => test.test(card?.typeLine || ''));
  return found ? found[0] : 'other';
};

/** The heading of every role: the skeleton's own labels (so the list and the rows above it agree), with a word for the rest. */
export const roleLabels = (skeleton) => ({
  ...ROLE_HEADINGS,
  ...Object.fromEntries(listOf(skeleton).filter(row => row && ROLES.includes(row.role) && row.label).map(row => [row.role, row.label]))
});

// ─── The numbers ────────────────────────────────────────────────────────────

// A budget the way a person says one: $50, $2.50.
const plainUsd = (amount) => {
  const cents = centsOf(amount);
  return cents % 100 === 0 ? `$${grouped(cents / 100)}` : `$${grouped(Math.trunc(cents / 100))}.${String(cents % 100).padStart(2, '0')}`;
};

/** The figure inside "about …": "$38", "$7.40", "$1,204" — and "$0" for nothing. */
export const usdFigure = (total) => {
  const n = Number(total);
  if (!Number.isFinite(n) || n <= 0) return '$0';
  return n < 10 ? `$${n.toFixed(2)}` : `$${grouped(Math.round(n))}`;
};

/**
 * A total as the bench says it: "about $38", to the cent under ten dollars
 * ("about $7.40") where a rounded dollar would hide most of the sum, and a
 * plain "$0" for a deck that costs nothing yet.
 */
export const aboutUsd = (total) => {
  const n = Number(total);
  if (!Number.isFinite(n) || n <= 0) return '$0';
  return `about ${usdFigure(n)}`;
};

/**
 * The count against a hundred: `{ have, want, fill, tone, note }`. `tone` is
 * 'done' at exactly a hundred and 'over' past it; `note` says how far off.
 */
export const countLine = (count) => {
  const have = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const tone = have === FULL_DECK ? 'done' : have > FULL_DECK ? 'over' : undefined;
  const note = have === FULL_DECK ? 'a full deck' : have > FULL_DECK ? `${have - FULL_DECK} too many` : `${FULL_DECK - have} to go`;
  return { have, want: FULL_DECK, fill: clamp01(have / FULL_DECK), tone, note };
};

/**
 * The price, and the budget when the brief has one: `{ about, figure, approx,
 * of, text, over, fill, tone, budget, unpriced }`. `text` is the whole
 * sentence ("about $38 of $50"), `figure` the number in it and `approx`
 * whether it wants its "about" (nothing costs exactly nothing);
 * `over` says by how much the deck is past its budget ('' when it is
 * not); `unpriced` is `{ text, title }` — "3 cards have no price", their
 * names — or null. The budget is read from the brief's own chip, so the bench
 * and the bar above the table can never quote two different numbers.
 */
export const priceLine = (spend, chips) => {
  const total = Number.isFinite(spend?.total) ? spend.total : 0;
  const want = listOf(chips).find(chip => chip?.kind === 'budget')?.params?.total;
  const budget = Number.isFinite(want) && want > 0 ? want : null;
  const about = aboutUsd(total);
  const overBy = budget === null ? 0 : centsOf(total) - centsOf(budget);
  const names = listOf(spend?.unpriced);
  return {
    about,
    figure: usdFigure(total),
    approx: total > 0,
    of: budget === null ? '' : `of ${plainUsd(budget)}`,
    text: budget === null ? about : `${about} of ${plainUsd(budget)}`,
    over: overBy > 0 ? `${formatUsd(overBy / 100)} over` : '',
    fill: budget === null ? null : clamp01(total / budget),
    tone: overBy > 0 ? 'over' : undefined,
    budget,
    unpriced: names.length
      ? { text: `${counted(names.length, 'card')} ${names.length === 1 ? 'has' : 'have'} no price`, title: names.join(', ') }
      : null
  };
};

/**
 * How far the deck strays from what everybody plays: `{ percent, text,
 * detail, fill, counted }`. Until a ranked spell is in, there is no share to
 * quote and the line says so.
 */
export const freshLine = (fresh) => {
  const ranked = Number.isFinite(fresh?.counted) ? fresh.counted : 0;
  const share = clamp01(fresh?.share);
  const percent = Math.round(share * 100);
  const detail = [
    counted(fresh?.staples || 0, 'staple'),
    counted(fresh?.deepCuts || 0, 'deep cut'),
    fresh?.unranked ? `${fresh.unranked} unranked` : ''
  ].filter(Boolean).join(' · ');
  return {
    percent,
    counted: ranked,
    fill: ranked ? share : 0,
    text: ranked ? `${percent}% off the beaten path` : 'Nothing ranked yet',
    detail: ranked || fresh?.unranked ? detail : 'Fresh counts the spells past the top 1,000.'
  };
};

const ENGINE_PARTS = Object.freeze([
  ['full', () => 'engine-run'],
  ['partial', () => 'partly'],
  ['none', (n) => (n === 1 ? 'needs the AI judge' : 'need the AI judge')],
  ['unknown', () => 'not measured']
]);

/**
 * The deck split by how the rules engine plays it: `[{ level, count, text,
 * mark }]` for the levels that hold a card — "92 engine-run", "6 partly",
 * "2 need the AI judge" — each with the mark a tile would carry.
 */
export const engineParts = (engine) => ENGINE_PARTS
  .map(([level, word]) => ({ level, count: Number.isFinite(engine?.[level]) ? engine[level] : 0, word }))
  .filter(part => part.count > 0)
  .map(({ level, count, word }) => ({ level, count, text: `${grouped(count)} ${word(count)}`, mark: supportMark(level) }));

// ─── The four lights ────────────────────────────────────────────────────────

/** The four lights in the order they are drawn, each with its word and what it says when nothing is wrong. */
export const LIGHTS = Object.freeze([
  { key: 'size', word: 'Size', clear: 'Exactly a hundred cards, the commander included.' },
  { key: 'singleton', word: 'Singleton', clear: 'No card is in the deck more often than it may be.' },
  { key: 'identity', word: 'Colours', clear: 'Every card is inside the commander\'s colour identity.' },
  { key: 'legality', word: 'Legal', clear: 'Every card is legal in Commander.' }
]);

/** The states a light can be drawn in. 'rule0' (0.97.0): legal once the table agrees — only the legality light has it. */
export const LIGHT_STATES = Object.freeze(['ok', 'bad', 'unverified', 'rule0']);

/** What an open light says under its sentences when it is lit by Rule 0. */
export const RULE_ZERO_NOTE = 'In by Rule 0 — your table has to agree to each.';

const isRuleZero = (issue) => issue?.code === 'rule0';

/**
 * The lights with their state as a word and their issues as the service
 * wrote them: `[{ key, word, state, stateWord, label, issues, clear }]`.
 * A state nobody can read is 'unverified' — never a pass. A light lit by
 * Rule 0 counts CARDS, not sentences ("1 by Rule 0": a commander can be in
 * by the table's leave for two reasons and is still one card to agree to).
 */
export const lightsOf = (legality) => LIGHTS.map(light => {
  const said = legality?.lights?.[light.key];
  const state = LIGHT_STATES.includes(said) ? said : 'unverified';
  const mine = listOf(legality?.issues).filter(issue => issue?.light === light.key && issue.text);
  const issues = mine.map(issue => issue.text);
  const byLeave = new Set(mine.filter(isRuleZero).flatMap(issue => listOf(issue.cardIds))).size;
  const faults = mine.filter(issue => !isRuleZero(issue)).length;
  const stateWord = state === 'ok' ? 'ok'
    : state === 'bad' ? counted(Math.max(1, faults), 'issue')
      : state === 'rule0' ? `${grouped(Math.max(1, byLeave))} by Rule 0`
        : 'unverified';
  return { ...light, state, stateWord, label: `${light.word}: ${stateWord}`, issues };
});

/**
 * Why the deck cannot be saved yet, in the service's own sentence; '' when it
 * can. A Rule 0 sentence is never the reason: the service calls a deck that
 * is legal apart from its Rule 0 cards legal, and a light that is bad for
 * something else is bad for that something else.
 */
export const saveBlock = (legality) => {
  if (legality?.legal) return '';
  const bad = listOf(legality?.issues).find(issue => !isRuleZero(issue) && legality?.lights?.[issue?.light] === 'bad');
  return bad?.text || 'The deck is not a legal Commander deck yet.';
};

// What the player can do about each kind of issue. The service's sentence
// says what is wrong; this says the way out of it.
const FIXES = Object.freeze({
  commander: 'Crown one — from a Legends pack, or any legend in Any card.',
  short: 'Keep building — or let “Finish it for me” and “Fill basics” take the empty seats.',
  over: 'Cut it back to a hundred.',
  singleton: 'Take the extra copies out.',
  identity: 'Take it out, or crown a commander that shares its colours.',
  background: 'Send the Background away, or choose another.',
  missing: '',
  // (0.97.0) The service only says 'illegal' while Rule 0 is off — with it on
  // the same card is a 'rule0' issue — so the way out names both doors.
  illegal: 'Take it out — or, if your table allows it, switch on Rule 0.',
  unverified: 'The deck can still be saved — look the card up before you play it.',
  rule0: 'Your table has to agree to it.'
});

const fixFor = (issue, count) => {
  if (issue.code === 'size') return count > FULL_DECK ? FIXES.over : FIXES.short;
  if (issue.code === 'commander' && issue.light === 'legality') return 'Crown a card that can lead a deck — or, if your table allows it, switch on Rule 0.';
  if (issue.code === 'identity' && issue.light === 'identity' && !listOf(issue.cardIds).length) return '';
  // EDHREC cluster 550 — the second seat may hold a partner, and is named by what it holds.
  if (issue.code === 'background' && issue.partner === true) return 'Send the partner away, or choose another.';
  return FIXES[issue.code] || '';
};

/**
 * What stands in the way, split the way the finish dialog lists it:
 * `{ blocking, unverified, rule0 }`, each `[{ text, fix }]` — the sentences
 * under a bad light, the ones nobody could check (a warning, not a refusal),
 * and (0.97.0) the ones in by Rule 0, which neither block nor are unknown —
 * whatever else has turned their light — with what the player can do about
 * each. `count` is the deck's size, which decides whether a deck of the
 * wrong size needs cards or cuts.
 */
export const issuesByWeight = (legality, count = 0) => {
  const blocking = [];
  const unverified = [];
  const rule0 = [];
  for (const issue of listOf(legality?.issues)) {
    if (!issue?.text) continue;
    const bucket = isRuleZero(issue) ? rule0 : legality?.lights?.[issue.light] === 'bad' ? blocking : unverified;
    bucket.push({ text: issue.text, fix: fixFor(issue, count) });
  }
  return { blocking, unverified, rule0 };
};

// ─── The curve ──────────────────────────────────────────────────────────────

/** The curve's eight bars: `[{ label, count, fill }]`, the tallest bar full height; all flat for a deck with no spells. */
export const curveBars = (curve) => {
  const counts = Array.from({ length: 8 }, (_none, mv) => (Number.isFinite(listOf(curve)[mv]) ? Math.max(0, curve[mv]) : 0));
  const tallest = Math.max(...counts);
  return counts.map((count, mv) => ({ label: mv === 7 ? '7+' : String(mv), count, fill: tallest ? count / tallest : 0 }));
};

// ─── The list ───────────────────────────────────────────────────────────────

/**
 * What a card's row says about a rule the player waived for it: "added
 * anyway: $1 a card" — the rule as its chip says it, or the kind's own name
 * once the rule has left the brief. '' for a card that broke nothing.
 */
export const exceptionNote = (room, cardId) => {
  const held = listOf(room?.brief?.exceptions).find(exception => exception?.cardId === cardId);
  const kinds = listOf(held?.kinds).filter(kind => Object.hasOwn(CONSTRAINT_KINDS, kind));
  if (!kinds.length) return '';
  const rules = normalizeConstraints(room?.brief?.constraints);
  const said = kinds.map(kind => {
    const rule = rules.find(one => one.kind === kind);
    return rule ? CONSTRAINT_KINDS[kind].describe(rule.params) : CONSTRAINT_KINDS[kind].label;
  });
  return `added anyway: ${said.join(', ')}`;
};

/**
 * What a seat says about a card that is there by Rule 0 (0.97.0): "Rule 0 —
 * banned in Commander", the reasons in a few words each. '' for a card the
 * format takes as it is, and '' whenever the switch is off: then the card is
 * not in by anybody's leave, it is what the legality light is red about.
 */
export const ruleZeroNote = (room, card, slot = 'main') => {
  if (!ruleZeroOn(room) || !card) return '';
  const notes = outsideNotes(card, slot);
  return notes.length ? `Rule 0 — ${notes.map(note => note.short).join('; ')}` : '';
};

/** The command zone's Rule 0 notes: `{ commander, background }`, '' where a seat is empty or needs no leave. */
export const leaderNotes = (room) => ({
  commander: ruleZeroNote(room, commanderOf(room), 'commander'),
  background: ruleZeroNote(room, backgroundOf(room), 'background')
});

/**
 * The ninety-nine as rows: `[{ cardId, card, name, qty, role, type, by, why,
 * stepper, limit, cost, mv, price, mark, exception, rule0 }]`. `rule0` is the
 * row's Rule 0 note ('' for most). `stepper` is true only
 * where the card may be run more than once; `price` is the card's own label
 * ('free' for a basic land — the room hands those out); `mark` is the engine
 * mark for a card the engine does not fully run, and null for every card
 * until the index is ready.
 */
export const benchRows = (room, { supportOf, supportReady = false } = {}) => deckCardsOf(room)
  .filter(seat => seat.slot === 'main')
  .map(({ cardId, card, qty, entry }) => {
    const limit = card ? copyLimit(card) : 1;
    const level = card && supportReady ? supportLevelOf(card, supportOf) : null;
    return {
      cardId,
      card,
      name: calledOf(card) || 'A card with no record',
      qty,
      role: ROLES.includes(entry?.role) ? entry.role : 'other',
      type: card ? typeOfCard(card) : 'other',
      by: typeof entry?.by === 'string' ? entry.by : 'player',
      why: typeof entry?.why === 'string' ? entry.why : '',
      stepper: limit > 1,
      limit,
      cost: card?.manaCost || '',
      mv: Number.isFinite(card?.cmc) ? card.cmc : 0,
      price: !card ? '' : isBasicLand(card) ? 'free' : formatUsd(priceOf(card)),
      mark: level && level !== 'full' ? supportMark(level) : null,
      exception: exceptionNote(room, cardId),
      rule0: ruleZeroNote(room, card, 'main')
    };
  });

// Cheapest spell first, then by name; among lands the basics go last — they
// are the bulk, and the lands somebody chose are the ones worth reading.
const byRow = (a, b) => Number(isBasicLand(a.card)) - Number(isBasicLand(b.card))
  || a.mv - b.mv
  || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The rows gathered under headings: `[{ key, label, count, rows }]`, by the
 * row each card is filed under ('role') or by what it is ('type'). `count`
 * counts copies; a heading with no cards is left out.
 */
export const groupRows = (rows, { by = 'role', labels = ROLE_HEADINGS } = {}) => {
  const byType = by === 'type';
  const order = byType ? TYPE_ORDER : ROLE_ORDER;
  const headings = byType ? TYPE_HEADINGS : { ...ROLE_HEADINGS, ...labels };
  return order
    .map(key => {
      const held = listOf(rows).filter(row => (byType ? row.type : row.role) === key).sort(byRow);
      return { key, label: headings[key], count: held.reduce((n, row) => n + row.qty, 0), rows: held };
    })
    .filter(group => group.rows.length > 0);
};

/**
 * Whether a card on the Maybe board may be offered the crown (0.97.0): only
 * while nobody leads, and only where the gate would seat it there — at once,
 * or with the player's "anyway" for a rule of the brief. That is how a list
 * whose commander only Rule 0 lets lead gets its commander back: the list
 * benched it, the player switched Rule 0 on, and the board offers Lead. The
 * gate decides; the board only asks it.
 */
export const mayLeadFromMaybe = (room, card) => {
  if (!card || commanderOf(room)) return false;
  const admit = admitCard(card, room, { as: 'commander' });
  return admit.ok === true || admit.overridable === true;
};

/**
 * The Maybe board as rows: `[{ cardId, card, name, reason, price, lead }]`,
 * newest last as the room keeps it. `lead` is true where the row may offer
 * the crown (`mayLeadFromMaybe`).
 */
export const maybeRows = (room) => listOf(room?.maybe)
  .filter(item => item && typeof item.cardId === 'string')
  .map(item => {
    const card = room?.cards?.[item.cardId] || null;
    return {
      cardId: item.cardId,
      card,
      name: calledOf(card) || 'A card with no record',
      reason: typeof item.reason === 'string' ? item.reason : '',
      price: !card ? '' : isBasicLand(card) ? 'free' : formatUsd(priceOf(card)),
      lead: mayLeadFromMaybe(room, card)
    };
  });

// ─── The commander's slot ───────────────────────────────────────────────────

/**
 * Whether the bench should offer a Background's place, and who could take
 * it: null when there is no place to offer (no commander, one that chooses
 * no Background, or a Background already there); otherwise the Backgrounds
 * the room already holds that may stand beside this commander, each once.
 */
export const backgroundChoices = (room) => {
  const commander = commanderOf(room);
  // EDHREC cluster 550 — or a partner's: the same place holds either kind.
  if (!commander || !takesSecondCommander(commander) || backgroundOf(room)) return null;
  const seen = new Set();
  return Object.values(room?.cards || {}).filter(card => {
    if (!card || !commandPair(commander, card)) return false;
    const key = card.oracleId || card.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => (calledOf(a) < calledOf(b) ? -1 : 1));
};

// ─── What the long actions came to ──────────────────────────────────────────

/**
 * What "Finish it for me" did, and what it could not: "Added 58 cards. Could
 * not fill: 2 ramp, 3 open seats. Fill basics hands out the 12 lands still
 * owed." A failure is the controller's own sentence; a deck that was full
 * before it was asked (`countBefore`) is told so rather than "nothing fits".
 */
export const fillReport = (result, labels = ROLE_HEADINGS, countBefore = 0) => {
  if (!result) return '';
  if (result.ok === false) return result.error || 'That did not work just now.';
  if (!result.added && countBefore >= FULL_DECK) return 'The deck is full already — there was nothing to finish.';
  const short = listOf(result.unfilled).filter(row => row && row.missing > 0);
  const lands = short.find(row => row.role === 'land');
  const rows = short.filter(row => row.role !== 'land').map(row => (row.role === 'other'
    ? counted(row.missing, 'open seat')
    : `${row.missing} ${(labels[row.role] || ROLE_HEADINGS[row.role] || row.role).toLowerCase()}`));
  return [
    result.added ? `Added ${counted(result.added, 'card')}.` : 'Nothing more on the table fits.',
    rows.length ? `Could not fill: ${rows.join(', ')}.` : '',
    lands ? `Fill basics hands out the ${counted(lands.missing, 'land')} still owed.` : ''
  ].filter(Boolean).join(' ');
};

/** What "Fill basics" did: "Added 12 basic lands." — or that none were owed, or the controller's reason. */
export const basicsReport = (result) => {
  if (!result) return '';
  if (result.ok === false) return result.error || 'That did not work just now.';
  return result.added ? `Added ${counted(result.added, 'basic land')}.` : 'No basic lands are owed just now.';
};

// ─── The finish ─────────────────────────────────────────────────────────────

/**
 * Each guest's verdict: the newest thing they said since the dialog opened,
 * `{ [guestId]: line }`. "Since" is the room's beat when it opened — the
 * finish is a beat of its own, so a line from before it is never mistaken
 * for a verdict, however long the transcript has grown.
 */
export const verdictsOf = (room, sinceBeat) => {
  const guests = listOf(room?.guests);
  const said = {};
  for (const line of listOf(room?.transcript)) {
    if (!line || line.kind !== 'say' || !guests.includes(line.from)) continue;
    if (Number.isFinite(sinceBeat) && !(line.beat > sinceBeat)) continue;
    said[line.from] = line;
  }
  return said;
};

/**
 * The names on offer: each guest's NEWEST open offer of a name, `[{ id, name,
 * by }]`, oldest first. The table is asked for names every time the finish
 * dialog opens, and a name not taken stays on offer — so a deck looked at
 * three times would be handed nine names to choose from. One a guest is what
 * the table is saying now; their earlier ideas are still held up on the couch.
 */
export const nameOffersOf = (room) => {
  const open = listOf(room?.offers)
    .filter(offer => offer?.status === 'open' && offer.kind === 'name' && typeof offer.name === 'string' && offer.name.trim());
  const newest = new Map(open.map(offer => [offer.by, offer]));
  return open.filter(offer => newest.get(offer.by) === offer).map(offer => ({ id: offer.id, name: offer.name.trim(), by: offer.by }));
};

/** Who the deck was built with: "with Liliana, Nissa and Jace" — '' at an empty table. */
export const companyLine = (room, personas) => {
  const names = listOf(room?.guests).map(id => personas?.[id]?.short || personas?.[id]?.name).filter(Boolean);
  return names.length ? `with ${joined(names)}` : '';
};
