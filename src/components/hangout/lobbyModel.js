// src/components/hangout/lobbyModel.js — the sums behind Brew Night's lobby
// and the door into a room (0.96.0).
//
// THE PROBLEM THIS SOLVES. The lobby looks like four tiles and three buttons,
// and nearly every bug it could have is a small decision made in a click
// handler: a fourth guest squeezed onto a couch for three, a remembered guest
// the roster no longer knows sat down as somebody else (an unknown id answers
// with the default persona), a door that opens with nobody chosen, a saved
// room described as "0 of 100" under a blank title. Written into the
// component those are each a line of JSX nobody can test without a browser.
// Written here they are plain values: the component only draws them, and a
// node test pins every sentence.
//
// The same goes for the way INTO a room. The lobby and the development hook
// must enter a room the same way, so what "the same way" means — which
// guests, which seed, which of the four entries — is read from one place
// (`enterSpecOf`), and the room itself is minted by one function
// (`mintRoom`) that is handed the clock and the dice rather than reading them.
//
// Pure: no React, no storage, no clock. Plain .js — helpers cannot be
// exported from a .jsx beside a component.

import { declaredCommanders } from '../../services/decklist';
import { commanderOf } from '../../services/hangoutConstraints';
import { createRoom } from '../../services/hangoutRoom';

/** A couch seats three. */
export const MAX_GUESTS = 3;

/** Where the last guests chosen are remembered (one flat key, ids joined by commas). */
export const LAST_GUESTS_KEY = 'hangout_last_guests';

/** The four ways a room is entered. */
export const ENTRIES = Object.freeze(['brief', 'free', 'list', 'resume']);

const listOf = (value) => (Array.isArray(value) ? value : []);

const idsOf = (value) => [...new Set(listOf(value).filter(id => typeof id === 'string' && id))];

/** The remembered guests as ids: `"liliana,nissa"` → `['liliana', 'nissa']`. Anything else is nobody. */
export const parseGuests = (text) => (typeof text === 'string'
  ? idsOf(text.split(',').map(id => id.trim())).slice(0, MAX_GUESTS)
  : []);

/** The guests as the one key stores them. */
export const guestsToStore = (ids) => idsOf(ids).slice(0, MAX_GUESTS).join(',');

/** The guests the roster knows, in the order they were chosen, three at most. */
export const knownGuests = (ids, isKnown) => idsOf(ids)
  .filter(id => (typeof isKnown === 'function' ? isKnown(id) : true))
  .slice(0, MAX_GUESTS);

/**
 * A tile clicked: a guest who is coming stays home, one who is not sits down
 * — unless the couch is full, and then nothing changes (`full: true` says
 * why, so the lobby can say it too). `{ guests, full }`.
 */
export const toggleGuest = (selected, id) => {
  const guests = idsOf(selected);
  if (typeof id !== 'string' || !id) return { guests, full: false };
  if (guests.includes(id)) return { guests: guests.filter(one => one !== id), full: false };
  if (guests.length >= MAX_GUESTS) return { guests, full: true };
  return { guests: [...guests, id], full: false };
};

// "A", "A and B", "A, B and C".
const joined = (names) => {
  const list = listOf(names).filter(Boolean);
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
};

/** Who is coming, in a sentence — and what to do when nobody is. */
export const couchLine = (names) => {
  const list = listOf(names).filter(Boolean);
  if (list.length === 0) return 'Nobody yet — pick one to three planeswalkers above.';
  if (list.length === 1) return `${list[0]} is coming.`;
  return `${joined(list)} are coming${list.length >= MAX_GUESTS ? ' — a full couch' : ''}.`;
};

/**
 * The three ways in. Each says in one line what happens when it is taken,
 * because the three differ in what the ROOM does next, not in what the
 * player has to know: a brief is dealt, nothing is, or a list is seated.
 */
const DOORS = Object.freeze([
  Object.freeze({
    entry: 'brief',
    title: 'Deal us a brief',
    line: 'Three cards set the night’s rules — a boundary, a theme and a twist. Keep what you like, deal the rest again.',
    cta: 'Deal us a brief',
    primary: true
  }),
  Object.freeze({
    entry: 'free',
    title: 'I already have an idea',
    line: 'No rules to start with. Tell the table what you want to build, and add a rule whenever you fancy one.',
    cta: 'Sit down',
    primary: false
  }),
  Object.freeze({
    entry: 'list',
    title: 'Bring a list',
    line: 'Paste a decklist or take one off your Deck Box shelf, and work on it together. What does not fit waits in Maybe.',
    cta: 'Bring a list',
    primary: false
  })
]);

