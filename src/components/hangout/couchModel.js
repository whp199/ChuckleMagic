// src/components/hangout/couchModel.js — what the couch reads off the room
// before it draws a single face (0.96.0).
//
// THE PROBLEM THIS SOLVES. The couch is where Brew Night has to feel like
// company, and company is mostly a matter of WHICH few things are shown: of
// four hundred lines of talk, the one each guest said last; of eighty offers,
// the ones still held up; of everything the app said for itself, the two
// notices that are still news. Work those out inside the components and each
// seat answers them a little differently — a mutter replaces the line it was
// muttered under, a refused pick loses its "anyway", a notice from an hour
// ago sits over the composer for the rest of the night.
//
// So every one of those questions is answered here, once, as plain values a
// node test can pin without a browser:
//
//   * A VOICE IS A LINE AND, SOMETIMES, A MUTTER. A guest's bubble holds the
//     last thing they SAID (a line or their greeting). An aside is drawn under
//     it, smaller, and only while it is the latest thing anybody at the table
//     said: a mutter about a card three questions ago is noise.
//   * ONE SEAT IS LIVE. The guests who spoke on the last beat anybody spoke on
//     are `live`; the rest are drawn quietly. That is the column's hierarchy.
//   * A REASON IS SAID ONCE. A guest holding up three cards for one reason
//     gives the reason once, over the three, rather than three times; cards
//     held up for different reasons each carry their own.
//   * AN EMPTY COUCH SAYS WHAT TO DO. When nobody is holding anything up the
//     column offers the one question worth asking next, as a button.
//   * "ANYWAY" IS THE GATE'S TO GRANT. Whether a refused pick may be taken
//     anyway is asked of the same gate that refused it (`admitCard`, as the
//     player), never guessed from the refusal's code.
//   * A PICK IS JUDGED AS THE DECK STANDS NOW. A card was offered against the
//     rules of that moment; a commander crowned or a rule set since may have
//     shut it out. The same gate is asked again each time the seat is drawn,
//     so the couch never offers "Take" on a card whose tile on the table,
//     two columns away, already says it cannot come in.
//   * RULE 0 IS THE PLAYER'S TO GIVE (0.97.0). With the table playing Rule
//     0 a guest may hold up a card the format keeps out, or a commander the
//     rules would not let lead. That is not a refusal — it is a question for
//     the player — so it is drawn as an ordinary offer with one short line
//     ("Rule 0 — banned in Commander. Yours to allow."), and "Take all"
//     leaves it to be taken on its own. A pick that went stale because the
//     switch went off says so, and that Rule 0 would let it back in.
//
// PURE. A room and a few plain values in, plain values out: no React, no
// clock, no storage. Icons are named, not imported, so this file stays data.

import { largestGap, skeletonFor } from '../../services/deckRules';
import { CONSTRAINT_KINDS, admitCard } from '../../services/hangoutConstraints';

const listOf = (value) => (Array.isArray(value) ? value : []);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const escapeRe = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ─── The seats ──────────────────────────────────────────────────────────────

const SEAT_SIZES = Object.freeze({
  1: Object.freeze({ key: 'solo', portrait: 156, face: 92, lines: 6, detail: 'full', voice: 'below', perRow: 3 }),
  2: Object.freeze({ key: 'pair', portrait: 92, face: 56, lines: 5, detail: 'some', voice: 'beside', perRow: 2 }),
  3: Object.freeze({ key: 'trio', portrait: 68, face: 52, lines: 3, detail: 'none', voice: 'beside', perRow: 2 })
});

/**
 * How large a seat is drawn for a table of this many guests: `{ key,
 * portrait, face, lines, detail, voice, perRow }` — the portrait's width, the
 * width of a card held up, how many lines a bubble shows before "more", how
 * much is said about the guest beside their name ('full' | 'some' | 'none'),
 * where their bubble goes ('beside' the portrait, or 'below' it at the
 * column's whole width), and how many held-up cards share a row. The fewer
 * the guests, the larger each one.
 */
export const seatSize = (guestCount) => SEAT_SIZES[Math.min(3, Math.max(1, Math.round(Number(guestCount)) || 1))];

