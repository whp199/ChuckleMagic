// src/components/hangout/cardActions.js — what a card tile on the Brew Night
// table may do, decided in one place (0.96.0).
//
// THE PROBLEM THIS SOLVES. The same card turns up in four places in one
// evening: face up in a pack, in the spread a guest is choosing from, in the
// pool of everything opened, and in a search the player ran themselves. Let
// each of those work out its own buttons and they drift — "Add" in the pack,
// greyed out in the search, "Add anyway" in the pool — and the player learns
// that the answer depends on where they asked.
//
// So the answer is worked out HERE, once, from the same gate the room itself
// uses (`admitCard`): what the card is to the deck right now (leading it, in
// it, fits, breaks the brief, barred by Commander's own rules), the few words
// that go with that, and the buttons — each one a plain description of a call
// on the controller (`does`). Where the tile is drawn is not an input to any
// of it. `where` is accepted so that a test can prove exactly that.
//
// Five choices:
//
//   * THE GATE IS READ, NOT COPIED. Nothing in this file knows a rule of the
//     brief or of Commander. It asks `admitCard` as the player would, and
//     shows what comes back: `overridable` is "Add anyway", anything else is
//     the reason and no button. If the room still says no when a button is
//     pressed (a rule changed in between), that refusal becomes the tile's
//     note until the deck or the brief next changes.
//   * A CARD IS ITS ORACLE ID. A search can return another printing of a
//     card already in the deck; it is the same card, so the tile says "in the
//     deck" and its Remove takes out the copy that is seated.
//   * A GUEST'S PICK STAYS THE GUEST'S. A card a guest is holding up carries
//     their portrait and their reason, and its Add takes THEIR offer rather
//     than adding by the player's hand — the same gate, the same result, and
//     the deck remembers whose idea it was.
//   * BEFORE A CROWN, A LEGEND LEADS. With no commander the first thing to
//     do with a card that can lead is to lead with it; it may still simply
//     be added to the ninety-nine, when the gate would let it in there too.
//   * A FULL DECK IS NOT A FAULT OF THE CARD. At a hundred cards every tile
//     would otherwise wear the same refusal; it says "the deck is full" once,
//     quietly, and keeps Maybe.
//   * A CARD COMMANDER BARS IS NOT A MISTAKE EITHER. A pack opened for fun is
//     half full of cards outside the commander's colours, and a page of red
//     sentences would make a pull read like a list of errors. Such a tile
//     says so in a few quiet words and has nothing to press (the whole
//     sentence is still handed back, as `why`). The struck-through look is kept
//     for a card the BRIEF refuses — the one the player may add anyway.
//   * RULE 0 IS THE TABLE'S LEAVE, NOT A FAULT (0.97.0). While the player has
//     switched Rule 0 on, the gate lets in a card Commander's list keeps out,
//     and lets any card it can lead be crowned — and says so on its answer
//     (`rule0`). Such a tile has a standing of its own: its ordinary button,
//     and a few words saying it goes in by the table's leave. It is never
//     drawn as refused. With the switch off, a barred card Rule 0 WOULD let
//     in keeps its few words and gains a line saying so — no new button: the
//     switch is the player's, and it is not on a card.
//
// The second half of the file is the same idea for the two grids the player
// filters themselves: which opened cards the pool shows, and what the
// Any-card box asks for. Plain values in, plain values out.
//
// Plain .js: `actionsFor` and the readers are pure; `useCardActions` is the
// one hook, kept here because a hook cannot be exported from a .jsx beside a
// component.

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Crown, Plus, Users, X } from 'lucide-react';
import { canLeadDeck, commandPair, isBackground } from '../../engine/commanderPermission';
import { isBasicLand, isLand, priceOf } from '../../services/cardCatalogue';
import { roleOf } from '../../services/cardQuery';
import { admitCard, commanderOf, copyLimit, deckCardsOf, normalizeConstraints, ruleZeroOn } from '../../services/hangoutConstraints';
import { openOffers } from '../../services/hangoutRoom';
import GuestDot from './GuestDot';

// ─── Small readers ──────────────────────────────────────────────────────────

