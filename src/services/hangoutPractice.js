// src/services/hangoutPractice.js — the guest who answers when no model does
// (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night has to be a whole evening with no AI
// provider connected, and it has to stay one when a provider fails half way
// through a sentence, runs out of quota, or the room has spent its calls. In
// each of those a guest still owes the player an answer: cards held up out of
// the pack, a commander put forward, the rule the player just asked for, a
// name for the finished deck. This file is that answer.
//
// It is written as a REPLY, not as a turn. In a match the scripted player's
// actions return before the schema gate a model's reply has to pass, and a
// verb missing from that gate went unnoticed from one release to the next:
// every practice game still passed, because practice never went that way. So
// `practiceStep` hands back exactly what a model hands back — `{ say, to,
// mood, remember, actions }`, with cards named by the refs of the spread on
// the table — and the room puts it through the same normaliser and the same
// gate as a model's. Nothing here adds a card to a deck.
//
// Six choices shape it:
//
//   * IT CHECKS BEFORE IT OFFERS. A model cannot ask the gate anything; this
//     code can. Every card it holds up has already been through `admitCard`
//     as a guest's card, so the scripted partner never has a pick refused. A
//     guest who loves a card the brief forbids may still pull a face at it —
//     a reaction is an opinion — but does not offer it.
//   * TASTE CHOOSES, THE ENGINE BREAKS THE TIE HARD. A guest offers what THEY
//     want (`scoreCard`), and among the cards they want, the ones the rules
//     engine runs by itself come first whatever the scores say: a deck built
//     with no model is going to be played with no model, and there a card
//     the engine does not run does nothing.
//   * ONE CARD NOBODY PLAYS. The spread marks its deep cuts; when one of them
//     is at least no worse than a shrug it is among the picks, in place of
//     the weakest of the others. A table that only ever holds up the staples
//     builds the deck everybody already has.
//   * NOT BEFORE THE COMMANDER. With no commander crowned the first thing a
//     guest wants is one: the best legend on the table is put forward, and
//     the only other cards offered beside it are ones that would still be
//     legal under it.
//   * A FULL ROW IS FULL. A taste never tires — Nissa wants the eighteenth
//     ramp spell as much as the first — but a deck has ten seats for ramp and
//     sixty-odd for spells. Left to themselves a guest does not hold up a
//     card for a row that is already full, or a spell once the only room
//     left is for lands; they still light up at it. A card on the brief's
//     theme is the exception (its goal is a floor), and so is anything the
//     player asked for.
//   * THE WORDS ARE THE LINES FILE'S, THE FACTS ARE THE ROOM'S. What a guest
//     says is one scripted line (`lineFor`), handed only what is true: the
//     card it names, the role that was asked for, the deck's own name and
//     size. The reason under an offer is something the code can check —
//     "The deck is short of ramp.", or which of this guest's known likes
//     every card in the offer answers to — and never a claim of its own
//     about what a card does. The one thing made up here is a name for the
//     deck, and that is put together from the commander and the brief.
//
// RULE 0 (0.97.0). The partner holds up a card from outside Commander's
// list only at a table that plays Rule 0, and only when that is what was
// asked for — the player's words asked for it (`asksOutside`), or the cards
// on the table were dealt for it. Asked, its search says `outside: true`.
// Left to itself it keeps to the legal list even at a Rule 0 table: a card
// the table has to agree to is something to be asked about, not a pick the
// player has to spot among the staples. And the switch is never its to
// throw: told about Rule 0 while it is off, it says where the switch is
// (`RULE_ZERO_NOTE`) and offers nothing of the kind.
//
// ITS EARS are `parseWish` (hangoutConstraints.js): a typed message is read
// for the rules it proposes and the cards it asks for, and whatever that
// reader makes nothing of gets a pick from the table and no pretence of
// having understood.
//
// PURE. The same room, guest, trigger and context give the same reply, word
// for word: the line is picked by the room's seed and beat. No clock, no
// `Math.random()`, no fetch, no storage, and nothing handed in is written to.

