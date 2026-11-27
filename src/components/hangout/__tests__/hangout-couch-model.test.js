// 0.96.0 — what the couch reads off the room (couchModel.js). No DOM and no
// React: every question the column asks of a room — whose line is this
// bubble's, is that mutter still news, which offers are still held up, may a
// refused pick be taken anyway, which notices are still worth a row — is a
// plain function, and is pinned here against rooms built through the room's
// own reducer and the room's own gate.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CANCEL_AFTER_MS, NOTICE_BEATS, QUICK_ASKS, TAKE_ALL_FROM,
  addresseeOf, feelingView, lastPlayerLineOf, lastSpokenBeat, latestLineOf, lineCardsOf, liveTextOf, lookOf, mentionOf,
  moodView, noticesOf, nudgeOf, offersOf, placeholderOf, refusalOf, rowSpansOf, ruleLabel, seatSize, sharedWhyOf, takeAllOf,
  takeWord, thinkingWords, voiceOf, votesOf, leaveOf, WAIVABLE_LINE
} from '../couchModel';
import { catalogueCard } from '../../../services/cardCatalogue';
import { FEELINGS, MOODS } from '../../../services/hangoutTypes';
import { act, roomReducer } from '../../../services/hangoutRoom';
import { OPPONENTS } from '../../../services/opponents';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';
import { roomFor } from '../../../services/__tests__/hangout-table-fixture';

const PERSONAS = Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona]));
const GUESTS = ['liliana', 'nissa', 'jace'];
const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');
const CULTIVATE = fixtureCard('Cultivate');
const DOUBLING = fixtureCard('Doubling Season');

const line = (id, beat, from, kind, text, more = {}) => ({ id, beat, from, to: null, kind, text, cardIds: [], ...more });
const talk = (room, ...lines) => lines.reduce((now, one) => roomReducer(now, act.talkAdd({ line: one })), room);
const atBeat = (room, beat) => {
  let now = room;
  while (now.beat < beat) now = roomReducer(now, act.beatNext({}));
  return now;
};
const offer = (id, by, kind, more = {}) => ({ id, beat: 1, by, kind, cardId: null, rule: null, name: null, why: '', role: null, votes: {}, status: 'open', refusal: null, ...more });
const holding = (room, offers, cards = []) => roomReducer(room, act.offersPost({ offers, cards }));

describe('the seats', () => {
  it('draws each guest larger the fewer there are, and never for a table of none or of four', () => {
    const [solo, pair, trio] = [1, 2, 3].map(seatSize);
    expect([solo.key, pair.key, trio.key]).toEqual(['solo', 'pair', 'trio']);
    expect(solo.portrait).toBeGreaterThan(pair.portrait);
    expect(pair.portrait).toBeGreaterThan(trio.portrait);
    expect(solo.face).toBeGreaterThan(trio.face);
    expect(solo.lines).toBeGreaterThan(trio.lines);
    // Only a guest alone has the width for a bubble under the portrait.
    expect([solo.voice, pair.voice, trio.voice]).toEqual(['below', 'beside', 'beside']);
    expect(seatSize(0)).toBe(solo);
    expect(seatSize(7)).toBe(trio);
    expect(seatSize(undefined)).toBe(solo);
  });

  it('says every mood as an icon and a word, and an unheard-of one as at ease', () => {
    for (const mood of MOODS) {
      const view = moodView(mood);
      expect(view.key).toBe(mood);
      expect(view.word).toBeTruthy();
      expect(view.icon).toMatch(/^[A-Z]/);
    }
    expect(new Set(MOODS.map(mood => moodView(mood).icon)).size).toBe(MOODS.length);
    expect(moodView('furious')).toBe(moodView('idle'));
  });

  it('says every feeling as an icon, a verb and a move of the portrait — and no feeling as nothing', () => {
    for (const feeling of FEELINGS) {
      const view = feelingView(feeling);
      expect(view.key).toBe(feeling);
      expect(view.word).toBeTruthy();
      expect(['nod', 'shake', 'bounce', 'none']).toContain(view.motion);
    }
    expect([feelingView('love').motion, feelingView('want').motion, feelingView('nope').motion, feelingView('laugh').motion, feelingView('meh').motion])
      .toEqual(['nod', 'nod', 'shake', 'bounce', 'none']);
    expect(feelingView(null)).toBe(null);
    expect(feelingView('adore')).toBe(null);
  });

  it('reads a guest\'s look as a mood, a feeling and the card it was about, in words', () => {
    const room = roomReducer(roomFor(GUESTS), act.cardsLearn({ cards: [SOL_RING] }));
    const presence = { liliana: { feeling: 'nope', mood: 'sour', cardId: SOL_RING.id, kind: 'flip', stamp: 9 } };
    const look = lookOf(presence, PERSONAS.liliana, room);
    expect(look).toMatchObject({ stamp: 9, mood: { key: 'sour' }, feeling: { key: 'nope' }, card: SOL_RING, said: 'Liliana would pass on Sol Ring' });
    // A guest nobody has told anything about is at ease, with nothing to show.
    expect(lookOf(presence, PERSONAS.jace, room)).toMatchObject({ stamp: 0, mood: { key: 'idle' }, feeling: null, card: null, said: '' });
    expect(lookOf(null, PERSONAS.jace, room).mood.key).toBe('idle');
  });
});