const listOf = (value) => (Array.isArray(value) ? value : []);

// Singleton is counted on the oracle id, so "the same card" is too.
const keyOf = (card) => card?.oracleId || card?.id || '';

const NOTHING = Object.freeze({ standing: 'none', state: null, stateNote: '', noteTitle: '', actions: [], offer: null, why: '' });

// The format's own refusals in the few words a tile has room for. The gate's
// sentence names the card, the commander and both sets of colours; under a
// card's picture, on the tenth tile in a row, this is what is left to say.
const BARRED_WORDS = Object.freeze({ identity: 'outside the commander’s colours' });

// Rule 0 in the same few words (0.97.0): the first reason the gate gave, in
// its own short form — "Rule 0 — banned in Commander". A commander can have
// two (not on the list, and not a card the rules let lead); the tile has room
// for one, and the whole of it is the note's title.
const notesOf = (value) => listOf(value).filter(note => note && typeof note.short === 'string' && note.short);
export const ruleZeroWords = (notes) => {
  const [first] = notesOf(notes);
  return first ? `Rule 0 — ${first.short}` : '';
};
const ruleZeroTitle = (notes) => {
  const said = notesOf(notes).map(note => String(note.reason || '').trim()).filter(Boolean);
  return said.length ? `${said.join(' ')} It is in under Rule 0: the table has to agree to it.` : '';
};
// What a barred tile says while Rule 0 is off and would let the card in: a
// few words ON the tile (a title is no use to a keyboard or a finger — the
// tile has nothing to focus), and the whole of it, with where the switch
// is, as the note's title.
export const WAIVABLE_WORDS = 'Rule 0 would let it in';
export const WAIVABLE_NOTE = 'Rule 0 would let it in, if the table agrees — the switch is under + rule, at the top of the room.';

/**
 * The room as a tile asks about it, worked out once for a whole grid:
 * `seats` (oracle key → where the card sits in the deck), `held` (card id →
 * the open offer a guest is holding it up with), `maybe` (oracle keys on the
 * Maybe board) and `leaderless`.
 */
export const tableIndex = (room) => {
  const seats = new Map();
  for (const seat of deckCardsOf(room)) {
    const key = seat.card ? keyOf(seat.card) : seat.cardId;
    if (key && !seats.has(key)) seats.set(key, seat);
  }
  const held = new Map();
  for (const offer of openOffers(room)) {
    if ((offer.kind === 'add' || offer.kind === 'crown') && offer.cardId && !held.has(offer.cardId)) held.set(offer.cardId, offer);
  }
  const maybe = new Set(listOf(room?.maybe).map(item => keyOf(room?.cards?.[item?.cardId]) || item?.cardId).filter(Boolean));
  return { seats, held, maybe, leaderless: !commanderOf(room) };
};

/**
 * A refusal as a tile's note. The gate's sentence opens with the card's name
 * ("Gravecrawler is $4.20 — over the $1-a-card rule."); under the card's own
 * picture that is said twice, so the name is dropped and the rest is kept
 * word for word. A sentence built any other way is left alone.
 */
export const tileNote = (card, reason) => {
  const text = String(reason ?? '').trim();
  for (const name of [card?.frontName, card?.name]) {
    if (name && text.startsWith(`${name} is `)) {
      const rest = text.slice(name.length + 4);
      return rest.charAt(0).toUpperCase() + rest.slice(1);
    }
  }
  return text;
};

// ─── The one decision ───────────────────────────────────────────────────────