import { frontNameOf, priceOf } from './cardCatalogue';
import { roleOf, themeByKey } from './cardQuery';
import {
  CONSTRAINT_KINDS, admitCard, commanderOf, deckCount, normalizeConstraints, parseWish, ruleZeroOn, supportLevelOf, themeGoalOf
} from './hangoutConstraints';
import { deckNameOf, skeletonFor } from './deckRules';
import { FEELING_AT, feelingFor, moodFor, scoreCard, tasteOf, tasteReasons } from './hangoutTaste';
import { RULE_ZERO_NOTE, RULE_ZERO_TAIL, lineFor } from './hangoutLines';
import { practicePick } from './tableTalk';
import {
  asksOutside, cardFinder, declinesRuleZero, guestReaction, liveSpread, sameAsk, seatCheck, talksRuleZero, wantedSpread
} from './hangoutDirector';

// ─── The numbers ────────────────────────────────────────────────────────────

/**
 * How much one scripted reply may hold. `actions`, `picks` and `nameChars`
 * are the room's own limits on any guest's reply, kept to here so that the
 * normaliser never has anything to drop; `packPicks` is this partner's own
 * restraint when nobody asked it for anything, and `rememberWords` the most
 * of the player's sentence it notes down.
 */
export const PRACTICE_LIMITS = Object.freeze({ actions: 4, picks: 6, packPicks: 3, nameChars: 40, rememberWords: 15 });

// A deck built here is played here: engine-run first, the judge's cards last.
const ENGINE_TIER = Object.freeze({ full: 0, partial: 1, unknown: 1, none: 2 });

// The rows as a sentence says them. No word for 'theme' or 'other': neither
// is a thing a deck is "short of" in so many words.
const ROLE_SAID = Object.freeze({
  land: 'lands', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipes', win: 'ways to win'
});

// ─── Small readers ──────────────────────────────────────────────────────────

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const listOf = (value) => (Array.isArray(value) ? value : []);
const calledOf = (card) => card?.frontName || frontNameOf(card?.name) || '';
const sentenceCase = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const joined = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const within = (inner, outer) => listOf(inner).every(colour => listOf(outer).includes(colour));

// A message's opening words, as a thing to keep in mind. Who it was said TO
// is not part of what was wanted: "@Jace more rats" is remembered as "more rats".
const firstWords = (text, most) => String(text ?? '').trim().replace(/^(?:@[^\s@]+[\s,:]*)+/, '')
  .split(/\s+/).filter(Boolean).slice(0, most).join(' ');

// More played first, then by name: every tie is broken, so the same table
// gives the same reply.
const bestFirst = (a, b) => b.score - a.score
  || (a.rank === b.rank ? 0 : a.rank - b.rank)
  || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const engineFirst = (a, b) => a.tier - b.tier || bestFirst(a, b);
const cheapestFirst = (a, b) => (a.price === b.price ? 0 : a.price - b.price) || engineFirst(a, b);
const oddestFirst = (a, b) => Number(b.fresh) - Number(a.fresh) || engineFirst(a, b);

// ─── The table, as one guest sees it ────────────────────────────────────────