describe('whose line a bubble holds', () => {
  const base = roomFor(GUESTS);

  it('holds the last thing a guest said, and never lets a mutter replace it', () => {
    const room = talk(atBeat(base, 3),
      line('l1', 1, 'liliana', 'greeting', 'Hello.'),
      line('l2', 1, 'nissa', 'greeting', 'Hello from me.'),
      line('l3', 3, 'nissa', 'say', 'This one for commander.', { to: 'player' }),
      line('l4', 3, 'liliana', 'aside', 'I expected better.', { to: 'nissa' }));
    expect(latestLineOf(room, 'liliana').id).toBe('l1');
    expect(latestLineOf(room, 'nissa').id).toBe('l3');
    expect(latestLineOf(room, 'jace')).toBe(null);
    const liliana = voiceOf(room, 'liliana');
    expect(liliana.line.id).toBe('l1');
    expect(liliana.aside.id).toBe('l4');
    // Her hello is old news; it is the mutter that is hers on this beat.
    expect(liliana).toMatchObject({ fresh: false, live: true });
    expect(voiceOf(room, 'nissa')).toMatchObject({ fresh: true, live: true, aside: null });
    expect(lastSpokenBeat(room)).toBe(3);
  });

  it('marks who spoke on the last beat anybody spoke on as live, and nobody else', () => {
    const room = talk(atBeat(base, 3),
      line('l1', 1, 'liliana', 'greeting', 'Hello.'),
      line('l2', 1, 'jace', 'greeting', 'Evening.'),
      line('l3', 3, 'nissa', 'say', 'This one.'),
      line('l4', 3, 'liliana', 'aside', 'Really.', { to: 'nissa' }));
    expect(voiceOf(room, 'nissa').live).toBe(true);
    // A mutter on that beat is part of it.
    expect(voiceOf(room, 'liliana').live).toBe(true);
    expect(voiceOf(room, 'jace').live).toBe(false);
    // What the player and the app say moves nobody's turn to speak.
    const later = talk(atBeat(room, 5), line('p1', 5, 'player', 'say', 'Hm.'), line('n1', 5, 'notice', 'notice', 'Scryfall is not answering.'));
    expect(lastSpokenBeat(later)).toBe(3);
    expect(voiceOf(later, 'nissa').live).toBe(true);
    expect(lastSpokenBeat(base)).toBe(-1);
    expect(voiceOf(base, 'nissa')).toEqual({ line: null, aside: null, fresh: false, live: false });
  });

  it('drops a mutter once somebody has spoken since, or once its own guest has', () => {
    const muttered = talk(atBeat(base, 3),
      line('l1', 1, 'liliana', 'greeting', 'Hello.'),
      line('l3', 3, 'nissa', 'say', 'This one.'),
      line('l4', 3, 'liliana', 'aside', 'Really.', { to: 'nissa' }));
    const moved = talk(atBeat(muttered, 4), line('l5', 4, 'jace', 'say', 'Something else entirely.'));
    expect(voiceOf(moved, 'liliana')).toMatchObject({ line: { id: 'l1' }, aside: null, fresh: false, live: false });
    const answered = talk(atBeat(muttered, 4), line('l6', 4, 'liliana', 'say', 'Fine. My turn.'));
    expect(voiceOf(answered, 'liliana')).toMatchObject({ line: { id: 'l6' }, aside: null, fresh: true, live: true });
  });

  it('finds the player\'s last line, and names an addressee only when it is another guest', () => {
    const room = talk(atBeat(base, 2),
      line('p1', 2, 'player', 'say', 'First.'),
      line('l1', 2, 'liliana', 'say', 'To you.', { to: 'player' }),
      line('l2', 2, 'jace', 'aside', 'To her.', { to: 'liliana' }),
      line('p2', 2, 'player', 'say', 'Second.', { to: 'jace' }));
    expect(lastPlayerLineOf(room).id).toBe('p2');
    expect(lastPlayerLineOf(base)).toBe(null);
    expect(addresseeOf(room.transcript[1], PERSONAS)).toBe('');
    expect(addresseeOf(room.transcript[2], PERSONAS)).toBe('Liliana');
    expect(addresseeOf({ from: 'jace', to: 'somebody-gone' }, PERSONAS)).toBe('');
  });

  it('chips the cards a line is about, less the ones already held up, and counts what it left out', () => {
    const cards = [MEREN, SOL_RING, CULTIVATE, DOUBLING];
    const room = roomReducer(base, act.cardsLearn({ cards }));
    const about = line('l1', 1, 'nissa', 'say', 'These.', { cardIds: [...cards.map(card => card.id), SOL_RING.id, 'not-a-card-the-room-holds'] });
    expect(lineCardsOf(about, room).cards).toEqual([MEREN, SOL_RING, CULTIVATE]);
    expect(lineCardsOf(about, room).more).toBe(1);
    expect(lineCardsOf(about, room, { held: [MEREN.id, SOL_RING.id] })).toEqual({ cards: [CULTIVATE, DOUBLING], more: 0 });
    expect(lineCardsOf(null, room)).toEqual({ cards: [], more: 0 });
  });

  it('tells the live region the newest line that is not the player\'s, as a sentence', () => {
    const greeted = talk(atBeat(base, 1), line('l1', 1, 'liliana', 'greeting', 'Hello.'));
    expect(liveTextOf(greeted, PERSONAS)).toBe('Liliana: Hello.');
    const asked = talk(atBeat(greeted, 2), line('p1', 2, 'player', 'say', 'Anything?'));
    expect(liveTextOf(asked, PERSONAS)).toBe('Liliana: Hello.');
    const muttered = talk(asked, line('l2', 2, 'jace', 'aside', 'Hm.', { to: 'liliana' }));
    expect(liveTextOf(muttered, PERSONAS)).toBe('Jace, aside: Hm.');
    const noted = talk(muttered, line('n1', 2, 'notice', 'notice', 'Scryfall is not answering.'));
    expect(liveTextOf(noted, PERSONAS)).toBe('Note: Scryfall is not answering.');
    expect(liveTextOf(base, PERSONAS)).toBe('');
  });

  it('keeps the two newest notices in view, lets them age out, and forgets the ones waved away', () => {
    const noted = talk(atBeat(base, 2),
      line('n1', 1, 'notice', 'notice', 'One.'),
      line('n2', 2, 'notice', 'notice', 'Two.'),
      line('l1', 2, 'liliana', 'say', 'Not a notice.'),
      line('n3', 2, 'notice', 'notice', 'Three.'));
    expect(noticesOf(noted).map(one => one.id)).toEqual(['n2', 'n3']);
    expect(noticesOf(noted, { after: 'n2' }).map(one => one.id)).toEqual(['n3']);
    expect(noticesOf(noted, { after: 'n3' })).toEqual([]);
    // An id the transcript no longer holds hides nothing.
    expect(noticesOf(noted, { after: 'long-gone' }).map(one => one.id)).toEqual(['n2', 'n3']);
    const later = atBeat(noted, 2 + NOTICE_BEATS - 1);
    expect(noticesOf(later).map(one => one.id)).toEqual(['n2', 'n3']);
    expect(noticesOf(atBeat(later, later.beat + 1))).toEqual([]);
    expect(noticesOf(null)).toEqual([]);
  });

  it('leaves a notice to the refused pick that already says it', () => {
    const reason = 'Doubling Season is over the $1-a-card rule.';
    const noted = talk(atBeat(base, 2), line('n1', 2, 'notice', 'notice', reason), line('n2', 2, 'notice', 'notice', 'Scryfall is not answering.'));
    const refused = offer('o1', 'nissa', 'add', { cardId: DOUBLING.id, status: 'refused', refusal: { code: 'perCard', reason } });
    const held = holding(noted, [refused], [DOUBLING]);
    expect(noticesOf(noted).map(one => one.id)).toEqual(['n1', 'n2']);
    expect(noticesOf(held).map(one => one.id)).toEqual(['n2']);
    // Cleared away, the pick no longer says it — the note does again.
    expect(noticesOf(roomReducer(held, act.offerPass({ offerId: 'o1' }))).map(one => one.id)).toEqual(['n1', 'n2']);
  });
});