/**
 * What a tile may do: `{ standing, state, stateNote, actions, offer, why }`.
 *
 * `standing` is what the card is to the deck: 'commander' | 'background' |
 * 'in' | 'leader' (may be crowned) | 'fits' | 'breaks' (the brief says no; the
 * player may add it anyway) | 'barred' (Commander's own rules say no) | 'full'
 * | 'beside' (no place in the ninety-nine, but it may stand beside the
 * commander as its Background) | 'rule0' (0.97.0: Commander's own rules
 * would say no, but the table plays Rule 0 and the gate let it in, marked —
 * the usual button, and a few words that say it is the table's leave).
 * `state` / `stateNote` are CardFace's, and `noteTitle` the longer sentence
 * under the note (a Rule 0 card's reasons, or that Rule 0 would let a barred
 * card in); `offer` is the open offer a guest is
 * holding the card up with, or null; `why` is the gate's whole sentence when
 * it said no, '' otherwise.
 *
 * Each action is CardFace's `{ key, label, icon?, primary?, title, onClick }`
 * plus `does: { call, arg, options? }` — the controller method the button
 * stands for. `run(card, does)` is what a click calls; without one the
 * buttons are inert, which is all a test or a first frame needs.
 *
 * `roomy` only changes how much a button says (a label spelt out, an icon).
 * `note` is the room's own last refusal for this card — `{ reason,
 * overridable, waivable? }`, or `{ reason, soft: true }` for a failure that was not a
 * refusal — and wins over the pre-check. `index` is `tableIndex(room)` when
 * the caller has one.
 */