// Everything a reply reads, gathered once: who is answering and in whose
// voice, what they were asked, and the cards still on the table with this
// guest's score for each.
const tableOf = (room, guestId, trigger, ctx) => {
  const given = isObject(ctx) ? ctx : {};
  const persona = isObject(given.persona) ? given.persona : guestId;
  const taste = tasteOf(persona);
  const spread = given.spread === undefined ? room?.spread : given.spread;
  const supportOf = typeof given.supportOf === 'function' ? given.supportOf : undefined;
  const seed = `${room?.seed ?? ''}|${room?.beat ?? ''}`;
  // What the table has heard lately, so a guest does not say the same line
  // twice in a dozen.
  const avoid = listOf(room?.transcript).slice(-12).map(line => line?.text).filter(text => typeof text === 'string');
  const player = typeof given.profile?.name === 'string' ? given.profile.name : '';
  const live = liveSpread(room, spread, { cards: given.cards }).map(slot => ({
    ...slot,
    name: calledOf(slot.card),
    score: scoreCard(slot.card, taste, room),
    tier: ENGINE_TIER[supportLevelOf(slot.card, supportOf)],
    rank: Number.isFinite(slot.card.edhrecRank) ? slot.card.edhrecRank : Infinity,
    price: priceOf(slot.card) ?? Infinity
  }));
  const rows = Array.isArray(given.skeleton) ? given.skeleton : skeletonFor(room);
  const kind = typeof trigger?.kind === 'string' ? trigger.kind : '';
  const said = kind === 'message' && typeof trigger?.text === 'string' ? trigger.text : '';
  // Whether a card the table must agree to may be held up this turn (0.97.0):
  // the table plays Rule 0, and the player asked for such cards or the cards
  // on the table were dealt for them.
  // Asked for them in so many words, those are the only cards held up: a
  // player who said "show me the banned ones" is not answered with Sol Ring.
  const onlyOutside = ruleZeroOn(room) && asksOutside(said);
  const outside = onlyOutside || (ruleZeroOn(room) && isObject(spread?.ask) && spread.ask.outside === true);
  return {
    room, guestId, persona, taste, spread, supportOf, live, seed, rows,
    seated: seatCheck(room, rows),
    find: cardFinder(room, given.cards),
    kind,
    outside,
    trigger: isObject(trigger) ? trigger : {},
    lead: given.role !== 'aside',
    leadOffers: listOf(given.leadOffers).filter(isObject),
    theme: themeGoalOf(room),
    say: (kind, slots = {}) => lineFor(persona, kind, seed, { player, ...slots }, { avoid }),
    admits: (card, as = 'main') => {
      const admit = admitCard(card, room, { source: 'guest', as, supportOf });
      if (admit.ok !== true) return false;
      return onlyOutside ? Boolean(admit.rule0) : !admit.rule0 || outside;
    }
  };
};

const reply = ({ say = '', to = 'player', mood = 'idle', remember = null, actions = [] }) => ({ say, to, mood, remember, actions });

// A card as a reply names it: by its ref on the table, and by its exact name
// only when it was never dealt one.
const refOf = (item) => item.ref || item.name;

// ─── Choosing ───────────────────────────────────────────────────────────────

// The cards a guest would put forward, best first: the ones they want, the
// engine-run among them ahead of the rest; and when they want none of them,
// the ones they would at least not cross.
const preferred = (items, order = engineFirst) => {
  const wanted = items.filter(item => item.score >= FEELING_AT.want);
  return [...(wanted.length ? wanted : items.filter(item => item.score >= FEELING_AT.meh))].sort(order);
};

// The legend to put forward while the deck has no commander.
const crownChoice = (table) => {
  if (commanderOf(table.room)) return null;
  return preferred(table.live.filter(item => table.admits(item.card, 'commander')))[0] || null;
};

const isShort = (table, role) => listOf(table.rows).some(row => row?.role === role && row.have < row.want);

