// 0.96.0 — a whole Brew Night, start to finish (services/hangoutController.js
// and every module under it).
//
// Each piece of Brew Night is pinned in its own file: the gate, the packs,
// the director, a guest's turn, the reducer. This is the one place they are
// run TOGETHER, in the order a player meets them, with nothing stubbed out
// between them — only the world outside the app is stood in for (the shared
// black-green pool answering as Scryfall, the Practice provider, a store that
// writes nothing). One night, played headless:
//
//   sit down → deal a brief and shake on it → open a Legends pack → crown a
//   commander → open three Brew packs, turn each over, take some of what the
//   guests hold up and pass the rest → ask for ramp → reach for a second copy
//   and for a card of the wrong colours, and be told no → say something → let
//   the room finish the deck → fill the basics → hear the verdicts and take a
//   name → save → play it now.
//
// What has to be true at the end, and at every step on the way:
//
//   - the deck is a legal hundred, built through the one gate — which says
//     no where it should, "anyway" or not — and the saved list reads back
//     through the decklist importer with its commander first;
//   - every guest looked at every beat, one guest spoke where a line was
//     due, and no guest was ever refused by the room for a pick of their own;
//   - not one request left the app and not one model call was made;
//   - and the same seed plays the same night, line for line.
//
// It is also the plainest description there is of how the controller is
// driven: read `playNight` from the top.

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { createHangoutController } from '../hangoutController';
import { parseDecklist } from '../decklist';
import { canLeadDeck } from '../../engine/commanderPermission';
import { isBasicLand, isLand } from '../cardCatalogue';
import { admitCard, commanderOf, deckCardsOf, identityOf, probeQueries } from '../hangoutConstraints';
import { deckCount, deckLegality, deckNameOf, deckStats, deckText, handoffKeys, skeletonFor } from '../deckRules';
import { normalizeRoom, openOffers, serializeRoom } from '../hangoutRoom';
import { roomFor, storeOf, worldOf } from './hangout-table-fixture';

const GUESTS = ['liliana', 'nissa', 'jace'];

// A dozen whole nights are played below; on a busy machine that is not five seconds' work.
const LONG = 60000;

// The brief of the night: a hundred dollars for the whole deck, built round
// the graveyard. The twist is left to the deal.
const BRIEF = Object.freeze({ boundary: 'hundred', theme: 'graveyard' });

// A model that must never be asked: Practice Mode is the whole mode.
const NO_MODEL = () => { throw new Error('A Practice night called a model.'); };

const keyOf = (card) => card.oracleId || card.id;

/**
 * One whole night on the pool. Everything the player does is one call on the
 * controller; `marks` keeps the room as it stood after each.
 */
