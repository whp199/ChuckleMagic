// src/services/hangoutAi.js — a planeswalker's turn at the deckbuilding
// table (0.96.0).
//
// THE PROBLEM THIS SOLVES. At a match a model is the opponent: it is handed a
// board, it returns actions, the engine carries them out. At Brew Night a
// model is a GUEST. It is there to have opinions about cards and to be good
// company, and the deck on the table is the player's. A guest that could
// change that deck — or that was simply believed when it said a card cost a
// dollar, was legal, was green — would be an authority, and a model is not
// one. So a guest's turn is built so that nothing it says has to be trusted:
//
//   * THE MODEL PROPOSES, THE APP VERIFIES. A reply is a line of talk and a
//     short list of tool calls. None of them touches the room. `gateEffects`
//     turns them into OFFERS the player may take or pass, and every card in
//     an offer has first been found by the app (a ref on the table, or a
//     name looked up exactly) and let in by `admitCard`, the same gate the
//     player's own hand goes through. A name that is no card has nowhere to
//     land; a card the brief refuses is refused in the app's own words.
//   * ONE SHAPE, WHOEVER SPEAKS. With no model the scripted partner answers,
//     and it answers in the same raw shape a model does, through the same
//     `normalizeHangoutReply` and the same gate. A Practice path that
//     returned before the gate once hid a shipped bug in this project (the
//     note on `KNOWN_ACTION_TYPES` in gemini.js); here there is no second
//     path to return on.
//   * A TURN IS BOUNDED. At most two model calls: the reply, and one more
//     only after the guest's one READ tool (`search`) or to ask again for a
//     reply nobody could read (one that would not parse counts). An aside
//     is one call. Each CALL has a wall-clock deadline of its own, because a
//     single request can otherwise run to minutes of retries (gemini.js's
//     `llmFetch`) — and the deadline is the model's alone: a guest's own
//     search between two calls, or a name looked up afterwards, is given a
//     separate patience and is never reported as the model being slow.
//     Cards a guest put on the table before it went looking are kept if the
//     second call then fails.
//   * FAILURE NEVER STRANDS THE PLAYER. A timeout, a refusal, a rate limit or
//     a reply that is unreadable twice ends the model's part of the turn —
//     and the scripted partner answers it instead, so there are still picks
//     on the table. What went wrong is said OUT of character, as a title and
//     a detail, and never carries a provider's error text.
//   * AN ABORT IS NOT A FAILURE. The player typing a new message abandons the
//     turn in flight. That turn comes back empty and blames nobody.
//
// THE PROMPT. One string, the whole frame in it, because the Gemini branch
// of `callLlmForJson` drops the system message; a short system message goes
// along as well for the OpenAI-compatible servers that want the word "JSON"
// there. It runs static first and volatile last — who the guest is, how the
// table works, how to reply, who is here, the brief, the deck, what the
// player wants, the cards on the table, the talk, this turn so far, and
// last the thing that just happened — and it is held to
// `HANGOUT_LIMITS.promptChars` whatever the room holds. When it will not
// fit, who added the deck's latest cards goes first, then the oldest lines
// of talk, then the list of what the deck already holds, then the turn's
// scratch; the frame, the brief, the table and the trigger are the last
// things to give way.
//
// RULE 0 (0.97.0). When the player has switched Rule 0 on, the brief says so
// in place of "Commander-legal cards only" — what may now be offered, that
// any card but a land may lead, what still holds, and which cards are in the
// deck by that leave — and the search tool is shown its `outside` field. A
// pick or a crown the gate admits by Rule 0 is an ordinary open offer: the
// player taking it IS the table agreeing. Nothing a guest writes can switch
// Rule 0 on: it is no tool, and no rule the reader knows. With it off, every
// byte of the prompt is what it was.
//
// The built-in personas' prompts were written for an opponent ("You attack
// at every opportunity"). They are quoted whole and then reframed in one
// plain sentence rather than rewritten: the voice is what is wanted, and a
// second copy of seven characters would drift from the first.
//
// `compileHangoutPrompt`, `normalizeHangoutReply` and `gateEffects` are PURE.
// `runWalkerTurn` is the one function that waits on anything, and everything
// it waits on is handed to it — the model step, the scripted partner, the
// read tool, the name lookup, the clock — so a whole turn runs in a test
// with no network and no model. It never throws.

import { FEELINGS, MOODS, ROLES } from './hangoutTypes';
import { getAiConfig } from './aiConfig';
import { AI_FAILURE, classifyAiFailure } from './aiHealth';
import { frontNameOf, isLand } from './cardCatalogue';
import { roleOf } from './cardQuery';
import { FRESH_RANK, deckStats, skeletonFor } from './deckRules';
import { callLlmForJson, isJsonFragment } from './gemini';
import {
  CONSTRAINT_KINDS, DECK_SIZE, admitCard, backgroundOf, chipFor, commanderOf, deckCardsOf, deckCount, identityOf,
  normalizeConstraint, normalizeConstraints, outsideNotes, parseWish, ruleZeroCards, ruleZeroOn, themeGoalOf
} from './hangoutConstraints';
import { tasteLine, tasteOf } from './hangoutTaste';
import { SPREAD_LIMITS, cardLine, describeAsk, normalizeAsk, runReadTool } from './hangoutTools';
import { getOpponent } from './opponents';
import { isBackground } from '../engine/commanderPermission';
import { personaPromptOf } from './personas';
import { playerProfilePrompt, withPlayerProfile } from './preferences';

// ─── The numbers ────────────────────────────────────────────────────────────

/**
 * The bounds of a guest's turn and of a night: words a line may run to,
 * actions and picks a reply may carry, names it may type, model calls a turn
 * may spend, the prompt's size, the spread's make-up, the turn's deadline by
 * kind of provider, and the model calls a room starts with and is topped up by.
 */
export const HANGOUT_LIMITS = Object.freeze({
  sayWords: 45,
  asideWords: 25,
  actions: 4,
  picks: 6,
  typedNames: 6,
  callsPerTurn: 2,
  promptChars: 16000,
  spreadSolid: SPREAD_LIMITS.solid,
  spreadFresh: SPREAD_LIMITS.fresh,
  turnDeadlineMs: Object.freeze({ hosted: 45000, custom: 180000 }),
  sessionCap: 60,
  sessionCapStep: 30
});

// How much of each thing the prompt quotes. The prompt's own ceiling is
// `promptChars`; these are what keeps an ordinary room well under it.
const QUOTED = Object.freeze({
  persona: 1800, personaTight: 600, profile: 600, guestStyle: 80,
  ruleLine: 170, deckName: 60, adds: 12, deckNames: 2600, wishes: 8, wishesTight: 2, wish: 140, steered: 6,
  spread: SPREAD_LIMITS.refs, cardLine: 260, talk: 10, talkLine: 240, scratch: 2000, refusals: 6, refusal: 200,
  said: 400, why: 20, remember: 15, deckNameOffered: 40, cardName: 120, ruleZeroNames: 6
});

// No prompt is squeezed below this, whatever a caller asks for: under it
// there is no room for the frame and the reply's shape, and a guest with
// neither is not a guest.
const SMALLEST_PROMPT = 6000;

const TEMPERATURE = 0.85;

// The OpenAI-compatible branch sends a system message and asks for a JSON
// object, which some servers refuse unless the word is in the messages.
const SYSTEM_MESSAGE = 'You are a guest at a deckbuilding table, speaking in character. Reply with one strictly valid JSON object in exactly the format the message asks for, and nothing else.';

/** What can go wrong with a guest's model, as the kinds `describeHangoutFailure` has words for. */
export const HANGOUT_FAILURE = Object.freeze({
  TIMEOUT: 'timeout',
  RATE_LIMIT: 'rateLimit',
  REFUSAL: 'refusal',
  UNREADABLE: 'unreadable',
  UNCONFIGURED: 'unconfigured',
  UNREACHABLE: 'unreachable',
  AUTH: 'auth',
  NOT_FOUND: 'notFound',
  SERVER: 'server',
  REJECTED: 'rejected',
  UNKNOWN: 'unknown'
});

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);

// Anything as one line of plain text: control characters and line breaks
// would let a quoted message start a section of its own.
const oneLine = (text) => String(text ?? '').replace(/\p{Cc}+/gu, ' ').replace(/\s+/g, ' ').trim();

const clip = (text, max) => {
  const line = oneLine(text);
  return line.length <= max ? line : `${line.slice(0, max - 1).trimEnd()}…`;
};