const pickChoices = (table, { crown, asked, wish }) => {
  let able = table.live.filter(item => item !== crown && table.admits(item.card));
  // Beside a nomination, only what would survive it.
  if (crown) able = able.filter(item => within(item.card.colorIdentity, crown.card.colorIdentity));
  if (!asked) able = able.filter(item => table.seated(item.card));
  const order = wish.cheaper ? cheapestFirst : wish.weirder ? oddestFirst : engineFirst;
  const wanted = able.filter(item => item.score >= FEELING_AT.want).sort(order);
  const passable = able.filter(item => item.score < FEELING_AT.want && item.score >= FEELING_AT.meh).sort(order);
  const limit = asked ? PRACTICE_LIMITS.picks : PRACTICE_LIMITS.packPicks;
  // Asked for help, a guest brings what was found, favourites first. Left to
  // themselves they hold up what they want — or the one card they would
  // settle for, when they want nothing.
  const picks = asked ? [...wanted, ...passable].slice(0, limit) : wanted.length ? wanted.slice(0, limit) : passable.slice(0, 1);
  if (picks.length && !picks.some(item => item.fresh)) {
    const odd = able.filter(item => item.fresh && item.score >= 0).sort(engineFirst)[0];
    if (odd) {
      if (picks.length >= limit) picks.pop();
      picks.push(odd);
    }
  }
  return picks;
};

// The row an offer would be filed under: the job the card's own words give
// it, and the theme row for a card that has no job but is on theme.
const filedRole = (table, card) => {
  const role = roleOf(card);
  return role === 'other' && table.theme?.counts(card) ? 'theme' : role;
};

// What every card of a group has in common that this guest loves.
const sharedLoves = (table, items) => {
  const [first, ...rest] = items.map(item => tasteReasons(item.card, table.taste).loves);
  return listOf(first).filter(label => rest.every(labels => labels.includes(label)));
};

// The reason under an offer: something true of every card it covers, and
// checkable — what was asked for, what the deck is short of, what the brief
// is about, what this guest is known to like.
const whyFor = (table, { role, items }, asked) => {
  if (role && ROLE_SAID[role] && asked?.role === role) return `You asked for ${ROLE_SAID[role]}.`;
  if (role && ROLE_SAID[role] && isShort(table, role)) return `The deck is short of ${ROLE_SAID[role]}.`;
  if (table.theme && items.every(item => table.theme.counts(item.card))) return `On theme: ${table.theme.label}.`;
  const loves = sharedLoves(table, items);
  if (loves.length) return `${sentenceCase(joined(loves.slice(0, 2)))}: what I like in a deck.`;
  if (items.every(item => item.fresh)) return items.length === 1 ? 'Hardly anybody plays it.' : 'Hardly anybody plays these.';
  if (table.kind === 'pack') return items.length === 1 ? 'The pick of this pack.' : 'The best of this pack.';
  return 'Worth a seat in this deck.';
};

// The reason under a nomination: what the legend has to do with the brief or
// with this guest, and failing both, only that they would follow it.
const whyCrown = (table, crown) => {
  if (table.theme?.counts(crown.card)) return `On theme: ${table.theme.label}.`;
  const loves = sharedLoves(table, [crown]);
  return loves.length ? `${sentenceCase(joined(loves.slice(0, 2)))}: what I like in a deck.` : 'The legend I would follow.';
};

// The picks as `pick` actions. One action carries one role and one reason,
// so cards filed under different rows go in different actions — as many as
// there is room for, the last of them taking whatever is left over with no
// role named (the room then files each card by its own words).
const pickActions = (table, picks, asked, seats) => {
  if (seats <= 0 || !picks.length) return [];
  const groups = [];
  for (const item of picks) {
    const role = filedRole(table, item.card);
    const group = groups.find(one => one.role === role);
    if (group) group.items.push(item);
    else groups.push({ role, items: [item] });
  }
  while (groups.length > seats) {
    const last = groups.pop();
    const before = groups.pop();
    groups.push({ role: null, items: [...before.items, ...last.items] });
  }
  return groups.map(group => ({
    tool: 'pick',
    args: { cards: group.items.map(refOf), why: whyFor(table, group, asked), ...(group.role ? { role: group.role } : {}) }
  }));
};

