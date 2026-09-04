// 0.9.2 — THE ENTRY FUNNEL, and the class the Roaming Throne report named.
//
// Reported from a real game on the tagged 0.9.1 build: "Not seeing ETB
// triggers for Roaming Throne to pick a creature type." Roaming Throne entered
// four times — twice cast by the AI, twice as an Esix token copy for the human
// — and the whole 2139-entry log contains zero `[As enters]` lines.
//
// The cause is not the card and not the regex (asEnters.js matches all four
// oracle templatings, pinned in b2). It is that `CREATE_TOKEN` never called
// `enterBattlefield`: it appended straight to the battlefield array, so every
// duty of ENTERING had to be re-added to the token block one at a time, each
// after its own live report — seedEnterCounters (0.7.23 ZO), the etb event
// (0.6.2, then per token in 0.7.6 V4), the entry ordinal (0.8.5 S19), the
// delayed sacrifice stamp (0.8.4 S16). Four patches over four releases. The
// project's own rule: a funnel must own its invariant, not delegate it to call
// sites. `stampEntering` is now that one chain and both paths call it.
//
// WHAT THIS PINS, on applied state at BOTH table sizes:
//   · a token copy of Roaming Throne for the HUMAN opens the CR 614.12 choice
//     with the deck's own creature types as options, and stamps the answer;
//   · the same mint for an AI seat stamps by policy AND SAYS SO in the log —
//     the second half of the report ("no trigger for either side" was in part
//     an announcement gap: only the human's answer ever logged);
//   · TWO token copies in ONE batch are TWO choices through ONE slot and
//     neither is lost (the 0.6.0 E8c overwrite);
//   · the chosen type reaches its READERS — the trigger doubling in
//     replacements.js, the type addition, and the cost discount in statics.js.
//     A stamp nothing reads is this project's "tested but wired to nothing";
//   · CR 707.2 / CR 614.12's Voice of All example: a permanent that ENTERS as
//     a copy makes its OWN choice; one that BECOMES a copy gets none;
//   · the four other stamps the token path never had — a planeswalker copy's
//     starting loyalty, a Saga copy's first lore counter, seedEnterCountersX,
//     and the CR 614.1c replacement pass (Doubling Season on entering
//     counters);
//   · and the two-seat regressions, deep-equal where behaviour is unchanged.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations, enterBattlefield, stampEntering } from '../mutations';
import { tokenCopySpec } from '../tokens';
import { queueAsEntersChoices, nextAsEntersChoice } from '../asEnters';
import { extraTriggerTimes, effectiveTypeLine } from '../replacements';
import { costAdjustmentFor } from '../statics';
import { loyaltyOf } from '../planeswalkers';
import { loreOf } from '../sagas';
import { swapSeats } from '../mirror';
import { dropRequestsFor } from '../requests';

const THRONE =
  'Ward {2}\n' +
  'As this creature enters, choose a creature type.\n' +
  'This creature is the chosen type in addition to its other types.\n' +
  'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.';

const HORN =
  "As Herald's Horn enters, choose a creature type.\n" +
  'Creature spells you cast of the chosen type cost {1} less to cast.\n' +
  "At the beginning of your upkeep, look at the top card of your library. If it's a creature card of the chosen type, you may reveal it and put it into your hand.";

const LILIANA =
  '+1: Create a 2/2 black Zombie creature token. Mill two cards.\n' +
  '−3: Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types.\n' +
  '−7: Destroy all non-Zombie creatures.';

const KIORA =
  '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\n' +
  'I — Create an 8/8 blue Kraken creature token with hexproof.\n' +
  'II — Tap all nonland permanents target opponent controls. They don\'t untap during their controller\'s next untap step.\n' +
  'III — Gain control of target permanent an opponent controls. Untap it.';

const ZEGANA =
  'Prime Speaker Zegana enters with X +1/+1 counters on it, where X is the greatest power among other creatures you control.\n' +
  'When Prime Speaker Zegana enters, draw cards equal to its power.';

const DOUBLING_SEASON =
  'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\n' +
  'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';

const SCRAPYARD =
  'Modular 2 (This creature enters with two +1/+1 counters on it. When it dies, you may put its +1/+1 counters on target artifact creature.)\n' +
  '{T}, Sacrifice an artifact: Search your library for a Construct card, reveal it, put it into your hand, then shuffle.';

const throne = (id = 'throne', over = {}) => ({
  instanceId: id, name: 'Roaming Throne', typeLine: 'Artifact Creature — Golem',
  manaCost: '{4}', cmc: 4, power: '4', toughness: '4', rulesText: THRONE,
  counters: {}, owner: 'player', ...over
});