// Words inside quotation marks in the prompt: the marks around them are the
// only ones.
const quoted = (text, max) => clip(text, max).replace(/"/g, "'");

const clampWords = (text, max) => {
  const words = oneLine(text).split(' ').filter(Boolean);
  return words.length <= max ? words.join(' ') : `${words.slice(0, max).join(' ')}…`;
};

const grouped = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// An amount of money to the cent, as the brief's own chips write it: $1,778.69.
const dollars = (amount) => {
  const cents = Math.round((Number(amount) || 0) * 100);
  return `$${grouped(Math.trunc(cents / 100))}.${String(cents % 100).padStart(2, '0')}`;
};

const keyOf = (card) => card?.oracleId || card?.id || '';
const isCard = (card) => isObject(card) && typeof card.id === 'string' && card.id !== '' && typeof card.name === 'string';
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || 'that card';
const beatOf = (room) => (Number.isFinite(room?.beat) ? room.beat : 0);

// A card id can be any string a save file held, "constructor" included.
const cardAt = (room, id) => (typeof id === 'string' && id && isObject(room?.cards) && Object.hasOwn(room.cards, id)
  ? room.cards[id] || null
  : null);

// A name as two spellings of it are compared: accents folded, typographic
// apostrophes straightened, one space between words, lower case.
const fold = (name) => String(name ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/\s*\/\/\s*/g, ' // ')
  .replace(/\s+/g, ' ').trim().toLowerCase();

// `getOpponent` answers an id it does not know with Jace; a guest is only
// the persona whose id it actually is.
const guestOf = (id) => {
  const persona = typeof id === 'string' && id ? getOpponent(id) : null;
  return persona && persona.id === id ? persona : null;
};

const COLOUR_WORDS = Object.freeze({ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' });
const identitySaid = (identity) => (identity.length ? identity.map(colour => COLOUR_WORDS[colour]).join('-') : 'colourless');

const ROW_WORDS = Object.freeze({
  land: 'lands', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes', win: 'ways to win', other: 'good cards'
});

// ─── The prompt: what never changes ─────────────────────────────────────────

const FRAME = [
  'You are not at a match. You are at a table with a friend, building a Commander deck together.',
  'Packs are being opened and cards passed round, and the deck taking shape is your friend\'s, not yours:',
  'you are here to help them make it good, to have opinions about cards, and to be good company while you do it.'
].join(' ');

const TABLE_RULES = [
  'HOW THE TABLE WORKS',
  '- The app deals real cards onto the table, each with a ref (c1, c2, ...). You pick from the dealt cards by ref.',
  `- You may ALSO name any real Magic card by its exact printed name: the dealt cards are a starting point, not a fence. At most ${HANGOUT_LIMITS.typedNames} named cards a turn; a name that is not a real card is thrown away.`,
  '- You only OFFER. The player takes or passes each offer; nothing you say changes the deck.',
  '- The app checks everything you offer against Commander\'s own rules and the brief below, and refuses what breaks them. Read the brief before you choose.',
  '- You never write search syntax. To see different cards, use the search tool with plain words.',
  '- Never claim a card does something its text does not say. If you are not sure what a card does, do not describe it.',
  '- Keep to the word limits, and do not list card names in "say" that you are not offering.'
].join('\n');

// One example of each rule a guest may propose, in the shape the room reads.
// "Only what we opened" is not here on purpose: packs are for fun, and that
// rule is the player's alone to set.
const RULE_EXAMPLES = Object.freeze({
  budget: '{"total": 50}',
  perCard: '{"max": 2}',
  colors: '{"identity": ["B", "G"]}',
  banned: '{"names": ["Sol Ring"]}',
  sets: '{"codes": ["dsk"]}',
  rarity: '{"max": "uncommon"}',
  deepCuts: '{"minRank": 1000}',
  engineOnly: '{}',
  mvCap: '{"max": 4}',
  parity: '{"odd": true}',
  initial: '{"letter": "S"}',
  tribe: '{"type": "zombie", "goal": 25}',
  theme: '{"key": "sacrifice", "goal": 20}'
});

/** The rules a guest may propose, each with one example of its params as the prompt shows it. */
export const RULE_KINDS_OFFERED = RULE_EXAMPLES;

const MOOD_WORDS = MOODS.join('|');
const FEELING_WORDS = FEELINGS.join('|');

// The search tool as a guest is told of it. At a Rule 0 table the line also
// says how to ask for the cards outside Commander's list (0.97.0); anywhere
// else it is the line it always was, word for word — a guest is not told of
// a field that would only be ignored.
const SEARCH_TOOL = '- search: {"role": "draw", "type": "instant", "text": "...", "tribe": "...", "deep": true} — ask the app for different cards. Every field is optional; "deep" asks for cards few decks play. One search a turn: the app shows you what it found and you reply once more.';
const SEARCH_TOOL_RULE_ZERO = '- search: {"role": "draw", "type": "instant", "text": "...", "tribe": "...", "deep": true, "outside": true} — ask the app for different cards. Every field is optional; "deep" asks for cards few decks play; "outside" asks only for cards outside Commander\'s list, which this table allows by Rule 0. One search a turn: the app shows you what it found and you reply once more.';

const leadReplyOf = (searchLine) => [
  'HOW TO REPLY',
  'Reply with ONE JSON object and nothing else:',
  `{"say": "<=${HANGOUT_LIMITS.sayWords} words, in character", "to": "player" | "<guest id>" | null, "mood": "${MOOD_WORDS}", "remember": "<=${QUOTED.remember} words the player said they want" | null, "actions": [ ... ]}`,
  `"actions" holds at most ${HANGOUT_LIMITS.actions}, each {"tool": "<name>", "args": {...}}. Leave it empty when you only have something to say. The tools:`,
  `- pick: {"cards": ["c3", "c7", "Exact Card Name"], "why": "<=${QUOTED.why} words", "role": "ramp"} — offer cards for the deck, at most ${HANGOUT_LIMITS.picks} a turn. "role" is the row a card fills: ${ROLES.join(', ')}.`,
  '- cut: {"cards": ["Exact Name"], "why": "..."} — offer to take cards out of the deck.',
  '- crown: {"card": "c2", "why": "..."} — offer a commander.',
  `- rule: {"kind": "perCard", "params": {"max": 2}, "why": "..."} — offer a rule for the brief. Kinds: ${Object.entries(RULE_EXAMPLES).map(([kind, params]) => `${kind} ${params}`).join(', ')}.`,
  `- react: {"card": "c5", "feeling": "${FEELING_WORDS}"} — show what you make of a card without offering it.`,
  `- name: {"name": "<=${QUOTED.deckNameOffered} chars"} — offer a name for the deck.`,
  searchLine,
  '"remember" is only for something the player has just told you they want from this deck.'
].join('\n');

const LEAD_REPLY = leadReplyOf(SEARCH_TOOL);
const LEAD_REPLY_RULE_ZERO = leadReplyOf(SEARCH_TOOL_RULE_ZERO);

const ASIDE_REPLY = [
  'HOW TO REPLY',
  'You are speaking out of turn: one short remark, and nothing more.',
  'Reply with ONE JSON object and nothing else:',
  `{"say": "<=${HANGOUT_LIMITS.asideWords} words, in character", "to": "<guest id>" | "player" | null, "mood": "${MOOD_WORDS}", "actions": [ ... ]}`,
  `The only tool on this turn is react: {"tool": "react", "args": {"card": "c5", "feeling": "${FEELING_WORDS}"}}. You may not offer, cut, crown, name or search for anything.`
].join('\n');

const SPREAD_COLUMNS = 'ref | name and cost | type | rarity | price | play rank | engine | text';
const SPREAD_FRESH = 'A "~" after a ref marks a card few decks play';
const SPREAD_UNKNOWNS = '"$?" and "#?" are a price or a rank nobody knows; #1 is the most played card there is. "engine:full" is a card the rules engine runs by itself in a match; anything else needs the AI judge.';
// Only under a spread that holds such a card (0.97.0).
const SPREAD_RULE_ZERO = 'A "rule0: ..." column before the text marks a card outside Commander\'s list: this table plays Rule 0, so it may be offered, and the player decides.';

// ─── The prompt: who is here ────────────────────────────────────────────────

const inPerson = (text, { user, char }) => String(text || '')
  .replace(/\{\{\s*user\s*\}\}/gi, () => user)
  .replace(/\{\{\s*char\s*\}\}/gi, () => char);

// A persona's own prompt keeps its line breaks — a character card's sample
// dialogue is laid out in them — and is cut at a fixed length.
const personaText = (persona, playerName, max) => {
  const text = inPerson(personaPromptOf(persona), { user: playerName, char: persona.short }).replace(/\p{Cc}+/gu, match => (match.includes('\n') ? '\n' : ' ')).trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
};

const frameOf = (persona, playerName, max) => [
  FRAME,
  '',
  'WHO YOU ARE',
  personaText(persona, playerName, max),
  `That was written for a game against you. Tonight keep the voice and leave the rivalry at the door: you are on ${playerName}'s side of the table.`,
  `Your taste in cards: ${tasteLine(tasteOf(persona))}`
].join('\n');

const profileOf = (profile) => {
  const given = isObject(profile) ? profile : {};
  return { name: clip(given.name, 60), title: clip(given.title, 100), description: clip(given.description, QUOTED.profile) };
};

const tableOf = (room, persona, profile) => {
  const others = listOf(room?.guests).filter(id => id !== persona.id).map(guestOf).filter(Boolean);
  const background = playerProfilePrompt(withPlayerProfile({}, profile)).trim();
  return [
    'AT THE TABLE',
    profile.name
      ? `The player is ${profile.name}${profile.title ? `, ${profile.title}` : ''}. In "to" they are "player".`
      : 'The player has not given a name. In "to" they are "player".',
    ...(background ? [background] : []),
    `You are ${persona.name} (id "${persona.id}").`,
    others.length
      ? `Also here: ${others.map(other => `${other.name} (id "${other.id}")${other.style ? ` — ${clip(other.style, QUOTED.guestStyle)}` : ''}`).join('; ')}.`
      : 'Nobody else is at the table.'
  ].join('\n');
};

// ─── The prompt: the brief and the deck ─────────────────────────────────────

const CHIP_STATE = Object.freeze({ over: ' [BROKEN NOW]', short: ' [short of its goal]', ok: '' });

// What the table has agreed about Commander's own rules. With Rule 0 off it
// is the one sentence it always was. With it on (0.97.0) it says what the
// table plays — what may now be offered, who may lead, what still holds —
// and names the cards in the deck by that leave, so a guest neither offers
// a second Black Lotus as news nor argues with a commander the player chose.
// Kept short: the brief is never tightened away, so every word here is paid
// for in every prompt of the night.
const formatLines = (room) => {
  if (!ruleZeroOn(room)) {
    return ['Commander\'s own rules always hold: Commander-legal cards only, inside the commander\'s colour identity, one copy of a card, a hundred cards.'];
  }
  const lines = [
    'This table plays Rule 0: cards outside Commander\'s list (banned, digital-only, novelty sets) may be offered, and any card but a land may lead. The player decides each one.',
    'Still always: inside the commander\'s colour identity, one copy of a card, a hundred cards.'
  ];
  const held = ruleZeroCards(room);
  if (held.length) {
    const names = held.slice(0, QUOTED.ruleZeroNames).map(one => `${quoted(calledOf(one.card), QUOTED.cardName)}${one.slot === 'commander' ? ' (commander)' : ''}`);
    const more = held.length - names.length;
    lines.push(`In the deck by Rule 0: ${names.join(', ')}${more > 0 ? `, and ${more} more` : ''}.`);
  }
  return lines;
};

const briefOf = (room, supportOf) => {
  const rules = normalizeConstraints(room?.brief?.constraints);
  const title = quoted(room?.brief?.title, 80);
  const lines = rules.map(rule => {
    const chip = chipFor(rule, room, { supportOf });
    return chip ? `- ${clip(`${chip.label}: ${chip.detail}`, QUOTED.ruleLine)}${CHIP_STATE[chip.state] || ''}` : null;
  }).filter(Boolean);
  const exceptions = listOf(room?.brief?.exceptions).length;
  return [
    `THE BRIEF${title ? ` — "${title}"` : ''}`,
    ...formatLines(room),
    ...(lines.length ? lines : ['No other rules have been agreed.']),
    ...(rules.some(rule => !CONSTRAINT_KINDS[rule.kind].hard) ? ['A tribe or a theme is a goal to build towards. It never refuses a card.'] : []),
    ...(exceptions ? [`The player has added ${exceptions === 1 ? '1 card' : `${exceptions} cards`} against the brief on purpose. That is theirs to do, not yours.`] : [])
  ].join('\n');
};

// The row furthest short of what it wants, as a share of it — lands last,
// because the basics fill that row in one move (`largestGap` in deckRules.js
// says the same of the room; this reads the rows the caller handed over).
const furthestShort = (rows) => {
  let worst = null;
  let lands = null;
  for (const row of rows) {
    if (!(row.want > 0) || row.have >= row.want) continue;
    const share = (row.want - row.have) / row.want;
    if (row.role === 'land') lands = row;
    else if (!worst || share > worst.share) worst = { ...row, share };
  }
  return worst || lands;
};

const whoAdded = (by, persona) => {
  if (by === persona.id) return 'you';
  const guest = guestOf(by);
  return guest ? guest.short : 'the player';
};

// Every card already in the deck, by its front name. Without it a guest
// asked "what are we missing?" names the staples the deck already runs: all
// it could see of a forty-card deck was the last dozen in.
const namesInDeck = (room) => {
  const names = [...new Set(deckCardsOf(room).map(seat => calledOf(seat.card)).filter(Boolean))];
  if (!names.length) return '';
  let listed = '';
  let shown = 0;
  for (const name of names) {
    if (listed.length + name.length + 2 > QUOTED.deckNames) break;
    listed += `${shown ? '; ' : ''}${name}`;
    shown += 1;
  }
  const more = names.length - shown;
  return `Already in the deck — never offer these: ${listed}${more > 0 ? `; and ${more} more` : ''}`;
};

const latestAdds = (room, persona) => {
  const entries = listOf(room?.deck?.entries)
    .map((entry, index) => ({ entry, index, card: cardAt(room, entry?.cardId) }))
    .filter(seat => seat.card)
    // The order they went in: by beat, and within a beat as the deck holds them.
    .sort((a, b) => (Number(a.entry.beat) || 0) - (Number(b.entry.beat) || 0) || a.index - b.index)
    .slice(-QUOTED.adds);
  return entries.length ? `Latest in: ${entries.map(seat => `${calledOf(seat.card)} (${whoAdded(seat.entry.by, persona)})`).join(', ')}` : '';
};

const deckOf = (room, { stats, skeleton, supportOf }) => {
  const numbers = isObject(stats) ? stats : deckStats(room, { supportOf });
  const rows = Array.isArray(skeleton) ? skeleton.filter(isObject) : skeletonFor(room);
  const commander = commanderOf(room);
  const background = backgroundOf(room);
  const identity = identityOf(room);
  const name = quoted(room?.deck?.name, QUOTED.deckName);
  const count = Number.isFinite(numbers.count) ? numbers.count : 0;
  const short = furthestShort(rows);
  const price = isObject(numbers.price) ? numbers.price : { total: 0, unpriced: [] };
  const unpriced = listOf(price.unpriced).length;
  const fresh = isObject(numbers.fresh) ? numbers.fresh : {};
  const engine = isObject(numbers.engine) ? numbers.engine : {};
  const measured = (engine.full || 0) + (engine.partial || 0) + (engine.none || 0);
  return [
    `THE DECK${name ? ` — "${name}"` : ''} — ${count} of ${DECK_SIZE} cards`,
    commander
      ? `Commander: ${[commander.name, oneLine(commander.manaCost)].filter(Boolean).join(' ')}${background ? `, with the ${isBackground(background) ? 'Background' : 'partner'} ${background.name}` : ''} — colour identity ${identitySaid(identity || [])}.`
      : 'No commander yet: every colour is still open.',
    ...(rows.length ? [`Rows, have/want: ${rows.map(row => `${row.label} ${row.have}/${row.want}`).join(' · ')}`] : []),
    ...(short ? [`Furthest short: ${short.label} (${short.want - short.have} to go).`] : []),
    `Spend: about ${dollars(price.total)}${unpriced ? `, ${unpriced === 1 ? '1 card' : `${unpriced} cards`} unpriced` : ''}. ${
      fresh.counted
        ? `Fresh: ${Math.round((Number(fresh.share) || 0) * 100)}% of the ranked cards sit past #${grouped(FRESH_RANK)} — ${fresh.staples || 0} staples, ${fresh.deepCuts || 0} deep cuts, ${fresh.unranked || 0} unranked.`
        : 'Fresh: nothing ranked in the deck yet.'}`,
    ...(measured ? [`Engine: ${engine.full || 0} cards the rules engine runs, ${engine.partial || 0} partly, ${engine.none || 0} that need the AI judge, ${engine.unknown || 0} not measured.`] : [])
  ].join('\n');
};

// What the player has said they want, and what they have lately taken and
// passed — the nearest thing a guest has to reading the room.
const wantsOf = (room, wishes) => {
  const said = listOf(room?.wishes).filter(wish => oneLine(wish?.text)).slice(-wishes).map(wish => `- "${quoted(wish.text, QUOTED.wish)}"`);
  const steered = (status) => {
    const names = [];
    for (const offer of listOf(room?.offers)) {
      if (offer?.status !== status || (offer.kind !== 'add' && offer.kind !== 'crown')) continue;
      const card = cardAt(room, offer.cardId);
      if (card && !names.includes(calledOf(card))) names.push(calledOf(card));
    }
    return names.slice(-QUOTED.steered);
  };
  const taken = steered('taken');
  const passed = steered('passed');
  if (!said.length && !taken.length && !passed.length) return '';
  return [
    'WHAT THE PLAYER WANTS',
    ...said,
    ...(taken.length ? [`Lately they took: ${taken.join(', ')}.`] : []),
    ...(passed.length ? [`They passed on: ${passed.join(', ')}.`] : [])
  ].join('\n');
};

// ─── The prompt: the table, the talk, the turn ──────────────────────────────

const SPREAD_SAID = Object.freeze({
  pack: 'the pack just opened',
  pool: 'dealt from the cards already opened',
  edhrec: 'dealt for this deck, with cards this commander\'s other decks play'
});

// The cards in view. `picking` is whether the reader may pick from them: an
// aside only looks, and is not told to do what it cannot.
const spreadOf = (room, spread, supportOf, withText, picking) => {
  const entries = isObject(spread) ? listOf(spread.cards).filter(entry => cardAt(room, entry?.cardId)).slice(0, QUOTED.spread) : [];
  if (!entries.length) return `ON THE TABLE\nNothing is dealt right now.${picking ? ' Name cards by their exact names, or use search.' : ''}`;
  const asked = isObject(spread.ask) ? `dealt for: ${describeAsk(spread.ask)}` : 'dealt for this deck';
  const lines = entries.map(entry => {
    const line = cardLine(cardAt(room, entry.cardId), room, { ref: entry.ref, supportOf, fresh: entry.fresh === true });
    // With the text off, a line is its seven facts: everything up to the
    // last separator.
    return clip(withText ? line : line.slice(0, line.lastIndexOf(' | ')), QUOTED.cardLine);
  });
  return [
    `ON THE TABLE — ${SPREAD_SAID[spread.source] || asked}`,
    withText ? SPREAD_COLUMNS : SPREAD_COLUMNS.slice(0, SPREAD_COLUMNS.lastIndexOf(' | ')),
    ...lines,
    picking ? `${SPREAD_FRESH}: pick at least one ~ card if it earns it.` : `${SPREAD_FRESH}.`,
    SPREAD_UNKNOWNS,
    ...(lines.some(line => line.includes(' | rule0: ')) ? [SPREAD_RULE_ZERO] : [])
  ].join('\n');
};

// "the player" in the middle of a sentence, "The player" at the head of one.
const atStart = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const speakerOf = (from, persona, playerName) => {
  if (from === 'player') return atStart(playerName);
  if (from === persona.id) return `${persona.short} (you)`;
  const guest = guestOf(from);
  return guest ? guest.short : 'The app';
};

const talkLines = (room, persona, playerName) => listOf(room?.transcript)
  .filter(line => isObject(line) && oneLine(line.text))
  .slice(-QUOTED.talk)
  .map(line => {
    const speaker = speakerOf(line.from, persona, playerName);
    const to = line.to === 'player' ? playerName : line.to === persona.id ? 'you' : guestOf(line.to)?.short;
    return `${speaker}${to && line.to !== line.from ? `, to ${to}` : ''}: ${clip(line.text, QUOTED.talkLine)}`;
  });

const offerSaid = (room, offer, spread) => {
  if (!isObject(offer)) return '';
  const card = cardAt(room, offer.cardId);
  const ref = card ? listOf(spread?.cards).find(entry => entry?.cardId === card.id)?.ref : null;
  const named = card ? `${calledOf(card)}${ref ? ` (${ref})` : ''}` : '';
  // An open offer of a card only Rule 0 lets in is waiting on the player,
  // not refused: an aside that heard "refused" would gloat at it (0.97.0).
  const leave = offer.status !== 'refused' && card && ruleZeroOn(room)
    && outsideNotes(card, offer.kind === 'crown' ? 'commander' : 'main').length > 0;
  const refused = offer.status === 'refused' ? ' — the table refused it' : leave ? ' — a Rule 0 card, for the player to agree to' : '';
  if (offer.kind === 'add' && named) return `${named}${refused}`;
  if (offer.kind === 'crown' && named) return `${named} as commander${refused}`;
  if (offer.kind === 'cut' && named) return `cutting ${named}`;
  if (offer.kind === 'rule' && isObject(offer.rule) && Object.hasOwn(CONSTRAINT_KINDS, offer.rule.kind)) {
    return `the rule "${CONSTRAINT_KINDS[offer.rule.kind].describe(offer.rule.params)}"`;
  }
  if (offer.kind === 'name' && oneLine(offer.name)) return `the name "${quoted(offer.name, QUOTED.deckNameOffered)}"`;
  return '';
};

const turnOf = (room, { role, scratch, refusals, leadSaid, leadOffers, leadId, spread }, withScratch) => {
  const lines = [];
  if (role === 'aside') {
    const lead = guestOf(leadId) || guestOf(listOf(leadOffers).find(isObject)?.by);
    const who = lead ? lead.short : 'Another guest';
    const offered = listOf(leadOffers).map(offer => offerSaid(room, offer, spread)).filter(Boolean);
    if (oneLine(leadSaid)) lines.push(`${who} just said: "${quoted(leadSaid, QUOTED.said)}"`);
    if (offered.length) lines.push(`${who} offered: ${offered.join('; ')}.`);
  }
  const noted = withScratch && typeof scratch === 'string' && scratch.trim()
    ? scratch.replace(/\p{Cc}+/gu, match => (match.includes('\n') ? '\n' : ' ')).trim().slice(0, QUOTED.scratch)
    : '';
  if (noted) lines.push(noted);
  const refused = listOf(refusals).map(one => (typeof one === 'string' ? one : one?.text)).map(text => clip(text, QUOTED.refusal)).filter(Boolean).slice(0, QUOTED.refusals);
  if (refused.length) lines.push('The app said no:', ...refused.map(text => `- ${text}`));
  return lines.length ? ['THIS TURN SO FAR', ...lines].join('\n') : '';
};

const askedFor = (room, role) => {
  if (role === 'theme') return themeGoalOf(room)?.label || 'cards on theme';
  return Object.hasOwn(ROW_WORDS, role) ? ROW_WORDS[role] : 'cards for the deck';
};

const nowOf = (room, persona, playerName, { role, trigger, leadId, leadOffers }, count) => {
  if (role === 'aside') {
    const lead = guestOf(leadId) || guestOf(listOf(leadOffers).find(isObject)?.by);
    return `NOW\nSay one short thing about what ${lead ? lead.short : 'the other guest'} just offered — where you disagree, or what amuses you. Do not repeat them.`;
  }
  const kind = trigger.kind;
  const lines = [];
  if (kind === 'message') {
    const aimed = trigger.to === persona.id ? ' to you' : trigger.to && guestOf(trigger.to) ? ` to ${guestOf(trigger.to).short}` : '';
    lines.push(`${atStart(playerName)} says${aimed}: "${quoted(trigger.text, QUOTED.said)}"`, 'Answer them. If they asked for cards, offer some.');
  } else if (kind === 'pack') {
    lines.push('A pack has just been opened, and every card in it is on the table above.', 'Say what you make of it, and offer the cards you would put in the deck.');
  } else if (kind === 'crown') {
    const card = cardAt(room, trigger.cardId) || commanderOf(room);
    lines.push(`${atStart(playerName)} has just crowned ${card ? card.name : 'a commander'} to lead the deck.`, 'Say what you make of that, and offer what you would build around it.');
  } else if (kind === 'ask') {
    lines.push(`${atStart(playerName)} asks you for ${askedFor(room, trigger.role)}.`, 'Offer the best of what is on the table for that, and say why in a line.');
  } else if (kind === 'brief') {
    lines.push('The brief above has just been dealt.', 'Say what you make of it. You may offer one rule of your own.');
  } else if (kind === 'finish') {
    lines.push(`The deck is finished at ${count} cards.`, 'Give your verdict in a line, and offer a name for it.');
  } else {
    lines.push('Say what you make of the table as it stands.');
  }
  return ['NOW', ...lines].join('\n');
};

// A trigger as the prompt and the turn read it, whatever was handed over.
const triggerOf = (trigger) => {
  const given = isObject(trigger) ? trigger : {};
  return {
    kind: typeof given.kind === 'string' ? given.kind : '',
    text: typeof given.text === 'string' ? given.text : '',
    role: typeof given.role === 'string' ? given.role : '',
    cardId: typeof given.cardId === 'string' ? given.cardId : '',
    to: typeof given.to === 'string' ? given.to : ''
  };
};

// ─── The prompt: making it fit ──────────────────────────────────────────────

// What is given up, in order, when the prompt will not fit. The first steps
// are the ones the layout promises: who added the deck's latest cards, the
// talk from its oldest line, the list of what the deck already holds, the
// turn's scratch. An ordinary room never gets past
// them. The rest are for the room that is extraordinary in every direction
// at once — fourteen rules, fifteen two-faced cards, eight long wishes — so
// that the limit holds there too.
const tighter = (keep) => {
  if (keep.adds) return { ...keep, adds: false };
  if (keep.talk > 0) return { ...keep, talk: keep.talk - 1 };
  if (keep.names) return { ...keep, names: false };
  if (keep.scratch) return { ...keep, scratch: false };
  if (keep.cardText) return { ...keep, cardText: false };
  if (keep.wishes > QUOTED.wishesTight) return { ...keep, wishes: QUOTED.wishesTight };
  if (keep.persona > QUOTED.personaTight) return { ...keep, persona: QUOTED.personaTight };
  return null;
};

const CUT_MARK = '\n[…]\n\n';

// A part of the prompt that comes in more than one size, made once a size:
// fitting the prompt asks for the same part again and again, and the deck's
// numbers are not worth working out thirteen times.
const sized = (make) => {
  const made = new Map();
  return (size) => {
    if (!made.has(size)) made.set(size, make(size));
    return made.get(size);
  };
};

/**
 * The whole prompt for one guest's turn, as one string of at most
 * `HANGOUT_LIMITS.promptChars` characters (`ctx.maxChars` asks for fewer).
 * Pure: the same room, guest and context give the same text.
 *
 * `ctx` is `{ role: 'lead' | 'aside', trigger: { kind, text?, role?, cardId?,
 * to? }, spread, scratch?, refusals?, leadSaid?, leadOffers?, leadId?,
 * profile?, stats?, skeleton?, supportOf? }`. `stats` and `skeleton` are
 * worked out from the room when they are not handed over. Every card of the
 * spread has to be in `room.cards`: a ref the room cannot look up is not
 * shown. '' for a guest id that is nobody's.
 */
export const compileHangoutPrompt = (room, guestId, ctx) => {
  const persona = guestOf(guestId);
  if (!persona) return '';
  const given = isObject(ctx) ? ctx : {};
  const role = given.role === 'aside' ? 'aside' : 'lead';
  const trigger = triggerOf(given.trigger);
  const profile = profileOf(given.profile);
  const playerName = profile.name || 'the player';
  const supportOf = typeof given.supportOf === 'function' ? given.supportOf : undefined;
  const spread = given.spread !== undefined ? given.spread : room?.spread;
  const talk = talkLines(room, persona, playerName);
  const count = deckCount(room);

  const table = tableOf(room, persona, profile);
  const brief = briefOf(room, supportOf);
  const deck = deckOf(room, { stats: given.stats, skeleton: given.skeleton, supportOf });
  const adds = latestAdds(room, persona);
  // An aside only looks at the lead's cards; it offers none, and is spared the list.
  const names = role === 'lead' ? namesInDeck(room) : '';
  const now = nowOf(room, persona, playerName, { ...given, role, trigger }, count);
  const frame = sized(max => frameOf(persona, playerName, max));
  const wants = sized(wishes => wantsOf(room, wishes));
  const onTable = sized(withText => spreadOf(room, spread, supportOf, withText, role === 'lead'));
  const turn = sized(withScratch => turnOf(room, { ...given, role, spread }, withScratch));
  const body = (keep) => [
    frame(keep.persona),
    TABLE_RULES,
    role === 'aside' ? ASIDE_REPLY : ruleZeroOn(room) ? LEAD_REPLY_RULE_ZERO : LEAD_REPLY,
    table,
    brief,
    [deck, keep.names && names, keep.adds && adds].filter(Boolean).join('\n'),
    wants(keep.wishes),
    onTable(keep.cardText),
    keep.talk > 0 ? ['THE TALK SO FAR', ...talk.slice(-keep.talk)].join('\n') : '',
    turn(keep.scratch)
  ].filter(Boolean).join('\n\n');

  const asked = Number(given.maxChars);
  const limit = Number.isFinite(asked) ? Math.min(HANGOUT_LIMITS.promptChars, Math.max(SMALLEST_PROMPT, Math.floor(asked))) : HANGOUT_LIMITS.promptChars;
  let keep = { adds: true, names: true, talk: talk.length, scratch: true, cardText: true, wishes: QUOTED.wishes, persona: QUOTED.persona };
  let text = `${body(keep)}\n\n${now}`;
  while (text.length > limit) {
    const next = tighter(keep);
    if (!next) break;
    keep = next;
    text = `${body(keep)}\n\n${now}`;
  }
  if (text.length <= limit) return text;
  // Nothing left to give up whole. What just happened is the one part a
  // reply cannot do without, so the cut is made above it.
  return `${body(keep).slice(0, Math.max(0, limit - now.length - CUT_MARK.length))}${CUT_MARK}${now}`;
};

// ─── Reading a reply ────────────────────────────────────────────────────────

// The other names a model reaches for. A reply is read for what it meant:
// "add" is a pick, "remove" is a cut.
const TOOL_SAID = Object.freeze({
  pick: 'pick', picks: 'pick', add: 'pick', offer: 'pick', suggest: 'pick',
  cut: 'cut', remove: 'cut', drop: 'cut',
  crown: 'crown', commander: 'crown',
  rule: 'rule', constraint: 'rule',
  react: 'react', reaction: 'react',
  name: 'name', rename: 'name', title: 'name',
  search: 'search', find: 'search', lookup: 'search'
});

// The tool an action names: under `tool`, or under one of the keys other
// schemas use for it. `name` is read last — it is the function-call shape's
// key for the tool, and in ours the deck name a `name` action offers, which
// always has its `tool` beside it.
const toolSaid = (action) => {
  if (!isObject(action)) return '';
  const said = action.tool ?? action.action ?? action.type ?? action.name;
  return typeof said === 'string' ? oneLine(said).toLowerCase() : '';
};

// An action's arguments: under `args`, under `arguments`, or laid flat
// beside the tool's name.
const argsOf = (action) => {
  if (isObject(action.args)) return action.args;
  if (isObject(action.arguments)) return action.arguments;
  return action;
};

const REF_ALONE = /^c(\d{1,2})~?$/i;
// A model sometimes hands back more of the line than the ref: "c3 | Blood
// Artist", "c3: Blood Artist", "Blood Artist (c3)".
const REF_LEADS = /^c(\d{1,2})~?(?=\s*[|:(—–-]|\s+\S)/i;
const REF_TRAILS = /\(c(\d{1,2})~?\)$/i;

// What a reply points at: a ref on the table, or a card's name.
const pointerOf = (value) => {
  const text = typeof value === 'string' ? oneLine(value) : '';
  if (!text) return null;
  const ref = text.match(REF_ALONE) || text.match(REF_LEADS) || text.match(REF_TRAILS);
  if (ref) return { ref: `c${Number(ref[1])}` };
  const name = text.replace(/["\u201C\u201D]/g, '').trim().slice(0, QUOTED.cardName).trim();
  return name ? { name } : null;
};

// What a model calls doing nothing.
const NO_ACTION = new Set(['pass', 'none', 'nothing', 'skip', 'noop', 'no-op', 'wait']);

// The pointers an action handed over, as text. A model does not always send
// the list of strings it was shown: a card arrives as `{ ref: "c1" }` or
// `{ name: "…" }`, and several refs arrive in one string ("c1, c4"). Both
// are read as what they plainly mean. A string that is not all refs is left
// whole — a card's name may have a comma in it.
const REFS_LISTED = /^\s*c\d{1,2}~?(?:\s*[,;&]\s*c\d{1,2}~?|\s+and\s+c\d{1,2}~?|\s+c\d{1,2}~?)+\s*$/i;
const pointerText = (item) => {
  if (typeof item === 'string') return REFS_LISTED.test(item) ? item.match(/c\d{1,2}~?/gi) : [item];
  if (!isObject(item)) return [];
  const said = [item.ref, item.id, item.card, item.name].find(value => typeof value === 'string' && value.trim());
  return said ? [said] : [];
};
const stringsOf = (...values) => {
  for (const value of values) {
    if (typeof value === 'string' || isObject(value)) return pointerText(value);
    if (Array.isArray(value)) return value.flatMap(pointerText);
  }
  return [];
};

const NOTHING_SAID = new Set(['', 'null', 'none', 'nothing', 'n/a', 'nobody']);

const toSaid = (value) => {
  const text = typeof value === 'string' ? oneLine(value) : '';
  const low = text.toLowerCase();
  if (NOTHING_SAID.has(low) || ['table', 'everyone', 'all'].includes(low)) return null;
  if (['player', 'the player', 'you', 'user'].includes(low)) return 'player';
  return text.slice(0, 64);
};

const roleSaid = (value) => {
  const role = typeof value === 'string' ? oneLine(value).toLowerCase() : '';
  return ROLES.includes(role) ? role : null;
};

// A deck's name as an offer carries it: one line, no quotation marks round
// it, forty characters.
const deckNameSaid = (value) => (typeof value === 'string'
  ? oneLine(value).replace(/^["'\u201C\u201D]+|["'\u201C\u201D]+$/g, '').slice(0, QUOTED.deckNameOffered).trim()
  : '');

const namesATool = (action) => Object.hasOwn(TOOL_SAID, toolSaid(action));

// A reply as the object it should have been: a bare array is its actions, a
// single action is a list of one (and keeps the line written beside it), and
// a reply wrapped in a list is unwrapped.
const replyOf = (parsed) => {
  if (Array.isArray(parsed)) {
    const only = parsed.length === 1 && isObject(parsed[0]) ? parsed[0] : null;
    if (only && ('actions' in only || ('say' in only && !namesATool(only)))) return only;
    return { actions: parsed };
  }
  if (!('actions' in parsed) && namesATool(parsed)) return { ...parsed, actions: [parsed] };
  return parsed;
};

/**
 * A raw reply — a model's, or the scripted partner's — as the room reads it:
 * `{ ok, say, to, mood, remember, reads, effects, dropped }`.
 *
 * `say` is clamped to its word limit; `to` is 'player', a name to be matched
 * against the guests, or null; `mood` is one of MOODS. `reads` holds at most
 * one `{ tool: 'search', args }` (the ask already cleaned), `effects` the
 * understood actions — `pick { cards, why, role }`, `cut { cards, why }`,
 * `crown { card, why }`, `rule { rule, why }`, `react { card, feeling }`,
 * `name { name }`, a card being `{ ref }` or `{ name }` — and `dropped` what
 * was not understood, with the reason. An aside may only speak and react.
 *
 * `ok` is whether there is anything to act on: a reply that tried to act and
 * was understood in no part is not ok, whatever it said beside; neither is a
 * reply with nothing in it, nor one of which only a fragment parsed.
 */
export const normalizeHangoutReply = (parsed, { role = 'lead' } = {}) => {
  const aside = role === 'aside';
  const unread = (reason) => ({ ok: false, say: '', to: null, mood: 'idle', remember: null, reads: [], effects: [], dropped: [{ tool: null, reason }] });
  if (parsed === null || typeof parsed !== 'object') return unread('not a reply');
  if (isJsonFragment(parsed)) return unread('only part of the reply could be read');

  const reply = replyOf(parsed);
  const said = reply.say ?? reply.reply ?? reply.dialogue ?? reply.message;
  const say = clip(clampWords(typeof said === 'string' ? said : '', aside ? HANGOUT_LIMITS.asideWords : HANGOUT_LIMITS.sayWords), 420);
  const mood = typeof reply.mood === 'string' && MOODS.includes(reply.mood.trim().toLowerCase()) ? reply.mood.trim().toLowerCase() : 'idle';
  const noted = typeof reply.remember === 'string' ? clampWords(reply.remember, QUOTED.remember) : '';
  const remember = aside || NOTHING_SAID.has(noted.toLowerCase()) ? null : noted;

  const actions = Array.isArray(reply.actions) ? reply.actions : isObject(reply.actions) ? [reply.actions] : [];
  const reads = [];
  const effects = [];
  const dropped = [];
  let picks = 0;
  let names = 0;
  const once = new Set();

  // A pointer that may be kept: a ref always, a typed name while the turn
  // has names left.
  const pointed = (value, tool) => {
    const pointer = pointerOf(value);
    if (!pointer) return null;
    if (pointer.name) {
      if (names >= HANGOUT_LIMITS.typedNames) {
        dropped.push({ tool, reason: `more than ${HANGOUT_LIMITS.typedNames} typed names` });
        return null;
      }
      names += 1;
    }
    return pointer;
  };
  const why = (args) => clampWords(typeof args.why === 'string' ? args.why : typeof args.reason === 'string' ? args.reason : '', QUOTED.why);

  for (const action of actions) {
    const called = toolSaid(action);
    const tool = Object.hasOwn(TOOL_SAID, called) ? TOOL_SAID[called] : null;
    if (!tool) {
      // "pass", "none": a guest saying it has nothing to do is not a guest
      // that tried to do something and could not be read.
      if (!NO_ACTION.has(called)) dropped.push({ tool: called || null, reason: 'not a tool' });
      continue;
    }
    if (aside && tool !== 'react') {
      dropped.push({ tool, reason: 'an aside only speaks and reacts' });
      continue;
    }
    if (effects.length + reads.length >= HANGOUT_LIMITS.actions) {
      dropped.push({ tool, reason: `more than ${HANGOUT_LIMITS.actions} actions` });
      continue;
    }
    const args = argsOf(action);

    if (tool === 'search') {
      if (reads.length) dropped.push({ tool, reason: 'one search a turn' });
      else reads.push({ tool, args: normalizeAsk(args) });
    } else if (tool === 'pick' || tool === 'cut') {
      const cards = [];
      for (const value of stringsOf(args.cards, args.card, args.names, args.name)) {
        if (tool === 'pick' && picks >= HANGOUT_LIMITS.picks) {
          dropped.push({ tool, reason: `more than ${HANGOUT_LIMITS.picks} picks` });
          break;
        }
        const pointer = pointed(value, tool);
        if (!pointer) continue;
        cards.push(pointer);
        if (tool === 'pick') picks += 1;
      }
      if (!cards.length) dropped.push({ tool, reason: 'no cards' });
      else if (tool === 'pick') effects.push({ tool, cards, why: why(args), role: roleSaid(args.role) });
      else effects.push({ tool, cards, why: why(args) });
    } else if (tool === 'crown') {
      const card = once.has(tool) ? null : pointed(stringsOf(args.card, args.cards, args.name)[0], tool);
      if (!card) dropped.push({ tool, reason: once.has(tool) ? 'one commander a turn' : 'no card' });
      else {
        once.add(tool);
        effects.push({ tool, card, why: why(args) });
      }
    } else if (tool === 'rule') {
      // A rule's params sit under `params`, or flat beside its kind.
      const rule = normalizeConstraint({ kind: args.kind ?? args.rule, params: isObject(args.params) ? args.params : args });
      if (!rule) dropped.push({ tool, reason: 'not a rule the room has' });
      else effects.push({ tool, rule: { kind: rule.kind, params: rule.params }, why: why(args) });
    } else if (tool === 'react') {
      const feeling = typeof args.feeling === 'string' ? args.feeling.trim().toLowerCase() : '';
      const card = FEELINGS.includes(feeling) ? pointed(stringsOf(args.card, args.cards, args.name)[0], tool) : null;
      if (!card) dropped.push({ tool, reason: FEELINGS.includes(feeling) ? 'no card' : 'not a feeling' });
      else effects.push({ tool, card, feeling });
    } else {
      const name = once.has(tool) ? '' : deckNameSaid(args.name ?? args.title);
      if (!name) dropped.push({ tool, reason: once.has(tool) ? 'one name a turn' : 'no name' });
      else {
        once.add(tool);
        effects.push({ tool, name });
      }
    }
  }

  // An aside is a remark with, at most, a look on its face: what it was not
  // allowed to do is dropped, and the remark stands.
  //
  // A lead that tried to put CARDS on the table and was understood in no part
  // has not answered — its line ("take these three!") points at nothing. But a
  // look that could not be read ("feeling: excited") is only a look: the
  // line beside it is a whole answer, and asking the model again over it is a
  // second bill for the same habit, with the good line thrown away at the end.
  const understood = effects.length + reads.length;
  const onlyLooksLost = dropped.every(lost => lost.tool === 'react');
  const ok = aside ? say !== '' || understood > 0 : understood > 0 || (say !== '' && onlyLooksLost);
  return { ok, say, to: toSaid(reply.to), mood, remember, reads, effects, dropped };
};

// ─── The gate ───────────────────────────────────────────────────────────────

const namesOfCard = (card) => [card.name, card.frontName || frontNameOf(card.name)];
const faceNamesOf = (card) => listOf(card.cardFaces).map(face => face?.name);

// Every card the room can put a name to without asking anybody: the cards on
// the table first, then the deck, then everything else it holds. Full and
// front-face names are claimed before any back face, so a back face never
// answers for another card's name.
const localNames = (room, spread) => {
  const tiers = [
    listOf(spread?.cards).map(entry => cardAt(room, entry?.cardId)),
    deckCardsOf(room).map(seat => seat.card),
    isObject(room?.cards) ? Object.values(room.cards) : []
  ].map(tier => tier.filter(isCard));
  const index = new Map();
  const file = (name, card) => {
    const key = fold(name);
    if (key && !index.has(key)) index.set(key, card);
  };
  for (const tier of tiers) for (const card of tier) namesOfCard(card).forEach(name => file(name, card));
  for (const tier of tiers) for (const card of tier) faceNamesOf(card).forEach(name => file(name, card));
  return index;
};

// The card a looked-up name came back as. `cardsByName` is keyed by the
// spelling that was asked for, as `resolveNames` hands it over (a map with
// no prototype), or is a Map; a spelling is matched exactly, then folded.
const lookedUp = (cardsByName, name) => {
  const entries = cardsByName instanceof Map ? [...cardsByName] : isObject(cardsByName) ? Object.entries(cardsByName) : [];
  const key = fold(name);
  const hit = entries.find(([spelling]) => spelling === name) || entries.find(([spelling]) => fold(spelling) === key);
  return hit && isCard(hit[1]) ? hit[1] : null;
};

/**
 * The typed names in a reply's effects that the room cannot answer for by
 * itself — a pick or a crown of a card that is not on the table, in the deck
 * or among the cards opened — each once, as typed: the names worth the one
 * lookup a turn allows.
 */
export const namesToResolve = (room, effects, { spread } = {}) => {
  const known = localNames(room, spread);
  const asked = new Map();
  for (const effect of listOf(effects)) {
    const pointers = effect?.tool === 'pick' ? listOf(effect.cards) : effect?.tool === 'crown' ? [effect.card] : [];
    for (const pointer of pointers) {
      const name = typeof pointer?.name === 'string' ? pointer.name : '';
      const key = fold(name);
      if (key && !known.has(key) && !asked.has(key)) asked.set(key, name);
    }
  }
  return [...asked.values()].slice(0, HANGOUT_LIMITS.typedNames);
};

// Offer ids come from the caller's generator, or count up from the one id it
// gave; with neither they are made from the beat and the guest.
const idsFrom = (id, stem) => {
  let made = 0;
  return () => {
    made += 1;
    if (typeof id === 'function') {
      try {
        const next = id();
        if (typeof next === 'string' && next) return next;
      } catch { /* the counted id below will do */ }
    }
    return `${typeof id === 'string' && id ? id : stem}-${made}`;
  };
};

const sameParams = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A reply's effects as what the room may show: `{ offers, reactions,
 * refusals, cards }`.
 *
 * A ref is the spread's card; a typed name is a card the room already holds
 * or one in `cardsByName` (what the turn's one `resolveNames` call brought
 * back). Every pick and crown goes through `admitCard` as a guest's: one let
 * in is an open Offer; one refused is listed in `refusals` in the app's own
 * words, and at most one of them — a break of the brief for preference — is
 * also kept as an Offer with `status: 'refused'`, to be shown struck
 * through. A name that is no card is refused the same way and becomes
 * nothing (`unchecked` lists the names nobody could look up, so they are not
 * called unreal). A `rule` is read by `normalizeConstraint`; a `cut` must
 * name a card of the ninety-nine. A pick of a card somebody is already
 * offering becomes a reaction instead of a second offer. `cards` are the
 * looked-up cards an offer uses, for the room to learn. `wished` lists the
 * kinds of rule the player's own message asked for: "only what we opened" is
 * offered back to a player who asked for it, and to nobody else. Never throws.
 */
export const gateEffects = (room, guestId, effects, { spread, cardsByName, unchecked, id, supportOf, wished } = {}) => {
  const beat = beatOf(room);
  const known = localNames(room, spread);
  const notChecked = new Set(listOf(unchecked).map(fold));
  const askedFor = new Set(listOf(wished).filter(kind => typeof kind === 'string'));
  const nextId = idsFrom(id, `offer-${beat}-${guestId}`);
  const open = listOf(room?.offers).filter(offer => isObject(offer) && offer.status === 'open');
  const onOffer = (kind, card) => open.some(offer => offer.kind === kind && keyOf(cardAt(room, offer.cardId)) === keyOf(card));
  const onTable = new Set(listOf(spread?.cards).map(entry => entry?.cardId));

  const offers = [];
  const refusals = [];
  const turnedDown = [];          // refused picks and crowns, one of which is shown struck through
  const felt = new Map();         // card id → feeling; what the guest said outright outranks what was inferred
  const learnt = new Map();
  const done = new Set();
  const offer = (kind, fields) => ({
    id: nextId(), beat, by: guestId, kind, cardId: null, rule: null, name: null, why: '', role: null, votes: {},
    status: 'open', refusal: null, ...fields
  });
  const first = (mark) => {
    if (done.has(mark)) return false;
    done.add(mark);
    return true;
  };
  const learn = (card) => {
    if (!cardAt(room, card.id)) learnt.set(card.id, card);
  };

  // What a pointer points at: the card, or the sentence that says why not.
  const locate = (pointer) => {
    if (typeof pointer?.ref === 'string') {
      const card = cardAt(room, listOf(spread?.cards).find(entry => entry?.ref === pointer.ref)?.cardId);
      return card ? { card } : { refusal: { code: 'unknown-ref', text: `Skipped "${pointer.ref}" — no card on the table has that number.`, cardId: null } };
    }
    const name = typeof pointer?.name === 'string' ? pointer.name : '';
    if (!fold(name)) return {};
    // The room's own card first: it is the printing in hand, and the one the
    // brief's prices and sets are held against.
    const card = known.get(fold(name)) || lookedUp(cardsByName, name);
    if (card) return { card };
    return {
      refusal: notChecked.has(fold(name))
        ? { code: 'unchecked', text: `Skipped "${name}" — Scryfall is not answering, so the name could not be checked.`, cardId: null }
        : { code: 'unknown-card', text: `Skipped "${name}" — no card by that name.`, cardId: null }
    };
  };

  // The row an add would be filed under. A guest that says "here is your
  // ramp" has its card filed as ramp — the search that dealt it knew more
  // than the card's own words do — but nobody talks a spell into the lands.
  const rowFor = (card, said) => {
    if (isLand(card)) return 'land';
    const own = roleOf(card);
    if (said && (said !== 'land' || own === 'land')) return said;
    // What the table was dealt for, for a card that is on it — whether the
    // guest pointed at its ref or wrote its name out.
    const asked = onTable.has(card.id) ? spread?.ask?.role : null;
    if (typeof asked === 'string' && ROLES.includes(asked) && asked !== 'land' && asked !== 'other') return asked;
    if (own !== 'other') return own;
    return themeGoalOf(room)?.counts(card) ? 'theme' : 'other';
  };

  const propose = (kind, pointer, { why = '', role = null } = {}) => {
    const found = locate(pointer);
    if (!found.card) {
      if (found.refusal) refusals.push(found.refusal);
      return;
    }
    const { card } = found;
    if (!first(`${kind}|${keyOf(card)}`)) return;
    if (onOffer(kind, card)) {
      // Somebody is already offering it. A second offer would be the same
      // card twice in the tray; a nod says the same thing.
      if (kind === 'add' && !felt.has(card.id)) felt.set(card.id, 'want');
      return;
    }
    const admit = admitCard(card, room, { source: 'guest', as: kind === 'crown' ? 'commander' : 'main', supportOf });
    const fields = { cardId: card.id, why, role: kind === 'add' ? rowFor(card, role) : null };
    if (admit.ok) {
      learn(card);
      offers.push(offer(kind, fields));
      return;
    }
    if (kind === 'add' && admit.code === 'singleton') {
      // The deck has it already. A guest naming it again is agreeing with the
      // deck, not offering anything: no struck-through pick, and no notice
      // telling the player what Commander's one-copy rule is.
      if (cardAt(room, card.id) && !felt.has(card.id)) felt.set(card.id, 'want');
      return;
    }
    refusals.push({ code: admit.code, text: admit.reason, cardId: card.id });
    turnedDown.push({ kind, card, fields, refusal: { code: admit.code, reason: admit.reason } });
  };

  for (const effect of listOf(effects)) {
    try {
      if (effect?.tool === 'pick') {
        listOf(effect.cards).forEach(pointer => propose('add', pointer, { why: oneLine(effect.why), role: roleSaid(effect.role) }));
      } else if (effect?.tool === 'crown') {
        if (first('crown')) propose('crown', effect.card, { why: oneLine(effect.why) });
      } else if (effect?.tool === 'cut') {
        for (const pointer of listOf(effect.cards)) {
          const found = locate(pointer);
          const shown = found.card ? calledOf(found.card) : pointer?.name || pointer?.ref || 'that card';
          const seat = found.card ? deckCardsOf(room).find(one => one.slot === 'main' && keyOf(one.card) === keyOf(found.card)) : null;
          if (!seat) {
            refusals.push({ code: 'not-in-deck', text: `Skipped cutting "${shown}" — it is not one of the deck's ninety-nine.`, cardId: found.card?.id ?? null });
          } else if (first(`cut|${seat.cardId}`) && !onOffer('cut', seat.card)) {
            offers.push(offer('cut', { cardId: seat.cardId, why: oneLine(effect.why) }));
          }
        }
      } else if (effect?.tool === 'rule') {
        const rule = normalizeConstraint({ ...(isObject(effect.rule) ? effect.rule : {}), by: guestId });
        if (!rule || !first(`rule|${rule.kind}`)) continue;
        if (rule.kind === 'opened' && !askedFor.has('opened')) {
          // Packs are for fun and never a fence, unless the player builds
          // one. A guest who only hands back the rule the player has just
          // asked for in so many words is not building it: the offer is
          // still the player's to take.
          refusals.push({ code: 'rule', text: `Skipped the "${CONSTRAINT_KINDS.opened.label}" rule — that one is yours alone to set.`, cardId: null });
          continue;
        }
        const standing = normalizeConstraints(room?.brief?.constraints).find(one => one.kind === rule.kind);
        const offered = open.some(one => one.kind === 'rule' && one.rule?.kind === rule.kind && sameParams(one.rule.params, rule.params));
        if ((standing && sameParams(standing.params, rule.params)) || offered) continue;
        offers.push(offer('rule', { rule, why: oneLine(effect.why) }));
      } else if (effect?.tool === 'name') {
        const name = deckNameSaid(effect.name);
        const taken = name === oneLine(room?.deck?.name) || open.some(one => one.kind === 'name' && one.name === name);
        if (name && !taken && first('name')) offers.push(offer('name', { name }));
      } else if (effect?.tool === 'react') {
        const found = locate(effect.card);
        // A feeling about a card nobody can see has nothing to be shown on.
        if (found.card && cardAt(room, found.card.id) && FEELINGS.includes(effect.feeling)) felt.set(found.card.id, effect.feeling);
      }
    } catch { /* one effect that cannot be read does not cost the turn the rest */ }
  }

  const shown = turnedDown.find(one => Object.hasOwn(CONSTRAINT_KINDS, one.refusal.code)) || turnedDown[0];
  if (shown) {
    learn(shown.card);
    offers.push(offer(shown.kind, { ...shown.fields, status: 'refused', refusal: shown.refusal }));
  }
  return {
    offers,
    reactions: [...felt].map(([cardId, feeling]) => ({ cardId, feeling })),
    refusals,
    cards: [...learnt.values()]
  };
};