// A look at the best and the worst of what is on the table — whether or not
// the brief would let either in: an opinion is not an offer. The worst is
// looked for among the cards NOT being held up; a guest does not shrug at
// their own pick.
const reactActions = (table, holding) => {
  if (!table.live.length) return [];
  const ranked = [...table.live].sort(bestFirst);
  const best = ranked[0];
  const worst = ranked.filter(item => !holding.includes(item)).pop();
  const react = (item) => ({ tool: 'react', args: { card: refOf(item), feeling: feelingFor(item.score) } });
  return worst && worst.score < best.score ? [react(best), react(worst)] : [react(best)];
};

// ─── A typed message ────────────────────────────────────────────────────────

const NO_WISH = Object.freeze({ constraints: [], ask: null, weirder: false, cheaper: false });

const sameParams = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The rules the player's sentence proposes, less the ones the brief already
// holds and the ones already waiting on the table as offers — and no more of
// them than one reply may carry.
const ruleActions = (table, wish) => {
  const inForce = normalizeConstraints(table.room?.brief?.constraints);
  const waiting = listOf(table.room?.offers).filter(offer => offer?.kind === 'rule' && offer.status === 'open' && isObject(offer.rule));
  const known = [...inForce, ...waiting.map(offer => offer.rule)];
  return wish.constraints
    .filter(rule => !known.some(one => one.kind === rule.kind && sameParams(one.params, rule.params)))
    .slice(0, PRACTICE_LIMITS.actions)
    .map(rule => ({ tool: 'rule', args: { kind: rule.kind, params: rule.params, why: 'You asked for it.' } }));
};

// The fields of an ask a `search` can carry. `outside` only ever comes from
// `wantedSpread`, which sets it only at a Rule 0 table (0.97.0).
const ASK_KEYS = Object.freeze(['role', 'theme', 'tribe', 'type', 'text', 'maxUsd', 'deep', 'commander', 'outside']);

const searchArgs = (ask) => Object.fromEntries(ASK_KEYS.filter(key => ask[key]).map(key => [key, ask[key]]));

// What a line calls the thing that was asked for: a row of the skeleton, or
// a theme by its label. A tribe has no word here that is safe to pluralise.
const askedAs = (asked) => {
  if (!asked) return '';
  if (typeof asked.role === 'string' && asked.role) return asked.role;
  const theme = themeByKey(asked.theme);
  return theme ? theme.label.toLowerCase() : '';
};

// ─── The lead ───────────────────────────────────────────────────────────────

const lastOf = (spread) => {
  const slots = listOf(spread?.cards);
  return slots.length ? slots[slots.length - 1]?.cardId : null;
};

// What to say over the cards being held up: one line, about one card.
const sayOver = (table, { crown, picks, asked }) => {
  if (crown) return table.say('crown', { card: crown.card.name });
  const top = picks[0];
  if (asked) return table.say('ask', { role: askedAs(asked) });
  // A guest who leans toward the cards nobody plays talks about that one.
  const odd = picks.find(item => item.fresh);
  if (odd && (odd === top || table.taste.deepCut >= 0.5)) return table.say('fresh', { card: odd.card.name });
  if (table.kind === 'pack') return table.say(top.card.id === lastOf(table.spread) ? 'rare' : 'pack', { card: top.card.name });
  const role = filedRole(table, top.card);
  return table.say('pick', {
    card: top.card.name,
    role: role === 'other' ? '' : role,
    price: Number.isFinite(top.price) ? top.price : ''
  });
};

// What to say with nothing to hold up. Over a pack there is still the card
// it ended on to remark upon — unless that is a card this guest would cross,
// and then, as anywhere else, the plain truth: nothing here for the deck.
const sayOverNothing = (table, asked) => {
  const last = table.kind === 'pack' ? table.live.find(item => item.card.id === lastOf(table.spread)) : null;
  const remark = last && last.score >= FEELING_AT.meh ? table.say('rare', { card: last.card.name }) : '';
  return remark || table.say('nothing', { role: askedAs(asked) });
};