export const actionsFor = (card, room, { supportOf, roomy = false, index = null, run = null, note = null } = {}) => {
  if (!card || typeof card.id !== 'string' || !room) return NOTHING;
  const at = index || tableIndex(room);
  const offer = at.held.get(card.id) || null;
  const seat = at.seats.get(keyOf(card)) || null;

  const button = (key, label, does, { primary = false, icon = null, title = '' } = {}) => ({
    key, label, does, title,
    ...(primary ? { primary: true } : {}),
    // A compact tile is about a hundred pixels wide: two words fit, an icon beside them does not.
    ...(icon && roomy ? { icon } : {}),
    ...(typeof run === 'function' ? { onClick: () => run(card, does) } : {})
  });
  const said = (standing, state, stateNote, actions, why = '', noteTitle = '') => ({ standing, state, stateNote, noteTitle, actions: actions.filter(Boolean), offer, why });

  // ── Already in the deck ──
  if (seat) {
    const out = { call: 'remove', arg: seat.cardId };
    if (seat.slot === 'commander') {
      return said('commander', 'in', 'leading the deck', [button('remove', 'Step down', out, { icon: X, title: 'Take this card out of the command zone' })]);
    }
    if (seat.slot === 'background') {
      // EDHREC cluster 550 — the second seat holds a Background or a partner: named by which.
      const second = isBackground(seat.card || card) ? 'Background' : 'partner';
      return said('background', 'in', `the deck’s ${second}`, [button('remove', 'Remove', out, { icon: X, title: `Send the ${second} away` })]);
    }
    // A card that lifts the one-copy rule for itself may go in again — if the gate agrees.
    const more = copyLimit(seat.card || card) > seat.qty && admitCard(seat.card || card, room, { source: 'player', supportOf }).ok;
    return said('in', 'in', seat.qty > 1 ? `in the deck ×${seat.qty}` : 'in the deck', [
      more ? button('add', 'One more', { call: 'add', arg: seat.cardId }, { icon: Plus, title: 'Add another copy' }) : null,
      button('remove', 'Remove', out, { icon: X, title: 'Take it out of the deck' })
    ]);
  }

  // ── Not in the deck: ask the gate, as the player ──
  // A card leads when nobody does yet — or when a guest is holding it up to lead INSTEAD.
  const mayLead = at.leaderless || offer?.kind === 'crown';
  // Under Rule 0 (0.97.0) the rule about who may lead is waived too: any card
  // the gate would crown may be, a land never. A card the rules let lead
  // keeps Lead as its first answer; any other is still first a card for the
  // ninety-nine, with Lead beside Add — unless a guest is holding it up to
  // lead, which is the move their offer is about.
  const byLeave = mayLead && !canLeadDeck(card) && ruleZeroOn(room)
    ? admitCard(card, room, { source: 'player', as: 'commander', supportOf })
    : null;
  const leading = mayLead && (canLeadDeck(card) || (offer?.kind === 'crown' && byLeave?.ok === true));
  const leadWords = !at.leaderless ? 'Lead instead' : roomy ? 'Lead with this' : 'Lead';
  const go = leading ? 'crown' : 'add';
  const admit = admitCard(card, room, { source: 'player', as: leading ? 'commander' : 'main', supportOf });
  // The guest's own offer is the thing taken, when it is an offer of this very move.
  const theirs = offer && offer.kind === go ? offer : null;
  const does = (override) => (theirs
    ? { call: 'take', arg: theirs.id, ...(override ? { options: { override: true } } : {}) }
    : { call: go, arg: card, ...(override ? { options: { override: true } } : {}) });
  const onMaybe = at.maybe.has(keyOf(card));
  // What to do instead: pass on a guest's pick, or keep the card for later.
  const instead = offer
    ? button('pass', 'Pass', { call: 'pass', arg: offer.id }, { title: 'Pass on this pick' })
    : onMaybe ? null : button('maybe', 'Maybe', { call: 'bench', arg: card }, { icon: Bookmark, title: 'Keep it on the Maybe board' });

  // A Background may stand beside a commander who takes one — and brings its
  // colours with it, so it is offered even where the ninety-nine could not
  // hold the card. Which commanders take one is the gate's to say: the button
  // is only there when it would work.
  // EDHREC cluster 550 — and so may a partner of the commander (CR 702.124):
  // the 'background' call seats the second commander of either kind.
  const leader = commanderOf(room);
  const beside = !leading && !at.leaderless && (isBackground(card) || (leader && commandPair(leader, card)))
    && admitCard(card, room, { source: 'player', as: 'background', supportOf }).ok
    ? button('background', roomy ? 'Stand beside' : 'Beside', { call: 'background', arg: card }, { icon: Users, title: isBackground(card) ? 'Stand beside the commander as its Background' : 'Stand beside the commander as its partner' })
    : null;

  // Lead, for a card only Rule 0 lets lead: beside Add, never in its place.
  const leadByLeave = !leading && byLeave?.ok === true
    ? button('crown', leadWords, { call: 'crown', arg: card }, { icon: Crown, title: 'The rules would not let this card lead; under Rule 0 it can — the table has to agree to it' })
    : null;

  if (note?.soft) {
    // Not a refusal: something went wrong. The buttons stay; the app's own words are shown.
    const lead = leading
      ? button('crown', leadWords, does(false), { primary: true, icon: Crown, title: 'Lead the deck with this card' })
      : button('add', 'Add', does(false), { primary: true, icon: Plus, title: 'Add it to the deck' });
    return said(leading ? 'leader' : 'fits', null, String(note.reason || ''), [lead, leadByLeave, instead]);
  }

  const refused = note || (admit.ok ? null : admit);
  if (!refused) {
    const lead = leading
      ? button('crown', leadWords, does(false), { primary: true, icon: Crown, title: 'Lead the deck with this card' })
      : button('add', 'Add', does(false), { primary: true, icon: Plus, title: theirs ? 'Take this pick into the deck' : 'Add it to the deck' });
    // A card that could lead may also just be one of the ninety-nine — where the gate agrees (a commander is excused rules the ninety-nine is not).
    const alsoAdd = leading && admitCard(card, room, { source: 'player', supportOf }).ok
      ? button('add', 'Add', offer?.kind === 'add' ? { call: 'take', arg: offer.id } : { call: 'add', arg: card }, { icon: Plus, title: 'Add it to the ninety-nine instead' })
      : null;
    const marked = notesOf(admit.rule0);
    if (marked.length) {
      // In by the table's leave: the same buttons, and the few words that say so.
      const leave = ' under Rule 0 — the table has to agree to it';
      const first = leading
        ? button('crown', leadWords, does(false), { primary: true, icon: Crown, title: `Lead the deck with this card${leave}` })
        : button('add', 'Add', does(false), { primary: true, icon: Plus, title: `${theirs ? 'Take this pick into the deck' : 'Add it to the deck'}${leave}` });
      return said('rule0', offer ? 'held' : null, ruleZeroWords(marked), [first, alsoAdd, leadByLeave, beside, instead], '', ruleZeroTitle(marked));
    }
    const words = offer ? String(offer.why || '') : onMaybe ? 'on the Maybe board' : '';
    return said(leading ? 'leader' : 'fits', offer ? 'held' : null, words, [lead, alsoAdd, leadByLeave, beside, instead]);
  }
  const why = String(refused.reason || '');
  if (refused.code === 'full') return said('full', null, 'the deck is full', [instead], why);
  // A rule of the brief that keeps a card out of the NINETY-NINE says nothing
  // about whether it may lead: the commander is excused several of them. So
  // Lead-by-leave stays beside the refusal wherever the gate would crown the
  // card: without it Tasha, a mythic, loses her only way to the command zone
  // the moment the brief says "commons only" (0.97.0). (A full deck needs no
  // such button: with nobody leading, a hundred cards leave no room to lead.)
  if (refused.overridable === true) {
    // A card that breaks the brief AND needs the table's leave is told both.
    const alsoLeave = notesOf(refused.rule0).length ? ' — and it is a Rule 0 card: the table has to agree to it' : '';
    return said('breaks', 'out', tileNote(card, why), [
      button('anyway', leading ? 'Lead anyway' : 'Add anyway', does(true), { title: `It breaks the brief — it will be counted as an exception${alsoLeave}` }),
      leadByLeave,
      instead
    ], why);
  }
  // Barred from the ninety-nine, but not from the commander's side.
  if (beside) return said('beside', null, isBackground(card) ? 'a Background for this commander' : 'a partner for this commander', [{ ...beside, primary: true }, instead], why);
  // Commander's own rules are nobody's to waive: a few words, and nothing to
  // press — except by the table, all at once, with Rule 0. When that would
  // let this card in, the note says so (and still offers no button here).
  const words = Object.hasOwn(BARRED_WORDS, refused.code) ? BARRED_WORDS[refused.code] : tileNote(card, why);
  const waivable = refused.waivable === true && !ruleZeroOn(room);
  return said('barred', null, waivable ? `${words.replace(/\.$/, '')} · ${WAIVABLE_WORDS}` : words, [], why, waivable ? WAIVABLE_NOTE : '');
};