// ─── When the model does not answer ─────────────────────────────────────────

const FAILURE_OF = Object.freeze({
  [AI_FAILURE.TIMEOUT]: HANGOUT_FAILURE.TIMEOUT,
  [AI_FAILURE.RATE_LIMIT]: HANGOUT_FAILURE.RATE_LIMIT,
  [AI_FAILURE.REFUSAL]: HANGOUT_FAILURE.REFUSAL,
  [AI_FAILURE.MALFORMED]: HANGOUT_FAILURE.UNREADABLE,
  // A reply with nothing in it is a reply nobody can read.
  [AI_FAILURE.EMPTY]: HANGOUT_FAILURE.UNREADABLE,
  [AI_FAILURE.UNCONFIGURED]: HANGOUT_FAILURE.UNCONFIGURED,
  [AI_FAILURE.UNREACHABLE]: HANGOUT_FAILURE.UNREACHABLE,
  [AI_FAILURE.AUTH]: HANGOUT_FAILURE.AUTH,
  [AI_FAILURE.NOT_FOUND]: HANGOUT_FAILURE.NOT_FOUND,
  [AI_FAILURE.SERVER]: HANGOUT_FAILURE.SERVER,
  // 0.101 — the provider answered and said no: to the settings, the bill or
  // the length. It is not a problem on its side, which is what this said.
  [AI_FAILURE.REJECTED]: HANGOUT_FAILURE.REJECTED,
  [AI_FAILURE.CREDIT]: HANGOUT_FAILURE.REJECTED,
  [AI_FAILURE.TOO_LONG]: HANGOUT_FAILURE.REJECTED
});