describe('what a guest is holding up', () => {
  const base = roomFor(GUESTS);

  it('lists a guest\'s open offers and the one the table refused, and nothing settled', () => {
    const room = holding(base, [
      offer('o1', 'nissa', 'add', { cardId: SOL_RING.id }),
      offer('o2', 'jace', 'add', { cardId: CULTIVATE.id }),
      offer('o3', 'nissa', 'add', { cardId: DOUBLING.id, status: 'refused', refusal: { code: 'perCard', reason: 'Over the rule.' } }),
      offer('o4', 'nissa', 'name', { name: 'Grave Matters' })
    ], [SOL_RING, CULTIVATE, DOUBLING]);
    expect(offersOf(room, 'nissa').map(one => one.id)).toEqual(['o1', 'o3', 'o4']);
    const passed = roomReducer(room, act.offerPass({ offerId: 'o1' }));
    expect(offersOf(passed, 'nissa').map(one => one.id)).toEqual(['o3', 'o4']);
    expect(offersOf(room, 'liliana')).toEqual([]);
  });

  it('says a reason once only when every card held up shares it', () => {
    const same = [offer('o1', 'nissa', 'add', { why: 'You asked for ramp.' }), offer('o2', 'nissa', 'add', { why: 'You asked for ramp.' })];
    expect(sharedWhyOf(same)).toBe('You asked for ramp.');
    expect(sharedWhyOf([...same, offer('o3', 'nissa', 'add', { why: 'The deck is short of lands.' })])).toBe('');
    // One card says its own reason; a name and a refused pick are not part of the count.
    expect(sharedWhyOf(same.slice(0, 1))).toBe('');
    expect(sharedWhyOf([...same, offer('o4', 'nissa', 'name', { name: 'X', why: 'Other.' }), offer('o5', 'nissa', 'add', { status: 'refused', why: 'Other.' })])).toBe('You asked for ramp.');
    expect(sharedWhyOf([offer('o1', 'nissa', 'add'), offer('o2', 'nissa', 'add')])).toBe('');
  });

  it('gives a whole row to what has a sentence to carry, and to a card left alone on its row', () => {
    expect(rowSpansOf([false, false])).toEqual([false, false]);
    expect(rowSpansOf([false])).toEqual([true]);
    expect(rowSpansOf([false, false, false])).toEqual([false, false, true]);
    // A refused pick takes its row, and the two after it still share one.
    expect(rowSpansOf([true, false, false])).toEqual([true, false, false]);
    expect(rowSpansOf([false, true, false, false])).toEqual([true, true, false, false]);
    // Three to a row for a guest alone on the couch: two side by side are a hand, one is not.
    expect(rowSpansOf([false, false, false], 3)).toEqual([false, false, false]);
    expect(rowSpansOf([false, false], 3)).toEqual([false, false]);
    expect(rowSpansOf([false, false, false, false], 3)).toEqual([false, false, false, true]);
    expect(rowSpansOf([])).toEqual([]);
  });

  it('offers "take all" from three open adds, and never takes a crown or a cut with them', () => {
    const adds = ['o1', 'o2', 'o3'].map(id => offer(id, 'nissa', 'add'));
    expect(TAKE_ALL_FROM).toBe(3);
    expect(takeAllOf(adds)).toEqual(['o1', 'o2', 'o3']);
    expect(takeAllOf(adds.slice(0, 2))).toEqual([]);
    expect(takeAllOf([...adds, offer('o4', 'nissa', 'crown'), offer('o5', 'nissa', 'cut'), offer('o6', 'nissa', 'add', { status: 'refused' })])).toEqual(['o1', 'o2', 'o3']);
  });

  it('lists the other guests\' votes in the table\'s order, never the offerer\'s own', () => {
    const one = offer('o1', 'nissa', 'add', { votes: { jace: 'no', liliana: 'yes', nissa: 'yes', stranger: 'yes' } });
    expect(votesOf(one, GUESTS)).toEqual([{ guestId: 'liliana', vote: 'yes' }, { guestId: 'jace', vote: 'no' }]);
    expect(votesOf(offer('o2', 'nissa', 'add'), GUESTS)).toEqual([]);
  });

  it('words the "yes" by what taking the offer does, and a rule in the brief\'s own words', () => {
    expect(['add', 'crown', 'cut', 'rule', 'name'].map(kind => takeWord({ kind }))).toEqual(['Take', 'Crown', 'Cut', 'Agree', 'Use']);
    expect(ruleLabel({ kind: 'budget', params: { total: 50 } })).toBe('$50 deck');
    expect(ruleLabel({ kind: 'perCard', params: { max: 1 } })).toBe('$1 a card');
    expect(ruleLabel({ kind: 'no-such-rule', params: {} })).toBe('');
    expect(ruleLabel(null)).toBe('');
  });

  it('asks the gate whether a refused pick may be taken anyway', () => {
    const refused = offer('o1', 'nissa', 'add', { cardId: DOUBLING.id, status: 'refused', refusal: { code: 'perCard', reason: 'Doubling Season is over the $1-a-card rule.' } });
    // A creative rule: the player's to break.
    const cheap = roomReducer(holding(base, [refused], [DOUBLING]), act.ruleSet({ constraint: { kind: 'perCard', params: { max: 1 }, by: 'player' } }));
    expect(cheap.brief.constraints.map(rule => rule.kind)).toEqual(['perCard']);
    expect(refusalOf(refused, { room: cheap })).toEqual({ reason: 'Doubling Season is over the $1-a-card rule.', anyway: 'override' });
    // The rule has gone since: nothing binds the player, and a plain take will do.
    expect(refusalOf(refused, { room: holding(base, [refused], [DOUBLING]) }).anyway).toBe('plain');
    // A rule of the format is nobody's to waive: green and black under a mono-black commander is not.
    const konrad = fixtureCard('Syr Konrad, the Grim');
    const mono = roomReducer(holding(base, [refused], [DOUBLING, konrad]), act.deckCrown({ cardId: konrad.id, by: 'player', source: 'player', override: true }));
    expect(mono.deck.commanderId).toBe(konrad.id);
    expect(refusalOf(refused, { room: mono }).anyway).toBe(null);
    // An open offer nothing stands against has no refusal at all.
    expect(refusalOf(offer('o2', 'nissa', 'add', { cardId: SOL_RING.id }), { room: base })).toBe(null);
  });

  it('shows what the controller answered a take with, over anything else', () => {
    const open = offer('o1', 'nissa', 'add', { cardId: SOL_RING.id });
    expect(refusalOf(open, { told: { reason: 'Sol Ring is over the rule.', overridable: true }, room: base })).toEqual({ reason: 'Sol Ring is over the rule.', anyway: 'override' });
    expect(refusalOf(open, { told: { reason: 'That offer is no longer on the table.' }, room: base })).toEqual({ reason: 'That offer is no longer on the table.', anyway: null });
  });
});

