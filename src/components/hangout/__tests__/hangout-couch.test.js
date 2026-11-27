// 0.96.0 — the couch as it is drawn (Couch.jsx, Seat.jsx, HeldOffer.jsx,
// Composer.jsx, TalkLog.jsx), rendered to static markup from REAL tables: a
// controller on the shared pool, in Practice Mode or with a stand-in model,
// driven the way a player drives it. No DOM runner — so what is pinned is the
// first frame of each state, the hooks the browser drive looks for, and the
// few rules the stylesheet and the components must never break.
//
// What has to be true:
//   - every guest has a seat that says who, how they feel and what they said,
//     and there is exactly ONE polite live region in the column;
//   - an offer shows its card, the other guests' votes in words, and its two
//     answers; a refused pick stays, struck through, with the table's reason
//     and an "anyway" only where the gate allows one;
//   - a mutter is drawn under its guest's own line, never in place of it;
//   - a thinking guest never locks the composer;
//   - the app's notes are out of character, in the floor, two at most.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import Couch from '../Couch';
import HeldOffer from '../HeldOffer';
import TalkLog from '../TalkLog';
import { createBrewTable } from '../brewTable';
import { useHangoutRoom } from '../useHangoutRoom';
import { HoverPreviewContext } from '../../hoverPreview';
import { catalogueCard, isBasicLand, priceOf } from '../../../services/cardCatalogue';
import { pickAside } from '../../../services/hangoutDirector';
import { act, openOffers, roomReducer } from '../../../services/hangoutRoom';
import { OPPONENTS } from '../../../services/opponents';
import { fixtureCard, fixtureWithin } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const here = dirname(fileURLToPath(import.meta.url));
const source = (file) => readFileSync(join(here, '..', file), 'utf8');

const PERSONAS = Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona]));
const GUESTS = ['liliana', 'nissa', 'jace'];
const HOSTED = Object.freeze({ provider: 'openrouter', apiKey: 'test-key', baseUrl: 'https://openrouter.ai/api/v1', model: 'test/model' });
const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');
const STILL = { set: () => 0, clear: () => {} };

const tableFor = ({ guests = GUESTS, room = null, ...world } = {}) => {
  const made = worldOf(world);
  const table = createBrewTable({ room: room || roomFor(guests), deps: made.deps, timers: STILL });
  return { table, world: made, c: table.controller, room: () => table.store.getRoom() };
};