const MOOD_VIEWS = Object.freeze({
  keen: Object.freeze({ key: 'keen', word: 'keen', icon: 'Sparkles' }),
  wary: Object.freeze({ key: 'wary', word: 'wary', icon: 'Eye' }),
  amused: Object.freeze({ key: 'amused', word: 'amused', icon: 'Laugh' }),
  sour: Object.freeze({ key: 'sour', word: 'sour', icon: 'Frown' }),
  idle: Object.freeze({ key: 'idle', word: 'at ease', icon: 'Coffee' })
});

/** A mood as the seat shows it: `{ key, word, icon }` — an icon's name and a word, never a colour alone. An unknown mood is at ease. */
export const moodView = (mood) => MOOD_VIEWS[mood] || MOOD_VIEWS.idle;

const FEELING_VIEWS = Object.freeze({
  love: Object.freeze({ key: 'love', word: 'loves', icon: 'Heart', motion: 'nod' }),
  want: Object.freeze({ key: 'want', word: 'wants', icon: 'Sparkles', motion: 'nod' }),
  laugh: Object.freeze({ key: 'laugh', word: 'laughs at', icon: 'Laugh', motion: 'bounce' }),
  meh: Object.freeze({ key: 'meh', word: 'shrugs at', icon: 'Meh', motion: 'none' }),
  nope: Object.freeze({ key: 'nope', word: 'would pass on', icon: 'ThumbsDown', motion: 'shake' })
});

/** A feeling about one card as the seat shows it: `{ key, word, icon, motion }`, or null for no feeling at all. */
export const feelingView = (feeling) => FEELING_VIEWS[feeling] || null;

/**
 * One guest's look at the last thing that happened: `{ stamp, mood, feeling,
 * card, said }`. `feeling` is a `feelingView` or null; `card` is the card
 * looked at, when the room still holds it; `said` is the look in words
 * ("Liliana loves Bloodghast"), '' when there is nothing to say.
 */
export const lookOf = (presence, persona, room) => {
  const look = isObject(presence) && persona ? presence[persona.id] : null;
  const feeling = feelingView(look?.feeling);
  const card = look?.cardId ? room?.cards?.[look.cardId] || null : null;
  const who = persona?.short || persona?.name || '';
  const about = card ? card.frontName || card.name : '';
  return {
    stamp: Number.isFinite(look?.stamp) ? look.stamp : 0,
    mood: moodView(look?.mood),
    feeling,
    card,
    said: feeling && who ? `${who} ${feeling.word} ${about || 'that'}` : ''
  };
};

// ─── The talk ───────────────────────────────────────────────────────────────

const isGuestLine = (line) => isObject(line) && typeof line.from === 'string' && line.from !== 'player' && line.from !== 'notice';
const isSpoken = (line) => line.kind === 'say' || line.kind === 'greeting';

/** The beat of the last line any guest said, or -1 at a table nobody has spoken at. */
export const lastSpokenBeat = (room) => {
  const lines = listOf(room?.transcript);
  for (let i = lines.length - 1; i >= 0; i -= 1) if (isGuestLine(lines[i])) return lines[i].beat;
  return -1;
};

/** The last thing a guest SAID — a line or their greeting, never an aside — or null. */
export const latestLineOf = (room, guestId) => {
  const lines = listOf(room?.transcript);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (lines[i]?.from === guestId && isSpoken(lines[i])) return lines[i];
  }
  return null;
};

/**
 * What a seat's bubble holds: `{ line, aside, fresh, live }`. `aside` is the
 * guest's mutter, kept only while it is newer than their own line AND part of
 * the last beat anybody spoke on. `fresh` says their LINE is from that beat —
 * it is what the table is listening to — and `live` that the guest spoke on
 * it at all, line or mutter.
 */
export const voiceOf = (room, guestId) => {
  const lines = listOf(room?.transcript);
  const spokenAt = lastSpokenBeat(room);
  let line = null;
  let aside = null;
  for (let i = lines.length - 1; i >= 0 && !line; i -= 1) {
    const one = lines[i];
    if (one?.from !== guestId) continue;
    if (isSpoken(one)) line = one;
    else if (one.kind === 'aside' && !aside) aside = one;
  }
  const mutter = aside && aside.beat === spokenAt ? aside : null;
  const fresh = spokenAt >= 0 && line?.beat === spokenAt;
  return { line, aside: mutter, fresh, live: fresh || mutter !== null };
};

/** The last thing the player said, or null. */
export const lastPlayerLineOf = (room) => {
  const lines = listOf(room?.transcript);
  for (let i = lines.length - 1; i >= 0; i -= 1) if (lines[i]?.from === 'player') return lines[i];
  return null;
};