describe('the composer', () => {
  it('reads who a message names with @, earliest first, and nobody without the sigil', () => {
    expect(mentionOf('@Liliana what else comes back?', PERSONAS)).toBe('liliana');
    expect(mentionOf('and you, @jace?', PERSONAS)).toBe('jace');
    expect(mentionOf('@Nissa or @Jace — either', PERSONAS)).toBe('nissa');
    expect(mentionOf('Liliana, what do you think?', PERSONAS)).toBe(null);
    expect(mentionOf('@Jacek is somebody else', PERSONAS)).toBe(null);
    expect(mentionOf('mail me at brewer@jace', PERSONAS)).toBe(null);
    expect(mentionOf('', PERSONAS)).toBe(null);
    expect(mentionOf('@Liliana', null)).toBe(null);
    // The longer name wins where two start at the same place.
    expect(mentionOf('@Jace Prime, go on', { a: { short: 'Jace' }, b: { short: 'Jace Prime' } })).toBe('b');
  });

  it('says once, in the placeholder, that the table is answering from the script', () => {
    const guests = GUESTS.map(id => PERSONAS[id]);
    expect(placeholderOf({ scripted: true, guests })).toBe('Say something — scripted (Practice Mode)');
    expect(placeholderOf({ scripted: true, target: PERSONAS.jace, guests })).toBe('To Jace — scripted (Practice Mode)');
    expect(placeholderOf({ scripted: false, guests })).not.toMatch(/script|Practice/);
    expect(placeholderOf({ scripted: false, target: PERSONAS.jace, guests })).toBe('Say something to Jace…');
    // A guest alone is who the message is for.
    expect(placeholderOf({ scripted: false, guests: [PERSONAS.liliana] })).toBe('Say something to Liliana…');
    // Short enough for the box at its narrowest.
    for (const text of [placeholderOf({ scripted: true, guests }), placeholderOf({ scripted: false, guests })]) expect(text.length).toBeLessThanOrEqual(42);
  });

  it('offers the four quick asks the drive looks for, in order', () => {
    expect(QUICK_ASKS.map(ask => ask.key)).toEqual(['missing', 'weirder', 'cheaper', 'surprise']);
    expect(QUICK_ASKS.every(ask => ask.label && ask.title)).toBe(true);
  });

  it('says what a thinking guest is doing, and when to offer a way out', () => {
    expect(thinkingWords({ guestId: 'jace', phase: 'dealing', role: 'lead' })).toBe('dealing cards…');
    expect(thinkingWords({ guestId: 'jace', phase: 'thinking', role: 'lead' })).toBe('going through the cards…');
    expect(thinkingWords({ guestId: 'jace', phase: 'thinking', role: 'aside' })).toBe('has a thought…');
    expect(CANCEL_AFTER_MS).toBe(8000);
  });
});