const playNight = async (seed = 7, guests = GUESTS, locked = BRIEF) => {
  const world = worldOf({ step: NO_MODEL, profile: { name: 'Brewer' } });
  const store = storeOf(roomFor(guests, seed));
  const looks = [];      // every onPresence call: { kind, guests }
  const phases = [];     // every onTurn call, in order
  const controller = createHangoutController({
    ...store,
    deps: world.deps,
    onPresence: (reactions, info) => looks.push({ kind: info.kind, guests: reactions.map(reaction => reaction.guestId), bigPull: info.bigPull }),
    onTurn: (turn) => phases.push(`${turn.guestId}:${turn.role}:${turn.phase}`)
  });
  const room = () => store.getRoom();
  const cardOf = (id) => room().cards[id];
  const marks = {};
  const answers = {};
  const mark = (name) => { marks[name] = room(); };
  mark('start');

  // 1. Sit down. Every guest says hello, from the script.
  answers.sit = await controller.sit();
  mark('sat');

  // 2. A brief: the boundary and the theme are the player's choice, the twist
  // is dealt, and the room checks the whole thing can be built before anybody
  // shakes on it.
  answers.dealt = await controller.dealBrief({ locked });
  mark('dealt');
  answers.accepted = await controller.acceptBrief();
  mark('briefed');

  // 3. A Legends pack, turned over in one go. The lead puts a commander forward.
  answers.legends = await controller.openPack('legends');
  mark('legends-opened');
  answers.legendsRevealed = await controller.revealAll(answers.legends.packId);
  mark('legends-revealed');

  // 4. Crown it: the guest's offer, taken.
  const nomination = openOffers(room()).find(offer => offer.kind === 'crown');
  answers.crowned = await controller.take(nomination.id);
  mark('crowned');
  // What the table was dealt to go with the new commander: take the lot.
  for (const offer of openOffers(room())) await controller.take(offer.id);

  // 5. Three Brew packs. Each is turned five cards first — the guests only
  // look — and then the rest, which is when one of them speaks.
  answers.brew = [];
  for (let n = 0; n < 3; n += 1) {
    const opened = await controller.openPack('brew');
    // A brief can leave a small pool with nothing more to deal; the room says so.
    if (!opened.ok) continue;
    const searchesAfterOpening = world.log.searches.length;
    const before = room();
    const partial = await controller.reveal(opened.packId, 5);
    const during = room();
    const whole = await controller.revealAll(opened.packId);
    const revealed = room();
    // Some taken: every card held up but the last, which is passed on.
    const held = openOffers(room()).filter(offer => offer.kind === 'add');
    for (const offer of held.slice(0, -1)) await controller.take(offer.id);
    const passed = held.length > 1 ? held[held.length - 1] : null;
    if (passed) await controller.pass(passed.id);
    // And one card by the player's own hand: the first in the pack nobody
    // offered that the room will let in.
    const own = revealed.packs.find(pack => pack.id === opened.packId).slots.map(slot => cardOf(slot.cardId))
      .find(card => !held.some(offer => offer.cardId === card.id) && admitCard(card, room(), { source: 'player', supportOf: world.deps.supportOf }).ok);
    const added = own ? await controller.add(own.id) : null;
    answers.brew.push({ opened, partial, whole, before, during, revealed, held, passed, own, added, searchesAfterOpening, after: room() });
  }
  mark('packs-done');

  // 6. Ask the table for ramp, and take what comes.
  answers.asked = await controller.ask('ramp');
  mark('asked');
  for (const offer of openOffers(room())) await controller.take(offer.id);
  mark('ramped');

  // 6b. Reach for a card the deck already holds, and for one outside the
  // commander's colours. Commander's own rules are nobody's to waive: the gate
  // says no to both, with "anyway" and without, and the room is as it was.
  const twin = deckCardsOf(room()).find(seat => seat.slot === 'main' && !isBasicLand(seat.card)).card;
  const stranger = world.cards.find(card => card.legalCommander === 'legal' && !card.colorIdentity.every(colour => identityOf(room()).includes(colour)));
  answers.twice = await controller.add(twin.id);
  answers.twiceAnyway = await controller.add(twin.id, { override: true });
  answers.stranger = await controller.add(stranger, { override: true });
  mark('refused');

  // 7. Say something to one of them.
  answers.said = await controller.say('@Liliana what else comes back from the graveyard?');
  mark('said');
  for (const offer of openOffers(room())) await controller.take(offer.id);
  mark('table-done');

  // 8. Let the room finish it, then hand out the basics.
  answers.finished = await controller.finishForMe();
  mark('filled');
  answers.basics = await controller.fillBasics();
  mark('landed');

  // 9. The verdicts, and a name.
  answers.verdicts = await controller.finish();
  mark('judged');
  const naming = openOffers(room()).find(offer => offer.kind === 'name');
  answers.named = naming ? await controller.take(naming.id) : null;
  mark('named');

  // 10. Save it, and play it now.
  answers.saved = await controller.save();
  mark('saved');
  answers.played = await controller.playNow();
  await controller.idle();
  mark('end');

  return { world, store, controller, looks, phases, marks, answers, naming, nomination, room: room() };
};

const said = (room) => room.transcript.map(line => `[${line.beat}] ${line.from}${line.to ? ` → ${line.to}` : ''} (${line.kind}): ${line.text}`);
const linesOf = (room, kind) => room.transcript.filter(line => line.kind === kind);
const linesSince = (before, after) => after.transcript.filter(line => !before.transcript.some(one => one.id === line.id));