const failed = (kind) => Object.assign(new Error(`A guest's turn failed (${kind}).`), { hangoutFailure: kind });

/**
 * Which kind of failure an error from a guest's model call is — one of
 * `HANGOUT_FAILURE` — read from the error as `classifyAiFailure` reads it.
 * null for a request that was abandoned (`stale`): the room moved on, and
 * that is nobody's failure.
 */
export const classifyHangoutFailure = (error) => {
  if (error?.stale) return null;
  if (typeof error?.hangoutFailure === 'string') return error.hangoutFailure;
  // A reply that would not parse is a reply — the model answered, and badly.
  // The parser's errors are the engine's own and worded a dozen ways
  // ("Unterminated string in JSON…", "Bad control character…"); what they
  // ARE is enough to name them, without matching each wording.
  if (unparsed(error)) return HANGOUT_FAILURE.UNREADABLE;
  return FAILURE_OF[classifyAiFailure(error)] || HANGOUT_FAILURE.UNKNOWN;
};

/**
 * What to tell the player about a failed turn: `{ title, detail }`, out of
 * character, with the guest's short name where a name helps. It never
 * carries an error body, an address or a key — only what happened, and what
 * the table is doing about it.
 */
export const describeHangoutFailure = (kind, { name } = {}) => {
  const who = oneLine(name) || 'Your guest';
  const scripted = `${who} is answering from the script for now.`;
  switch (kind) {
    case HANGOUT_FAILURE.TIMEOUT:
      return { title: `${who}'s model took too long.`, detail: 'The cards are still on the table — pick from them, or ask again.' };
    case HANGOUT_FAILURE.RATE_LIMIT:
      return { title: 'The AI provider asked us to slow down.', detail: scripted };
    case HANGOUT_FAILURE.REFUSAL:
      return { title: 'The model declined that one.', detail: scripted };
    case HANGOUT_FAILURE.UNREADABLE:
      return { title: `${who}'s model sent something unreadable.`, detail: scripted };
    case HANGOUT_FAILURE.UNCONFIGURED:
      return { title: 'No AI provider is connected.', detail: 'The table runs on scripted lines until one is — AI setup is behind the provider button at the top of the room.' };
    case HANGOUT_FAILURE.UNREACHABLE:
      return { title: 'The AI provider could not be reached.', detail: scripted };
    case HANGOUT_FAILURE.AUTH:
      return { title: 'The AI provider turned the API key down.', detail: `${scripted} AI setup is behind the provider button at the top of the room.` };
    case HANGOUT_FAILURE.NOT_FOUND:
      return { title: 'The AI provider does not have that model.', detail: `${scripted} AI setup is behind the provider button at the top of the room.` };
    case HANGOUT_FAILURE.SERVER:
      return { title: 'The AI provider had a problem on its side.', detail: scripted };
    case HANGOUT_FAILURE.REJECTED:
      return { title: 'The AI provider refused the request.', detail: `${scripted} Test the connection in AI setup, behind the provider button at the top of the room.` };
    default:
      return { title: `${who}'s model did not answer.`, detail: scripted };
  }
};