// ─── The hook every grid of the table uses ──────────────────────────────────

const NO_NOTES = Object.freeze({ deck: null, brief: null, byCard: Object.freeze({}) });

/**
 * `tile(card, { roomy, fresh })` for a `brew`: everything a `CardFace` is
 * given — `{ face, accent, why, standing, offer }`, where `face` is spread
 * onto the tile, `accent` is the guest's colour for the cell around a held-up
 * card, and `why` is the gate's whole sentence when it said no.
 *
 * The buttons call the controller. A refusal the room answers with becomes
 * that tile's note, and is forgotten when the deck or the brief next changes
 * (the reason was about the deck as it stood). Rule 0 is a field of the
 * brief, and switching it makes a new brief, so a note never outlives the
 * switch it was said under (0.97.0).
 */
export const useCardActions = (brew) => {
  const { room, controller, supportOf, supportReady, personas } = brew;
  const [notes, setNotes] = useState(NO_NOTES);
  const { deck, brief, offers, maybe, cards } = room;
  const index = useMemo(() => tableIndex({ deck, offers, maybe, cards }), [deck, offers, maybe, cards]);

  // The deck and brief a refusal was about. A refusal changes neither, so the
  // pair read here is the pair it was judged against even one draw late.
  const stood = useRef({ deck, brief });
  useEffect(() => {
    stood.current = { deck, brief };
  }, [deck, brief]);

  const run = useCallback((card, does) => {
    const call = controller?.[does?.call];
    if (typeof call !== 'function') return;
    const cardId = card.id;
    Promise.resolve(call(does.arg, does.options)).then((answer) => {
      if (!answer || answer.ok !== false || does.call === 'pass' || does.call === 'remove') return;
      const refusal = answer.refusal || null;
      if (!refusal && !answer.error) return;
      // Whether Rule 0 would have let it in travels with the note (0.97.0), or
      // a refusal the switch could lift would lose the line that says so.
      const said = refusal
        ? {
          code: refusal.code, reason: refusal.reason, overridable: refusal.overridable === true,
          ...(refusal.waivable === true ? { waivable: true } : {}),
          ...(notesOf(refusal.rule0).length ? { rule0: refusal.rule0 } : {})
        }
        : { reason: answer.error, soft: true };
      setNotes((held) => {
        const same = held.deck === stood.current.deck && held.brief === stood.current.brief;
        return { ...stood.current, byCard: { ...(same ? held.byCard : {}), [cardId]: said } };
      });
    });
  }, [controller]);

  const live = notes.deck === deck && notes.brief === brief ? notes.byCard : NO_NOTES.byCard;

  return useCallback((card, { roomy = false, fresh = false } = {}) => {
    const verdict = actionsFor(card, room, { supportOf, roomy, index, run, note: live[card?.id] || null });
    const holder = verdict.offer ? personas?.[verdict.offer.by] || null : null;
    return {
      standing: verdict.standing,
      offer: verdict.offer,
      accent: holder?.accent || null,
      why: verdict.why,
      face: {
        card,
        state: verdict.state,
        stateNote: verdict.stateNote,
        noteTitle: verdict.noteTitle,
        actions: verdict.actions,
        fresh,
        // Until the engine index has loaded every card reads "not measured": say nothing rather than that.
        support: supportReady ? supportOf(card) : null,
        badge: holder ? createElement(GuestDot, { persona: holder, size: 20, title: `${holder.short || holder.name} is holding this up` }) : null,
        // A tile in by the table's leave, for a browser drive and for its note's colour (0.97.0).
        ...(verdict.standing === 'rule0' ? { 'data-cm-brew-rule0-card': '' } : {})
      }
    };
  }, [room, supportOf, supportReady, personas, index, run, live]);
};