describe('an empty couch', () => {
  it('asks who should lead before there is a commander, and for the widest gap after', () => {
    const base = roomFor(GUESTS);
    expect(nudgeOf(base)).toMatchObject({ key: 'lead', role: '', label: 'Ask who should lead' });
    const led = roomReducer(base, act.deckCrown({ cardId: MEREN.id, by: 'player', source: 'player', override: true, cards: [MEREN] }));
    expect(led.deck.commanderId).toBe(MEREN.id);
    const nudge = nudgeOf(led);
    expect(nudge.key).toBe('gap');
    expect(nudge.role).toBeTruthy();
    expect(nudge.role).not.toBe('land');
    expect(nudge.label).toMatch(/^Ask for [a-z]/);
    expect(nudge.line).toContain(nudge.label.replace('Ask for ', ''));
  });
});

// 0.97.0 — Rule 0 on the couch. A guest may hold up a card the format keeps
// out once the player has switched Rule 0 on; that is a question for the
// player, not a refusal.
describe('Rule 0 on the couch', () => {
  const RULE0 = JSON.parse(readFileSync(new URL('../../../services/__tests__/fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
  const TASHA = RULE0.find(card => card.name === 'Tasha, Unholy Archmage');
  const LOTUS = RULE0.find(card => card.name === 'Black Lotus');
  const STORM_CROW = RULE0.find(card => card.name === 'Storm Crow');
  const switched = (room, on) => roomReducer(room, act.ruleZero({ on }));
  const lotus = offer('r1', 'liliana', 'add', { cardId: LOTUS.id });
  const tasha = offer('r2', 'jace', 'crown', { cardId: TASHA.id });
  const crow = offer('r3', 'jace', 'crown', { cardId: STORM_CROW.id });
  const ring = offer('r4', 'nissa', 'add', { cardId: SOL_RING.id });
  const on = switched(holding(roomFor(GUESTS), [lotus, tasha, crow, ring], [LOTUS, TASHA, STORM_CROW, SOL_RING]), true);

  it('an open pick in only by Rule 0 is not refused: it carries one short line, every reason in a few words', () => {
    expect(on.brief.rule0).toBe(true);
    expect(refusalOf(lotus, { room: on })).toBe(null);
    expect(leaveOf(lotus, { room: on })).toBe('Rule 0 — banned in Commander. Yours to allow.');
    expect(refusalOf(tasha, { room: on })).toBe(null);
    expect(leaveOf(tasha, { room: on })).toBe('Rule 0 — an Arena-only card, not legal in Commander; not a card the rules let lead. Yours to allow.');
    // A legal card held up to lead, which the rules would not let lead: the one reason.
    expect(leaveOf(crow, { room: on })).toBe('Rule 0 — not a card the rules let lead. Yours to allow.');
    // An ordinary pick, a cut, a rule and a settled offer have no such line.
    expect(leaveOf(ring, { room: on })).toBe('');
    expect(leaveOf({ ...lotus, kind: 'cut' }, { room: on })).toBe('');
    expect(leaveOf(offer('r5', 'nissa', 'rule', { rule: { kind: 'budget', params: { total: 50 } } }), { room: on })).toBe('');
    expect(leaveOf({ ...lotus, status: 'passed' }, { room: on })).toBe('');
    for (const said of [leaveOf(lotus, { room: on }), leaveOf(tasha, { room: on })]) expect(said).not.toMatch(/illegal/i);
  });

  it('with the switch off the same picks have gone stale, and say Rule 0 would let them back in', () => {
    const off = switched(on, false);
    expect(leaveOf(lotus, { room: off })).toBe('');
    expect(refusalOf(lotus, { room: off })).toEqual({ reason: 'Black Lotus is banned in Commander.', anyway: null, stale: true, waivable: true });
    expect(refusalOf(tasha, { room: off })).toMatchObject({ anyway: null, stale: true, waivable: true });
    expect(refusalOf(ring, { room: off })).toBe(null);
    // A refused pick, and what the controller answered a take with, carry it too.
    const refused = { ...lotus, status: 'refused', refusal: { code: 'illegal', reason: 'Black Lotus is banned in Commander.' } };
    expect(refusalOf(refused, { room: off })).toEqual({ reason: 'Black Lotus is banned in Commander.', anyway: null, waivable: true });
    expect(refusalOf(refused, { room: on })).toEqual({ reason: 'Black Lotus is banned in Commander.', anyway: 'plain' });
    expect(refusalOf(lotus, { told: { reason: 'Black Lotus is banned in Commander.', overridable: false, waivable: true }, room: off }))
      .toEqual({ reason: 'Black Lotus is banned in Commander.', anyway: null, waivable: true });
    // A refusal Rule 0 could never lift says nothing of it.
    const konrad = fixtureCard('Syr Konrad, the Grim');
    const mono = roomReducer(holding(roomFor(GUESTS), [ring, offer('r6', 'nissa', 'add', { cardId: DOUBLING.id })], [SOL_RING, DOUBLING, konrad]), act.deckCrown({ cardId: konrad.id, by: 'player', source: 'player', override: true }));
    expect(refusalOf(offer('r6', 'nissa', 'add', { cardId: DOUBLING.id }), { room: mono })).not.toHaveProperty('waivable');
    expect(WAIVABLE_LINE).toBe('Rule 0 would let it in, if the table agrees.');
  });
});