// ─── The turn ───────────────────────────────────────────────────────────────

const UNREADABLE_NOTE = 'Your last reply could not be used. Reply again in full, with the one JSON object described above and nothing else.';
const AFTER_SEARCH = 'You have used your search. Your earlier reply is set aside: reply again in full, choosing from every card shown here and above.';
const SEARCH_FAILED = 'The search could not be run. Choose from the cards on the table, or name a card.';

const ABANDONED = Symbol('abandoned');

// An answer that came back and could not be parsed: cut off, wrapped in
// prose, not JSON at all.
const unparsed = (error) => error instanceof SyntaxError || /no json found/i.test(String(error?.message || ''));

// What comes back when there is nothing to say and nobody to blame.
const quietTurn = (calls = 0, spread = null) => ({
  say: '', to: null, mood: 'idle', remember: null, offers: [], reactions: [], refusals: [], cards: [], spread,
  calls, scripted: false, failure: null
});

// The room as it will stand once the cards this turn brought in are learnt:
// the prompt, the scripted partner and the gate all read cards by id.
const withCards = (room, cards, spread) => {
  const fresh = listOf(cards).filter(isCard);
  const base = isObject(room) ? room : {};
  if (!fresh.length && spread === base.spread) return base;
  return {
    ...base,
    cards: { ...(isObject(base.cards) ? base.cards : {}), ...Object.fromEntries(fresh.map(card => [card.id, card])) },
    spread
  };
};