const elf = (id, over = {}) => ({
  instanceId: id, name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid',
  manaCost: '{G}', cmc: 1, power: '1', toughness: '1',
  rulesText: 'When this creature enters, draw a card.', counters: {}, owner: 'player', ...over
});

const twoSeats = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const fourSeats = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player',
    turnNumber: 3, currentPhase: 'main1'
  };
  SEATS.forEach(seat => {
    ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  });
  return { ...s, ...over };
};

const apply = (state, muts, controller = 'player') => applyMutations(state, muts, controller, {});
const log = (s) => (s.logHistory || []).join('\n');
const names = (pile) => (pile || []).map(c => c.name);

// ───────────────────────────────────────────────────────────────────────────
describe('the reported bug: a token copy of Roaming Throne is asked', () => {
  it('opens the CR 614.12 choice for the HUMAN, with the deck\'s own creature types', () => {
    // The board the report describes: an Esix copy of a Roaming Throne the
    // human controls, in an Elf deck.
    const state = twoSeats({
      playerBattlefield: [throne('src')],
      playerLibrary: [elf('l1'), elf('l2'), elf('l3'),
        { instanceId: 'l4', name: 'Wurm', typeLine: 'Creature — Wurm', counters: {}, owner: 'player' }]
    });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 1 })], 'player');

    expect(s.pendingAsEntersChoice).toMatchObject({
      cardName: 'Roaming Throne', kind: 'creatureType', controller: 'player'
    });
    // Drawn from what THIS side actually has (asEnters.js's rule), not a fixed list.
    expect(s.pendingAsEntersChoice.options).toContain('Elf');
    expect(s.pendingAsEntersChoice.options).toContain('Wurm');
    // The permanent is NEVER on the battlefield without a chosen value — the
    // modal corrects a default, it does not supply one from nothing.
    const token = s.playerBattlefield.find(c => c.isToken);
    expect(token.chosenType).toBe(s.pendingAsEntersChoice.chosen);
    expect(typeof token.chosenType).toBe('string');
    expect(s.pendingAsEntersChoice.cardId).toBe(token.instanceId);
  });

  it('was NOT asked before the funnel: the token block never ran the chain', () => {
    // The negative control for the class. Everything the OLD token block did
    // (mint, seedEnterCounters, ordinal) leaves no chosen type and no request;
    // it is `stampEntering` that supplies both. Asserted against the shared
    // chain rather than a copy of the old code, so this stays true.
    const raw = { ...throne('raw'), isToken: true, counters: 0 };
    expect(raw.chosenType).toBeUndefined();
    const stamped = stampEntering(twoSeats(), raw, 'player');
    expect(stamped.card.chosenType).toBeTruthy();
    expect(stamped.choice).toMatchObject({ kind: 'creatureType', controller: 'player' });
  });

  it("an AI seat's token copy stamps by policy AND says which type it named", () => {
    // The second half of the report. `defaultAsEntersAnswer` logged NOTHING,
    // so the player could not know which of the opponent's triggers doubled —
    // which is exactly why the game read as "no trigger for either side".
    const state = twoSeats({
      aiBattlefield: [throne('src', { owner: 'ai' })],
      aiLibrary: [elf('a1', { owner: 'ai' }), elf('a2', { owner: 'ai' })]
    });
    const s = apply(state, [tokenCopySpec(state.aiBattlefield[0], { controller: 'ai', amount: 1 })], 'ai');

    // Never parked for an AI seat: `pendingAsEntersChoice` is the one member of
    // PENDING_REQUEST_SLOTS with no entry in ANSWER_SLOT_ORDER, so a park here
    // would stop the table (services/tableSeats.js pins that invariant).
    expect(s.pendingAsEntersChoice).toBeFalsy();
    const token = s.aiBattlefield.find(c => c.isToken);
    expect(token.chosenType).toBe('Elf');
    expect(log(s)).toMatch(/^\[As enters\] "Roaming Throne": Elf — AI chooses\.$/m);
  });

  it('names the SEAT in a pod, where there are three of them', () => {
    const state = fourSeats({
      ai2Battlefield: [throne('src', { owner: 'ai2' })],
      ai2Library: [elf('z1', { owner: 'ai2' }), elf('z2', { owner: 'ai2' })]
    });
    const s = apply(state, [tokenCopySpec(state.ai2Battlefield[0], { controller: 'ai2', amount: 1 })], 'ai2');
    expect(s.pendingAsEntersChoice).toBeFalsy();
    expect(s.ai2Battlefield.find(c => c.isToken).chosenType).toBe('Elf');
    expect(log(s)).toMatch(/^\[As enters\] "Roaming Throne": Elf — AI2 chooses\.$/m);
  });

  it("a CAST Roaming Throne logs its automatic answer too — the same line, the same seat", () => {
    // The report's entries 406 and 1888 were casts, not tokens, and they were
    // silent for the same reason.
    const s = enterBattlefield(
      twoSeats({ aiLibrary: [elf('a1', { owner: 'ai' })] }),
      throne('cast', { owner: 'ai' }), 'ai', {});
    expect(log(s)).toMatch(/^\[As enters\] "Roaming Throne": Elf — AI chooses\.$/m);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe('a BATCH of choices through one slot (the 0.6.0 E8c shape)', () => {
  it('two token copies in ONE mint produce TWO choices and neither is lost', () => {
    const state = twoSeats({
      playerBattlefield: [throne('src')],
      playerLibrary: [elf('l1'), elf('l2')]
    });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 2 })], 'player');

    const tokens = s.playerBattlefield.filter(c => c.isToken);
    expect(tokens).toHaveLength(2);
    // The head keeps the shape the slot has always held; the remainder rides
    // on `rest`, which only exists when there IS a remainder.
    const first = s.pendingAsEntersChoice;
    expect(first.cardId).toBe(tokens[0].instanceId);
    expect(first.rest).toHaveLength(1);
    expect(first.rest[0].cardId).toBe(tokens[1].instanceId);
    expect(first.rest[0].rest).toBeUndefined();

    // Answering the head promotes the second — this is what the component does.
    const second = nextAsEntersChoice(first);
    expect(second.cardId).toBe(tokens[1].instanceId);
    expect(second.rest).toBeUndefined();
    expect(nextAsEntersChoice(second)).toBeNull();
  });

  it('TWO SEPARATE mints in one turn queue behind each other rather than overwriting', () => {
    // The reported game: two Esix copies of Roaming Throne, entries 1451 and
    // 1726. Two mints, two questions, one slot — the overwrite 0.6.0 E8c cost.
    const state = twoSeats({ playerBattlefield: [throne('src')], playerLibrary: [elf('l1')] });
    const spec = () => tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 1 });
    const once = apply(state, [spec()], 'player');
    const twice = apply(once, [spec()], 'player');

    expect(twice.pendingAsEntersChoice.cardId).toBe(once.pendingAsEntersChoice.cardId);
    expect(twice.pendingAsEntersChoice.rest).toHaveLength(1);
    const later = nextAsEntersChoice(twice.pendingAsEntersChoice);
    expect(later.cardId).not.toBe(once.pendingAsEntersChoice.cardId);
    expect(twice.playerBattlefield.filter(c => c.isToken)).toHaveLength(2);
  });

  it('ONE choice keeps the slot byte-identical — no `rest` field at all', () => {
    const s = apply(twoSeats({ playerLibrary: [elf('l1')] }),
      [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Roaming Throne',
        typeLine: 'Token Artifact Creature — Golem', power: 4, toughness: 4,
        rulesText: THRONE, custom: true, amount: 1 }], 'player');
    expect(Object.prototype.hasOwnProperty.call(s.pendingAsEntersChoice, 'rest')).toBe(false);
    expect(Object.keys(s.pendingAsEntersChoice).sort())
      .toEqual(['cardId', 'cardName', 'chosen', 'controller', 'kind', 'options']);
  });

  it('the mirror swaps the seat on EVERY entry of the queue, head and rest', () => {
    // A slot's seat-valued fields must be registered in mirror.js the day they
    // are born (§13.3 rule 3). `controller` already is — what is new is that it
    // now appears at DEPTH, inside `rest`, and the lens must reach it or a
    // transposed chair would answer for the wrong board.
    const state = twoSeats({
      playerBattlefield: [throne('src')], playerLibrary: [elf('l1'), elf('l2')]
    });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 2 })], 'player');
    const swapped = swapSeats(s, 'player', 'ai');
    expect(swapped.pendingAsEntersChoice.controller).toBe('ai');
    expect(swapped.pendingAsEntersChoice.rest[0].controller).toBe('ai');
    // …and back again: the swap is its own inverse.
    expect(swapSeats(swapped, 'player', 'ai').pendingAsEntersChoice).toEqual(s.pendingAsEntersChoice);
  });

  it('queueAsEntersChoices flattens and never drops, whatever it is handed', () => {
    const c = (id) => ({ cardId: id, cardName: id, kind: 'creatureType', chosen: 'Elf', controller: 'player', options: ['Elf'] });
    const one = queueAsEntersChoices(twoSeats(), [c('a')]);
    expect(one.pendingAsEntersChoice.rest).toBeUndefined();
    const three = queueAsEntersChoices(queueAsEntersChoices(one, [c('b')]), [c('c')]);
    const ids = [];
    for (let r = three.pendingAsEntersChoice; r; r = nextAsEntersChoice(r)) ids.push(r.cardId);
    expect(ids).toEqual(['a', 'b', 'c']);
    // Nothing to park is the same state object, not a rebuilt one.
    const base = twoSeats();
    expect(queueAsEntersChoices(base, [])).toBe(base);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe('the chosen type reaches its READERS, not just its field', () => {
  // A stamp nothing reads is this project's "tested but wired to nothing".
  const boardWithTokenThrone = (chosen) => {
    const state = twoSeats({ playerBattlefield: [throne('src')], playerLibrary: [elf('l1')] });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 1 })], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    // Answer the open choice the way the component does.
    return {
      state: {
        ...s,
        playerBattlefield: s.playerBattlefield.map(c =>
          c.instanceId === token.instanceId ? { ...c, chosenType: chosen } : c)
      },
      tokenId: token.instanceId
    };
  };

  it('DOUBLES a chosen-type creature\'s trigger (replacements.js extraTriggerTimes)', () => {
    const { state } = boardWithTokenThrone('Elf');
    const visionary = elf('vis');
    const board = { ...state, playerBattlefield: [...state.playerBattlefield, visionary] };
    // The SOURCE Throne is unstamped (it never entered in this fixture), so the
    // one extra trigger is the TOKEN's — exactly the doubling the reported game
    // never got.
    expect(extraTriggerTimes(board, visionary, 'player')).toBe(1);
    // And with no chosen type it doubles NOTHING, the over-claim direction B5 refuses.
    const unstamped = {
      ...board,
      playerBattlefield: board.playerBattlefield.map(c =>
        c.isToken ? { ...c, chosenType: undefined } : c)
    };
    expect(extraTriggerTimes(unstamped, visionary, 'player')).toBe(0);
  });

  it('ADDS the chosen type to the token\'s own line (effectiveTypeLine)', () => {
    const { state, tokenId } = boardWithTokenThrone('Elf');
    const token = state.playerBattlefield.find(c => c.instanceId === tokenId);
    expect(effectiveTypeLine(token)).toBe('Token Artifact Creature — Golem Elf');
  });

  it("DISCOUNTS a chosen-type spell through statics.js (a token copy of Herald's Horn)", () => {
    const horn = {
      instanceId: 'horn', name: "Herald's Horn", typeLine: 'Artifact',
      manaCost: '{3}', cmc: 3, rulesText: HORN, counters: {}, owner: 'player'
    };
    const state = twoSeats({ playerBattlefield: [horn], playerLibrary: [elf('l1')] });
    const s = apply(state, [tokenCopySpec(horn, { controller: 'player', amount: 1 })], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    expect(s.pendingAsEntersChoice.cardId).toBe(token.instanceId);
    const answered = {
      ...s,
      playerBattlefield: s.playerBattlefield.map(c =>
        c.instanceId === token.instanceId ? { ...c, chosenType: 'Elf' } : c)
    };
    const elfSpell = { name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', manaCost: '{G}' };
    const bear = { name: 'Grizzly Bears', typeLine: 'Creature — Bear', manaCost: '{1}{G}' };
    expect(costAdjustmentFor(elfSpell, answered, 'player')).toBe(-1);
    expect(costAdjustmentFor(bear, answered, 'player')).toBe(0);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Renamed in the third 0.9.2 fix pass: this describe used to be called "the
// Adaptive Automaton split", and Adaptive Automaton's three published rulings
// (all 2024-11-08, fetched and read) say nothing about copies, clones or
// tokens — the citation was invented. What these two tests assert is CR 707.2
// (the choice is not copiable: it sets no power and toughness) plus CR 614.12's
// own worked example (a token copy of Voice of All is asked for a colour as it
// is created). The ASSERTIONS are unchanged; only the name and its authority
// are. tokens.js carries the rule text in full.
describe('CR 707.2 / CR 614.12 — enters as a copy chooses, becomes a copy does not', () => {
  it('a permanent that ENTERS as a copy makes its OWN choice', () => {
    const clone = {
      instanceId: 'clone', name: 'Clone', typeLine: 'Creature — Shapeshifter',
      power: '0', toughness: '0', manaCost: '{2}{U}', cmc: 3, counters: {}, owner: 'player',
      rulesText: 'You may have Clone enter as a copy of any creature on the battlefield.'
    };
    // The AI arm resolves the copy inline, so the entry reaches the as-enters
    // block with the Throne's text — and, being the AI's, stamps and logs.
    const s = enterBattlefield(
      twoSeats({
        aiBattlefield: [throne('src', { owner: 'ai' })],
        // Two Elves outweigh the one Golem line the source Throne itself puts
        // on the board — `creatureTypeOptions` ranks by what the side HAS.
        aiLibrary: [elf('a1', { owner: 'ai' }), elf('a2', { owner: 'ai' })]
      }),
      { ...clone, instanceId: 'ai_clone', owner: 'ai' }, 'ai', {});
    const copy = s.aiBattlefield.find(c => c.instanceId === 'ai_clone');
    expect(copy.name).toBe('Roaming Throne');
    expect(copy.chosenType).toBe('Elf');
    expect(log(s)).toMatch(/^\[As enters\] "Roaming Throne": Elf — AI chooses\.$/m);
  });

  it('a permanent that BECOMES a copy gets NO chosen type and NO prompt', () => {
    // Thespian's Stage's shape: the copy happens on the battlefield, so there
    // is no entry, so there is no CR 614.12 choice at all.
    const stage = {
      instanceId: 'stage', name: "Thespian's Stage", typeLine: 'Land',
      rulesText: '{T}: Add {C}.\n{2}, {T}: Thespian\'s Stage becomes a copy of target land, except it has this ability.',
      counters: {}, owner: 'player'
    };
    const state = twoSeats({ playerBattlefield: [stage, throne('src')], playerLibrary: [elf('l1')] });
    const s = apply(state, [{ type: 'BECOME_COPY', cardId: 'stage', sourceId: 'src' }], 'player');
    const became = s.playerBattlefield.find(c => c.instanceId === 'stage');
    expect(became.name).toBe('Roaming Throne');
    expect(became.chosenType).toBeUndefined();
    expect(s.pendingAsEntersChoice).toBeFalsy();
    // And it doubles nothing, because it has no chosen type to match against.
    const visionary = elf('vis');
    expect(extraTriggerTimes({ ...s, playerBattlefield: [...s.playerBattlefield, visionary] }, visionary, 'player')).toBe(0);
  });

  it('a token copy does NOT inherit the source\'s answer — it chooses fresh', () => {
    // tokenCopySpec used to file this under "CR 707.2 says ARE copiable",
    // which is the wrong direction: the "as … enters" clause in CR 707.2 makes
    // a copiable effect only for abilities that set POWER AND TOUGHNESS
    // (CR 613.2a says the same), and "choose a creature type" sets neither.
    const source = throne('src', { chosenType: 'Dragon' });
    const spec = tokenCopySpec(source, { controller: 'player', amount: 1 });
    expect(spec.chosenType).toBeUndefined();
    const s = apply(twoSeats({ playerBattlefield: [source], playerLibrary: [elf('l1'), elf('l2')] }), [spec], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    // Its OWN choice, drawn from its controller's deck — not 'Dragon'.
    expect(token.chosenType).toBe('Elf');
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe('the four other stamps the token path never had', () => {
  it('a token copy of a PLANESWALKER enters with its starting loyalty', () => {
    // Without this the walker reached the battlefield with no loyalty counters
    // at all, which `hasKnownLoyalty` reads as "never had loyalty" — so the SBA
    // sweep left it alone: an immortal 0-loyalty walker, the exact failure
    // planeswalkers.js's own header warns about.
    const lili = {
      instanceId: 'lili', name: "Liliana, Death's Majesty",
      typeLine: 'Legendary Planeswalker — Liliana', manaCost: '{4}{B}{B}', cmc: 6,
      loyalty: '5', rulesText: LILIANA, counters: {}, owner: 'player'
    };
    const spec = tokenCopySpec(lili, { controller: 'player', amount: 1 });
    expect(spec.loyalty).toBe('5');
    const s = apply(twoSeats({ playerHand: [lili] }), [spec], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    expect(loyaltyOf(token)).toBe(5);
  });

  // CR 714.3a, not 714.2 as this title used to say: 714.2 defines the chapter
  // symbol as a keyword ability; 714.3a is the intrinsic "This Saga enters with
  // a lore counter on it". Title only — the assertions are untouched.
  it('a token copy of a SAGA enters with its first lore counter (CR 714.3a)', () => {
    const kiora = {
      instanceId: 'kiora', name: 'Kiora Bests the Sea God',
      typeLine: 'Enchantment — Saga', manaCost: '{5}{U}{U}', cmc: 7,
      rulesText: KIORA, counters: {}, owner: 'player'
    };
    const s = apply(twoSeats({ playerHand: [kiora] }),
      [tokenCopySpec(kiora, { controller: 'player', amount: 1 })], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    expect(loreOf(token)).toBe(1);
  });

  it('a token copy runs seedEnterCountersX — X off the board it enters onto', () => {
    const zegana = {
      instanceId: 'zeg', name: 'Prime Speaker Zegana',
      typeLine: 'Legendary Creature — Merfolk Wizard', manaCost: '{2}{G}{G}{U}{U}', cmc: 6,
      power: '1', toughness: '1', rulesText: ZEGANA, counters: {}, owner: 'player'
    };
    const big = { instanceId: 'big', name: 'Colossus', typeLine: 'Creature — Golem',
      power: '7', toughness: '7', rulesText: '', counters: {}, owner: 'player' };
    const s = apply(twoSeats({ playerBattlefield: [zegana, big] }),
      [tokenCopySpec(zegana, { controller: 'player', amount: 1 })], 'player');
    const token = s.playerBattlefield.find(c => c.isToken);
    expect(token.counters['+1/+1']).toBe(7);
  });

  it('a token entering with +1/+1 counters under Doubling Season enters DOUBLED', () => {
    // CR 614.1c meets the replacement layer: counters a permanent ENTERS with
    // are counters being PUT on it. The token path never asked the layer, so
    // Doubling Season saw nothing.
    // 0/0 printed, alive on the two counters modular gives it — and 4/4 once
    // Doubling Season has doubled them.
    const beast = {
      instanceId: 'beast', name: 'Scrapyard Recombiner', typeLine: 'Artifact Creature — Construct',
      power: '0', toughness: '0', rulesText: SCRAPYARD, counters: {}, owner: 'player'
    };
    const ds = { instanceId: 'ds', name: 'Doubling Season', typeLine: 'Enchantment',
      rulesText: DOUBLING_SEASON, counters: {}, owner: 'player' };
    const s = apply(twoSeats({ playerBattlefield: [ds, beast] }),
      [tokenCopySpec(beast, { controller: 'player', amount: 1 })], 'player');
    const tokens = s.playerBattlefield.filter(c => c.isToken);
    // Doubling Season's OTHER clause doubles the mint itself (0.5.0 B1) —
    // both tokens enter with the doubled counters.
    expect(tokens).toHaveLength(2);
    tokens.forEach(t => expect(t.counters['+1/+1']).toBe(4));
    expect(log(s)).toMatch(/\[Replacement\] "Doubling Season": 2 \+1\/\+1 counters becomes 4\./);
  });

  it("the seeds a token ALREADY had still land, unchanged (0.7.23 ZO stays true)", () => {
    const hermit = {
      instanceId: 'hermit', name: 'Deep Forest Hermit', typeLine: 'Creature — Squirrel Druid',
      power: '4', toughness: '4', counters: {}, owner: 'player',
      rulesText: 'Vanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)'
    };
    const s = apply(twoSeats({ playerBattlefield: [hermit] }),
      [tokenCopySpec(hermit, { controller: 'player', amount: 1 })], 'player');
    expect(s.playerBattlefield.find(c => c.isToken).counters.time).toBe(3);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe('the two-seat regressions — unchanged where it must be', () => {
  it('an ordinary token mint is deep-equal to what it was, ordinal and all', () => {
    const before = twoSeats();
    const s = apply(before, [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Beast',
      typeLine: 'Token Creature — Beast', power: 3, toughness: 3, custom: true, amount: 2 }], 'player');
    expect(s.playerBattlefield).toEqual([
      expect.objectContaining({ name: 'Beast', counters: 0, enteredAt: 1, isToken: true, summoningSickness: true }),
      expect.objectContaining({ name: 'Beast', counters: 0, enteredAt: 2, isToken: true, summoningSickness: true })
    ]);
    expect(s.entryOrdinal).toBe(2);
    expect(s.pendingAsEntersChoice).toBeFalsy();
    // No new log line for a token with nothing to choose.
    expect(log(s)).toBe('PLAYER creates 2 "Beast" token(s) on the Battlefield.');
  });

  it('the token ordinal keeps counting from the state, across two mints', () => {
    const one = apply(twoSeats(), [{ type: 'CREATE_TOKEN', controller: 'player', name: 'A', custom: true, amount: 2 }], 'player');
    const two = apply(one, [{ type: 'CREATE_TOKEN', controller: 'player', name: 'B', custom: true, amount: 1 }], 'player');
    expect(two.playerBattlefield.map(c => c.enteredAt)).toEqual([1, 2, 3]);
    expect(two.entryOrdinal).toBe(3);
  });

  it('a CAST as-enters permanent for the human is the request it has always been', () => {
    const cavern = {
      instanceId: 'cav', name: 'Cavern of Souls', typeLine: 'Land', counters: {}, owner: 'player',
      rulesText: 'As Cavern of Souls enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\'t be countered.'
    };
    const s = enterBattlefield(twoSeats({ playerLibrary: [elf('l1')] }), cavern, 'player', {});
    expect(s.pendingAsEntersChoice).toMatchObject({ cardId: 'cav', kind: 'creatureType', chosen: 'Elf' });
    expect(s.pendingAsEntersChoice.rest).toBeUndefined();
    // The human's own line is the component's; the engine says nothing here.
    expect(log(s)).not.toMatch(/\[As enters\]/);
  });

  it('an ordinary creature entering is untouched by the extraction', () => {
    const bear = { instanceId: 'b', name: 'Grizzly Bears', typeLine: 'Creature — Bear',
      power: '2', toughness: '2', rulesText: '', counters: {}, owner: 'player' };
    const s = enterBattlefield(twoSeats(), bear, 'player', {});
    expect(s.playerBattlefield).toEqual([expect.objectContaining({
      name: 'Grizzly Bears', tapped: false, summoningSickness: true, enteredAt: 1, wasCast: false
    })]);
    expect(s.logHistory).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────────────
describe('the same, at four seats', () => {
  it("a human seat's token copy still opens ONE queue with both choices", () => {
    const state = fourSeats({
      playerBattlefield: [throne('src')],
      playerLibrary: [elf('l1'), elf('l2')]
    });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 2 })], 'player');
    expect(s.pendingAsEntersChoice.controller).toBe('player');
    expect(s.pendingAsEntersChoice.rest).toHaveLength(1);
    expect(s.playerBattlefield.filter(c => c.isToken)).toHaveLength(2);
    expect(names(s.aiBattlefield)).toEqual([]);
  });

  it("a token copy of a Saga and of a planeswalker land on the THIRD seat's own board", () => {
    const kiora = { instanceId: 'k', name: 'Kiora Bests the Sea God', typeLine: 'Enchantment — Saga',
      rulesText: KIORA, counters: {}, owner: 'ai3' };
    const lili = { instanceId: 'l', name: "Liliana, Death's Majesty",
      typeLine: 'Legendary Planeswalker — Liliana', loyalty: '5', rulesText: LILIANA, counters: {}, owner: 'ai3' };
    // The sources sit in HAND: a token copy of a legendary walker beside its
    // original is a legend-rule death (CR 704.5j), which is a different pin.
    const s = apply(fourSeats({ ai3Hand: [kiora, lili] }), [
      tokenCopySpec(kiora, { controller: 'ai3', amount: 1 }),
      tokenCopySpec(lili, { controller: 'ai3', amount: 1 })
    ], 'ai3');
    const tokens = s.ai3Battlefield.filter(c => c.isToken);
    expect(tokens).toHaveLength(2);
    expect(loreOf(tokens[0])).toBe(1);
    expect(loyaltyOf(tokens[1])).toBe(5);
    expect(s.playerBattlefield).toEqual([]);
  });

  it('an eliminated seat still creates nothing, and asks nothing (CR 800.4a)', () => {
    const state = fourSeats({
      playerBattlefield: [throne('src')],
      seats: {
        player: { kind: 'human', personaId: null, eliminated: { reason: 'life' } },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana' },
        ai3: { kind: 'ai', personaId: 'chandra' }
      }
    });
    const s = apply(state, [tokenCopySpec(state.playerBattlefield[0], { controller: 'player', amount: 2 })], 'player');
    expect(s.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
    expect(s.pendingAsEntersChoice).toBeFalsy();
  });
});

// ─── FIRST FIX PASS, 0.9.2 — the drop line counts the whole queue ───────────
//
// Reported by the adversarial regression review of `2d51bcd` (P2): when the
// seat a QUEUED as-enters batch is addressed to leaves the game,
// `dropRequestsFor` correctly drops the head AND every `rest` entry together
// — they are one object — but the log named only the head, so N questions
// vanished and one was reported. Cosmetic, and pod-only: an elimination at
// two seats is game over, which returns before this code.

describe('a departing seat’s QUEUED as-enters batch is reported by its real size', () => {
  const podState = (queue) => queueAsEntersChoices({
    seats: { player: { kind: 'human' }, ai: { kind: 'ai' }, ai2: { kind: 'ai' }, ai3: { kind: 'ai' } },
    turnOrder: ['player', 'ai', 'ai2', 'ai3'],
    logHistory: [], stack: [],
    playerBattlefield: [], aiBattlefield: [], ai2Battlefield: [], ai3Battlefield: []
  }, queue);
  const choice = (n) => ({
    cardId: `q_${n}`, cardName: `Throne ${n}`, kind: 'creatureType',
    chosen: 'Elf', options: ['Elf', 'Goblin'], controller: 'player'
  });

  it('three queued questions drop together and the line says three', () => {
    const before = podState([choice(1), choice(2), choice(3)]);
    expect(before.pendingAsEntersChoice.rest).toHaveLength(2);
    const after = dropRequestsFor(before, 'player', {});
    expect(after.pendingAsEntersChoice).toBe(null);
    const line = after.logHistory.find(l => /has left the game/.test(l));
    expect(line).toBe('[Request] "Throne 1" and 2 more — PLAYER has left the game; 3 requests are dropped.');
  });

  it('a LONE question keeps the original wording byte for byte', () => {
    const after = dropRequestsFor(podState([choice(1)]), 'player', {});
    expect(after.pendingAsEntersChoice).toBe(null);
    expect(after.logHistory.find(l => /has left the game/.test(l)))
      .toBe('[Request] "Throne 1" — PLAYER has left the game; the request is dropped.');
  });

  it('a DIFFERENT seat leaving takes none of them and writes no line', () => {
    const before = podState([choice(1), choice(2), choice(3)]);
    const after = dropRequestsFor(before, 'ai2', {});
    expect(after.pendingAsEntersChoice).toEqual(before.pendingAsEntersChoice);
    expect(after.logHistory.filter(l => /asEnters|Throne/.test(l))).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// The entry DICE roll joined the shared chain in 2d51bcd, whose DEVIATION 1
// called a token's roll "an honest zero" that "seeds nothing and emits no
// event". Both halves were true and neither was the whole story: the chain
// still wrote TWO log lines the token path had never written. Two seats reach
// it — the corpus prints exactly one entry-roll card and an Esix-style copy of
// it is an ordinary two-player play — so it is fixed rather than carried. The
// same guard covers the CARD path (a cast with X = 0, silent since 0.9.2); that
// half is pinned where the X = 0 case has always lived, in dice-inline.
const HYDRA = 'As this creature enters, roll X d6. It enters with a number of +1/+1 counters on it equal to the total of those results.\nTrample\nWard {4} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {4}.)';

describe('a token copy rolls no entry dice, and says nothing about it', () => {
  const hydra = (over = {}) => ({
    instanceId: 'hydra', name: 'Neverwinter Hydra', typeLine: 'Creature — Hydra',
    manaCost: '{X}{G}{G}', cmc: 4, power: '0', toughness: '0',
    rulesText: HYDRA, counters: {}, owner: 'player', ...over
  });

  it('mints with no [Dice] line at all, and the 0/0 dies as it should', () => {
    const source = hydra();
    const spec = tokenCopySpec(source, { controller: 'ai', amount: 1 });
    // CR 707.2 copies "the value of X" only for an object on the STACK; a
    // permanent has no X, so the copy rolls zero dice — the roll the chain
    // makes is real, and its result is nothing. Printed 0/0 with no counters
    // to show for it, so the SBA sweep takes it, which is the right ending and
    // is what the two suppressed lines used to narrate on the way there.
    const s = apply(twoSeats({ aiBattlefield: [source] }), [spec], 'ai');
    expect(log(s)).not.toMatch(/\[Dice\]/);
    expect((s.aiBattlefield || []).some(c => c.isToken)).toBe(false);
    // The mint's own line still lands: silence is about the non-event, not
    // about the token.
    expect(log(s)).toMatch(/creates 1 "Neverwinter Hydra" token/);
  });
});