/** Who a line is addressed to, when that is another guest at the table: their short name, else ''. */
export const addresseeOf = (line, personas) => {
  const to = line?.to;
  if (typeof to !== 'string' || to === 'player' || to === line.from) return '';
  const persona = personas?.[to];
  return persona ? persona.short || persona.name || '' : '';
};

/**
 * The cards a line is about that are worth a chip under it: every card of
 * `line.cardIds` the room holds, less the ones in `held` (already drawn as
 * that guest's offers). `{ cards, more }` — at most `limit` cards, and how
 * many were left out.
 */
export const lineCardsOf = (line, room, { held = [], limit = 3 } = {}) => {
  const skip = new Set(held);
  const cards = [...new Set(listOf(line?.cardIds))].filter(id => !skip.has(id)).map(id => room?.cards?.[id]).filter(Boolean);
  return { cards: cards.slice(0, limit), more: Math.max(0, cards.length - limit) };
};

/**
 * What the one live region is told: the newest line that is not the
 * player's, as a sentence — "Liliana: …", "Jace, aside: …", "Note: …".
 */
export const liveTextOf = (room, personas) => {
  const lines = listOf(room?.transcript);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i];
    if (!isObject(line) || line.from === 'player' || !line.text) continue;
    if (line.from === 'notice') return `Note: ${line.text}`;
    const persona = personas?.[line.from];
    if (!persona) continue;
    const who = persona.short || persona.name;
    return `${who}${line.kind === 'aside' ? ', aside' : ''}: ${line.text}`;
  }
  return '';
};

/** How many beats a notice stays over the composer before it is only in the log. */
export const NOTICE_BEATS = 4;

/**
 * The notices still worth showing over the composer, oldest first: the
 * newest `limit` of those said within the last `within` beats and after the
 * one the player last waved away (`after`, a line id). A notice that only
 * repeats the reason already drawn on a refused pick still held up is left
 * to that pick: the sentence is on screen once.
 */
export const noticesOf = (room, { limit = 2, within = NOTICE_BEATS, after = null } = {}) => {
  const all = listOf(room?.transcript).filter(line => line?.from === 'notice' && line.text);
  const from = after ? all.findIndex(line => line.id === after) + 1 : 0;
  const beat = Number.isFinite(room?.beat) ? room.beat : 0;
  const shown = new Set(listOf(room?.offers).filter(offer => offer?.status === 'refused' && offer.refusal?.reason).map(offer => offer.refusal.reason));
  return all.slice(from).filter(line => line.beat > beat - within && !shown.has(line.text)).slice(-limit);
};

// ─── What a guest is holding up ─────────────────────────────────────────────

const CARD_OFFERS = Object.freeze(['add', 'crown', 'cut']);
const isCardOffer = (offer) => CARD_OFFERS.includes(offer?.kind);

/**
 * The offers a guest is still holding up, oldest first: the open ones, and
 * the one the table refused (kept, struck through, until it is cleared away).
 */
export const offersOf = (room, guestId) => listOf(room?.offers)
  .filter(offer => offer?.by === guestId && (offer.status === 'open' || offer.status === 'refused'));

/**
 * The reason a guest's cards are held up for, when it is ONE reason: the
 * `why` every open card offer of theirs gives, when there are at least two
 * and they all give the same. '' otherwise — each card then says its own.
 * Said once over the cards, a shared reason costs one line instead of three.
 */
export const sharedWhyOf = (offers) => {
  const open = listOf(offers).filter(offer => isCardOffer(offer) && offer.status === 'open');
  const why = String(open[0]?.why || '');
  return open.length >= 2 && why && open.every(offer => offer.why === why) ? why : '';
};

/**
 * Which held-up offers take a whole row, given the ones that must (`wide[i]`
 * — a refused pick, a rule, a name: each has a sentence to carry) and how
 * many cards share a row. The rest sit side by side in the order they were
 * offered, and a card left alone on its row is given the row: `[true, false,
 * false, true]` for four offers of which the first must be wide and three
 * fit a row of two.
 */
export const rowSpansOf = (wide, perRow = 2) => {
  const spans = listOf(wide).map(Boolean);
  const size = Math.max(1, Math.round(Number(perRow)) || 2);
  let run = [];
  const close = () => {
    if (run.length % size === 1) spans[run[run.length - 1]] = true;
    run = [];
  };
  spans.forEach((must, index) => {
    if (must) close();
    else run.push(index);
  });
  close();
  return spans;
};