// Who a reply is addressed to, as the room names them: the player, another
// guest at this table (by id, or by the name a model is likelier to write),
// or nobody.
const addressee = (room, guestId, to) => {
  if (to === 'player') return 'player';
  if (typeof to !== 'string' || !to) return null;
  const said = to.toLowerCase();
  const guest = listOf(room?.guests).filter(id => id !== guestId).map(guestOf).filter(Boolean)
    .find(one => [one.id, one.short, one.name].some(name => String(name).toLowerCase() === said));
  return guest ? guest.id : null;
};

const savedConfig = () => {
  try { return getAiConfig() || null; } catch { return null; }
};

const defaultStep = (prompt, opts) => callLlmForJson(null, prompt, opts);

// How long a guest's own search may take before the turn goes on without it.
// Not the model's deadline: the model is not what is being waited on.
const READ_PATIENCE_MS = 30000;

/**
 * One guest's turn. Resolves a WalkerTurn — `{ say, to, mood, remember,
 * offers, reactions, refusals, calls, scripted, failure }` — plus `cards`
 * (the CatCards the turn brought in that the room does not hold: search
 * results, looked-up names) and `spread` (the spread as the turn left it,
 * with a search's cards added).
 *
 * `deps`: `role` ('lead' | 'aside'), `spread`, `cards` (CatCards of that
 * spread the room has not learnt yet), `scripted`, `practice(room, guestId,
 * trigger, ctx)` → a raw reply, `step(prompt, opts)` → a parsed reply (by
 * default `callLlmForJson`), `read(call)` → `{ text, spread, cards }` (by
 * default `runReadTool` with these same deps), `resolveNames`, `supportOf`,
 * `config` (by default the saved AI config; null means no provider),
 * `signal`, `deadlineMs`, `now`, `id`, `profile`, `stats`, `skeleton`,
 * `leadSaid`, `leadOffers`, `leadId`.
 *
 * The scripted partner answers — through the same normaliser and the same
 * gate, with no model call — in Practice Mode, when `scripted` is set, when
 * the room has gone scripted or demoted this guest, and whenever the model
 * fails; a failure is also reported in `failure`. An abandoned turn
 * (`signal`) comes back empty with no failure. Never throws.
 */