const leadReply = (table) => {
  const { room, trigger, kind } = table;
  const wish = kind === 'message' ? parseWish(trigger.text) : NO_WISH;
  // Asked for what the format keeps out, at a table that allows it: that is
  // an ask like any other — it fills the reply as an answer to the player,
  // and a row already full does not stop it (0.97.0).
  const outsideAsked = kind === 'message' && ruleZeroOn(room) && asksOutside(trigger.text);
  const asked = kind === 'ask'
    ? { role: typeof trigger.role === 'string' ? trigger.role : '' }
    : wish.ask || (outsideAsked ? { outside: true } : null);
  const heard = wish.constraints.length > 0 || Boolean(wish.ask) || wish.weirder || wish.cheaper || outsideAsked;
  // Told about Rule 0 while the table does not play it: the switch is the
  // player's, and saying where it is is the answer about it — when the
  // message asked for nothing else. One that also set a rule or asked for
  // cards is answered about those: the note in their place would leave a
  // rule on the table with nobody having said a word about it.
  const aboutRuleZero = kind === 'message' && !ruleZeroOn(room) && talksRuleZero(trigger.text);
  const ruleZeroNote = aboutRuleZero && !heard;
  // Asked for Rule 0 AND for something else: the something else is answered,
  // and where the switch is follows in a few words — unless the player was
  // turning Rule 0 down, which needs no directions.
  const ruleZeroTail = aboutRuleZero && heard && !declinesRuleZero(trigger.text) ? ` ${RULE_ZERO_TAIL}` : '';

  const rules = ruleActions(table, wish);
  let left = PRACTICE_LIMITS.actions - rules.length;
  const crown = left > 0 ? crownChoice(table) : null;
  if (crown) left -= 1;
  const picks = left > 0 ? pickChoices(table, { crown, asked, wish }) : [];

  const holding = Boolean(crown) || picks.length > 0;

  // Nothing to hold up: ask the table for what this beat should have been
  // dealt — once. A spread already dealt for exactly that came back empty,
  // and asking again would bring the same nothing.
  const want = !holding && left > 0 ? wantedSpread(room, trigger, { anew: true, supportOf: table.supportOf }) : null;
  const search = want && !sameAsk(want, table.spread?.ask) ? [{ tool: 'search', args: searchArgs(want) }] : [];

  // Two seats are kept for the looks, while there is room: they are what
  // puts a face on the cards. The offers get the rest, and never none.
  const looks = reactActions(table, crown ? [crown, ...picks] : picks);
  const offering = picks.length > 0 || search.length > 0;
  const forOffers = offering ? Math.min(left, Math.max(1, left - looks.length)) : 0;
  const offers = picks.length ? pickActions(table, picks, asked, forOffers) : search.slice(0, forOffers);
  left -= offers.length;

  const actions = [
    ...rules,
    ...(crown ? [{ tool: 'crown', args: { card: refOf(crown), why: whyCrown(table, crown) } }] : []),
    ...offers,
    ...looks.slice(0, Math.max(0, left))
  ];
  const answer = rules.length
    ? table.say('rule', { rule: CONSTRAINT_KINDS[rules[0].args.kind].describe(rules[0].args.params) })
    : holding ? sayOver(table, { crown, picks, asked }) : sayOverNothing(table, asked);
  const say = ruleZeroNote ? RULE_ZERO_NOTE : `${answer}${ruleZeroTail}`;
  const scores = table.live.map(item => item.score);
  return reply({
    say,
    mood: kind === 'pack'
      ? guestReaction(room, { kind: 'pack', cardIds: listOf(table.spread?.cards).map(slot => slot?.cardId) }, table.persona).mood
      : holding || rules.length ? moodFor(scores) : 'wary',
    remember: kind === 'message' && heard ? firstWords(trigger.text, PRACTICE_LIMITS.rememberWords) || null : null,
    actions
  });
};

// ─── The moments with no cards in them ──────────────────────────────────────