// ─── Which opened cards the pool shows ──────────────────────────────────────

/** The jobs a card can be asked for by a chip, in the order the chips sit. */
export const ROLE_CHIPS = Object.freeze([
  Object.freeze({ key: 'ramp', label: 'Ramp' }),
  Object.freeze({ key: 'draw', label: 'Card draw' }),
  Object.freeze({ key: 'removal', label: 'Removal' }),
  Object.freeze({ key: 'wipe', label: 'Board wipes' }),
  Object.freeze({ key: 'land', label: 'Lands' }),
  Object.freeze({ key: 'win', label: 'Ways to win' })
]);

/** The card types a chip can narrow to. Lands are a job (above), not a second chip here. */
export const TYPE_CHIPS = Object.freeze(['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Planeswalker']);

/** The orders the pool can be put in. The first is the default: as the packs were opened, newest first. */
export const POOL_SORTS = Object.freeze([
  Object.freeze({ key: 'opened', label: 'Newest first' }),
  Object.freeze({ key: 'rank', label: 'Most played' }),
  Object.freeze({ key: 'price', label: 'Price' }),
  Object.freeze({ key: 'mv', label: 'Mana value' }),
  Object.freeze({ key: 'name', label: 'Name' })
]);

/** The pool's filters with nothing switched on. */
export const POOL_FILTERS = Object.freeze({ fits: false, loose: false, role: '', type: '', sort: 'opened' });

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
// An unknown goes last whichever way the known ones run.
const numbered = (read, sign) => (a, b) => {
  const [x, y] = [read(a), read(b)];
  if (x === null || x === undefined) return y === null || y === undefined ? byName(a, b) : 1;
  if (y === null || y === undefined) return -1;
  return sign * (x - y) || byName(a, b);
};
const SORTERS = Object.freeze({
  rank: numbered(card => card.edhrecRank, 1),
  // The dearest first: in a pool of pulls, that is the question being asked.
  price: numbered(priceOf, -1),
  mv: numbered(card => (isLand(card) ? null : card.cmc), 1),
  name: byName
});

/**
 * The opened cards a pool view shows: `{ cards, total }`. `opened` is the
 * list to choose from — the cards the table has seen turned over, oldest
 * first (`turnedCards`, packRevealModel.js); a card still face down in a pack
 * is not in it. `fits` keeps what the room would let in (or already holds),
 * `loose` keeps what is not in the deck, `role` and `type` narrow, `sort`
 * orders.
 */