/** How many open adds a guest must hold before "Take all" is offered: two are two clicks. */
export const TAKE_ALL_FROM = 3;

/** The offers "Take all" takes: a guest's open adds, when there are enough of them to be worth one button. */
export const takeAllOf = (offers) => {
  const adds = listOf(offers).filter(offer => offer?.kind === 'add' && offer.status === 'open');
  return adds.length >= TAKE_ALL_FROM ? adds.map(offer => offer.id) : [];
};

/** What the other guests make of an offer, in the table's own order: `[{ guestId, vote }]`. */
export const votesOf = (offer, guests) => listOf(guests)
  .filter(id => id !== offer?.by && (offer?.votes?.[id] === 'yes' || offer?.votes?.[id] === 'no'))
  .map(id => ({ guestId: id, vote: offer.votes[id] }));

const TAKE_WORDS = Object.freeze({ add: 'Take', crown: 'Crown', cut: 'Cut', rule: 'Agree', name: 'Use' });

/** The word on an offer's "yes" button, by what taking it does. */
export const takeWord = (offer) => TAKE_WORDS[offer?.kind] || 'Take';

/** A rule a guest proposes, in the brief's own words ("$50 deck"), or '' for one that cannot be read. */
export const ruleLabel = (rule) => {
  const kind = isObject(rule) ? CONSTRAINT_KINDS[rule.kind] : null;
  if (!kind) return '';
  try {
    return String(kind.describe(rule.params || {}) || kind.label || '');
  } catch {
    return String(kind.label || '');
  }
};

/**
 * Why an offer cannot simply be taken, and whether the player may take it
 * anyway: `{ reason, anyway }`, or null for an offer nothing stands against.
 *
 * `told` is what the controller answered when the player tried to take it
 * (`{ reason, overridable, waivable? }`) and wins when there is one. Otherwise a pick
 * the table refused carries the table's reason, and the gate — asked as the
 * player — says whether "anyway" exists: 'override' (a creative rule the
 * player may break), 'plain' (nothing binds the player here) or null (a rule
 * of the format, nobody's to waive).
 *
 * An OPEN pick of a card is asked about too, as the deck stands now: one the
 * gate would no longer let in comes back `{ reason, anyway, stale: true }`
 * with the gate's own sentence. A full deck is left out of that — it is not
 * a fault of the card, and every hand on the couch would be struck through
 * at a hundred; the table says so when the pick is taken.
 *
 * `waivable: true` is added (0.97.0) where the refusal is the format's and
 * Rule 0, switched on, would lift it — the couch says so; it is never a
 * button here, because the switch is the table's and not this card's.
 */
export const refusalOf = (offer, { told = null, room, supportOf } = {}) => {
  const lifts = (asked) => (asked?.waivable === true ? { waivable: true } : {});
  if (isObject(told) && told.reason) return { reason: told.reason, anyway: told.overridable === true ? 'override' : null, ...lifts(told) };
  const card = offer?.cardId ? room?.cards?.[offer.cardId] : null;
  const gated = Boolean(card) && isCardOffer(offer) && offer.kind !== 'cut';
  const ask = () => admitCard(card, room, { source: 'player', as: offer.kind === 'crown' ? 'commander' : 'main', supportOf });
  if (offer?.status === 'open') {
    if (!gated) return null;
    const asked = ask();
    if (asked.ok || asked.code === 'full') return null;
    return { reason: asked.reason || 'This no longer fits the deck.', anyway: asked.overridable === true ? 'override' : null, stale: true, ...lifts(asked) };
  }
  if (offer?.status !== 'refused') return null;
  const reason = offer.refusal?.reason || 'The table refused this pick.';
  if (!gated) return { reason, anyway: null };
  const asked = ask();
  return { reason, anyway: asked.ok ? 'plain' : asked.overridable === true ? 'override' : null, ...lifts(asked) };
};

/** What a refused or stale pick adds when Rule 0 would let it in (0.97.0). */
export const WAIVABLE_LINE = 'Rule 0 would let it in, if the table agrees.';

/**
 * The line an open pick carries when the table plays Rule 0 and the card is
 * in only by its leave (0.97.0): "Rule 0 — banned in Commander. Yours to
 * allow." — every reason the gate gave, in its short words — or '' for any
 * other offer. It is asked of the same gate, as the player, as the deck
 * stands now; a cut is not a card coming in.
 */