const greetingReply = (table) => reply({
  say: table.say('greeting'),
  mood: guestReaction(table.room, { kind: 'greet' }, table.persona).mood
});

// The brief by its title, else by its first rule as a chip says it.
const briefLabel = (room) => {
  const title = typeof room?.brief?.title === 'string' ? room.brief.title.trim() : '';
  if (title) return title;
  const [first] = normalizeConstraints(room?.brief?.constraints);
  return first ? CONSTRAINT_KINDS[first.kind].describe(first.params) : '';
};

const briefReply = (table) => reply({
  say: table.say('brief', { rule: briefLabel(table.room) }),
  mood: guestReaction(table.room, { kind: 'brief' }, table.persona).mood
});

// ─── A name for the deck ────────────────────────────────────────────────────
//
// Each guest puts a name forward at the finish, and the names are something
// to argue over, so each of the seven has their own way of making one. A
// pattern is built from two facts and nothing else: {leader}, the commander
// by the short form of its name, and {theme}, the tribe or theme the brief is
// about. A pattern whose fact the room cannot supply is not used.

const NAME_PATTERNS = Object.freeze({
  jace: ['{leader}: A Proof', 'The {theme} Hypothesis', '{leader}, Annotated', 'The {theme} Question'],
  liliana: ['{leader} Sends Regrets', '{theme} After Dark', 'What {leader} Is Owed', 'The {theme} Hour'],
  chandra: ['{leader} Goes Loud', '{theme} on Fire', 'No Brakes, {leader}', 'Too Much {theme}'],
  nissa: ["{leader}'s Garden", '{theme} in Bloom', 'Deep Roots, {leader}', 'The {theme} Season'],
  teferi: ['{leader}, Eventually', '{theme} on Schedule', 'All in Good Time, {leader}', '{theme}, in Due Course'],
  saheeli: ['{leader}, Mark Two', 'The {theme} Engine', 'Prototype: {leader}', '{theme} Works'],
  elspeth: ["{leader}'s Vigil", 'The {theme} Banner', 'Stand with {leader}', '{theme} at Dawn']
});

// For a persona the player wrote: plain, and nobody's catchphrase.
const PLAIN_NAME_PATTERNS = Object.freeze(["{leader}'s {theme}", 'Team {leader}', 'The {theme} Deck', '{leader} and Friends', '{theme} Night']);

// "Syr Konrad, the Grim" is Syr Konrad at a table. Nothing cleverer than the
// comma is tried: a name cut anywhere else can lose the half that was the name.
const leaderWord = (room) => calledOf(commanderOf(room)).split(',')[0].trim();

const titleCase = (text) => text.replace(/(^|[ -])([a-z])/g, (_all, gap, letter) => gap + letter.toUpperCase());

// One or two words for what the deck is about: "Zombie", "Graveyard", "Group
// Hug". A label that is a phrase ("Wheels and discard", "+1/+1 counters") is
// cut down to its noun.
const themeWord = (room) => {
  const rule = normalizeConstraints(room?.brief?.constraints).find(one => one.kind === 'tribe' || one.kind === 'theme');
  if (!rule) return '';
  const said = rule.kind === 'tribe' ? rule.params.type : themeByKey(rule.params.key)?.label || '';
  return titleCase(said.replace(/[^A-Za-z -]+/g, ' ').split(/ and | matters?\b/)[0].replace(/\s+/g, ' ').trim().toLowerCase());
};

const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