/** The doors as the lobby draws them: shut, and saying why, until somebody is coming. */
export const doorsFor = (guestCount) => {
  const shut = !(guestCount > 0);
  return DOORS.map(door => ({ ...door, disabled: shut, why: shut ? 'Pick at least one guest first.' : '' }));
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How long ago a room was last touched, in words: "just now", "25 minutes
 * ago", "3 hours ago", "yesterday", "6 days ago", then the date. '' when
 * either moment is not one. `now` is handed in — nothing here reads a clock.
 */
export const agoLabel = (stamp, now) => {
  const then = typeof stamp === 'number' ? stamp : Date.parse(String(stamp ?? ''));
  if (!Number.isFinite(then) || !Number.isFinite(now)) return '';
  const gone = Math.max(0, now - then);
  if (gone < MINUTE) return 'just now';
  if (gone < HOUR) {
    const minutes = Math.floor(gone / MINUTE);
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  }
  if (gone < DAY) {
    const hours = Math.floor(gone / HOUR);
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (gone < 2 * DAY) return 'yesterday';
  if (gone < 14 * DAY) return `${Math.floor(gone / DAY)} days ago`;
  return new Date(then).toISOString().slice(0, 10);
};

/**
 * A saved room as a card: `{ id, title, guests, progress, fill, leader,
 * when, rule0 }`. `summary` is `roomSummary`'s answer. A room nobody named is "An
 * unnamed night", never a blank; `fill` is the count as a share of a hundred
 * for the card's meter. `rule0` (0.97.0) is whether that night plays Rule 0 —
 * the summary does not carry it, so the lobby hands in the room's own switch.
 */
export const roomCardOf = (summary, { now, rule0 = false } = {}) => {
  const count = Number.isFinite(summary?.count) ? Math.max(0, summary.count) : 0;
  return {
    id: summary?.id || '',
    title: summary?.title || 'An unnamed night',
    guests: idsOf(summary?.guests),
    count,
    progress: `${count} of 100`,
    fill: Math.min(1, count / 100),
    leader: summary?.commanderName ? `Led by ${summary.commanderName}` : 'No commander yet',
    when: agoLabel(summary?.updatedAt, now),
    rule0: rule0 === true
  };
};

/**
 * A new room for these guests. The clock (`now`, milliseconds) and the dice
 * (`roll`, 0..1) are the caller's: a click handler reads them, a render never
 * does. A `seed` given is kept — the development hook asks for the same
 * night twice. `rule0: true` (0.97.0) opens the room with Rule 0 already on:
 * a list is seated the moment the room opens, before any switch in it can be
 * reached, so a list whose commander only Rule 0 lets lead has to say so at
 * the door.
 */
export const mintRoom = ({ guests, seed, now, roll, rule0 = false } = {}) => {
  const at = Number.isFinite(now) ? now : 0;
  const dice = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999999) : 0;
  const tail = Math.floor(dice * 36 ** 6).toString(36).padStart(6, '0');
  return createRoom({
    id: `room_${at.toString(36)}_${tail}`,
    seed: Number.isFinite(seed) ? seed : Math.floor(dice * 2 ** 32),
    guests: idsOf(guests).slice(0, MAX_GUESTS),
    now: at,
    rule0: rule0 === true
  });
};

/**
 * What the development hook was asked for, read the way the lobby would
 * have chosen it: `{ ok, entry, guests, seed, listText, room }`. A saved
 * `room` handed over is resumed; guests the roster does not know are left
 * out, and with none left there is nobody to sit down with.
 */
export const enterSpecOf = (spec, { isKnown } = {}) => {
  const given = spec && typeof spec === 'object' ? spec : {};
  const room = given.room && typeof given.room === 'object' && typeof given.room.id === 'string' && given.room.id ? given.room : null;
  const guests = knownGuests(room ? room.guests : given.guests, isKnown);
  if (guests.length === 0) return { ok: false, error: 'A room needs one to three guests the roster knows.' };
  const asked = ENTRIES.includes(given.entry) ? given.entry : null;
  const entry = room ? 'resume' : (asked && asked !== 'resume' ? asked : 'free');
  return {
    ok: true,
    entry,
    guests,
    seed: Number.isFinite(given.seed) ? given.seed : null,
    listText: entry === 'list' && typeof given.listText === 'string' ? given.listText : '',
    room,
    // (0.97.0) Only said when asked for, and never of a room being resumed: that one carries its own switch.
    ...(given.rule0 === true && !room ? { rule0: true } : {})
  };
};

/**
 * The provider's name for the header's pill: the app's own label with the
 * model in brackets taken off — "OpenRouter (google/gemini…)" is "OpenRouter"
 * in a 52-pixel bar, and the whole label is the pill's tooltip.
 */
export const providerPill = (label) => {
  const text = typeof label === 'string' ? label.trim() : '';
  return text.replace(/\s*\(.*\)\s*$/, '') || 'Not configured';
};

/**
 * The "Scripted lines" chip: whether it shows, why the guests are on their
 * script, and which way back there is. A table with no model at all (none
 * set up, or Practice Mode) is offered neither button — there is nothing to
 * reconnect to. A table that has spent its calls is offered more of them; a
 * table whose model stopped answering is offered another go.
 *
 * In Practice Mode the chip is not drawn at all (`show: false`, with the
 * reason kept for the provider pill's tooltip): the pill beside it already
 * reads "Practice Mode", and the header is one line whose middle the brief's
 * chips need — said twice, it pushed a third rule off the end of the bar.
 */
export const scriptedView = ({ scripted, aiConfig, ai, personas } = {}) => {
  const provider = aiConfig?.provider || '';
  if (!scripted) {
    // The table is on its model — but a guest whose model failed twice
    // running is on the script all the same, and stays there until somebody
    // says to try again. Left unsaid, the pill reads "OpenRouter" over a
    // guest who never calls it, with no way back on the screen.
    const quiet = (Array.isArray(ai?.demoted) ? ai.demoted : []).filter(id => typeof id === 'string' && id);
    if (!quiet.length || !provider || provider === 'practice') return { show: false, label: '', why: '', reconnect: false, more: false };
    const names = quiet.map(id => personas?.[id]?.short || personas?.[id]?.name).filter(Boolean);
    const who = names.length === 0 ? (quiet.length === 1 ? 'One guest' : 'Some guests')
      : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    const one = quiet.length === 1;
    return {
      show: true,
      label: names.length === 1 ? `${names[0]}: scripted` : 'Some scripted',
      why: `${who}’s model failed twice running, so ${one ? 'that guest answers' : 'those guests answer'} from the script for now. Reconnect gives the model another go.`,
      reconnect: true,
      more: false
    };
  }
  if (!provider) {
    return { show: true, why: 'No AI is set up, so your guests answer from their script. They still react, deal cards and make offers.', reconnect: false, more: false };
  }
  if (provider === 'practice') {
    return { show: false, why: 'Practice Mode: your guests answer from their script, and no model is called.', reconnect: false, more: false };
  }
  const calls = Number.isFinite(ai?.calls) ? ai.calls : 0;
  const cap = Number.isFinite(ai?.cap) ? ai.cap : Infinity;
  // A model of the player's own is never rationed, so it cannot have run out.
  if (provider !== 'custom' && calls >= cap) {
    return { show: true, why: `Tonight’s ${cap} model calls are used up, so your guests are on their script.`, reconnect: false, more: true };
  }
  return { show: true, why: 'The model stopped answering, so your guests switched to their script.', reconnect: true, more: false };
};

// A line of a pasted list that names a section, not a card.
const LIST_HEADING = /^(commander|deck|main ?deck|sideboard|maybeboard|companion|lands?|creatures?|spells?|instants?|sorcer(y|ies)|artifacts?|enchantments?|planeswalkers?):?$/i;

/**
 * How many cards a pasted list holds — what the dialog counts back to the
 * player. A line's leading number is its quantity ("12 Swamp", "2x Shock");
 * a line without one is one card; blank lines, comments and section
 * headings ("Commander", "// Lands", "# maybe") are nobody.
 */
export const listCardCount = (text) => {
  if (typeof text !== 'string') return 0;
  let cards = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || /^(\/\/|#)/.test(line) || LIST_HEADING.test(line)) continue;
    const counted = /^(\d{1,3})\s*x?\s+\S/i.exec(line);
    cards += counted ? Number(counted[1]) : 1;
  }
  return cards;
};

/**
 * The Deck Box's decks as the "Bring a list" picker lists them, in the order
 * given (the shelf's own: most recently used first). The count is taken from
 * the list itself — an older shelf entry's stored count was of lines.
 */
export const deckChoices = (decks) => listOf(decks)
  .filter(deck => deck && typeof deck.id === 'string' && typeof deck.decklistText === 'string' && deck.decklistText.trim())
  .map(deck => ({
    id: deck.id,
    name: typeof deck.name === 'string' && deck.name.trim() ? deck.name.trim() : 'Unnamed deck',
    cards: listCardCount(deck.decklistText),
    text: deck.decklistText
  }));

/**
 * What the header calls the night: the deck's own name, else the brief's
 * title, else whoever leads it — and before any of those, "A new night",
 * never a blank and never a placeholder that reads like a deck's name.
 */
export const nightTitle = (room) => {
  const named = [room?.deck?.name, room?.brief?.title].find(name => typeof name === 'string' && name.trim());
  if (named) return named.trim();
  const leader = commanderOf(room);
  return leader ? leader.frontName || leader.name : 'A new night';
};

const counted = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The hint beside "This list needs Rule 0" (0.97.0): '' unless the pasted
 * list says itself who leads it (a `*CMDR*` tag, a "Commander" heading) and
 * the switch is still off. It is a hint and not a guess: the list naming its
 * commander is ordinary, and whether that card needs the table's leave is
 * the player's to know — so the switch is never flipped for them.
 */
export const listRuleZeroHint = (text, on = false) => {
  if (on === true || typeof text !== 'string' || !text.trim()) return '';
  const named = declaredCommanders(text);
  if (!named.length) return '';
  return `This list names ${named.join(' and ')} to lead it. If that needs Rule 0 — banned, Arena-only, or not a card that may lead — switch it on before you bring the list in.`;
};

/**
 * What the screen says when a change swept cards out of the deck: a rule set
 * or tightened, or another commander crowned, holds the deck to it at once
 * and whatever no longer fits goes to the Maybe board — which is on the
 * bench, and the bench may be shut. `before` and `after` are the room on
 * either side of the change (their `deck`, `maybe`, `brief.constraints` and
 * `brief.rule0` are all that is read).
 *
 * A sweep is told by what it IS: cards that were seated before and are on
 * the Maybe board after, in the same step as the rules or the commander
 * changed. A card the player set aside by hand, or a list brought in whose
 * odd card went straight to the board, moves nothing out of the deck and
 * says nothing here. '' when there is nothing to say.
 */
export const sweptLine = (before, after) => {
  if (!before || !after || before === after) return '';
  const seated = new Set([before.deck?.commanderId, before.deck?.backgroundId, ...listOf(before.deck?.entries).map(entry => entry?.cardId)].filter(Boolean));
  const moved = listOf(after.maybe).filter(item => seated.has(item?.cardId)).length;
  if (moved === 0) return '';
  const leader = (before.deck?.commanderId || null) !== (after.deck?.commanderId || null);
  // Compared as text: the same rules in a new array are not a change of rules.
  const rules = JSON.stringify(before.brief?.constraints ?? null) !== JSON.stringify(after.brief?.constraints ?? null);
  // (0.97.0) Rule 0 switched off holds the deck to the format again, and the
  // commander only it let lead steps down with the rest — said as the one
  // change it was, not as "a change of commander".
  const ruleZeroOff = before.brief?.rule0 === true && after.brief?.rule0 !== true;
  if (!leader && !rules && !ruleZeroOff) return '';
  const cards = counted(moved, 'card');
  if (ruleZeroOff) return `${cards} stepped out with Rule 0 — ${moved === 1 ? 'it is' : 'they are'} on the Maybe board.`;
  const where = `${moved === 1 ? 'It is' : 'They are'} waiting in Maybe, each with its reason — open the deck to see.`;
  if (leader) return `${cards} stepped out with the change of commander. ${where}`;
  return `${cards} no longer ${moved === 1 ? 'fits' : 'fit'} the brief. ${where}`;
};

/**
 * What became of a list that was brought in, as one toast: `{ text, kind }`
 * from `controller.importList`'s answer. The detail — which card, and why —
 * is already on the Maybe board and in the room's notices; this only says
 * where to look.
 */
export const importSummary = (done) => {
  const added = Number.isFinite(done?.added) ? done.added : 0;
  const benched = listOf(done?.benched).length;
  const missing = listOf(done?.notFound).length + listOf(done?.unchecked).length;
  if (added === 0 && benched === 0 && missing === 0) {
    return { text: done?.error || 'Nothing on that list could be seated.', kind: 'warn' };
  }
  const parts = [`Seated ${counted(added, 'card')} from your list.`];
  if (benched) parts.push(`${counted(benched, 'card')} ${benched === 1 ? 'is' : 'are'} waiting in Maybe, each with its reason.`);
  if (missing) parts.push(`${counted(missing, 'name')} could not be found — see the notices.`);
  return { text: parts.join(' '), kind: benched || missing ? 'info' : 'success' };
};