export const poolCards = (room, opened, filters = POOL_FILTERS, { supportOf, index = null } = {}) => {
  const at = index || tableIndex(room);
  const type = String(filters.type || '').toLowerCase();
  let cards = listOf(opened).filter((card) => {
    if (filters.role && roleOf(card) !== filters.role) return false;
    if (type && !String(card.typeLine || '').toLowerCase().includes(type)) return false;
    if (filters.loose && at.seats.has(keyOf(card))) return false;
    // A Rule 0 card fits: it can be added, by the leave the table has given (0.97.0).
    if (filters.fits && ['breaks', 'barred'].includes(actionsFor(card, room, { supportOf, index: at }).standing)) return false;
    return true;
  });
  const sorter = Object.hasOwn(SORTERS, filters.sort) ? SORTERS[filters.sort] : null;
  cards = sorter ? [...cards].sort(sorter) : cards.reverse();
  return { cards, total: listOf(opened).length };
};

// ─── What the Any-card box asks for ─────────────────────────────────────────

/**
 * The Any-card form with nothing typed: every Commander card that fits the
 * brief. `outside` (0.97.0) is "only cards the format keeps out" — a chip
 * that is there only while the table plays Rule 0; the room, not the form,
 * decides whether a search may look past Commander's list at all.
 */
export const SEARCH_FORM = Object.freeze({ text: '', role: '', type: '', commander: false, within: true, outside: false });

/**
 * A form as the controller's search takes it: `{ ask, free, key }`. `free`
 * is "outside the brief"; `key` is the question in one string, so the same
 * question is not asked twice.
 */
export const searchFrom = (form = SEARCH_FORM) => {
  const text = String(form.text ?? '').replace(/\s+/g, ' ').trim();
  const ask = {
    ...(text ? { text } : {}),
    ...(form.role ? { role: form.role } : {}),
    ...(form.type ? { type: String(form.type).toLowerCase() } : {}),
    ...(form.commander ? { commander: true } : {}),
    ...(form.outside === true ? { outside: true } : {})
  };
  const free = form.within === false;
  return { ask, free, key: JSON.stringify([ask, free]) };
};

/**
 * What the brief hides from a search inside it, as one string: a new
 * commander or a changed rule makes yesterday's answer stale. '' for a search
 * outside the brief, which neither can change.
 *
 * Rule 0 (0.97.0) changes what EVERY search may return — the whole game, not
 * only Commander's list — so it is in the key on both sides, and an answered
 * search is asked again when the switch moves. With it off the key is what it
 * always was.
 */
export const briefKey = (room, free) => {
  const leave = ruleZeroOn(room) ? ['rule0'] : [];
  if (free) return leave.join('');
  return JSON.stringify([
    room?.deck?.commanderId || '', room?.deck?.backgroundId || '',
    listOf(room?.brief?.constraints).map(rule => [rule?.kind, rule?.params]),
    ...leave
  ]);
};

/**
 * What the Any-card box says about the search it is running, in words that
 * stay true whichever way Rule 0 is switched (0.97.0): `{ rule0, scope,
 * within, commander, outside, barred(n), offer, foot }`. `scope` is the
 * status line's "where", the next three are the chips' titles ('' where a
 * chip has none), `barred` the line over the cards kept out of the way,
 * `offer` whether a finished search offers the Rule 0 switch when it found
 * nothing, and `foot` whether one with answers says so quietly under them.
 * Plain values, so a test can read every one without drawing the view.
 */
export const searchWords = (room, form = SEARCH_FORM) => {
  const rule0 = ruleZeroOn(room);
  const free = form.within === false;
  const outside = rule0 && form.outside === true;
  const narrowed = !free && (Boolean(room?.deck?.commanderId) || listOf(room?.brief?.constraints).length > 0);
  const whole = rule0 ? 'every card in the game' : 'every Commander-legal card';
  const text = String(form.text ?? '').trim();
  return {
    rule0,
    scope: outside
      ? (narrowed ? 'cards the format keeps out, inside the brief' : 'only cards the format keeps out')
      : narrowed ? 'inside the brief' : whole,
    within: rule0
      ? 'On: the brief’s rules narrow the search. Off: every card in the game — the table plays Rule 0.'
      : 'On: the brief\'s rules narrow the search. Off: every Commander-legal card.',
    commander: rule0
      ? 'Cards the rules let lead, and planeswalkers too. Under Rule 0 any card but a land can be crowned — find it with an ordinary search and press Lead.'
      : '',
    outside: 'Only cards the format keeps out — banned, Arena-only, from a novelty set. The table plays Rule 0, so they can go in.',
    barred: (n) => (rule0
      ? `${n} more on this page are outside the commander’s colours, or are not cards a deck can hold.`
      : `${n} more on this page are outside the commander’s colours, or not legal.`),
    offer: !rule0,
    foot: !rule0 && Boolean(text)
  };
};