export const runWalkerTurn = async (room, guestId, trigger, deps) => {
  const given = isObject(deps) ? deps : {};
  const startSpread = given.spread !== undefined ? given.spread : room?.spread ?? null;
  try {
    const persona = guestOf(guestId);
    // Nobody by that id is at any table: there is no voice to answer in.
    if (!persona) return quietTurn(0, startSpread);

    const role = given.role === 'aside' ? 'aside' : 'lead';
    const happened = triggerOf(trigger);
    const outer = given.signal && typeof given.signal.aborted === 'boolean' ? given.signal : null;
    const gone = () => outer?.aborted === true;
    const config = given.config === undefined ? savedConfig() : given.config;
    const base = withCards(room, given.cards, startSpread);

    const ctxFor = (spread, more = {}) => ({
      role, trigger: happened, spread, supportOf: given.supportOf, stats: given.stats, skeleton: given.skeleton,
      profile: given.profile, leadSaid: given.leadSaid, leadOffers: given.leadOffers, leadId: given.leadId, persona, ...more
    });

    const read = async (call, view, spread) => {
      try {
        const looked = typeof given.read === 'function'
          ? await given.read(call)
          : await runReadTool(view, call, { ...given, spread });
        if (!isObject(looked)) return null;
        return {
          text: typeof looked.text === 'string' ? looked.text : '',
          spread: isObject(looked.spread) ? looked.spread : spread,
          cards: listOf(looked.cards).filter(isCard)
        };
      } catch {
        return null;
      }
    };

    // From a reply nobody argues with any more to the turn the room is handed.
    const settle = async (reply, view, spread, brought, { calls, scripted, failure, wait = (promise) => promise }) => {
      const names = namesToResolve(view, reply.effects, { spread });
      let cardsByName = null;
      let unchecked = [];
      if (names.length) {
        let answer = null;
        if (typeof given.resolveNames === 'function') {
          // A lookup that fails, or that the turn's deadline overtakes, costs
          // the reply its typed names and nothing else: the picks made by ref
          // are still good, and the model was not the one that was slow.
          try { answer = await wait(Promise.resolve().then(() => given.resolveNames(names))); } catch { answer = null; }
        }
        if (isObject(answer)) {
          cardsByName = answer.byName instanceof Map || isObject(answer.byName)
            ? answer.byName
            : new Map(listOf(answer.cards).filter(isCard).flatMap(card => namesOfCard(card).map(name => [name, card])));
          // A name the lookup neither found nor called missing was never
          // checked — which is not the same as not existing. (A name it did
          // find is never asked about again, so only "missing" is told apart.)
          const missing = new Set(listOf(answer.notFound).map(fold));
          unchecked = names.filter(name => !missing.has(fold(name)));
        } else {
          unchecked = names;
        }
      }
      // The rules the player's own words asked for, as the table's ears
      // read them: the one thing that tells a rule handed back from a rule
      // a guest thought of.
      const wished = happened.kind === 'message' ? parseWish(happened.text).constraints.map(rule => rule.kind) : [];
      const gated = gateEffects(view, guestId, reply.effects, { spread, cardsByName, unchecked, id: given.id, supportOf: given.supportOf, wished });
      const learnt = new Map([...brought, ...gated.cards].map(card => [card.id, card]));
      return {
        say: reply.say,
        to: addressee(room, guestId, reply.to),
        mood: reply.mood,
        // A wish is only ever something the player has just said.
        remember: role === 'lead' && happened.kind === 'message' ? reply.remember : null,
        offers: gated.offers,
        reactions: gated.reactions,
        refusals: gated.refusals,
        cards: [...learnt.values()],
        spread,
        calls,
        scripted,
        failure
      };
    };

    const usable = (reply) => reply.ok && (reply.say !== '' || reply.effects.length > 0);

    // The scripted partner's answer: the same shape, the same reader, the
    // same gate, and its one search like anybody's.
    const scriptedTurn = async (calls, failure) => {
      const blank = { ...quietTurn(calls, startSpread), scripted: true, failure };
      if (typeof given.practice !== 'function') return blank;
      // The partner is handed the trigger as the caller wrote it: it may read
      // more of it than this file does.
      const told = isObject(trigger) ? trigger : happened;
      const speak = async (view, spread, more) => normalizeHangoutReply(await given.practice(view, guestId, told, ctxFor(spread, more)), { role });
      try {
        let view = base;
        let spread = startSpread;
        let brought = [];
        let reply = await speak(view, spread);
        if (role === 'lead' && reply.reads.length) {
          const looked = await read(reply.reads[0], view, spread);
          if (gone()) return quietTurn(calls, startSpread);
          if (looked) {
            spread = looked.spread;
            brought = looked.cards;
            view = withCards(view, brought, spread);
            reply = await speak(view, spread, { scratch: looked.text });
          }
        }
        if (gone()) return quietTurn(calls, startSpread);
        if (!usable(reply)) return { ...blank, spread };
        const turn = await settle(reply, view, spread, brought, { calls, scripted: true, failure });
        return gone() ? quietTurn(calls, startSpread) : turn;
      } catch {
        return blank;
      }
    };

    if (gone()) return quietTurn(0, startSpread);
    const scripted = given.scripted === true || config?.provider === 'practice' || room?.ai?.scripted === true
      || listOf(room?.ai?.demoted).includes(guestId);
    if (scripted) return await scriptedTurn(0, null);
    if (!isObject(config) || !config.provider) {
      const kind = HANGOUT_FAILURE.UNCONFIGURED;
      return await scriptedTurn(0, { kind, ...describeHangoutFailure(kind, { name: persona.short }) });
    }

    // ── The model's turn ──
    const step = typeof given.step === 'function' ? given.step : defaultStep;
    const allowed = Number(given.deadlineMs);
    const deadlineMs = Number.isFinite(allowed) && allowed > 0
      ? allowed
      : HANGOUT_LIMITS.turnDeadlineMs[config.provider === 'custom' ? 'custom' : 'hosted'];
    const controller = new AbortController();
    let timedOut = false;
    let calls = 0;
    let timer = null;
    const onGone = () => controller.abort();
    outer?.addEventListener?.('abort', onGone, { once: true });
    // Everything the turn waits on is raced against its own ending, so a
    // step that ignores the signal still cannot hold the turn past it.
    const ended = new Promise((_resolve, reject) => {
      controller.signal.addEventListener('abort', () => reject(ABANDONED), { once: true });
    });
    ended.catch(() => {});
    const wait = (promise) => Promise.race([promise, ended]);
    // THE DEADLINE IS THE MODEL'S. It runs while a model is being waited on
    // and at no other time — each call has the whole of it. A guest's own
    // search of Scryfall, between two calls, is not the model being slow; on
    // one clock for the whole turn, a slow search was reported as "the model
    // took too long" and counted against the guest.
    const ask = async (view, spread, more) => {
      const prompt = compileHangoutPrompt(view, guestId, ctxFor(spread, more));
      calls += 1;
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, deadlineMs);
      try {
        const parsed = await wait(Promise.resolve().then(() => step(prompt, {
          systemMessage: SYSTEM_MESSAGE, temperature: TEMPERATURE, purpose: 'hangout', persona: guestId, seat: null,
          config, signal: controller.signal, timeoutMs: deadlineMs, abortReason: 'the room moved on'
        })));
        return normalizeHangoutReply(parsed, { role });
      } catch (error) {
        // An answer nobody could parse is no reply — which is asked for
        // again, once, like any other reply nobody could read.
        if (error !== ABANDONED && unparsed(error)) return normalizeHangoutReply(null, { role });
        throw error;
      } finally {
        clearTimeout(timer);
        timer = null;
      }
    };
    // A search — or a name looked up — that outlasts its welcome has found
    // nothing. It is given as long as a model call is, and half a minute at most.
    const patience = Math.min(READ_PATIENCE_MS, deadlineMs);
    const patient = (looking) => new Promise((resolve) => {
      const giveUp = setTimeout(() => resolve(null), patience);
      Promise.resolve(looking).then(
        (looked) => { clearTimeout(giveUp); resolve(looked); },
        () => { clearTimeout(giveUp); resolve(null); }
      );
    });
    const mostCalls = role === 'aside' ? 1 : HANGOUT_LIMITS.callsPerTurn;

    let turn = null;
    let failure = null;
    try {
      let view = base;
      let spread = startSpread;
      let brought = [];
      let reply = await ask(view, spread);
      if (!reply.ok && calls < mostCalls) {
        reply = await ask(view, spread, { refusals: [UNREADABLE_NOTE] });
      } else if (reply.ok && reply.reads.length && calls < mostCalls) {
        // What the guest said and picked BEFORE it went looking. Should the
        // second call fail, that is still an answer, and the player gets it.
        const first = { reply, view, spread };
        const looked = await wait(patient(read(reply.reads[0], view, spread)));
        try {
          if (looked) {
            brought = looked.cards;
            // The table as it was, and the search's cards in the scratch
            // beside it: the same card is not shown under its ref twice.
            const shown = spread;
            spread = looked.spread;
            view = withCards(view, brought, spread);
            reply = await ask(view, shown, { scratch: `${looked.text}\n${AFTER_SEARCH}` });
          } else {
            reply = await ask(view, spread, { scratch: SEARCH_FAILED });
          }
          if (!usable(reply) && first.reply.effects.length) {
            ({ reply, view, spread } = first);
            brought = [];
          }
        } catch (error) {
          // Called off by the player: nothing is kept. Otherwise the model
          // failed the second time, having put cards on the table the first
          // — and those are still an answer. (A first reply that only said
          // "a moment" and went looking is not: its line points at nothing.)
          if (gone() || !first.reply.effects.length) throw error;
          ({ reply, view, spread } = first);
          brought = [];
        }
      }
      if (!usable(reply)) throw failed(HANGOUT_FAILURE.UNREADABLE);
      // A name lookup is given its patience and no more — and after a
      // deadline the turn's own signal is spent, so it is not raced against that.
      const lookup = controller.signal.aborted ? patient : (promise) => wait(patient(promise));
      turn = await settle(reply, view, spread, brought, { calls, scripted: false, failure: null, wait: lookup });
    } catch (error) {
      failure = error;
    } finally {
      if (timer !== null) clearTimeout(timer);
      outer?.removeEventListener?.('abort', onGone);
    }

    if (gone()) return quietTurn(calls, startSpread);
    if (turn) return turn;
    const kind = timedOut ? HANGOUT_FAILURE.TIMEOUT : failure === ABANDONED ? null : classifyHangoutFailure(failure);
    // Abandoned by something other than the clock: not a failure, and not a turn.
    if (kind === null) return quietTurn(calls, startSpread);
    return await scriptedTurn(calls, { kind, ...describeHangoutFailure(kind, { name: persona.short }) });
  } catch {
    return quietTurn(0, startSpread);
  }
};