describe('a whole Brew Night in Practice Mode', () => {
  let night;
  let fetched;

  beforeAll(async () => {
    // Nothing leaves the app, and nothing is read from or written to a browser.
    fetched = vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); });
    vi.stubGlobal('fetch', fetched);
    vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
    night = await playNight();
  }, LONG);

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('sits every guest down with a scripted greeting, once', async () => {
    const { marks, answers, controller } = night;
    expect(answers.sit).toEqual({ ok: true, greeted: true });
    expect(marks.sat.transcript.map(line => [line.from, line.kind, line.to])).toEqual(GUESTS.map(id => [id, 'greeting', 'player']));
    expect(marks.sat.beat).toBe(1);
    // Sitting down a second time at the same table says nothing more.
    const again = await controller.sit();
    expect(again).toEqual({ ok: true, greeted: false });
    expect(linesOf(night.store.getRoom(), 'greeting')).toHaveLength(3);
  });

  it('deals a brief the pool can build, pitches it, and makes it the room\'s on a handshake', () => {
    const { marks, answers, world } = night;
    const { brief } = answers.dealt;
    expect(answers.dealt.ok).toBe(true);
    expect(brief.title).toBe('Hundred-Dollar Graveyard');
    expect(brief.parts.boundary.key).toBe('hundred');
    expect(brief.parts.theme.key).toBe('graveyard');
    expect(brief.constraints.map(rule => rule.kind)).toEqual(expect.arrayContaining(['budget', 'theme']));
    expect(brief.constraints).toHaveLength(3);
    // Buildable, by the two searches the probe is made of — and nothing else was asked.
    expect(brief.probe.state).toBe('ok');
    expect(brief.probe.commanders).toBeGreaterThanOrEqual(5);
    expect(brief.probe.cards).toBeGreaterThanOrEqual(150);
    const queries = probeQueries(brief.constraints);
    expect(world.log.searches.slice(0, 2).map(search => search.query)).toEqual([queries.commanders, queries.cards]);
    // Dealt is not agreed: the room has no rules yet, only a guest's pitch.
    expect(marks.dealt.brief.constraints).toEqual([]);
    const [pitch] = linesSince(marks.sat, marks.dealt);
    expect(GUESTS).toContain(pitch.from);
    expect(pitch.kind).toBe('say');
    // Shaken on: the rules are the room's, with what the probe found.
    expect(answers.accepted.ok).toBe(true);
    expect(marks.briefed.brief.title).toBe('Hundred-Dollar Graveyard');
    expect(marks.briefed.brief.constraints).toEqual(brief.constraints);
    expect(marks.briefed.brief.probe).toEqual(brief.probe);
    // The guest already said their piece about this brief: no second pitch.
    expect(linesSince(marks.dealt, marks.briefed)).toEqual([]);
  });

  it('opens a Legends pack of five leaders the brief allows, and a guest puts one forward', () => {
    const { marks, answers, nomination } = night;
    const { pack } = answers.legends;
    const room = marks['legends-revealed'];
    expect(pack.kind).toBe('legends');
    expect(pack.label).toBe('Legends pack');
    expect(pack.slots).toHaveLength(5);
    const legends = pack.slots.map(slot => room.cards[slot.cardId]);
    expect(legends.every(canLeadDeck)).toBe(true);
    expect(legends.every(card => admitCard(card, marks.briefed, { source: 'guest', as: 'commander' }).ok)).toBe(true);
    // Opened is in the pool at once; turned over is what the guests answer.
    expect(marks['legends-opened'].pool).toEqual(pack.slots.map(slot => slot.cardId));
    expect(marks['legends-opened'].packs[0].revealed).toBe(0);
    expect(answers.legendsRevealed).toMatchObject({ ok: true, revealed: 5, done: true, spoke: true });
    // The pack IS the spread, and the nomination is a card of it.
    expect(room.spread.source).toBe('pack');
    expect(room.spread.cards.map(slot => slot.cardId)).toEqual(pack.slots.map(slot => slot.cardId));
    expect(nomination.status).toBe('open');
    expect(pack.slots.map(slot => slot.cardId)).toContain(nomination.cardId);
    expect(Object.keys(nomination.votes).sort()).toEqual(GUESTS.filter(id => id !== nomination.by).sort());
  });

  it('crowns the nominated commander and deals the table something to go with it', () => {
    const { marks, answers, nomination } = night;
    const room = marks.crowned;
    expect(answers.crowned).toEqual({ ok: true, spoke: true });
    expect(room.deck.commanderId).toBe(nomination.cardId);
    expect(commanderOf(room).name).toBe('The Gitrog Monster');
    expect(identityOf(room)).toEqual(['B', 'G']);
    expect(room.offers.find(offer => offer.id === nomination.id).status).toBe('taken');
    // A spread for the deck: dealt from the whole pool inside the brief, every card one a guest may offer.
    expect(room.spread.source).toBe('scryfall');
    expect(room.spread.ask).toMatchObject({ role: 'theme', theme: 'graveyard' });
    expect(room.spread.cards).toHaveLength(12);
    const beforeDeal = marks['legends-revealed'];
    for (const slot of room.spread.cards) {
      const card = room.cards[slot.cardId];
      expect(admitCard(card, { ...room, offers: beforeDeal.offers }, { source: 'guest', supportOf: night.world.deps.supportOf }).ok, card.name).toBe(true);
    }
    expect(openOffers(room).length).toBeGreaterThan(0);
    expect(openOffers(room).every(offer => room.spread.cards.some(slot => slot.cardId === offer.cardId))).toBe(true);
  });

  it('opens three Brew packs of fifteen, none repeating a card, from lists it fetched once', () => {
    const { answers, marks, world } = night;
    const opened = new Set(marks['legends-opened'].pool.map(id => keyOf(marks.end.cards[id])));
    answers.brew.forEach(({ opened: pack, before, searchesAfterOpening }, n) => {
      expect(pack.ok, `pack ${n}`).toBe(true);
      expect(pack.pack.kind).toBe('brew');
      expect(pack.pack.slots, `pack ${n}`).toHaveLength(15);
      const cards = pack.pack.slots.map(slot => before.cards[slot.cardId]);
      for (const card of cards) {
        expect(opened.has(keyOf(card)), `${card.name} in pack ${n}`).toBe(false);
        opened.add(keyOf(card));
        expect(isBasicLand(card)).toBe(false);
        // Dealt inside the commander's colours and the brief — as an empty deck would be held to it.
        expect(card.colorIdentity.every(colour => ['B', 'G'].includes(colour)), card.name).toBe(true);
        expect(['common', 'uncommon']).toContain(card.rarity);
      }
      // Nothing in the deck is dealt again.
      const seated = new Set(deckCardsOf(before).map(seat => keyOf(seat.card)));
      expect(cards.some(card => seated.has(keyOf(card)))).toBe(false);
      if (n > 0) expect(searchesAfterOpening, `pack ${n} asked Scryfall for nothing`).toBe(answers.brew[n - 1].searchesAfterOpening);
    });
    // The first pack fetched one list a role, the theme's and nothing more.
    const first = world.log.searches.slice(5, answers.brew[0].searchesAfterOpening).map(search => search.query);
    expect(first).toHaveLength(7);
    expect(first.every(query => query.startsWith('legal:commander id<=bg ') && !query.includes('usd<=') && !query.includes('r<='))).toBe(true);
  });

  it('lets the guests look at every card turned, and has one of them speak when a pack is done', () => {
    const { answers } = night;
    for (const { partial, whole, before, during, revealed, held } of answers.brew) {
      // Five cards turned: looked at, not spoken about.
      expect(partial).toMatchObject({ ok: true, revealed: 5, done: false, spoke: false });
      expect(linesSince(before, during)).toEqual([]);
      expect(during.beat).toBe(before.beat + 1);
      // The rest: one guest's line, and the cards they hold up from this pack.
      expect(whole).toMatchObject({ ok: true, revealed: 15, done: true, spoke: true });
      const spoken = linesSince(during, revealed).filter(line => line.kind === 'say');
      expect(spoken).toHaveLength(1);
      expect(GUESTS).toContain(spoken[0].from);
      expect(revealed.spread.source).toBe('pack');
      expect(held.length).toBeGreaterThan(0);
      expect(held.length).toBeLessThanOrEqual(3);
      for (const offer of held) {
        expect(offer.by).toBe(spoken[0].from);
        expect(revealed.spread.cards.some(slot => slot.cardId === offer.cardId)).toBe(true);
        expect(Object.keys(offer.votes).sort()).toEqual(GUESTS.filter(id => id !== offer.by).sort());
        expect(spoken[0].cardIds).toContain(offer.cardId);
      }
    }
  });

  it('puts what the player takes in the deck under the guest\'s name, and remembers what was passed', () => {
    const { answers } = night;
    for (const { held, passed, own, added, after } of answers.brew) {
      for (const offer of held.filter(one => one !== passed)) {
        const entry = after.deck.entries.find(one => one.cardId === offer.cardId);
        expect(entry, after.cards[offer.cardId].name).toMatchObject({ by: offer.by, why: offer.why, role: offer.role, qty: 1 });
        expect(after.offers.find(one => one.id === offer.id).status).toBe('taken');
        expect(after.steer.likes).toContain(keyOf(after.cards[offer.cardId]));
      }
      if (passed) {
        expect(after.offers.find(one => one.id === passed.id).status).toBe('passed');
        expect(after.steer.dislikes).toContain(keyOf(after.cards[passed.cardId]));
        expect(after.deck.entries.some(entry => entry.cardId === passed.cardId)).toBe(false);
      }
      // The player's own pick is the player's.
      expect(added).toEqual({ ok: true });
      expect(after.deck.entries.find(entry => entry.cardId === own.id)).toMatchObject({ by: 'player', qty: 1 });
    }
    // A card passed on is never held up or dealt again.
    const passedKeys = new Set(night.room.steer.dislikes);
    expect(passedKeys.size).toBeGreaterThan(0);
    expect(deckCardsOf(night.room).some(seat => passedKeys.has(keyOf(seat.card)))).toBe(false);
  });

  it('answers a request for ramp with ramp, and a message with the guest it named', () => {
    const { marks, answers } = night;
    expect(answers.asked).toEqual({ ok: true, spoke: true });
    expect(marks.asked.spread.ask).toEqual({ role: 'ramp' });
    expect(marks.asked.spread.source).toBe('scryfall');
    const ramp = openOffers(marks.asked).filter(offer => offer.kind === 'add');
    expect(ramp.length).toBeGreaterThan(0);
    expect(ramp.every(offer => offer.role === 'ramp' || isLand(marks.asked.cards[offer.cardId]))).toBe(true);
    expect(ramp.every(offer => offer.why === 'You asked for ramp.')).toBe(true);

    expect(answers.said).toEqual({ ok: true, spoke: true });
    const lines = linesSince(marks.asked, marks.said);
    expect(lines[0]).toMatchObject({ from: 'player', to: null, kind: 'say', text: '@Liliana what else comes back from the graveyard?' });
    const reply = lines.find(line => line.kind === 'say' && line.from !== 'player');
    expect(reply.from).toBe('liliana');
    expect(reply.beat).toBe(lines[0].beat);
    // What the player said they wanted is kept, in their own words.
    expect(marks.said.wishes.map(wish => wish.from)).toEqual(['liliana']);
  });

  it('refuses a second copy of a card and a card outside the commander\'s colours, with "anyway" and without', () => {
    const { marks, answers } = night;
    const twin = deckCardsOf(marks.ramped).find(seat => seat.slot === 'main' && !isBasicLand(seat.card)).card;
    const again = { ok: false, refusal: { code: 'singleton', overridable: false, cardId: twin.id }, error: `${twin.frontName} is already in the deck — Commander allows one copy of a card.` };
    expect(answers.twice).toMatchObject(again);
    expect(answers.twiceAnyway).toMatchObject(again);
    expect(answers.stranger).toMatchObject({ ok: false, refusal: { code: 'identity', overridable: false } });
    expect(answers.stranger.error).toMatch(/outside The Gitrog Monster's black-green identity\.$/);
    // A refusal changes nothing: the same deck, no beat counted, not a word said, nothing written down as an exception.
    expect(marks.refused.deck).toBe(marks.ramped.deck);
    expect(marks.refused.maybe).toBe(marks.ramped.maybe);
    expect(marks.refused.beat).toBe(marks.ramped.beat);
    expect(marks.refused.transcript).toBe(marks.ramped.transcript);
    expect(marks.refused.brief.exceptions).toEqual([]);
    expect(marks.refused.undo).toBe(marks.ramped.undo);
  });

  it('finishes the deck through the gate, then the basics bring it to a legal hundred', () => {
    const { marks, answers, world } = night;
    const before = marks['table-done'];
    const filled = marks.filled;
    expect(answers.finished.ok).toBe(true);
    expect(answers.finished.added).toBe(deckCount(filled) - deckCount(before));
    expect(answers.finished.added).toBeGreaterThan(20);
    // The table had built a real part of the deck before the room finished it.
    expect(deckCount(before)).toBeGreaterThanOrEqual(20);
    const auto = filled.deck.entries.filter(entry => entry.by === 'auto');
    expect(auto).toHaveLength(answers.finished.added);
    expect(auto.every(entry => entry.why !== '')).toBe(true);
    expect(filled.refusal).toBeNull();
    // Every spell seat is filled; what is left is exactly the lands owed.
    const lands = skeletonFor(filled).find(row => row.role === 'land');
    expect(100 - deckCount(filled)).toBe(lands.want - lands.have);
    expect(linesSince(before, filled).map(line => line.from)).toEqual(['notice']);

    expect(answers.basics.ok).toBe(true);
    expect(answers.basics.added).toBe(lands.want - lands.have);
    const landed = marks.landed;
    expect(deckCount(landed)).toBe(100);
    expect(deckLegality(landed)).toEqual({
      legal: true, lights: { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' }, issues: [], rule0: [], unverified: false
    });
    const basics = deckCardsOf(landed).filter(seat => isBasicLand(seat.card));
    expect(basics.map(seat => seat.card.name).sort()).toEqual(['Forest', 'Swamp']);
    expect(basics.reduce((sum, seat) => sum + seat.qty, 0)).toBe(answers.basics.added);
    expect(basics.every(seat => seat.entry.by === 'auto' && seat.entry.role === 'land')).toBe(true);
    // The brief held all night: under budget, nothing rare in the ninety-nine, and not one exception.
    const stats = deckStats(landed, { supportOf: world.deps.supportOf });
    expect(stats.price.total).toBeLessThanOrEqual(100);
    expect(stats.price.unpriced).toEqual([]);
    expect(deckCardsOf(landed).filter(seat => seat.slot === 'main' && !isBasicLand(seat.card)).every(seat => ['common', 'uncommon'].includes(seat.card.rarity))).toBe(true);
    expect(landed.brief.exceptions).toEqual([]);
    expect(landed.maybe).toEqual([]);
  });

  it('hears a verdict from every guest, and takes the name one of them offers', () => {
    const { marks, answers, naming } = night;
    expect(answers.verdicts).toEqual({ ok: true, spoke: true });
    const verdicts = linesSince(marks.landed, marks.judged);
    expect(verdicts.map(line => line.from).sort()).toEqual([...GUESTS].sort());
    expect(verdicts.every(line => line.kind === 'say' && line.beat === marks.judged.beat)).toBe(true);
    const names = openOffers(marks.judged).filter(offer => offer.kind === 'name');
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names.map(offer => offer.name)).size).toBe(names.length);
    expect(answers.named).toEqual({ ok: true });
    expect(marks.named.deck.name).toBe(naming.name);
    expect(deckNameOf(marks.named)).toBe(naming.name);
  });

  it('saves the deck to the Deck Box as a list the importer reads back, commander first', () => {
    const { marks, answers, world, naming } = night;
    expect(answers.saved).toEqual({ ok: true, deckId: 'deck-1' });
    expect(marks.saved.saved.deckId).toBe('deck-1');
    expect(world.log.decks).toHaveLength(1);
    const [entry] = world.log.decks;
    expect(entry.origin).toBe('hangout');
    expect(entry.name).toBe(naming.name);
    expect(entry.colors).toEqual(['B', 'G']);
    expect(entry.blurb).toMatch(/^Hundred-Dollar Graveyard · with Liliana, Nissa and Jace · about \$\d+ · \d+% fresh$/);
    expect(entry.decklistText).toBe(deckText(marks.named));
    // The contract with the home screen: a hundred names, the commander the first of them.
    const names = parseDecklist(entry.decklistText);
    expect(names).toHaveLength(100);
    expect(names[0]).toBe('The Gitrog Monster');
    expect(new Set(names.filter(name => !['Swamp', 'Forest'].includes(name))).size).toBe(names.filter(name => !['Swamp', 'Forest'].includes(name)).length);
    const seated = deckCardsOf(marks.named).flatMap(seat => Array(seat.qty).fill(seat.card.frontName));
    expect([...names].sort()).toEqual([...seated].sort());
    // The match cache is warmed behind the save, one name each — and again, by the same polite road,
    // before "play it now" sends the importer for the cards.
    expect(world.log.prewarmed).toEqual([[...new Set(names)], [...new Set(names)]]);
  });

  it('plays it now: the list resolves with its commander leading, and the home screen is told who sits where', () => {
    const { answers, world, room } = night;
    expect(answers.played).toEqual({ ok: true, deckId: 'deck-1' });
    // Saved already and not touched since: the Deck Box is not written twice.
    expect(world.log.decks).toHaveLength(1);
    const text = deckText(room);
    expect(world.log.resolved).toEqual([text]);
    expect(Object.fromEntries(world.storage)).toEqual(handoffKeys(room, text));
    expect(Object.fromEntries(world.storage)).toEqual({
      last_player_deck_v2: text,
      last_player_deck_name_v2: deckNameOf(room),
      pod_size: '4',
      last_opponent_id: 'liliana',
      last_seat3_persona: 'nissa',
      last_seat4_persona: 'jace',
      player_seat_ai: '0',
      // Nobody stands beside this commander — said, so an earlier night's Background is not picked up.
      last_player_background_v2: ''
    });
    expect(world.storage.has('pod_order')).toBe(false);
  });

  it('never refuses a guest\'s own pick, never fails, and never repeats a line it could avoid', () => {
    const { room } = night;
    expect(room.offers.filter(offer => offer.status === 'refused')).toEqual([]);
    // The app spoke for itself once: to say what "finish it for me" did.
    const notices = linesOf(room, 'notice');
    expect(notices.map(line => line.text)).toEqual([expect.stringMatching(/^Finished for you: \d+ cards added\. Fill basics hands out the \d+ lands still owed\.$/)]);
    for (const line of room.transcript) {
      expect(line.text, line.text).not.toMatch(/[{}]/);
      expect(line.text.trim()).not.toBe('');
    }
    // Every offer points at a card the room holds, and every line's chips do too.
    expect(room.offers.every(offer => !offer.cardId || room.cards[offer.cardId])).toBe(true);
    expect(room.transcript.every(line => line.cardIds.every(id => room.cards[id]))).toBe(true);
    // Three guests, and each of them got a word in beyond hello.
    expect(new Set(linesOf(room, 'say').map(line => line.from).filter(from => from !== 'player')).size).toBe(3);
    // An aside now and then: muttered at the guest who was speaking, never twice in a beat.
    const asides = linesOf(room, 'aside');
    expect(asides.length).toBeGreaterThan(0);
    expect(new Set(asides.map(line => line.beat)).size).toBe(asides.length);
    for (const aside of asides) {
      const lead = room.transcript.find(line => line.kind === 'say' && line.beat === aside.beat && line.from !== 'player');
      expect(aside.to).toBe(lead.from);
      expect(aside.from).not.toBe(lead.from);
    }
  });

  it('has every guest look at every beat, and tells the screen who is answering', () => {
    const { looks, phases, room } = night;
    // One look for every beat, each covering the whole table; a guest's own turn is a look of their own.
    const beats = looks.filter(look => look.kind !== 'turn');
    expect(beats).toHaveLength(room.beat);
    expect(beats.every(look => look.guests.join() === GUESTS.join())).toBe(true);
    const kinds = beats.map(look => look.kind);
    expect(kinds.slice(0, 5)).toEqual(['greet', 'brief', 'brief', 'pack', 'crown']);
    expect(kinds.filter(kind => kind === 'flip')).toHaveLength(3);
    expect(kinds.filter(kind => kind === 'pack')).toHaveLength(4);
    expect(kinds).toContain('add');
    expect(kinds).toContain('ask');
    expect(kinds).toContain('message');
    expect(kinds[kinds.length - 1]).toBe('finish');
    expect(looks.filter(look => look.kind === 'turn').every(look => look.guests.length === 1)).toBe(true);
    // A turn is announced and always closed; cards are dealt before a guest thinks.
    expect(phases.filter(phase => phase.endsWith(':thinking')).length).toBe(phases.filter(phase => phase.endsWith(':done')).length);
    for (let i = 0; i < phases.length; i += 1) {
      if (phases[i].endsWith(':dealing')) expect(phases[i + 1]).toBe(phases[i].replace(':dealing', ':thinking'));
      if (phases[i].endsWith(':thinking')) expect(phases[i + 1]).toBe(phases[i].replace(':thinking', ':done'));
    }
    expect(phases.filter(phase => phase.endsWith(':dealing'))).toHaveLength(3);
  });

  it('makes no request and no model call from the first card to the last', () => {
    const { world, room, controller } = night;
    expect(fetched).not.toHaveBeenCalled();
    expect(world.log.steps).toEqual([]);
    expect(room.ai).toMatchObject({ calls: 0, scripted: false, fails: {}, demoted: [] });
    expect(world.log.waits).toEqual([]);
    expect(controller.busy()).toBe(false);
  });

  it('saves the room after every beat that had a line, and the save opens as the same night', async () => {
    const { world, room } = night;
    // Greetings, a pitch, four packs, a crown, a request, a message, the verdicts — and the desk's own work besides.
    expect(world.log.saves.length).toBeGreaterThanOrEqual(10);
    const last = world.log.saves[world.log.saves.length - 1];
    expect(last.deck).toEqual(room.deck);
    expect(last.saved).toEqual(room.saved);
    const reopened = normalizeRoom(JSON.parse(JSON.stringify(serializeRoom(last))));
    expect(reopened.deck).toEqual(room.deck);
    expect(reopened.brief).toEqual(room.brief);
    expect(reopened.packs).toEqual(room.packs);
    expect(deckLegality(reopened).legal).toBe(true);
    expect(deckText(reopened)).toBe(deckText(room));
    // Resumed, the guests do not introduce themselves again.
    const store = storeOf(reopened);
    const resumed = createHangoutController({ ...store, deps: worldOf().deps });
    expect(await resumed.sit()).toEqual({ ok: true, greeted: false });
    expect(store.actions).toEqual([]);
  });

  it('plays the same night twice for a seed, and another night for another', async () => {
    const again = await playNight();
    expect(said(again.room)).toEqual(said(night.room));
    expect(again.room.deck).toEqual(night.room.deck);
    expect(again.room.packs).toEqual(night.room.packs);
    expect(again.room.offers).toEqual(night.room.offers);
    expect(again.world.log.searches).toEqual(night.world.log.searches);
    expect(Object.fromEntries(again.world.storage)).toEqual(Object.fromEntries(night.world.storage));
    expect(said(night.room).length).toBeGreaterThan(15);

    const other = await playNight(4);
    expect(other.room.packs.map(pack => pack.slots.map(slot => slot.cardId))).not.toEqual(night.room.packs.map(pack => pack.slots.map(slot => slot.cardId)));
    expect(said(other.room)).not.toEqual(said(night.room));
    // A different night, the same promise.
    expect(deckCount(other.room)).toBe(100);
    expect(deckLegality(other.room).legal).toBe(true);
    expect(other.answers.played.ok).toBe(true);
  }, LONG);

  it('keeps its promises at other tables, under other briefs: a legal hundred, or the room says what is missing', async () => {
    const tables = [[['chandra'], 11], [['saheeli', 'elspeth'], 23], [['teferi', 'liliana', 'jace'], 42], [['elspeth'], 3]];
    const briefs = [BRIEF, { boundary: 'two-dollar', theme: 'graveyard' }, { boundary: 'no-training-wheels', theme: 'aristocrats' }];
    let finished = 0;
    for (const locked of briefs) {
      for (const [guests, seed] of tables) {
        const { room, answers, world, marks } = await playNight(seed, guests, locked);
        const where = `${guests.join(', ')} on seed ${seed} under ${locked.boundary}`;
        // Whatever the pool could or could not supply: no guest was refused, no model was called, and the deck never broke a rule.
        expect(room.offers.filter(offer => offer.status === 'refused'), where).toEqual([]);
        expect(room.ai.calls, where).toBe(0);
        expect(world.log.steps, where).toEqual([]);
        expect(room.brief.exceptions, where).toEqual([]);
        const lights = deckLegality(room).lights;
        expect([lights.singleton, lights.identity, lights.legality], where).toEqual(['ok', 'ok', 'ok']);
        expect(deckCount(room), where).toBeLessThanOrEqual(100);
        if (deckLegality(room).legal) {
          finished += 1;
          expect(deckCount(room), where).toBe(100);
          expect(answers.played, where).toMatchObject({ ok: true });
          expect(parseDecklist(world.storage.get('last_player_deck_v2'))[0], where).toBe(commanderOf(room).frontName);
          expect(world.storage.get('pod_size'), where).toBe(String(guests.length + 1));
        } else {
          // A small pool under a tight brief can run out of cards. The room says so, and will not save or seat a short deck.
          expect(linesSince(marks['table-done'], marks.filled).map(line => line.text).join(' '), where).toMatch(/still empty/);
          expect(answers.saved.ok, where).toBe(false);
          expect(answers.saved.error, where).toMatch(/^The deck has \d+ cards — a Commander deck is exactly 100/);
          expect(answers.played.ok, where).toBe(false);
          expect(world.log.decks, where).toEqual([]);
          expect([...world.storage.keys()], where).toEqual([]);
        }
      }
    }
    // Most nights on a pool of four hundred cards end in a deck; the ones that do not are the pool's doing.
    expect(finished).toBeGreaterThanOrEqual(8);
  }, LONG);
});