// The screen's own reading of a table, and the couch drawn from it.
function Drawn({ table, part }) {
  const brew = useHangoutRoom(table);
  return createElement(HoverPreviewContext, { value: () => {} }, part ? part(brew) : createElement(Couch, { brew }));
}
const draw = (table, part) => renderToStaticMarkup(createElement(Drawn, { table, part }));
const count = (html, needle) => html.split(needle).length - 1;
const between = (html, from, to) => {
  const start = html.indexOf(from);
  const end = to ? html.indexOf(to, start + from.length) : -1;
  return start < 0 ? '' : html.slice(start, end < 0 ? undefined : end);
};
// A seat's markup: from its own hook to the next seat, or to the end of the seats.
const seatOf = (html, guestId) => {
  const from = html.indexOf(`data-cm-brew-seat="${guestId}"`);
  if (from < 0) return '';
  const ends = ['<article class="cm-brew-seat"', 'class="cm-brew-couch__nudge"', 'class="cm-brew-couch__floor"']
    .map(mark => html.indexOf(mark, from)).filter(at => at >= 0);
  return html.slice(from, ends.length ? Math.min(...ends) : undefined);
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a table that has just sat down', () => {
  it('seats every guest in the room\'s order, each with a mood in words and their greeting in a bubble', async () => {
    const { table, c, room } = tableFor();
    await c.sit();
    const html = draw(table);
    expect([...html.matchAll(/data-cm-brew-seat="([a-z]+)"/g)].map(found => found[1])).toEqual(GUESTS);
    expect(html).toContain('data-size="trio"');
    for (const guestId of GUESTS) {
      const seat = seatOf(html, guestId);
      const greeting = room().transcript.find(line => line.from === guestId).text;
      expect(seat).toMatch(/data-cm-brew-mood="(keen|wary|amused|sour|idle)"/);
      expect(seat).toContain(`data-cm-brew-line="${guestId}"`);
      expect(seat).toContain(greeting.replace(/'/g, '&#x27;'));
      expect(seat).toContain(`aria-label="Talk to ${PERSONAS[guestId].short}"`);
      // The greeting is what the table is listening to: every guest spoke on that beat.
      expect(seat).toContain('data-fresh="true"');
    }
  });

  it('has exactly one polite live region, and it holds the newest guest line as a sentence', async () => {
    const { table, c, room } = tableFor();
    await c.sit();
    const html = draw(table);
    expect(count(html, 'aria-live="polite"')).toBe(1);
    const last = room().transcript[room().transcript.length - 1];
    expect(between(html, 'aria-live="polite"', '</div>')).toContain(`${PERSONAS[last.from].short}: `);
  });

  it('gives the player a box that is never locked, four quick asks, the log, and one honest line about the script', async () => {
    const { table, c } = tableFor();
    await c.sit();
    const html = draw(table);
    const input = between(html, '<input', '/>');
    expect(input).toContain('data-cm-brew-say');
    expect(input).toContain('placeholder="Say something — scripted (Practice Mode)"');
    expect(input).not.toContain('disabled');
    // Send is held back by an empty box, and by nothing else.
    expect(between(html, 'data-cm-brew-send', '>')).toContain('disabled');
    expect([...html.matchAll(/data-cm-brew-quick="([a-z]+)"/g)].map(found => found[1])).toEqual(['missing', 'weirder', 'cheaper', 'surprise']);
    expect(html).toMatch(/data-cm-brew-log=""[^>]*aria-expanded="false"/);
    expect(count(html, 'Practice Mode')).toBe(1);
  });

  it('says what to ask next while nobody is holding anything up — and stops once somebody is', async () => {
    const { table, c, room } = tableFor();
    await c.sit();
    const before = draw(table);
    expect(before).toContain('data-cm-brew-nudge="lead"');
    expect(before).toContain('Ask who should lead');
    expect(before).not.toContain('data-cm-brew-offer=');
    await c.dealBrief();
    // A brief waiting on a handshake is the thing to answer first.
    expect(draw(table)).not.toContain('data-cm-brew-nudge');
    await c.acceptBrief();
    const { packId } = await c.openPack('legends');
    await c.revealAll(packId);
    expect(openOffers(room()).length).toBeGreaterThan(0);
    expect(draw(table)).not.toContain('data-cm-brew-nudge');
  });

  it('draws a guest alone larger, with who they are beside them and their bubble beneath', async () => {
    const { table, c } = tableFor({ guests: ['liliana'] });
    await c.sit();
    const html = draw(table);
    expect(html).toContain('data-size="solo"');
    expect(html).toContain('--seat-portrait:156px');
    expect(html).toContain('Liliana Vess');
    expect(html).toContain(PERSONAS.liliana.style);
    expect(html).toContain('cm-brew-seat__taste');
    // The bubble is the head's sibling, not inside the column beside the portrait.
    expect(html).toMatch(/class="cm-brew-seat__said"><div class="cm-brew-bubble/);
    expect(html).toContain('placeholder="To Liliana — scripted (Practice Mode)"');
  });
});

describe('what a guest is holding up', () => {
  const nominated = async () => {
    const made = tableFor();
    await made.c.sit();
    await made.c.dealBrief({ locked: { boundary: 'hundred', theme: 'graveyard' } });
    await made.c.acceptBrief();
    const { packId } = await made.c.openPack('legends');
    await made.c.revealAll(packId);
    return made;
  };

  it('draws a nomination under the guest who made it: the card, why, the others\' votes in words, Crown and Pass', async () => {
    const { table, room } = await nominated();
    const [offer] = openOffers(room());
    expect(offer.kind).toBe('crown');
    const card = room().cards[offer.cardId];
    const html = draw(table);
    const seat = seatOf(html, offer.by);
    const tile = between(seat, `data-cm-brew-offer="${offer.id}"`);
    expect(tile).toContain('data-cm-brew-offer-status="open"');
    expect(tile).toContain(`data-cm-brew-card="${card.name}"`);
    expect(tile).toContain('data-state="held"');
    expect(tile).toContain('to lead the deck');
    expect(tile).toContain(offer.why.replace(/'/g, '&#x27;'));
    // One vote from each of the other two, said as a word as well as a mark.
    for (const guestId of GUESTS.filter(id => id !== offer.by)) {
      expect(tile).toContain(`aria-label="${PERSONAS[guestId].short}: ${offer.votes[guestId] === 'yes' ? 'for' : 'against'}"`);
    }
    expect(tile).toMatch(/data-cm-brew-take=""[^>]*>Crown</);
    expect(tile).toMatch(/data-cm-brew-pass=""[^>]*>Pass</);
    // Nobody else is holding it.
    expect(count(html, `data-cm-brew-offer="${offer.id}"`)).toBe(1);
    // The line that came with it names no chip for a card already held up beside it.
    expect(between(seat, `data-cm-brew-line="${offer.by}"`, 'cm-brew-seat__held')).not.toContain('cm-brew-bubble__cards');
  });

  it('says a shared reason once over a hand of cards, beside each card at a fuller table, and offers "take all" from three', () => {
    const cards = [SOL_RING, fixtureCard('Cultivate'), fixtureCard('Reanimate')];
    const hand = (by) => cards.map((card, index) => ({
      id: `offer-${index + 1}`, beat: 1, by, kind: 'add', cardId: card.id, rule: null, name: null, why: 'You asked for ramp.', role: 'ramp', votes: {}, status: 'open', refusal: null
    }));
    // A guest alone holds them up like a hand: the reason once, over the three.
    const solo = tableFor({ guests: ['nissa'] });
    solo.table.store.dispatch(act.offersPost({ offers: hand('nissa'), cards }));
    const alone = seatOf(draw(solo.table), 'nissa');
    expect(count(alone, 'data-cm-brew-offer=')).toBe(3);
    expect(count(alone, 'You asked for ramp.')).toBe(2);       // the caption, and its own tooltip
    expect(alone).toMatch(/cm-brew-held-top__why"[^>]*>You asked for ramp\.</);
    expect(alone).toMatch(/data-cm-brew-take-all="nissa"[^>]*>Take all 3</);
    expect(count(alone, 'data-wide="true"')).toBe(0);
    // At a table of three there is room beside each card for its own reason, and the odd card out takes a row.
    const trio = tableFor();
    trio.table.store.dispatch(act.offersPost({ offers: hand('nissa'), cards }));
    const seat = seatOf(draw(trio.table), 'nissa');
    expect(count(seat, 'class="cm-brew-held__why"')).toBe(3);
    expect(seat).not.toMatch(/cm-brew-held-top__why"[^>]*>You asked/);
    expect(count(seat, 'data-wide="true"')).toBe(1);
    expect(seat).toContain('data-cm-brew-take-all="nissa"');
    // Two are two clicks: no "take all".
    trio.table.store.dispatch(act.offerPass({ offerId: 'offer-3' }));
    const two = seatOf(draw(trio.table), 'nissa');
    expect(count(two, 'data-cm-brew-offer=')).toBe(2);
    expect(two).not.toContain('data-cm-brew-take-all');
    expect(two).not.toContain('data-wide="true"');
  });

  it('names the cards of a line as chips only once the guest is holding nothing', () => {
    const { table } = tableFor();
    const offer = { id: 'offer-1', beat: 1, by: 'jace', kind: 'add', cardId: SOL_RING.id, rule: null, name: null, why: 'Because.', role: 'ramp', votes: {}, status: 'open', refusal: null };
    table.store.dispatch(act.offersPost({ offers: [offer], cards: [SOL_RING] }));
    table.store.dispatch(act.talkAdd({ line: { id: 'line-1', beat: 0, from: 'jace', to: 'player', kind: 'say', text: 'This one.', cardIds: [SOL_RING.id] } }));
    expect(seatOf(draw(table), 'jace')).not.toContain('cm-brew-bubble__cards');
    table.store.dispatch(act.offerPass({ offerId: 'offer-1' }));
    const after = seatOf(draw(table), 'jace');
    expect(after).not.toContain('data-cm-brew-offer=');
    expect(between(after, 'cm-brew-bubble__cards', '</span></div>')).toContain('Sol Ring');
  });

  it('reports a click and nothing more: Take, Take anyway with the override, Pass', () => {
    const offer = { id: 'offer-1', by: 'nissa', kind: 'add', cardId: SOL_RING.id, why: 'Because.', votes: {}, status: 'open', refusal: null };
    const onTake = vi.fn();
    const onPass = vi.fn();
    const buttons = (tree) => {
      const found = [];
      const walk = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(walk);
        if (node.type === 'button') found.push(node.props);
        walk(node.props?.children);
      };
      walk(tree);
      return found;
    };
    const plain = buttons(HeldOffer({ offer, card: SOL_RING, personas: PERSONAS, guests: GUESTS, onTake, onPass }));
    expect(plain.map(button => button.children)).toEqual(['Take', 'Pass']);
    plain[0].onClick();
    plain[1].onClick();
    expect(onTake).toHaveBeenLastCalledWith('offer-1', { override: false });
    expect(onPass).toHaveBeenLastCalledWith('offer-1');

    const anyway = buttons(HeldOffer({ offer, card: SOL_RING, personas: PERSONAS, guests: GUESTS, refusal: { reason: 'Over the rule.', anyway: 'override' }, onTake, onPass }));
    expect(anyway.map(button => button.children)).toEqual(['Take anyway', 'Pass']);
    anyway[0].onClick();
    expect(onTake).toHaveBeenLastCalledWith('offer-1', { override: true });

    // A rule of the format: the reason, and no way round it.
    const barred = buttons(HeldOffer({ offer: { ...offer, status: 'refused' }, card: SOL_RING, personas: PERSONAS, guests: GUESTS, refusal: { reason: 'Outside the colours.', anyway: null }, onTake, onPass }));
    expect(barred.map(button => button.children)).toEqual(['Clear']);
  });

  it('draws a rule as a chip in the brief\'s words and a name in quotation marks, each with its two answers', () => {
    const rule = { id: 'offer-2', by: 'nissa', kind: 'rule', rule: { kind: 'budget', params: { total: 50 }, by: 'nissa' }, why: 'You asked for it.', votes: { jace: 'no' }, status: 'open' };
    const name = { id: 'offer-3', by: 'jace', kind: 'name', name: 'The Graveyard Hypothesis', why: '', votes: {}, status: 'open' };
    const html = renderToStaticMarkup(createElement('div', null,
      createElement(HeldOffer, { offer: rule, personas: PERSONAS, guests: GUESTS, why: rule.why }),
      createElement(HeldOffer, { offer: name, personas: PERSONAS, guests: GUESTS })));
    expect(html).toContain('$50 deck');
    expect(html).toContain('You asked for it.');
    expect(html).toContain('aria-label="Jace: against"');
    expect(html).toMatch(/data-kind="rule"[\s\S]*?>Agree</);
    expect(html).toContain('“The Graveyard Hypothesis”');
    expect(html).toMatch(/data-kind="name"[\s\S]*?>Use</);
    expect(count(html, 'data-cm-brew-pass')).toBe(2);
  });
});

// 0.97.0 — a guest holding up a card only Rule 0 lets in: "yours to allow", never "refused".
describe('a pick only Rule 0 lets in', () => {
  const RULE0 = JSON.parse(readFileSync(new URL('../../../services/__tests__/fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
  const LOTUS = RULE0.find(card => card.name === 'Black Lotus');
  const TASHA = RULE0.find(card => card.name === 'Tasha, Unholy Archmage');
  const CHEAP = [SOL_RING, fixtureCard('Cultivate'), fixtureCard('Accursed Marauder')];
  const holdingUp = async (on) => {
    const made = tableFor({ cards: [...fixtureWithin(['B', 'G']), ...RULE0] });
    if (on) await made.c.setRuleZero(true);
    made.table.store.dispatch(act.offersPost({
      offers: [
        { id: 'lotus-1', by: 'liliana', kind: 'add', cardId: LOTUS.id, why: 'Everyone should see one once.' },
        ...CHEAP.map((card, n) => ({ id: `cheap-${n}`, by: 'liliana', kind: 'add', cardId: card.id, why: 'Cheap and good.' }))
      ],
      cards: [LOTUS, ...CHEAP]
    }));
    return made;
  };

  it('is drawn as an ordinary offer with its Take, and one short Rule 0 line — and "Take all" leaves it to the player', async () => {
    const { table } = await holdingUp(true);
    const seat = seatOf(draw(table), 'liliana');
    const tile = between(seat, 'data-cm-brew-offer="lotus-1"', 'data-cm-brew-offer="cheap-0"');
    expect(tile).toContain('data-cm-brew-offer-status="open"');
    expect(tile).not.toContain('data-refused');
    expect(tile).not.toContain('data-state="out"');
    expect(tile).toContain('data-wide="true"');
    expect(tile).toMatch(/data-cm-brew-rule0-leave="">Rule 0 — banned in Commander\. Yours to allow\.</);
    expect(tile).toMatch(/class="cm-brew-btn cm-brew-btn--small cm-brew-btn--primary" data-cm-brew-take=""[^>]*aria-describedby="cm-brew-offer-leave-lotus-1"[^>]*>Take</);
    expect(tile).not.toContain('Take anyway');
    expect(tile).not.toContain('Refused.');
    expect(seat).toContain('data-cm-brew-take-all="liliana">Take all 3<');
    // Taken, it is in the deck — and not as a brief exception.
    expect(await table.controller.take('lotus-1')).toMatchObject({ ok: true });
    expect(table.store.getRoom().deck.entries.some(entry => entry.cardId === LOTUS.id)).toBe(true);
    expect(table.store.getRoom().brief.exceptions).toEqual([]);
  });

  it('with the switch off, a stale pick gives its reason and that Rule 0 would let it in — and no button for it', async () => {
    const { table, c } = await holdingUp(true);
    await c.setRuleZero(false);
    const tile = between(seatOf(draw(table), 'liliana'), 'data-cm-brew-offer="lotus-1"', 'data-cm-brew-offer="cheap-0"');
    expect(tile).toContain('data-refused="true"');
    expect(tile).toContain('<strong>No longer fits.</strong> Black Lotus is banned in Commander.');
    expect(tile).toContain('data-cm-brew-rule0-waivable="">Rule 0 would let it in, if the table agrees.</span>');
    expect(tile).not.toContain('data-cm-brew-rule0-leave');
    expect(tile).not.toContain('data-cm-brew-take=');
  });

  it('a guest\'s crown of Tasha is "Crown", with the line, and crowns her', async () => {
    const { table, c } = tableFor({ cards: [...fixtureWithin(['B', 'G']), ...RULE0] });
    await c.setRuleZero(true);
    table.store.dispatch(act.offersPost({ offers: [{ id: 'crown-t', by: 'jace', kind: 'crown', cardId: TASHA.id, why: 'Read her.' }], cards: [TASHA] }));
    const tile = between(seatOf(draw(table), 'jace'), 'data-cm-brew-offer="crown-t"');
    expect(tile).toContain('Rule 0 — an Arena-only card, not legal in Commander; not a card the rules let lead. Yours to allow.');
    expect(tile).toMatch(/data-cm-brew-take=""[^>]*>Crown</);
    expect(await c.take('crown-t')).toMatchObject({ ok: true });
    expect(table.store.getRoom().deck.commanderId).toBe(TASHA.id);
  });

  it('nothing on the couch calls such a pick refused, and its line is drawn in the room\'s own tokens', () => {
    const css = source('Couch.css').replace(/\/\*[^]*?\*\//g, '');
    const rule = (css.match(/\.cm-brew-held__leave\s*\{[^}]*\}/) || [''])[0];
    expect(rule).toContain('var(--brew-warn)');
    expect(rule).not.toMatch(/--brew-bad|--status-danger|line-through/);
  });
});

describe('a pick the table refused, and the guest who gloats', () => {
  // A stand-in model: Liliana picks a card the $1 rule refuses; Chandra says so.
  const refusedTable = async () => {
    const guests = ['liliana', 'chandra'];
    let room = roomFor(guests);
    room = roomReducer(room, act.briefSet({ title: '', constraints: [{ kind: 'perCard', params: { max: 1 }, by: 'player' }], by: 'player' }));
    room = roomReducer(room, act.deckCrown({ cardId: MEREN.id, cards: [MEREN], override: true }));
    room = roomReducer(room, act.talkAdd({ line: { id: 'hello-c', beat: 0, from: 'chandra', to: 'player', kind: 'greeting', text: 'Hi! I call the red cards.', cardIds: [] } }));
    const dear = fixtureWithin(['B', 'G']).filter(one => priceOf(one) > 5 && !isBasicLand(one)).find(one => pickAside(
      { ...room, cards: { ...room.cards, [one.id]: one } }, 'liliana', [{ kind: 'add', cardId: one.id, status: 'open', by: 'liliana' }], { personas: PERSONAS }
    ) === 'chandra');
    const made = tableFor({
      guests,
      room,
      config: HOSTED,
      step: async (_prompt, options) => (options.persona === 'liliana'
        ? { say: 'This one.', to: 'player', mood: 'keen', remember: null, actions: [{ tool: 'pick', args: { cards: [dear.name], why: 'It belongs here.' } }] }
        : { say: 'Ha! Told you.', to: 'liliana', mood: 'amused', actions: [] })
    });
    await made.c.say('@Liliana anything?');
    return { ...made, dear };
  };

  it('keeps the pick on show, struck through, with the table\'s own reason and an "anyway" the gate allows', async () => {
    const { table, room, dear } = await refusedTable();
    const [offer] = room().offers;
    expect(offer).toMatchObject({ status: 'refused', cardId: dear.id, refusal: { code: 'perCard' } });
    const html = draw(table);
    const tile = between(seatOf(html, 'liliana'), `data-cm-brew-offer="${offer.id}"`);
    expect(tile).toContain('data-cm-brew-offer-status="refused"');
    expect(tile).toContain('data-refused="true"');
    expect(tile).toContain('data-state="out"');
    expect(tile).toContain(`<strong>Refused.</strong> ${offer.refusal.reason}`);
    expect(tile).toMatch(/data-cm-brew-take="anyway"[^>]*>Take anyway</);
    expect(tile).toMatch(/data-cm-brew-pass=""[^>]*>Clear</);
    // The reason is on the pick; the floor does not say it a second time.
    expect(room().transcript.some(line => line.from === 'notice' && line.text === offer.refusal.reason)).toBe(true);
    expect(html).not.toContain('data-cm-brew-notice');
    expect(count(html, offer.refusal.reason)).toBe(1);
    // The player says "anyway", and it is in the deck as an exception.
    expect(await table.controller.take(offer.id)).toMatchObject({ ok: false, refusal: { overridable: true } });
    expect(await table.controller.take(offer.id, { override: true })).toEqual({ ok: true });
    expect(draw(table)).not.toContain(`data-cm-brew-offer="${offer.id}"`);
  });

  it('draws the other guest\'s mutter under their own line, smaller, and never in its place', async () => {
    const { table, room } = await refusedTable();
    const aside = room().transcript.find(line => line.kind === 'aside');
    expect(aside).toMatchObject({ from: 'chandra', to: 'liliana', text: 'Ha! Told you.' });
    const seat = seatOf(draw(table), 'chandra');
    const bubble = between(seat, 'data-cm-brew-line="chandra"', '</div>');
    expect(bubble).toContain('Hi! I call the red cards.');
    expect(bubble).not.toContain('Ha! Told you.');
    // Her hello is old; it is not drawn as what the table is listening to.
    expect(bubble).not.toContain('data-fresh');
    const mutter = between(seat, 'data-cm-brew-aside="chandra"', '</p>');
    expect(mutter).toContain('to Liliana: ');
    expect(mutter).toContain('Ha! Told you.');
    expect(seat.indexOf('data-cm-brew-line="chandra"')).toBeLessThan(seat.indexOf('data-cm-brew-aside="chandra"'));
    // Both seats are part of the beat; only Liliana's LINE is new.
    expect(seat).toContain('data-live="true"');
    expect(seatOf(draw(table), 'liliana')).toMatch(/data-cm-brew-line="liliana"[^>]*data-fresh="true"/);
  });
});

describe('a guest who is thinking', () => {
  it('says what they are doing in place of their line, and leaves the composer alone', async () => {
    const { table, c } = tableFor();
    await c.sit();
    table.signals.set({ turn: { guestId: 'nissa', phase: 'dealing', role: 'lead' } });
    const dealing = draw(table);
    const seat = seatOf(dealing, 'nissa');
    expect(seat).toContain('data-cm-brew-thinking="nissa"');
    expect(seat).toContain('dealing cards…');
    expect(seat).toContain('data-thinking="true"');
    expect(seat).not.toContain('data-cm-brew-line="nissa"');
    expect(seatOf(dealing, 'jace')).not.toContain('data-cm-brew-thinking');
    expect(between(dealing, '<input', '/>')).not.toContain('disabled');
    expect(dealing).not.toContain('data-cm-brew-nudge');
    table.signals.set({ turn: { guestId: 'nissa', phase: 'thinking', role: 'lead' } });
    expect(seatOf(draw(table), 'nissa')).toContain('going through the cards…');
  });

  it('keeps a guest\'s line while they think of something to mutter under it', async () => {
    const { table, c } = tableFor();
    await c.sit();
    table.signals.set({ turn: { guestId: 'jace', phase: 'thinking', role: 'aside' } });
    const seat = seatOf(draw(table), 'jace');
    expect(seat).toContain('data-cm-brew-line="jace"');
    expect(seat).toContain('data-cm-brew-thinking="jace"');
    expect(seat).toContain('has a thought…');
  });
});

describe('the floor', () => {
  it('shows what the app says for itself out of character, in its own words, two rows at most', async () => {
    const { table, c, world, room } = tableFor();
    await c.sit();
    world.goOffline();
    await c.openPack('brew');
    const notes = room().transcript.filter(line => line.from === 'notice');
    expect(notes.length).toBeGreaterThan(0);
    const html = draw(table);
    expect(count(html, 'data-cm-brew-notice=')).toBe(Math.min(2, notes.length));
    expect(html).toContain(notes[notes.length - 1].text);
    // Out of character: in the floor, never in a bubble.
    for (const guestId of GUESTS) expect(seatOf(html, guestId)).not.toContain(notes[notes.length - 1].text);
    expect(between(html, 'aria-live="polite"', '</div>')).toContain(`Note: ${notes[notes.length - 1].text}`);
  });

  it('lists what the table was asked to keep in mind, each with a way to forget it', async () => {
    const { table, c, room } = tableFor();
    await c.sit();
    expect(draw(table)).not.toContain('Keeping in mind');
    table.store.dispatch(act.wishAdd({ id: 'wish-1', text: 'nothing over two dollars', from: 'jace' }));
    const html = draw(table);
    expect(html).toContain('Keeping in mind:');
    expect(html).toContain('data-cm-brew-wish="wish-1"');
    expect(html).toContain('aria-label="Forget: nothing over two dollars"');
    await c.forget('wish-1');
    expect(room().wishes).toEqual([]);
    expect(draw(table)).not.toContain('Keeping in mind');
  });

  it('shows the last thing the player said beside the way into the log', async () => {
    const { table, c } = tableFor();
    await c.sit();
    expect(draw(table)).not.toContain('cm-brew-composer__said');
    await c.say('@Jace what draws cards?');
    const said = between(draw(table), 'cm-brew-composer__said', '</p>');
    expect(said).toContain('@Jace what draws cards?');
    expect(said).toContain('You');
  });
});

describe('the log', () => {
  it('holds every line in order — guests by name, the player on their own side, notes apart — and announces nothing', async () => {
    const { table, c, world, room } = tableFor();
    await c.sit();
    await c.say('@Liliana hello there');
    world.goOffline();
    await c.openPack('brew');
    const lines = room().transcript;
    const html = draw(table, (brew) => createElement(TalkLog, { brew, id: 'log', onClose: () => {} }));
    expect(html).toMatch(/role="log"[^>]*aria-live="off"|aria-live="off"[^>]*role="log"/);
    expect(html).not.toContain('aria-live="polite"');
    expect(count(html, 'class="cm-brew-log__line"')).toBe(lines.length);
    const order = lines.map(line => html.indexOf(line.text.replace(/'/g, '&#x27;')));
    expect(order.every(at => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(count(html, 'data-from="player"')).toBe(lines.filter(line => line.from === 'player').length);
    expect(count(html, 'data-from="notice"')).toBe(lines.filter(line => line.from === 'notice').length);
    expect(html).toContain('aria-label="Close the log"');
    expect(html).toContain(`${lines.length} lines`);
  });
});

describe('the rules the couch must never break', () => {
  const css = source('Couch.css');
  const components = ['Couch.jsx', 'Seat.jsx', 'HeldOffer.jsx', 'Composer.jsx', 'TalkLog.jsx'].map(source);

  it('fills its cell, scrolls inside itself, and keeps the floor from scrolling away', () => {
    const root = between(css, '.cm-brew-couch {', '}');
    for (const rule of ['height: 100%', 'min-width: 0', 'min-height: 0', 'flex-direction: column', 'overflow: hidden']) expect(root).toContain(rule);
    expect(between(css, '.cm-brew-couch__floor {', '}')).toContain('flex: none');
    expect(source('Couch.jsx')).toMatch(/className="cm-brew-couch__seats cm-brew-scroll"/);
  });

  it('uses the theme\'s colours only, no blur, and never removes a focus ring', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(rules).not.toMatch(/rgba?\(/);
    expect(rules).not.toContain('backdrop-filter');
    expect(rules).not.toMatch(/outline:\s*(none|0)/);
    // A fill is always paired with its own text colour.
    for (const found of rules.matchAll(/\{[^}]*background: var\(--button-fill\)[^}]*\}/g)) expect(found[0]).toContain('color: var(--button-text)');
  });

  it('never puts a guest\'s accent under text or in it', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const found of rules.matchAll(/\{[^}]*--pw-accent[^}]*\}/g)) {
      expect(found[0]).not.toMatch(/(^|[;{\s])color:[^;]*--pw-accent/);
      expect(found[0]).not.toMatch(/background(-color)?:[^;]*--pw-accent/);
    }
  });

  it('names its keyframes for the room, and overrides every ring it draws for High Contrast', () => {
    const names = [...css.matchAll(/@keyframes (\w+)/g)].map(found => found[1]);
    expect(names.sort()).toEqual(['cmBrewBounce', 'cmBrewNod', 'cmBrewShake', 'cmBrewThink']);
    for (const used of css.matchAll(/animation: (\w+)/g)) expect(used[1]).toMatch(/^cmBrew/);
    expect(css).toContain(':root[data-theme="high-contrast"] .cm-brew-seat__portrait {');
  });

  it('sets nothing inline but custom properties, and never styles a picture', () => {
    for (const text of components) {
      for (const found of text.matchAll(/style=\{([^\n]*)/g)) expect(found[1]).toMatch(/'--[a-z-]+'/);
      expect(text).not.toMatch(/<img/);
    }
    expect(css).not.toMatch(/cm-brew-face__img/);
  });

  it('never waits on the table before letting the player type again', () => {
    const composer = source('Composer.jsx');
    expect(composer).not.toMatch(/await /);
    expect(composer).toMatch(/disabled=\{text\.trim\(\) === ''\}/);
    expect(count(composer, 'disabled=')).toBe(1);
  });
});