/** What the Rule 0 offer under a search says, while the switch is off. */
export const RULE0_OFFER = Object.freeze({
  line: 'Looking for a card Commander does not allow — banned, Arena-only, from an Un-set? With Rule 0 your table can agree to it.',
  label: 'Switch on Rule 0',
  title: 'Let the table agree to cards outside the Commander format. Colours, one copy and a hundred cards still hold.'
});

/**
 * Search results split by whether Commander itself bars them: `{ shown,
 * barred }`. A search outside the brief also leaves the commander's colours,
 * and a page of cards nobody may add is no help; they are counted, and shown
 * only when asked for.
 */
export const splitBarred = (cards, room, { supportOf, index = null } = {}) => {
  const at = index || tableIndex(room);
  const shown = [];
  const barred = [];
  for (const card of listOf(cards)) {
    (actionsFor(card, room, { supportOf, index: at }).standing === 'barred' ? barred : shown).push(card);
  }
  return { shown, barred };
};

/** The rank a brief's "no top N" rule puts every card past, or 0 for a brief without one. */
export const rankFloorOf = (room) => {
  const floor = normalizeConstraints(room?.brief?.constraints).find(rule => rule.kind === 'deepCuts')?.params?.minRank;
  return Number.isFinite(floor) && floor > 0 ? floor : 0;
};

/**
 * The page a search inside the brief should START on, given its first page.
 *
 * A search comes back most played first, and Scryfall cannot be asked for a
 * play rank. So under a brief that rules out the top thousand, the first page
 * of "inside the brief" is a hundred and seventy-five cards the brief has
 * just ruled out — a wall of refusals where the player asked for cards they
 * may add. When the WHOLE first page is inside the line, the search is picked
 * up further down instead, on the page the line should fall in: the first
 * page reached rank `deepest`, so rank N is about `N / deepest` pages on.
 * (The cards of that page still inside the line are left out by
 * `pastRankFloor`.) 1 when there is nothing to skip: no such rule, a search
 * outside the brief, a page that already reaches past the line, or no further
 * page to go to.
 */
export const startPageOf = (room, cards, { total = 0, free = false } = {}) => {
  const floor = free ? 0 : rankFloorOf(room);
  const page = listOf(cards);
  if (!floor || page.length === 0) return 1;
  const ranks = page.map(card => card?.edhrecRank).filter(Number.isFinite);
  const deepest = ranks.length ? Math.max(...ranks) : 0;
  if (!deepest || deepest > floor) return 1;
  const last = Math.max(1, Math.ceil((Number(total) || 0) / page.length));
  return Math.min(last, Math.floor(floor / deepest) + 1);
};

/**
 * The cards of a page that are past a brief's "no top N" line: ranked beyond
 * it, or with no rank to hold against them, or a basic land (which the rule
 * excuses). The same reading the gate gives — the page a skipped search
 * starts on straddles the line, and its near side is the cards just skipped.
 */
export const pastRankFloor = (cards, floor) => listOf(cards)
  .filter(card => !(floor > 0) || isBasicLand(card) || !Number.isFinite(card?.edhrecRank) || card.edhrecRank > floor);

/** A list in runs of `size`, so a long grid can be drawn (and skipped) a section at a time. */
export const inRuns = (list, size = 24) => {
  const all = listOf(list);
  const runs = [];
  for (let i = 0; i < all.length; i += size) runs.push(all.slice(i, i + size));
  return runs;
};