export const leaveOf = (offer, { room, supportOf } = {}) => {
  if (offer?.status !== 'open' || !isCardOffer(offer) || offer.kind === 'cut') return '';
  const card = offer.cardId ? room?.cards?.[offer.cardId] : null;
  if (!card) return '';
  const asked = admitCard(card, room, { source: 'player', as: offer.kind === 'crown' ? 'commander' : 'main', supportOf });
  const shorts = listOf(asked.rule0).map(note => String(note?.short || '').trim()).filter(Boolean);
  return shorts.length ? `Rule 0 — ${shorts.join('; ')}. Yours to allow.` : '';
};

/**
 * What to do next when nobody on the couch is holding anything up: `{ key,
 * line, label, role }`. Before a commander the question is who should lead
 * (`role: ''` — the table reads an empty ask that way); after it, whatever
 * the deck is furthest short of; with every row full, a surprise (`role:
 * null` — a message, not an ask).
 */
export const nudgeOf = (room) => {
  if (!room?.deck?.commanderId) {
    return { key: 'lead', line: 'Nobody is holding anything up yet. Ask who should lead the deck — or open a pack and see what they make of it.', label: 'Ask who should lead', role: '' };
  }
  const role = largestGap(room);
  if (role) {
    const row = skeletonFor(room).find(one => one.role === role);
    const said = String(row?.label || role).toLowerCase();
    return { key: 'gap', line: `Nothing is being held up just now. The deck is furthest short of ${said}.`, label: `Ask for ${said}`, role };
  }
  return { key: 'surprise', line: 'Every row of the deck is full. They may still have a favourite you have not seen.', label: 'Surprise me', role: null };
};

// ─── The composer ───────────────────────────────────────────────────────────

/**
 * The guest a message names with `@` and their short name, or null. The
 * earliest mention wins, and the longer name where two start together — the
 * same reading the table gives the line.
 */
export const mentionOf = (text, personas) => {
  const said = typeof text === 'string' ? text : '';
  if (!said.includes('@')) return null;
  let best = null;
  for (const [id, persona] of Object.entries(isObject(personas) ? personas : {})) {
    const short = String(persona?.short || persona?.name || '').trim();
    if (!short) continue;
    const tail = /\w$/.test(short) ? '\\b' : '';
    const hit = new RegExp(`(^|[^\\w@])@${escapeRe(short)}${tail}`, 'i').exec(said);
    if (!hit) continue;
    const at = hit.index + hit[1].length;
    if (!best || at < best.at || (at === best.at && short.length > best.length)) best = { id, at, length: short.length };
  }
  return best ? best.id : null;
};

/** The quick asks under the talk, in order: `{ key, label, title }`. */
export const QUICK_ASKS = Object.freeze([
  Object.freeze({ key: 'missing', label: 'What’s missing?', title: 'Ask the table for whatever the deck is furthest short of' }),
  Object.freeze({ key: 'weirder', label: 'Weirder', title: 'Deal from further off the beaten path' }),
  Object.freeze({ key: 'cheaper', label: 'Cheaper', title: 'Ask for something that costs less' }),
  Object.freeze({ key: 'surprise', label: 'Surprise me', title: 'Let them pick whatever they like' })
]);

/**
 * The composer's placeholder. One quiet line: who would hear the message,
 * and — when the table is answering from the script — that it is.
 */
export const placeholderOf = ({ scripted = false, practice = true, target = null, guests = [] } = {}) => {
  const who = target?.short || target?.name || (guests.length === 1 ? guests[0]?.short || guests[0]?.name : '') || '';
  // Scripted by choice is Practice Mode; scripted because a model has gone
  // quiet, or the table's calls are spent, is not, and must not be called it.
  const how = practice ? 'scripted (Practice Mode)' : 'scripted lines for now';
  if (scripted) return who ? `To ${who} — ${how}` : `Say something — ${how}`;
  if (who) return `Say something to ${who}…`;
  return 'Say something… (@name to ask one of them)';
};

/** How long a guest may think before the seat offers to call the turn off. */
export const CANCEL_AFTER_MS = 8000;

/** What a thinking guest is doing, in the bubble's words. */
export const thinkingWords = (turn) => {
  if (turn?.role === 'aside') return 'has a thought…';
  return turn?.phase === 'dealing' ? 'dealing cards…' : 'going through the cards…';
};