const proposedName = (table) => {
  const { room, persona } = table;
  const id = isObject(persona) ? persona.id : persona;
  const patterns = isObject(persona) && persona.custom === true ? PLAIN_NAME_PATTERNS
    : Object.hasOwn(NAME_PATTERNS, id) ? NAME_PATTERNS[id] : PLAIN_NAME_PATTERNS;
  const facts = { leader: leaderWord(room), theme: themeWord(room) };
  const taken = [room?.deck?.name, ...listOf(room?.offers).filter(offer => offer?.kind === 'name').map(offer => offer.name)];
  const names = patterns
    .filter(pattern => [...pattern.matchAll(/\{(\w+)\}/g)].every(slot => facts[slot[1]]))
    .map(pattern => pattern.replace(/\{(\w+)\}/g, (_all, slot) => facts[slot]))
    .filter(name => name.length <= PRACTICE_LIMITS.nameChars && !taken.some(other => sameName(other, name)));
  return practicePick(names, `${id}|name|${table.seed}`);
};

const finishReply = (table) => {
  const name = proposedName(table);
  return reply({
    say: table.say('finish', { name: deckNameOf(table.room), count: deckCount(table.room) }),
    mood: guestReaction(table.room, { kind: 'finish' }, table.persona).mood,
    actions: name ? [{ tool: 'name', args: { name } }] : []
  });
};

// ─── The aside ──────────────────────────────────────────────────────────────

const HELD_UP = new Set(['add', 'crown']);

// The guest who did not lead: one muttered line about the card of the lead's
// they like least, and a cross on it. Should the table have refused one of
// the lead's picks and left nothing else standing, the mutter is a gloat.
const asideReply = (table) => {
  const about = table.leadOffers
    .filter(offer => HELD_UP.has(offer.kind))
    .map(offer => ({ offer, card: table.find(offer.cardId) }))
    .filter(one => one.card)
    .map(one => ({ ...one, score: scoreCard(one.card, table.taste, table.room) }));
  const to = about.length && typeof about[0].offer.by === 'string' ? about[0].offer.by : null;
  const named = (card) => listOf(table.spread?.cards).find(slot => slot?.cardId === card.id)?.ref || calledOf(card);
  const open = about.filter(one => one.offer.status === undefined || one.offer.status === 'open');
  if (open.length) {
    const least = open.reduce((low, next) => (next.score < low.score ? next : low));
    return reply({
      say: table.say('aside', { card: least.card.name }),
      to,
      mood: least.score < FEELING_AT.meh ? 'sour' : 'wary',
      actions: [{ tool: 'react', args: { card: named(least.card), feeling: 'nope' } }]
    });
  }
  const refused = about.find(one => one.offer.status === 'refused');
  if (refused) {
    return reply({
      say: table.say('gloat', { card: refused.card.name }),
      to,
      mood: 'amused',
      actions: [{ tool: 'react', args: { card: named(refused.card), feeling: 'laugh' } }]
    });
  }
  return reply({ to });
};

// ─── The step ───────────────────────────────────────────────────────────────

/**
 * One scripted reply for a guest, in the raw shape a model's reply has:
 * `{ say, to, mood, remember, actions }`, with cards named by their refs on
 * the spread. `trigger` is `{ kind, text?, role?, cardId? }`; `ctx` is
 * `{ role, spread, supportOf, skeleton, leadOffers, persona, profile, cards }`.
 *
 * As the LEAD: a look at the best and the worst of the spread; a `pick` of
 * the cards this guest wants (three at most left to themselves, six when
 * asked), engine-run first and one deep cut among them, every one already
 * admitted by the room's gate; with no commander yet, a `crown` for the best
 * legend in view; for a typed message, a `rule` for each rule it proposes,
 * and a `search` when there is nothing on the table to choose from; at the
 * finish, a `name` for the deck and a verdict.
 * As the ASIDE (`ctx.role === 'aside'`): one muttered line and a 'nope' on
 * the offer in `ctx.leadOffers` this guest likes least.
 */
export const practiceStep = (room, guestId, trigger, ctx) => {
  const table = tableOf(room, guestId, trigger, ctx);
  if (!table.lead) return asideReply(table);
  if (table.kind === 'greet') return greetingReply(table);
  if (table.kind === 'brief') return briefReply(table);
  if (table.kind === 'finish') return finishReply(table);
  return leadReply(table);
};
