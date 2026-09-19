// Wave-3 3E — "the opponent" is a SET, a CHOICE, or the DEFENDER (the
// four-seat series, §9.3, §0.4 R2/R10/R13/R14/R17/M14/M16/M18).
//
// Every rung of resolution.js that used to read "the opponent" as the one
// other seat now asks or decides PER SEAT: `opponentsOf` where the text says
// "each opponent" or "an opponent's" (a set); `chooseOpponent` for an AI
// controller and a `choosePlayer` request parked in `pendingPlayerChoice` for
// the human where the text says "target opponent / player" (a choice — the
// answer re-enters through `resumeRequest`, which stamps the seat on the
// stack item and resolves it again); the combat payload's `defender` where
// the text says "the defending / damaged player". Chaos Defiler and Demonic
// Junker are ONE chooser making N picks (never a request addressed to the
// picked seat); Zulaport drains every opponent and gains ONCE; Blood Artist,
// a registry effect that cannot ask, decides by policy and says so only in a
// pod; a Curse hops to a random OTHER live opponent; an "Enchant player"
// Aura asks the human among every seat (self included), "Enchant opponent"
// among the opponents; the applier's CHOOSE_PLAYER parks the human with the
// rest of its batch and answers an AI inline; Forbidden Orchard's Spirit goes
// where the payer chooses.
//
// N=2 IS BYTE-IDENTICAL. Every new string — a persona-labelled face, a
// `(policy)` suffix, a seat named in a pick label — is gated on more than one
// live opponent (§0.4 M14); the snapshot block at the end pins the two-seat
// labels and log lines on a SEATLESS two-key state (the coverage report's
// shape) and on a `DEFAULT_SEATS` state, and each four-seat block carries its
// two-seat regression.
//
// Every oracle string is real Scryfall text except the one "Enchant opponent"
// Aura, which no printed card in the cache says: it exercises the audience
// rule on the compiler's own vocabulary (auras.js reads `enchant opponent`).
// Fixtures are hand-built (§11.5). The two SHARED fixtures of this wave are
// imported here, as the plan says (§0.4 M17, M18; Appendix C): 3C's
// `aim-seats.fixture.js` — its expected lists ARE the `aimSeats` contract,
// the opponents in cyclic turn order after the controller, never a threat
// ranking — and 3D's `choose-player.fixture.js`, the `CHOOSE_PLAYER` carrier
// exactly as the compiler emits it. Both files are byte-for-byte copies of
// the owning step's, so the merge is clean and a divergence fails HERE.
//
// DEVIATIONS FROM THE PLAN'S TEXT, recorded on purpose (§12 step 3E):
//   · Burning-Rune Demon's "an opponent chooses" for a HUMAN controller does
//     not ask a `choosePlayer` for the deciding opponent: every opponent of
//     the human is an AI seat applying ONE policy (the lower mana value
//     reaches the hand), so the answer cannot depend on which seat is named;
//     the deciding seat is `chooseOpponent(librarySteal)`'s pick, stamped on
//     the `search` request as `decidingSeat` (registered in mirror.js) for
//     the completion line. An AI controller does choose, then that seat's arm
//     runs (a modal when the decider is the human).
//   · Sign in Blood / Bloodgift Demon for the human stay a `chooseOne` whose
//     rows are the live seats (self first, persona-labelled in a pod) rather
//     than a `choosePlayer` request: the two-seat request is byte-identical
//     and the table renders `choosePlayer` as the same `chooseOne` until 5A.
//   · A rung-carried `choosePlayer` leaves the item ON THE STACK while it is
//     open; the answer re-resolves it inline, and a re-resolution that asks
//     something further (Gonti's look, Oildeep's pick) leaves the STAMPED
//     item for the table's next resolution pass and says so in the log.
//   · The applier's parked CHOOSE_PLAYER carries the applier's own
//     `resumeKey` (`CHOOSE_PLAYER_KEY`); the compiler's key rides
//     `payload.innerResumeKey`, and `payload.rest` is applied by the applier's
//     resumer — never by the compiler's (which is handed `rest: []`).
//   · Burning-Rune Demon's deciding seat takes ITS OWN arm — a modal when it
//     is the human, the lower-mana-value policy inline when it is an AI seat
//     (§9.3: "then that seat's arm"; the wave-1 1E rule that a seat's KIND
//     picks its arm, never its id — PROJECT_STATE §2aj rule 1). The one
//     two-seat game this reaches is the 0.8.0 AI-vs-AI harness (the player
//     chair AI-played, `player_seat_ai`): the AI-controlled trigger's split
//     used to open the human's `chooseOne`, which the table's auto-answer
//     took at option 0 — the HIGHER mana value to the AI's hand; it now
//     decides inline — the LOWER, the adversarial choice the policy has
//     always made when the AI decides. A human decider is asked exactly as
//     before, so the human game is unchanged; `burning-rune-split.json` is
//     not in `drive-scenario.list`, so the deterministic log diff is
//     unchanged; driven by hand with the chair AI-played, its hand receives
//     Bloodgift Demon (5) where it received Archon of Cruelty (8). Pinned.
//   · Combustible Gearhulk's punisher likewise: the FACING seat's kind picks
//     its arm (`seatIsHuman(state, opponent)`, where 0.9.0 read
//     `opponent === 'player'`). The same one two-seat game is affected — the
//     AI-vs-AI harness with the player chair AI-played: the chooseOne used to
//     open for that chair and the auto-answer took option 0 (LET THE
//     CONTROLLER DRAW); it now decides by policy, which declines the draw
//     above 9 life. A human chair is asked exactly as before. Combustible
//     lives only in the `osgir` preset and the two-AI drive plays elves and
//     lands, so no driven log moves. Pinned below. (Recorded in wave 4: the
//     3E pass that certified this list complete had missed it.)
//     THE COMPLETE ARGUMENT, both halves, corrected in wave 4 — the earlier
//     record named only ONE of the two unlisted scenarios. Exactly TWO
//     scenarios contain either card, `scenarios/burning-rune-split.json` and
//     `scenarios/combustible-punisher.json`, and NEITHER is one of the seven
//     lines of `scripts/drive-scenario.list`, so no deterministic log can
//     move; and the two-AI drive's capture contains neither card name (its
//     decks are elves and lands), so that harness never reaches either fork.
//   · An answer to a `choosePlayer` that names a seat which LEFT while the
//     choice was open is not honoured and never falls to the policy for the
//     human: the choice is made again over the live candidates (re-parked
//     at two or more, the sole one taken, none refusing / applying the
//     batch's rest), and `dropRequestsFor` prunes the departed seat from
//     `among` the moment it leaves (§0.4 R14). ALL THREE arms obey it —
//     the rung's, the applier's and Forbidden Orchard's (the third was
//     fixed in wave 4; it policy-picked for the human). The reason line
//     reads LIVENESS: a departed seat "has left the game", a live seat that
//     was merely never a candidate "is no longer a legal choice"
//     (`staleAnswerReason`, seats.js).
//   · A resolver re-entered while the SAME item's `choosePlayer` is open (a
//     loop that does not park on the slot) decides and consumes nothing —
//     the parked state comes back unchanged; another item's open choice
//     still takes the policy (the Esix rule). Tabletop's `pendingDecisionOf`
//     and `isSafeToSave` read the slot (one token each, 3A's file).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// The ONE source of randomness a die roll uses (the dice-inline pattern);
// everything else in gameEngine stays real.
const { queue } = vi.hoisted(() => ({ queue: [] }));
vi.mock('../../services/gameEngine', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    rollDice: (count = 1) => {
      const n = Math.max(1, parseInt(count, 10) || 1);
      return Array.from({ length: n }, () => (queue.length > 0 ? queue.shift() : 1));
    }
  };
});
const loadRolls = (...values) => { queue.length = 0; queue.push(...values); };

import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { applyMutations, applyTapPlanSacrifices, CHOOSE_PLAYER_KEY } from '../mutations';
import { poolFor } from '../cardPick';
import { matchEffect } from '../effects';
import { resumeRequest, dropRequestsFor } from '../requests';
import { registerResumer, unregisterResumer, resumerFor } from '../resumers';
import { swapSeats, viewFor } from '../mirror';
import { fireTriggers } from '../../services/triggers';
import { aimSeats, aimOrder, aimFieldKeys } from '../polarity';
import { attachAuraOnResolve, enchantAudience, sweepOrphanedAuras } from '../auras';
import { stampPlayerProtection } from '../playerProtection';
import { emitEvent } from '../events';
import { eliminateSeat } from '../elimination';
import { compileAbilities } from '../abilities';
import { turnOrdinal } from '../phases';
import { DEFAULT_SEATS, parseZoneKey, staleAnswerReason } from '../seats';
// The two shared fixtures of the wave (3C's and 3D's, copied verbatim).
import { aimSeatsCases } from './aim-seats.fixture';
import { CHOOSE_PLAYER_MUTATION, choosePlayerState, choosePlayerRequestOf } from './choose-player.fixture';

// ───────────────────────────────────────────────────────────────── fixtures

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];
const pool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/** Four seats in turn order, the human at `player`, `ai2` active, personas seated. */
const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai2', turnNumber: 3
  };
  for (const seat of SEATS) {
    for (const zone of ZONES) s[`${seat}${zone}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = pool();
  }
  return { ...s, ...over };
};
const withEliminated = (s, seat) => ({
  ...s,
  seats: { ...s.seats, [seat]: { ...s.seats[seat], eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } }
});

/** The seatless two-key state every existing rung test builds (the coverage report's shape). */
const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerManaPool: pool(), aiManaPool: pool(),
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 3,
  ...over
});
/** The same two seats, seated — `DEFAULT_SEATS` and the default turn order. */
const seatedTwoState = (over = {}) => twoSeatState({ seats: DEFAULT_SEATS, turnOrder: ['player', 'ai'], ...over });

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `${over.owner || 'ai2'}_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'ai2',
  name, typeLine, rulesText, manaCost: over.manaCost || '', counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});
const creature = (seat, name, over = {}) => card(name, 'Creature — Bear', '',
  { owner: seat, instanceId: `${seat}_${name.replace(/\W/g, '')}`, power: '2', toughness: '2', ...over });
const filler = (seat, n, typeLine = 'Sorcery') => Array.from({ length: n }, (_, i) =>
  card(`${seat} filler ${i}`, typeLine, '', { owner: seat, instanceId: `${seat}_f${i}`, cmc: 1 + (i % 3) }));

const spellItem = (c, controller, over = {}) => ({
  instanceId: `${c.instanceId}_item`, card: c, controller, targetCardId: null, countered: false, ...over
});
const trigger = (original, controller, eventType, over = {}) => ({
  instanceId: `${original.instanceId}_item`,
  card: {
    name: `${original.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
    rulesText: original.rulesText, instanceId: `${original.instanceId}_t`, isTrigger: true, originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: { eventType, subjectName: original.name, subjectController: controller, subject: original, payload: null, ...over }
});
const stacked = (state, item) => ({ ...state, stack: [...state.stack, item] });
const resolve = (state, item) => resolveScriptedItem(stacked(state, item), item, {});
const log = (res) => (res.state || res).logHistory.join('\n');

// Real oracle text.
const BOLT = 'Lightning Bolt deals 3 damage to any target.';
const SIGN = 'Target player draws two cards and loses 2 life.';
const BLOODGIFT = 'Flying\nAt the beginning of your upkeep, target player draws a card and loses 1 life.';
const GONTI = "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.";
const OILDEEP = 'Lifelink, ward {1}\nWhen this creature enters, look at target player\'s hand. You may choose a card from it. If you do, that player discards that card, then draws a card.';
const COMBUSTIBLE = "First strike\nWhen this creature enters, target opponent may have you draw three cards. If the player doesn't, you mill three cards, then this creature deals damage to that player equal to the total mana value of those cards.";
const DEFILER = 'Trample\nBattle Cannon — When this creature enters or dies, for each opponent, choose a nonland permanent that player controls. Destroy one of them chosen at random.';
const JUNKER = 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen this Vehicle enters, for each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.\nCrew 2';
const BURNING_RUNE = 'Flying\nWhen this creature enters, you may search your library for exactly two cards not named Burning-Rune Demon that have different names. If you do, reveal those cards. An opponent chooses one of them. Put the chosen card into your hand and the other into your graveyard, then shuffle.';
const KOTIS = 'Indestructible\nWhenever Kotis deals combat damage to a player, exile the top X cards of their library, where X is the amount of damage dealt. You may cast any number of spells with mana value X or less from among them without paying their mana costs.';
const SPHERE = "When this creature enters, create four 1/1 colorless Myr artifact creature tokens.\nWhenever this creature attacks, you may tap X untapped Myr you control. If you do, this creature gets +X/+0 until end of turn and deals X damage to the player or planeswalker it's attacking.";
const MADDENING_HEX = 'Enchant player\nWhenever enchanted player casts a noncreature spell, roll a d6. This Aura deals damage to that player equal to the result. Then attach this Aura to another one of your opponents chosen at random.';
const CURSE_OF_OPULENCE = 'Enchant player\nWhenever enchanted player is attacked, create a Gold token. Each opponent attacking that player does the same.';
const BLOOD_ARTIST = 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.';
const ZULAPORT = 'Whenever Zulaport Cutthroat or another creature you control dies, each opponent loses 1 life and you gain 1 life.';
// Not a printed card: the audience rule on the compiler's own vocabulary.
const ENCHANT_OPPONENT = 'Enchant opponent\nEnchanted player can\'t cast creature spells.';

const bolt = (seat) => card('Lightning Bolt', 'Instant', BOLT, { owner: seat, instanceId: `${seat}_bolt`, manaCost: '{R}', cmc: 1 });
const sign = (seat) => card('Sign in Blood', 'Sorcery', SIGN, { owner: seat, instanceId: `${seat}_sign`, manaCost: '{B}{B}', cmc: 2 });
const gonti = (seat) => card('Gonti, Lord of Luxury', 'Legendary Creature — Aetherborn Rogue', GONTI, { owner: seat, instanceId: `${seat}_gonti`, cmc: 4, power: '2', toughness: '3' });
const oildeep = (seat) => card('Oildeep Gearhulk', 'Artifact Creature — Construct', OILDEEP, { owner: seat, instanceId: `${seat}_oildeep`, cmc: 5, power: '4', toughness: '5' });
const combustible = (seat) => card('Combustible Gearhulk', 'Artifact Creature — Construct', COMBUSTIBLE, { owner: seat, instanceId: `${seat}_combustible`, cmc: 6, power: '6', toughness: '6' });
const defiler = (seat) => card('Chaos Defiler', 'Artifact Creature — Demon Construct', DEFILER, { owner: seat, instanceId: `${seat}_defiler`, cmc: 6, power: '6', toughness: '6' });
const junker = (seat) => card('Demonic Junker', 'Artifact — Vehicle', JUNKER, { owner: seat, instanceId: `${seat}_junker`, cmc: 6 });
const demon = (seat) => card('Burning-Rune Demon', 'Creature — Demon Berserker', BURNING_RUNE, { owner: seat, instanceId: `${seat}_brd`, cmc: 6, power: '6', toughness: '6' });
const kotis = (seat) => card('Kotis, the Fangkeeper', 'Legendary Creature — Zombie Warrior', KOTIS, { owner: seat, instanceId: `${seat}_kotis`, cmc: 4, power: '4', toughness: '4' });
const bloodgift = (seat) => card('Bloodgift Demon', 'Creature — Demon', BLOODGIFT, { owner: seat, instanceId: `${seat}_bloodgift`, cmc: 5, power: '5', toughness: '4' });
const sphere = (seat, over = {}) => card('Myr Battlesphere', 'Artifact Creature — Myr Construct', SPHERE,
  { owner: seat, instanceId: `${seat}_sphere`, cmc: 7, power: '4', toughness: '7', attacking: true, tapped: true, ...over });
const myr = (seat, n) => card(`Myr Token ${n}`, 'Token Creature — Myr', '', { owner: seat, instanceId: `${seat}_myr${n}`, power: '1', toughness: '1', cmc: 0 });
const hex = (seat, attachedToPlayer) => card('Maddening Hex', 'Enchantment — Aura', MADDENING_HEX,
  { owner: seat, instanceId: `${seat}_hex`, cmc: 3, attachedToPlayer, attachedToName: attachedToPlayer ? attachedToPlayer.toUpperCase() : undefined });
const artist = (seat) => card('Blood Artist', 'Creature — Vampire', BLOOD_ARTIST, { owner: seat, instanceId: `${seat}_artist`, power: '0', toughness: '1' });
const zulaport = (seat) => card('Zulaport Cutthroat', 'Creature — Human Rogue Ally', ZULAPORT, { owner: seat, instanceId: `${seat}_zula`, power: '1', toughness: '1' });

beforeEach(() => { queue.length = 0; });
afterEach(() => { vi.restoreAllMocks(); });

// ═══════════════════════════════════════════════════ the any-target menu

describe('3E — "any target": every live opponent\'s face leads the menu', () => {
  it("the human's Bolt lists three faces first, labelled by persona short, then every creature, then itself", () => {
    const s = fourSeatState({ aiBattlefield: [creature('ai', 'Wall')], ai3Battlefield: [creature('ai3', 'Ox')] });
    const res = resolve(s, spellItem(bolt('player'), 'player'));
    expect(res.handled).toBe(true);
    const req = res.requests[0];
    expect(req.type).toBe('chooseOne');
    expect(req.labels).toEqual([
      'Deal 3 to Jace', 'Deal 3 to Liliana', 'Deal 3 to Chandra',
      'Deal 3 to "Wall"', 'Deal 3 to "Ox"', 'Deal 3 to yourself'
    ]);
    expect(req.optionMutations[1]).toMatchObject([{
      type: 'CHANGE_LIFE', target: 'ai2', amount: -3, isDamage: true,
      sourceCard: { name: 'Lightning Bolt', typeLine: 'Instant', instanceId: 'player_bolt', manaCost: '{R}' }, sourceSide: 'player'
    }]);
  });

  it('an eliminated seat has no face on the menu', () => {
    const s = withEliminated(fourSeatState(), 'ai2');
    const req = resolve(s, spellItem(bolt('player'), 'player')).requests[0];
    expect(req.labels).toEqual(['Deal 3 to Jace', 'Deal 3 to Chandra', 'Deal 3 to yourself']);
  });

  it("ai3's Bolt hits the face `chooseOpponent` names — the lowest life — on APPLIED state", () => {
    const s = fourSeatState({ playerLife: 30, aiLife: 22, ai2Life: 35 });
    const res = resolve(s, spellItem(bolt('ai3'), 'ai3'));
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.aiLife).toBe(19);
    expect(res.state.playerLife).toBe(30);
    expect(res.state.ai2Life).toBe(35);
    expect(log(res)).toMatch(/\[Stack Resolve\] "Lightning Bolt": AI3 deals 3 to the AI\./);
    expect(res.state.ai3Graveyard.map(c => c.name)).toEqual(['Lightning Bolt']);
  });

  it('a seat id restriction: `legalTargetsForSpec` with opponentOnly spans every live opponent\'s field', () => {
    const s = withEliminated(fourSeatState({
      aiBattlefield: [creature('ai', 'A')], ai2Battlefield: [creature('ai2', 'B')], ai3Battlefield: [creature('ai3', 'C')],
      playerBattlefield: [creature('player', 'Mine')]
    }), 'ai3');
    const spec = { legal: () => true, opponentOnly: true, ownSideOnly: false, zone: 'battlefield' };
    const names = legalTargetsForSpec(s, spec, bolt('player'), 'player').map(c => c.name);
    expect(names).toEqual(['A', 'B']);
  });

  it('two seats: the labels and the AI line are today\'s', () => {
    const s = twoSeatState({ aiBattlefield: [creature('ai', 'Bear a')] });
    const req = resolve(s, spellItem(bolt('player'), 'player')).requests[0];
    expect(req.labels).toEqual(['Deal 3 to the AI', 'Deal 3 to "Bear a"', 'Deal 3 to yourself']);
    const res = resolve(twoSeatState(), spellItem(bolt('ai'), 'ai'));
    expect(res.state.playerLife).toBe(37);
    expect(log(res)).toMatch(/AI deals 3 to the player\./);
  });
});

// ═══════════════════════════════════════════════ target player: ONE chooser

describe('3E — Sign in Blood / Bloodgift Demon: one chooser, one answer, every live seat', () => {
  it("the human's Sign in Blood asks among four including itself, in seat order after itself", () => {
    const req = resolve(fourSeatState(), spellItem(sign('player'), 'player')).requests[0];
    expect(req.labels).toEqual([
      'You draw 2 and lose 2 life', 'Jace draws 2 and loses 2 life',
      'Liliana draws 2 and loses 2 life', 'Chandra draws 2 and loses 2 life'
    ]);
    expect(req.optionMutations[3]).toEqual([
      { type: 'DRAW_CARDS', controller: 'ai3', amount: 2 },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }
    ]);
  });

  it("ai2's Sign in Blood targets itself by policy: two cards drawn, two life lost, on applied state", () => {
    const s = fourSeatState({ ai2Library: filler('ai2', 4) });
    const res = resolve(s, spellItem(sign('ai2'), 'ai2'));
    expect(res.requests).toBeUndefined();
    expect(res.state.ai2Hand).toHaveLength(2);
    expect(res.state.ai2Life).toBe(38);
    expect(log(res)).toMatch(/AI2 targets itself\./);
  });

  it("Bloodgift Demon: a protected ai2 drains the opponent the `drain` policy names (lowest life)", () => {
    const s = fourSeatState({
      playerProtection: { ai2: { everything: true } },
      playerLife: 31, aiLife: 12, ai3Life: 20, aiLibrary: filler('ai', 2)
    });
    const res = resolve(s, trigger(bloodgift('ai2'), 'ai2', 'upkeep'));
    expect(res.requests).toBeUndefined();
    expect(res.state.aiLife).toBe(11);
    expect(res.state.aiHand).toHaveLength(1);
    expect(log(res)).toMatch(/AI2 has protection from everything and targets the AI\./);
  });

  it('Bloodgift Demon for the human lists every live seat and drops an eliminated one', () => {
    const req = resolve(withEliminated(fourSeatState(), 'ai'), trigger(bloodgift('player'), 'player', 'upkeep')).requests[0];
    expect(req.labels).toEqual(['You draw 1 and lose 1 life', 'Liliana draws 1 and loses 1 life', 'Chandra draws 1 and loses 1 life']);
  });

  it('two seats: today\'s two labels, today\'s self-target line', () => {
    const req = resolve(twoSeatState(), spellItem(sign('player'), 'player')).requests[0];
    expect(req.labels).toEqual(['You draw 2 and lose 2 life', 'The AI draws 2 and loses 2 life']);
    const req2 = resolve(twoSeatState(), trigger(bloodgift('player'), 'player', 'upkeep')).requests[0];
    expect(req2.labels).toEqual(['You draw 1 and lose 1 life', 'The AI draws 1 and loses 1 life']);
    const res = resolve(twoSeatState({ aiLibrary: filler('ai', 2) }), trigger(bloodgift('ai'), 'ai', 'upkeep'));
    expect(log(res)).toMatch(/AI targets itself\./);
    expect(res.state.aiLife).toBe(39);
  });
});

// ═══════════════════════════════ target opponent: the parked choosePlayer

describe('3E — Gonti: the human is asked among the live opponents; an AI seat decides by policy', () => {
  const libs = () => ({ playerLibrary: filler('player', 5), aiLibrary: filler('ai', 3), ai2Library: filler('ai2', 6), ai3Library: filler('ai3', 9) });

  it('the human: a choosePlayer parks in pendingPlayerChoice with the item still on the stack', () => {
    const item = trigger(gonti('player'), 'player', 'etb');
    const res = resolve(fourSeatState(libs()), item);
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    const parked = res.state.pendingPlayerChoice;
    expect(parked).toMatchObject({
      type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'librarySteal',
      among: ['ai', 'ai2', 'ai3'], sourceCardName: 'Gonti, Lord of Luxury',
      resumeKey: 'rungChosenSeat', audience: 'player', remainingSeats: [], answers: [], mode: 'simultaneous'
    });
    expect(parked.payload).toEqual({ itemId: item.instanceId, stamp: 'chosenSeat' });
    expect(res.state.stack.map(s => s.instanceId)).toEqual([item.instanceId]);
    expect(log(res)).toMatch(/"Gonti, Lord of Luxury": PLAYER chooses a player\./);
    // Serialisable: the request survives JSON.
    expect(JSON.parse(JSON.stringify(parked))).toEqual(parked);
  });

  it("answered 'ai3' through resumeRequest, the re-entry reads ai3's library", () => {
    const item = trigger(gonti('player'), 'player', 'etb');
    const parkedRes = resolve(fourSeatState(libs()), item);
    const resumed = resumeRequest(parkedRes.state, parkedRes.state.pendingPlayerChoice, 'ai3', {});
    expect(resumed.request).toBeNull();
    expect(resumed.state.pendingPlayerChoice).toBeNull();
    // The re-resolution asks the human to LOOK — a request the table takes
    // through its ordinary intake — so the stamped item stays on the stack.
    const top = resumed.state.stack[resumed.state.stack.length - 1];
    expect(top.chosenSeat).toBe('ai3');
    const again = resolveScriptedItem(resumed.state, top, {});
    expect(again.requests[0]).toMatchObject({ type: 'lookPick', who: 'player', libraryOwner: 'ai3', amount: 4 });
  });

  it('an eliminated seat is excluded from `among`', () => {
    const res = resolve(withEliminated(fourSeatState(libs()), 'ai2'), trigger(gonti('player'), 'player', 'etb'));
    expect(res.state.pendingPlayerChoice.among).toEqual(['ai', 'ai3']);
  });

  it('a rung whose chosenSeat has since left the game refuses with the log line and pops the item', () => {
    const item = trigger(gonti('player'), 'player', 'etb', {});
    const stampedItem = { ...item, chosenSeat: 'ai3' };
    const res = resolve(withEliminated(fourSeatState(libs()), 'ai3'), stampedItem);
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.stack).toEqual([]);
    expect(log(res)).toMatch(/"Gonti, Lord of Luxury": AI3 has left the game — nothing to look at\./);
    expect(res.state.ai3Library).toHaveLength(9);
  });

  it('ai2 picks by policy — the largest library (`librarySteal`) — and applies the look on that seat', () => {
    const res = resolve(fourSeatState(libs()), trigger(gonti('ai2'), 'ai2', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    // Four looked at: one exiled, three on the bottom.
    expect(res.state.ai3Library).toHaveLength(8);
    expect(res.state.aiLibrary).toHaveLength(3);
    expect(res.state.playerLibrary).toHaveLength(5);
  });

  it('two seats: no request for the human beyond today\'s lookPick, and the AI reads the one library', () => {
    const res = resolve(twoSeatState({ aiLibrary: filler('ai', 5) }), trigger(gonti('player'), 'player', 'etb'));
    expect(res.state).toBeUndefined();
    expect(res.requests[0]).toMatchObject({ type: 'lookPick', libraryOwner: 'ai' });
    const ai = resolve(twoSeatState({ playerLibrary: filler('player', 5) }), trigger(gonti('ai'), 'ai', 'etb'));
    expect(ai.state.playerLibrary).toHaveLength(4);
  });
});

describe('3E — Oildeep and Combustible Gearhulk: the facing seat is chosen, then acts', () => {
  it("Oildeep for the human parks the choice; re-entered with 'ai2' it asks for a card from ai2's hand", () => {
    const s = fourSeatState({ aiHand: filler('ai', 1), ai2Hand: filler('ai2', 3), ai3Hand: filler('ai3', 2) });
    const item = trigger(oildeep('player'), 'player', 'etb');
    const res = resolve(s, item);
    expect(res.state.pendingPlayerChoice).toMatchObject({ purpose: 'handPeek', among: ['ai', 'ai2', 'ai3'] });
    const resumed = resumeRequest(res.state, res.state.pendingPlayerChoice, 'ai2', {});
    const top = resumed.state.stack[0];
    const again = resolveScriptedItem(resumed.state, top, {});
    expect(again.requests[0]).toMatchObject({ type: 'cardPick', zone: 'ai2Hand', count: 1, min: 0, action: 'discardThenDraw', draw: 1 });
    expect(again.requests[0].label).toMatch(/AI2's hand/);
  });

  it('Oildeep for ai3 peeks at the fullest hand (`handPeek`) and its owner discards then draws', () => {
    const s = fourSeatState({
      aiHand: filler('ai', 1), ai2Hand: filler('ai2', 3), playerHand: filler('player', 2), ai2Library: filler('ai2', 2)
    });
    const res = resolve(s, trigger(oildeep('ai3'), 'ai3', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(res.state.ai2Graveyard).toHaveLength(1);
    expect(res.state.ai2Hand).toHaveLength(3);   // three minus one discarded plus one drawn
    expect(res.state.aiHand).toHaveLength(1);
    expect(log(res)).toMatch(/AI3 looks at AI2's hand and chooses ".*" — discarded; AI2 draws a card\./);
  });

  it("Combustible for ai2 faces the lowest-life opponent; an AI facing seat decides inline, a human one is asked", () => {
    const s = fourSeatState({ playerLife: 30, aiLife: 8, ai3Life: 25, ai2Library: filler('ai2', 4) });
    const res = resolve(s, trigger(combustible('ai2'), 'ai2', 'etb'));
    // `ai` at 8 life faces it and, at ≤ 9, allows the draw.
    expect(res.requests).toBeUndefined();
    expect(res.state.ai2Hand).toHaveLength(3);
    expect(log(res)).toMatch(/AI allows the draw/);
    const human = resolve(fourSeatState({ playerLife: 5, aiLife: 30, ai3Life: 30, ai2Library: filler('ai2', 4) }), trigger(combustible('ai2'), 'ai2', 'etb'));
    expect(human.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player' });
    expect(human.requests[0].labels).toEqual([
      'Let AI2 draw 3 cards',
      'AI2 mills 3; you lose life equal to their total mana value'
    ]);
  });

  // The recorded two-seat deviation, pinned (wave 4). The facing seat's KIND
  // picks its arm; only the AI-vs-AI harness's AI-played `player` chair moves.
  it("Combustible's facing seat decides by KIND: an AI-played `player` chair takes the policy where the human is asked", () => {
    const aiChairs = twoSeatState({
      seats: { player: { kind: 'ai', personaId: 'jace' }, ai: { kind: 'ai', personaId: 'liliana' } },
      turnOrder: ['player', 'ai'], aiLibrary: filler('ai', 3)
    });
    const res = resolve(aiChairs, trigger(combustible('ai'), 'ai', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(log(res)).toMatch(/\[Trigger\] "Combustible Gearhulk": PLAYER declines the draw — you mill 3 and lose life equal to their total mana value\./);
    expect(res.state.aiGraveyard).toHaveLength(3);
    expect(res.state.playerLife).toBe(34);   // the three fillers' mana values: 1 + 2 + 3
    // The REGRESSION: the same two seats with a human chair are asked exactly
    // as they were at 0.9.0 — the request, its labels and its option batches.
    const human = resolve(seatedTwoState({ aiLibrary: filler('ai', 3) }), trigger(combustible('ai'), 'ai', 'etb'));
    expect(human.state).toBeUndefined();
    expect(human.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', min: 1, max: 1, sourceCardName: 'Combustible Gearhulk' });
    expect(human.requests[0].labels).toEqual(['Let the AI draw 3 cards', 'The AI mills 3; you lose life equal to their total mana value']);
    expect(human.requests[0].optionMutations).toEqual([
      [{ type: 'DRAW_CARDS', controller: 'ai', amount: 3 }],
      [{ type: 'MILL', controller: 'ai', amount: 3 }, { type: 'CHANGE_LIFE', target: 'player', amount: -6 }]
    ]);
  });

  it('a pod `player` chair an AI plays faces it inline; a human one is still asked', () => {
    const podSeats = {
      player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' }, ai3: { kind: 'ai', personaId: 'chandra' }
    };
    const lives = { playerLife: 5, aiLife: 30, ai3Life: 30, ai2Library: filler('ai2', 3) };
    const played = resolve(fourSeatState({ seats: podSeats, ...lives }), trigger(combustible('ai2'), 'ai2', 'etb'));
    expect(played.requests).toBeUndefined();
    expect(log(played)).toMatch(/PLAYER allows the draw/);
    expect(played.state.ai2Hand).toHaveLength(3);
    expect(played.state.playerLife).toBe(5);
    const seated = resolve(fourSeatState(lives), trigger(combustible('ai2'), 'ai2', 'etb'));
    expect(seated.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player' });
  });

  it('two seats: Oildeep\'s request and Combustible\'s labels are today\'s', () => {
    const req = resolve(twoSeatState({ aiHand: filler('ai', 2) }), trigger(oildeep('player'), 'player', 'etb')).requests[0];
    expect(req).toEqual({ type: 'cardPick', zone: 'aiHand', count: 1, min: 0, action: 'discardThenDraw', draw: 1, sourceCardName: 'Oildeep Gearhulk' });
    const pun = resolve(twoSeatState({ aiLibrary: filler('ai', 4) }), trigger(combustible('ai'), 'ai', 'etb')).requests[0];
    expect(pun.labels).toEqual(['Let the AI draw 3 cards', 'The AI mills 3; you lose life equal to their total mana value']);
  });
});

// ═══════════════════════════════════════ single chooser, N picks (R2)

describe('3E — Chaos Defiler: one chooser, one pick per opponent in APNAP order, ONE destroy', () => {
  const boards = () => ({
    aiBattlefield: [card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'ai_sol', cmc: 1 })],
    ai2Battlefield: [card('Serra Angel', 'Creature — Angel', 'Flying, vigilance', { owner: 'ai2', instanceId: 'ai2_serra', cmc: 5, power: '4', toughness: '4' })],
    ai3Battlefield: [
      card('Mountain', 'Basic Land — Mountain', '', { owner: 'ai3', instanceId: 'ai3_mtn', cmc: 0 }),
      card('Mind Stone', 'Artifact', '', { owner: 'ai3', instanceId: 'ai3_mind', cmc: 2 })
    ]
  });

  it('the human chains three picks — ai2, ai3, ai (APNAP from the active seat) — and exactly one is destroyed', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const item = trigger(defiler('player'), 'player', 'etb');
    const first = resolve(fourSeatState(boards()), item);
    expect(first.handled).toBe(true);
    expect(first.requests).toBeUndefined();
    expect(first.state.stack).toEqual([]);
    const pick1 = first.state.pendingCardPick;
    expect(pick1).toMatchObject({
      type: 'cardPick', zone: 'ai2Battlefield', candidateIds: ['ai2_serra'], count: 1, min: 1,
      resumeKey: 'chaosDefiler', audience: 'player', controller: 'player', sourceCardName: 'Chaos Defiler'
    });
    expect(pick1.who).toBeUndefined();
    expect(pick1.payload).toEqual({ among: ['ai3', 'ai'], chosen: [], filter: 'nonland permanent' });
    expect(JSON.parse(JSON.stringify(pick1))).toEqual(pick1);
    expect(log(first)).toMatch(/"Chaos Defiler" resolves — choose a nonland permanent AI2 controls/);

    const second = resumeRequest(first.state, pick1, 'ai2_serra', {});
    expect(second.request).toBeNull();
    const pick2 = second.state.pendingCardPick;
    expect(pick2).toMatchObject({ zone: 'ai3Battlefield', candidateIds: ['ai3_mind'], resumeKey: 'chaosDefiler', audience: 'player' });
    expect(pick2.payload).toEqual({ among: ['ai'], chosen: ['ai2_serra'], filter: 'nonland permanent' });

    const third = resumeRequest(second.state, pick2, 'ai3_mind', {});
    const pick3 = third.state.pendingCardPick;
    expect(pick3).toMatchObject({ zone: 'aiBattlefield', candidateIds: ['ai_sol'] });
    expect(pick3.payload.chosen).toEqual(['ai2_serra', 'ai3_mind']);

    const done = resumeRequest(third.state, pick3, 'ai_sol', {});
    expect(done.state.pendingCardPick).toBeNull();
    const destroyed = ['ai', 'ai2', 'ai3'].filter(seat => done.state[`${seat}Graveyard`].length === 1);
    expect(destroyed).toEqual(['ai2']);   // Math.random → 0 → the first choice
    expect(done.state.ai2Battlefield).toEqual([]);
    expect(done.state.ai3Battlefield.map(c => c.name)).toEqual(['Mountain', 'Mind Stone']);
    expect(done.state.aiBattlefield.map(c => c.name)).toEqual(['Sol Ring']);
    expect(log(done)).toMatch(/PLAYER chose "Serra Angel" \(AI2\), "Mind Stone" \(AI3\), "Sol Ring" \(AI\) — "Serra Angel" is destroyed at random\./);
  });

  it('a seat that leaves mid-chain is skipped; a chosen card that left the battlefield is not destroyed', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const item = trigger(defiler('player'), 'player', 'etb');
    const first = resolve(fourSeatState(boards()), item);
    const second = resumeRequest(first.state, first.state.pendingCardPick, 'ai2_serra', {});
    // ai3 leaves the game between picks: its field is gone, so is its pick.
    const gone = withEliminated({ ...second.state, ai3Battlefield: [] }, 'ai3');
    const third = resumeRequest(gone, gone.pendingCardPick, 'ai3_mind', {});
    expect(third.state.pendingCardPick).toMatchObject({ zone: 'aiBattlefield' });
    const done = resumeRequest(third.state, third.state.pendingCardPick, 'ai_sol', {});
    expect(done.state.aiGraveyard.map(c => c.name)).toEqual(['Sol Ring']);
    expect(done.state.ai2Battlefield.map(c => c.name)).toEqual(['Serra Angel']);
  });

  it('ai picks the highest mana value on EACH opponent\'s field and destroys exactly one at random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const s = fourSeatState({ ...boards(), playerBattlefield: [card('Sword', 'Artifact — Equipment', '', { owner: 'player', instanceId: 'player_sword', cmc: 3 })] });
    const res = resolve(s, trigger(defiler('ai'), 'ai', 'dies'));
    expect(res.requests).toBeUndefined();
    const gone = ['player', 'ai2', 'ai3'].filter(seat => res.state[`${seat}Graveyard`].length === 1);
    expect(gone).toHaveLength(1);
    expect(log(res)).toMatch(/AI chooses "Serra Angel" \(AI2\), "Mind Stone" \(AI3\), "Sword" \(PLAYER\) — ".*" is destroyed at random\./);
  });

  it('two seats: today\'s single request and today\'s line', () => {
    const s = twoSeatState({ aiBattlefield: [card('Serra Angel', 'Creature — Angel', '', { owner: 'ai', instanceId: 'ai_serra', cmc: 5 })] });
    const req = resolve(s, trigger(defiler('player'), 'player', 'etb')).requests[0];
    expect(req).toEqual({
      type: 'cardPick', zone: 'aiBattlefield', candidateIds: ['ai_serra'], count: 1, min: 1, action: 'destroy',
      label: 'choose a nonland permanent the AI controls — it is destroyed', sourceCardName: 'Chaos Defiler'
    });
    const ai = resolve(twoSeatState({ playerBattlefield: [card('Sword', 'Artifact', '', { owner: 'player', instanceId: 'player_sword', cmc: 3 })] }),
      trigger(defiler('ai'), 'ai', 'etb'));
    expect(log(ai)).toMatch(/AI chooses your "Sword" — destroyed\./);
    expect(ai.state.playerGraveyard.map(c => c.name)).toEqual(['Sword']);
  });
});

describe('3E — Demonic Junker: one "up to one" pick per live seat, every pick the controller\'s', () => {
  const boards = () => ({
    playerBattlefield: [creature('player', 'Elf')],
    aiBattlefield: [creature('ai', 'Angel', { power: '4', toughness: '4' })],
    ai2Battlefield: [creature('ai2', 'Ogre', { power: '3', toughness: '3' })],
    ai3Battlefield: [creature('ai3', 'Imp')]
  });

  it('the human: own side first (with the rider), then ai2, ai3, ai — never a request addressed to another seat', () => {
    const res = resolve(fourSeatState(boards()), trigger(junker('player'), 'player', 'etb'));
    const chain = [];
    for (let r = res.requests[0]; r; r = r.then) chain.push(r);
    expect(chain.map(r => r.zone)).toEqual(['playerBattlefield', 'ai2Battlefield', 'ai3Battlefield', 'aiBattlefield']);
    chain.forEach(r => {
      expect(r.type).toBe('cardPick');
      expect(r.min).toBe(0);
      expect(r.action).toBe('destroy');
      expect(r.who ?? 'player').toBe('player');
      expect(r.audience).toBeUndefined();
    });
    expect(chain[0].rider).toEqual({ counters: 2, sourceId: 'player_junker' });
    expect(chain[1].label).toBe('destroy up to one creature AI2 controls');
  });

  it('ai3 destroys the biggest creature on EACH opponent\'s field and declines its own', () => {
    const res = resolve(fourSeatState(boards()), trigger(junker('ai3'), 'ai3', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Elf']);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Angel']);
    expect(res.state.ai2Graveyard.map(c => c.name)).toEqual(['Ogre']);
    expect(res.state.ai3Battlefield.map(c => c.name)).toEqual(['Imp']);
    // APNAP from the active seat (ai2): ai2, then player, then ai.
    expect(log(res)).toMatch(/AI3 destroys AI2's "Ogre" and destroys PLAYER's "Elf" and destroys AI's "Angel" and declines to destroy its own\./);
  });

  it('two seats: today\'s two-pick chain and today\'s labels', () => {
    const s = twoSeatState({ playerBattlefield: [creature('player', 'Elf')], aiBattlefield: [creature('ai', 'Angel')] });
    const req = resolve(s, trigger(junker('player'), 'player', 'etb')).requests[0];
    expect(req).toMatchObject({ zone: 'playerBattlefield', rider: { counters: 2, sourceId: 'player_junker' } });
    expect(req.then).toMatchObject({ zone: 'aiBattlefield', label: 'destroy up to one creature the AI controls' });
    expect(req.then.then).toBeUndefined();
    const ai = resolve(s, trigger(junker('ai'), 'ai', 'etb'));
    expect(log(ai)).toMatch(/AI destroys your "Elf" and declines to destroy its own\./);
  });
});

// ═══════════════════════════════════════════════ the defender off the payload

describe('3E — Kotis and Myr Battlesphere read the defender', () => {
  it("Kotis reads payload.defender: 'ai2' and exiles from ai2's library", () => {
    const s = fourSeatState({ aiLibrary: filler('ai', 4), ai2Library: filler('ai2', 4), ai3Library: filler('ai3', 4) });
    const res = resolve(s, trigger(kotis('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3, defender: 'ai2' } }));
    expect(res.requests).toBeUndefined();
    expect(res.state.ai2Library).toHaveLength(1);
    expect(res.state.ai3Library).toHaveLength(4);
    expect(res.state.ai2Exile).toHaveLength(3);
  });

  it('a defender that has left the game refuses with the log line', () => {
    const s = withEliminated(fourSeatState({ ai2Library: filler('ai2', 4) }), 'ai2');
    const res = resolve(s, trigger(kotis('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3, defender: 'ai2' } }));
    expect(log(res)).toMatch(/"Kotis, the Fangkeeper": AI2 has left the game — nothing is exiled\./);
    expect(res.state.ai2Library).toHaveLength(4);
  });

  it('no payload, several opponents, nobody attacked: refused — there is no defending player', () => {
    const res = resolve(fourSeatState({ ai2Library: filler('ai2', 4) }), trigger(kotis('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3 } }));
    expect(log(res)).toMatch(/there is no defending player — nothing is exiled\./);
  });

  it('a Battlesphere trigger with two attacked seats and no stamp asks the human controller among them', () => {
    const s = fourSeatState({
      currentPhase: 'combat', activePlayer: 'player',
      playerBattlefield: [
        sphere('player'), myr('player', 1), myr('player', 2),
        creature('player', 'Knight', { attacking: true, attackingPlayer: 'ai2' }),
        creature('player', 'Rogue', { attacking: true, attackingPlayer: 'ai3' })
      ]
    });
    const item = trigger(sphere('player'), 'player', 'attack');
    const res = resolve(s, item);
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toMatchObject({ purpose: 'defender', among: ['ai2', 'ai3'], payload: { itemId: item.instanceId, stamp: 'chosenSeat' } });
    // Answered, the tap pick carries the defender on its rider.
    const resumed = resumeRequest(res.state, res.state.pendingPlayerChoice, 'ai3', {});
    const again = resolveScriptedItem(resumed.state, resumed.state.stack[0], {});
    expect(again.requests[0]).toMatchObject({ type: 'cardPick', action: 'tapForPump' });
    expect(again.requests[0].rider.defender).toBe('ai3');
  });

  it("an AI Battlesphere stamped attackingPlayer: 'ai3' taps everything and damages ai3", () => {
    const s = fourSeatState({
      currentPhase: 'combat', activePlayer: 'ai',
      aiBattlefield: [sphere('ai', { attackingPlayer: 'ai3' }), myr('ai', 1), myr('ai', 2), myr('ai', 3)]
    });
    const res = resolve(s, trigger(sphere('ai'), 'ai', 'attack'));
    expect(res.requests).toBeUndefined();
    expect(res.state.ai3Life).toBe(37);
    expect(res.state.playerLife).toBe(40);
    expect(res.state.ai2Life).toBe(40);
  });

  it('two seats: no stamp needed — the sole opponent, today\'s line', () => {
    const s = twoSeatState({ currentPhase: 'combat', aiBattlefield: [sphere('ai'), myr('ai', 1), myr('ai', 2), myr('ai', 3)] });
    const res = resolve(s, trigger(sphere('ai'), 'ai', 'attack'));
    expect(res.state.playerLife).toBe(37);
    expect(log(res)).toMatch(/AI taps 3 Myr — \+3\/\+0 and 3 damage to the defender\./);
    const k = resolve(twoSeatState({ playerLibrary: filler('player', 4) }), trigger(kotis('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 2 } }));
    expect(k.state.playerLibrary).toHaveLength(2);
  });
});

// ═══════════════════════════════════════════════════ the Curse that hops

describe('3E — a Curse hops to a random OTHER live opponent', () => {
  const sorcery = (seat) => card('Ponder', 'Sorcery', 'Look at the top three cards of your library.', { owner: seat, instanceId: `${seat}_ponder`, cmc: 1 });

  it('in a pod the Aura moves to a live opponent other than the enchanted one (chosen at random)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const s = fourSeatState({ ai2Battlefield: [hex('ai2', 'player')] });
    const fired = emitEvent(s, { type: 'cast', controller: 'player', subject: sorcery('player') }, {});
    const item = fired.state.stack.at(-1);
    loadRolls(4);
    const res = resolveScriptedItem(fired.state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(36);
    const aura = res.state.ai2Battlefield.find(c => c.name === 'Maddening Hex');
    // ai2's other opponents after `player`, cyclic from ai2: ai3, ai — Math.random → 0 → ai3.
    expect(aura.attachedToPlayer).toBe('ai3');
    expect(aura.attachedToName).toBe('AI3');
    expect(log(res)).toMatch(/"Maddening Hex" moves to AI3, chosen at random\./);
  });

  it('with the only other opponent eliminated it stays, with the two-seat line', () => {
    const s = withEliminated(withEliminated(fourSeatState({ ai2Battlefield: [hex('ai2', 'player')] }), 'ai'), 'ai3');
    const fired = emitEvent(s, { type: 'cast', controller: 'player', subject: sorcery('player') }, {});
    loadRolls(2);
    const res = resolveScriptedItem(fired.state, fired.state.stack.at(-1), {});
    expect(res.state.ai2Battlefield.find(c => c.name === 'Maddening Hex').attachedToPlayer).toBe('player');
    expect(log(res)).toMatch(/no other opponent — the Aura stays attached/);
  });

  it('two seats: the Aura stays and says so', () => {
    const s = twoSeatState({ aiBattlefield: [hex('ai', 'player')] });
    const fired = emitEvent(s, { type: 'cast', controller: 'player', subject: sorcery('player') }, {});
    loadRolls(5);
    const res = resolveScriptedItem(fired.state, fired.state.stack.at(-1), {});
    expect(res.state.playerLife).toBe(35);
    expect(res.state.aiBattlefield[0].attachedToPlayer).toBe('player');
    expect(log(res)).toMatch(/no other opponent — the Aura stays attached/);
  });
});

// ═══════════════════════════════════════════ the registry: Zulaport, Blood Artist

describe('3E — the trigger registry: each opponent is a set, target player is a policy', () => {
  const drain = (listener, controller, state) => fireTriggers('dies', {
    state, battlefield: state[`${controller}Battlefield`], controller, card: listener,
    subject: creature('player', 'Bear'), subjectController: controller
  });

  it('Zulaport drains all three live opponents and the controller gains ONCE, on applied state', () => {
    const s = fourSeatState({ ai3Battlefield: [zulaport('ai3')] });
    const muts = drain(zulaport('ai3'), 'ai3', s);
    expect(muts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: 1 }
    ]);
    expect(muts[0].message).toMatch(/each opponent loses 1 life, AI3 gains 1\./);
    const after = applyMutations(s, muts, 'ai3', {});
    expect([after.playerLife, after.aiLife, after.ai2Life, after.ai3Life]).toEqual([39, 39, 39, 41]);
    // An eliminated seat is not drained.
    const gone = drain(zulaport('ai3'), 'ai3', withEliminated(s, 'ai')).filter(m => m.type === 'CHANGE_LIFE');
    expect(gone.map(m => m.target)).toEqual(['player', 'ai2', 'ai3']);
  });

  it('Blood Artist picks the lowest life and names the policy only in a pod', () => {
    const s = fourSeatState({ ai2Battlefield: [artist('ai2')], playerLife: 33, aiLife: 27, ai3Life: 35 });
    const muts = drain(artist('ai2'), 'ai2', s);
    expect(muts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: 1 }
    ]);
    expect(muts[0].message).toBe('[Trigger] Blood Artist: "Bear" died — AI loses 1 life (policy: lowest life), AI2 gains 1.');
  });

  it('two seats, seatless and seated: the log lines and the mutations are today\'s', () => {
    for (const s of [twoSeatState({ playerBattlefield: [artist('player'), zulaport('player')] }), seatedTwoState({ playerBattlefield: [artist('player'), zulaport('player')] })]) {
      const a = drain(artist('player'), 'player', s);
      expect(a[0].message).toBe('[Trigger] Blood Artist: "Bear" died — opponent loses 1 life, PLAYER gains 1.');
      expect(a.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
        { type: 'CHANGE_LIFE', target: 'ai', amount: -1 }, { type: 'CHANGE_LIFE', target: 'player', amount: 1 }
      ]);
      const z = drain(zulaport('player'), 'player', s);
      expect(z[0].message).toBe('[Trigger] Zulaport Cutthroat: "Bear" died — opponent loses 1 life, PLAYER gains 1.');
      expect(z.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
        { type: 'CHANGE_LIFE', target: 'ai', amount: -1 }, { type: 'CHANGE_LIFE', target: 'player', amount: 1 }
      ]);
    }
  });
});

// ═══════════════════════════════════════════════════ the split search

describe('3E — Burning-Rune Demon: the deciding opponent is chosen, then its arm', () => {
  const libFor = (seat) => [
    card('Big', 'Sorcery', '', { owner: seat, instanceId: `${seat}_big`, cmc: 6 }),
    card('Small', 'Instant', '', { owner: seat, instanceId: `${seat}_small`, cmc: 1 }),
    card('Mid', 'Sorcery', '', { owner: seat, instanceId: `${seat}_mid`, cmc: 3 })
  ];

  it("ai's search: the largest library (`librarySteal`) decides — an AI seat applies the lower-mana-value policy inline", () => {
    const s = fourSeatState({ aiLibrary: libFor('ai'), playerLibrary: filler('player', 2), ai2Library: filler('ai2', 3), ai3Library: filler('ai3', 7) });
    const res = resolve(s, trigger(demon('ai'), 'ai', 'etb'));
    expect(res.requests).toBeUndefined();
    // The AI's search takes its two biggest differently named cards (Big,
    // Mid); the deciding seat hands the LOWER of those to its hand.
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Mid']);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Big']);
    expect(log(res)).toMatch(/AI reveals "Big" and "Mid" — AI3 puts "Mid" into the AI's hand and "Big" into its graveyard\./);
  });

  it('when the deciding seat is the human, the human is asked, as today', () => {
    const s = fourSeatState({ aiLibrary: libFor('ai'), playerLibrary: filler('player', 9), ai2Library: filler('ai2', 3), ai3Library: filler('ai3', 2) });
    const res = resolve(s, trigger(demon('ai'), 'ai', 'etb'));
    expect(res.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player' });
    expect(res.requests[0].labels[0]).toBe('"Big" to the AI\'s hand — "Mid" to its graveyard');
  });

  it("the human's search names the deciding seat in a pod and not at two seats", () => {
    const pod = resolve(fourSeatState({ playerLibrary: libFor('player'), ai3Library: filler('ai3', 7) }), trigger(demon('player'), 'player', 'etb')).requests[0];
    expect(pod).toMatchObject({ type: 'search', who: 'player', decidingSeat: 'ai3' });
    const two = resolve(twoSeatState({ playerLibrary: libFor('player') }), trigger(demon('player'), 'player', 'etb')).requests[0];
    expect(two.decidingSeat).toBeUndefined();
    expect(two.slotConfig).toEqual([{ id: 'reveal', label: 'Reveal — the AI chooses which goes to your hand', count: 2, exact: true }]);
  });

  it('two seats: the AI\'s search asks the human exactly as before', () => {
    const res = resolve(twoSeatState({ aiLibrary: libFor('ai') }), trigger(demon('ai'), 'ai', 'etb'));
    expect(res.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', sourceCardName: 'Burning-Rune Demon' });
    expect(res.requests[0].optionMutations[0].map(m => m.type)).toEqual(['LIBRARY_SEARCHED', 'MOVE_CARD', 'MOVE_CARD', 'SHUFFLE_LIBRARY']);
  });
});

// ═══════════════════════════════════════════════════ the Aura's player

describe('3E — an Aura that enchants a player asks the human, decides for an AI, and asks nobody at two seats', () => {
  const opulence = (seat) => card('Curse of Opulence', 'Enchantment — Aura Curse', CURSE_OF_OPULENCE, { owner: seat, instanceId: `${seat}_opulence`, cmc: 1 });
  const antiCreature = (seat) => card('Ban of Creatures', 'Enchantment — Aura', ENCHANT_OPPONENT, { owner: seat, instanceId: `${seat}_ban`, cmc: 2 });

  it('reads the audience off the enchant line', () => {
    expect(enchantAudience(opulence('player'))).toBe('player');
    expect(enchantAudience(antiCreature('player'))).toBe('opponent');
    expect(enchantAudience(card('Rancor', 'Enchantment — Aura', 'Enchant creature', { owner: 'player' }))).toBeNull();
  });

  it('"enchant player" for the human asks among four (self included) and may land on self', () => {
    const item = spellItem(opulence('player'), 'player');
    const res = resolve(fourSeatState(), item);
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toMatchObject({
      purpose: 'curse', among: ['player', 'ai', 'ai2', 'ai3'], payload: { itemId: item.instanceId, stamp: 'attachedToPlayer' }
    });
    const resumed = resumeRequest(res.state, res.state.pendingPlayerChoice, 'player', {});
    expect(resumed.state.stack).toEqual([]);
    const entered = resumed.state.playerBattlefield.find(c => c.name === 'Curse of Opulence');
    expect(entered).toMatchObject({ attachedToPlayer: 'player', attachedToName: 'PLAYER' });
    expect(log(resumed)).toMatch(/"Curse of Opulence" resolves and enters the Battlefield attached to "PLAYER"\./);
  });

  it('"enchant opponent" for the human asks among three', () => {
    const res = resolve(fourSeatState(), spellItem(antiCreature('player'), 'player'));
    expect(res.state.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
  });

  it('an AI seat without a cast-time stamp takes the `curse` policy — never itself while an opponent is live', () => {
    const res = resolve(fourSeatState({ playerBattlefield: [creature('player', 'Big', { power: '6', toughness: '6' })] }), spellItem(opulence('ai2'), 'ai2'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    const entered = res.state.ai2Battlefield.find(c => c.name === 'Curse of Opulence');
    expect(['player', 'ai', 'ai3']).toContain(entered.attachedToPlayer);
    expect(entered.attachedToPlayer).toBe('player');   // the biggest threat
  });

  it('a cast-time stamp on the item is read, not re-decided', () => {
    const res = resolve(fourSeatState(), spellItem(opulence('ai'), 'ai', { attachedToPlayer: 'ai3' }));
    expect(res.state.aiBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai3', attachedToName: 'AI3' });
  });

  it('two seats: nothing is asked and the Curse lands on the one opponent, today\'s line', () => {
    const res = resolve(twoSeatState(), spellItem(opulence('player'), 'player'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    expect(res.state.playerBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai', attachedToName: 'AI' });
    expect(log(res)).toMatch(/"Curse of Opulence" resolves and enters the Battlefield attached to "AI"\./);
    // `attachAuraOnResolve` only READS the stamp and defaults to the sole opponent.
    expect(attachAuraOnResolve(opulence('ai'), { controller: 'ai' }, twoSeatState()).attachedToPlayer).toBe('player');
    expect(attachAuraOnResolve(opulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3' }, fourSeatState()).attachedToPlayer).toBe('ai3');
  });
});

// ═══════════════════════════════════════════════════ Forbidden Orchard

describe('3E — Forbidden Orchard: the Spirit goes where the payer chooses', () => {
  const plan = (seat) => [{ instanceId: `${seat}_orch`, name: 'Forbidden Orchard', riders: [{ kind: 'opponentToken', text: '1/1 colorless Spirit creature token' }] }];

  it('a human payer with three live opponents parks pendingPlayerChoice; the answer creates the Spirit', () => {
    const s = applyTapPlanSacrifices(fourSeatState(), plan('player'), 'player', {});
    expect(s.pendingPlayerChoice).toMatchObject({
      type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'damage', among: ['ai', 'ai2', 'ai3'],
      sourceCardName: 'Forbidden Orchard', resumeKey: 'orchardSpirit', audience: 'player'
    });
    expect(['ai', 'ai2', 'ai3'].every(seat => s[`${seat}Battlefield`].length === 0)).toBe(true);
    expect(s.logHistory).toEqual(['[Mana] "Forbidden Orchard": PLAYER chooses an opponent.']);
    const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai2', {});
    expect(resumed.state.pendingPlayerChoice).toBeNull();
    expect(resumed.state.ai2Battlefield).toHaveLength(1);
    expect(resumed.state.ai2Battlefield[0]).toMatchObject({ owner: 'ai2', isToken: true, typeLine: 'Token Creature — Spirit' });
    expect(resumed.state.aiBattlefield).toEqual([]);
    expect(resumed.state.logHistory).toContain('[Mana] "Forbidden Orchard": AI2 creates a Spirit Token.');
  });

  it('an AI payer hands it to the lowest-life opponent (`damage`) with no request', () => {
    const s = applyTapPlanSacrifices(fourSeatState({ playerLife: 30, aiLife: 40, ai3Life: 9 }), plan('ai2'), 'ai2', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.ai3Battlefield).toHaveLength(1);
    expect(s.logHistory[0]).toBe('[Mana] "Forbidden Orchard": AI3 creates a Spirit Token.');
  });

  it('two seats: the one opponent, today\'s line, nothing parked', () => {
    const s = applyTapPlanSacrifices(twoSeatState(), plan('player'), 'player', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.aiBattlefield).toHaveLength(1);
    expect(s.logHistory[0]).toBe('[Mana] "Forbidden Orchard": AI creates a Spirit Token.');
  });

  // Wave-4 fix — the THIRD stale-answer arm. It used to policy-pick for the
  // human, which the 3E commit's own blanket rule ("never falls to the policy
  // for the human") and §0.4 R14 both forbid; it now behaves as the rung's
  // and the applier's arms do.
  it('a stale answer re-parks the human over the LIVE candidates — never the policy', () => {
    const s = applyTapPlanSacrifices(fourSeatState(), plan('player'), 'player', {});
    const gone = withEliminated(s, 'ai3');
    const again = resumeRequest(gone, gone.pendingPlayerChoice, 'ai3', {});
    expect(again.request).toBeNull();
    expect(again.state.pendingPlayerChoice).toEqual({ ...gone.pendingPlayerChoice, among: ['ai', 'ai2'] });
    expect(SEATS.every(seat => again.state[`${seat}Battlefield`].length === 0)).toBe(true);
    expect(again.state.logHistory).toContain('[Mana] "Forbidden Orchard": AI3 has left the game — PLAYER chooses again.');
    // The second answer is honoured, once.
    const done = resumeRequest(again.state, again.state.pendingPlayerChoice, 'ai', {});
    expect(done.state.pendingPlayerChoice).toBeNull();
    expect(done.state.aiBattlefield).toHaveLength(1);
    expect(done.state.ai2Battlefield).toEqual([]);
  });

  it('a LIVE seat that was never a candidate is not announced as a departure', () => {
    const s = applyTapPlanSacrifices(fourSeatState(), plan('player'), 'player', {});
    const wrong = resumeRequest(s, s.pendingPlayerChoice, 'player', {});
    expect(wrong.state.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
    expect(wrong.state.logHistory).toContain('[Mana] "Forbidden Orchard": PLAYER is no longer a legal choice — PLAYER chooses again.');
    expect(SEATS.every(seat => wrong.state[`${seat}Battlefield`].length === 0)).toBe(true);
  });

  it('one live candidate is taken with a line; none creates nothing; an AI payer still decides by policy', () => {
    const s = applyTapPlanSacrifices(fourSeatState(), plan('player'), 'player', {});
    const one = withEliminated(withEliminated(s, 'ai3'), 'ai2');
    const r1 = resumeRequest(one, one.pendingPlayerChoice, 'ai3', {});
    expect(r1.state.pendingPlayerChoice).toBeNull();
    expect(r1.state.aiBattlefield).toHaveLength(1);
    expect(r1.state.logHistory).toContain('[Mana] "Forbidden Orchard": AI3 has left the game — AI is the only opponent left.');
    const none = ['ai', 'ai2', 'ai3'].reduce((st, seat) => withEliminated(st, seat), s);
    const r0 = resumeRequest(none, none.pendingPlayerChoice, 'ai3', {});
    expect(r0.state.pendingPlayerChoice).toBeNull();
    expect(SEATS.every(seat => r0.state[`${seat}Battlefield`].length === 0)).toBe(true);
    expect(r0.state.logHistory).toContain('[Mana] "Forbidden Orchard": AI3 has left the game — no opponent is left to create the token; nothing is created.');
    // An AI payer never parks, so its stale answer must never re-park either.
    const aiRequest = { ...s.pendingPlayerChoice, who: 'ai2', controller: 'ai2', audience: 'ai2', among: ['ai3', 'player', 'ai'] };
    const byAi = resumeRequest(fourSeatState({ playerLife: 3 }), aiRequest, null, {});
    expect(byAi.state.pendingPlayerChoice).toBeFalsy();
    expect(byAi.state.playerBattlefield).toHaveLength(1);   // `damage`: the lowest life
    expect(byAi.state.logHistory).toContain('[Mana] "Forbidden Orchard": no player was chosen — AI2 chooses PLAYER.');
  });
});

// ═══════════════════════════════════════════════ the CHOOSE_PLAYER applier

describe('3E — the CHOOSE_PLAYER pseudo-mutation: the human parks with the rest, an AI answers inline', () => {
  // Two stand-ins for 3D's 'compiledAudience' resumer, one per reading of
  // the plan: `KEY` applies the atom AND `payload.rest` (§9.3's wording),
  // `ATOM_ONLY` applies the atom alone (3D's step text). The applier's
  // contract makes them indistinguishable: it hands the inner resumer an
  // EMPTY `rest` and applies the batch's rest itself, exactly once.
  const KEY = 'testCompiledAudience';
  const ATOM_ONLY = 'testAtomOnly';
  const stub = (applyRest) => (request, ctx) => ({
    decide: () => null,
    settle: (state, answers) => {
      const chosen = answers[0].answer;
      return applyMutations(
        { ...state, logHistory: [...state.logHistory, `[test] ${request.sourceCardName}: ${chosen} chosen (rest seen: ${(request.payload.rest || []).length})`] },
        [{ type: 'CHANGE_LIFE', target: chosen, amount: request.payload.atom.amount }, ...(applyRest ? (request.payload.rest || []) : [])],
        request.controller, ctx || {});
    }
  });
  beforeEach(() => {
    registerResumer(KEY, stub(true));
    registerResumer(ATOM_ONLY, stub(false));
  });
  afterEach(() => { unregisterResumer(KEY); unregisterResumer(ATOM_ONLY); });
  const choose = (controller, over = {}) => ({
    type: 'CHOOSE_PLAYER', controller, purpose: 'drain', among: SEATS.filter(s => s !== controller),
    resumeKey: KEY, sourceCardName: 'Test Drain', payload: { atom: { kind: 'life', amount: -2 } }, ...over
  });
  const gain = (seat) => ({ type: 'CHANGE_LIFE', target: seat, amount: 2 });

  it('the human parks pendingPlayerChoice carrying the REST of the batch under the applier\'s own key, applies nothing after it', () => {
    const s = applyMutations(fourSeatState(), [choose('player'), gain('player'), { type: 'LOG_MESSAGE', message: 'after' }], 'player', {});
    expect(s.playerLife).toBe(40);
    const parked = s.pendingPlayerChoice;
    expect(parked).toMatchObject({
      type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'drain', among: ['ai', 'ai2', 'ai3'],
      sourceCardName: 'Test Drain', resumeKey: CHOOSE_PLAYER_KEY, audience: 'player', remainingSeats: [], answers: [], mode: 'simultaneous'
    });
    expect(CHOOSE_PLAYER_KEY).toBe('choosePlayerBatch');
    expect(parked.payload).toEqual({
      atom: { kind: 'life', amount: -2 }, rest: [gain('player'), { type: 'LOG_MESSAGE', message: 'after' }], innerResumeKey: KEY
    });
    expect(s.logHistory).toEqual(['"Test Drain": PLAYER chooses a player.']);
    expect(JSON.parse(JSON.stringify(parked))).toEqual(parked);
  });

  it("resumed with 'ai3', the atom applies to ai3 and then the rest — once, whichever reading the inner resumer took", () => {
    for (const inner of [KEY, ATOM_ONLY]) {
      const s = applyMutations(fourSeatState(), [choose('player', { resumeKey: inner }), gain('player'), { type: 'LOG_MESSAGE', message: 'after' }], 'player', {});
      const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai3', {});
      expect(resumed.request).toBeNull();
      expect(resumed.state.pendingPlayerChoice).toBeNull();
      expect(resumed.state.ai3Life).toBe(38);
      expect(resumed.state.playerLife, `${inner}: the rest applied exactly once`).toBe(42);
      expect(resumed.state.aiLife).toBe(40);
      // The inner resumer never saw the rest; the applier's resumer applied it after the atom.
      expect(resumed.state.logHistory).toContain('[test] Test Drain: ai3 chosen (rest seen: 0)');
      expect(resumed.state.logHistory.indexOf('[test] Test Drain: ai3 chosen (rest seen: 0)'))
        .toBeLessThan(resumed.state.logHistory.indexOf('after'));
    }
  });

  it('an AI controller never parks: the policy answers and the rest applies in the same call, once', () => {
    for (const inner of [KEY, ATOM_ONLY]) {
      const s = applyMutations(fourSeatState({ playerLife: 25, aiLife: 40, ai3Life: 30 }), [choose('ai2', { resumeKey: inner }), gain('ai2')], 'ai2', {});
      expect(s.pendingPlayerChoice).toBeUndefined();
      expect(s.playerLife).toBe(23);   // the lowest life
      expect(s.ai2Life, inner).toBe(42);
    }
  });

  it('one live candidate answers inline for the human; an eliminated seat is never among the candidates', () => {
    const s = applyMutations(withEliminated(withEliminated(fourSeatState(), 'ai'), 'ai3'), [choose('player'), gain('player')], 'player', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.ai2Life).toBe(38);
    expect(s.playerLife).toBe(42);
  });

  it('no inner resumer registered: the choice is discarded with a line and the rest still applies', () => {
    const s = applyMutations(fourSeatState(), [choose('player', { resumeKey: 'nobodyRegisteredThis' }), gain('player')], 'player', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.playerLife).toBe(42);
    expect(s.logHistory).toContain('[Request] no resumer for nobodyRegisteredThis — the choice is discarded.');
  });

  it('a parked choice whose inner resumer is gone by resume time (a module reset) discards the choice and still applies the rest', () => {
    const s = applyMutations(fourSeatState(), [choose('player'), gain('player')], 'player', {});
    unregisterResumer(KEY);
    const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai3', {});
    expect(resumed.state.ai3Life).toBe(40);
    expect(resumed.state.playerLife).toBe(42);
    expect(resumed.state.logHistory).toContain(`[Request] no resumer for ${KEY} — the choice is discarded.`);
  });
});

// ═══════════════════════════════════════════════════════════ aimSeats

describe('3E — aimSeats: the shared 3C/3E contract (aim-seats.fixture.js), pinned from the producer\'s end', () => {
  // 3C's fixture lists ARE the contract (§0.4 M17): the opponents in cyclic
  // turn order after the controller (`opponentsOf`), the controller first
  // for a GIFT, a printed restriction outranking the polarity, an eliminated
  // seat absent; at two seats and on a seatless probe state exactly
  // `aimFieldKeys`. A threat RANKING is not part of it — dummyAi takes the
  // whole list and its veto decides; an arm that wants the biggest threat
  // first asks `chooseOpponent` (the `opponentsByPreference` arms above do).
  it.each(aimSeatsCases().map(c => [c.name, c]))('%s', (_name, c) => {
    expect(aimSeats(c.spec, c.effects, c.controller, c.state)).toEqual(c.expected);
  });
  it('at two seats it is exactly aimFieldKeys, read through parseZoneKey', () => {
    for (const c of aimSeatsCases().filter(c => c.twoSeat)) {
      expect(aimFieldKeys(c.spec, c.effects, c.controller).map(k => parseZoneKey(k).seat)).toEqual(c.expected);
    }
  });
  it('the ranking an earlier pin codified is NOT the contract: the largest board does not lead — turn order does', () => {
    const harm = [{ kind: 'destroy', target: 'creature' }];
    const gift = [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }];
    const s = withEliminated(fourSeatState({
      aiBattlefield: [creature('ai', 'Bear')],
      ai2Battlefield: [creature('ai2', 'Dragon', { power: '6', toughness: '6' }), creature('ai2', 'Wyrm', { power: '5', toughness: '5' })],
      ai3Battlefield: [creature('ai3', 'Titan', { power: '9', toughness: '9' })]
    }), 'ai3');
    expect(aimSeats(null, harm, 'player', s)).toEqual(['ai', 'ai2', 'player']);
    expect(aimSeats(null, gift, 'player', s)).toEqual(['player', 'ai', 'ai2']);
    expect(aimSeats(null, harm, 'ai2', s)).toEqual(['player', 'ai', 'ai2']);
    expect(aimFieldKeys({ opponentOnly: true }, harm, 'player', s)).toEqual(['aiBattlefield', 'ai2Battlefield']);
    expect(aimOrder(null, gift, 'ai')).toEqual(['ai', 'player']);
    expect(aimOrder(null, harm, 'ai')).toEqual(['player', 'ai']);
  });
});

// ═══════════════════════════════ the two-seat snapshots (seatless and seated)

describe('3E — N=2 snapshots: the menu labels and the registry lines on a seatless state and on DEFAULT_SEATS', () => {
  it('the any-target menu', () => {
    for (const build of [twoSeatState, seatedTwoState]) {
      const req = resolve(build({ aiBattlefield: [creature('ai', 'Bear a')], playerBattlefield: [creature('player', 'Own')] }),
        spellItem(bolt('player'), 'player')).requests[0];
      expect(req.labels).toEqual(['Deal 3 to the AI', 'Deal 3 to "Bear a"', 'Deal 3 to "Own"', 'Deal 3 to yourself']);
      const ai = resolve(build({ aiBattlefield: [creature('ai', 'Bear a')] }), spellItem(bolt('ai'), 'ai'));
      expect(log(ai)).toMatch(/\[Stack Resolve\] "Lightning Bolt": AI deals 3 to the player\./);
      expect(ai.state.playerLife).toBe(37);
    }
  });

  it('a compiled "each opponent" and the AI-vs-AI harness: the labels are keyed on the seat id, not the kind', () => {
    // An AI-played human chair still sees "the AI" — no persona name at two seats.
    const s = twoSeatState({ seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'jace' } }, aiBattlefield: [creature('ai', 'Bear a')] });
    const res = resolve(s, spellItem(bolt('player'), 'player'));
    expect(res.requests).toBeUndefined();
    expect(log(res)).toMatch(/PLAYER deals 3 to the player\./);   // the AI-played chair's log line, byte for byte
    expect(res.state.aiLife).toBe(37);
  });
});

// ═══════════════════════════════════════════════ the compiler sees the same seats

describe('3E — compileAbilities still reads the four rung shapes it always did', () => {
  it('the shapes compile on the real text (nothing here changed the compiler)', () => {
    expect(compileAbilities(defiler('player')).some(a => a.kind === 'triggered')).toBe(true);
    expect(compileAbilities(junker('player')).some(a => a.kind === 'triggered')).toBe(true);
    expect(compileAbilities(gonti('player')).some(a => a.kind === 'triggered')).toBe(true);
    expect(compileAbilities(kotis('player')).some(a => a.kind === 'triggered')).toBe(true);
  });
});

// ═══════════════════ the rungs the verifier found unpinned (§11.5), pinned

// Real oracle text, as above.
const NOXIOUS = 'Menace\nWhen this creature enters, you may destroy another target creature. If a creature is destroyed this way, you gain life equal to its toughness.';
const FIEND = 'Flying\nWhenever this creature deals combat damage to a player, that player exiles a card from their hand. You may play that card for as long as it remains exiled.\nSacrifice a Human: Regenerate this creature.';
const BRAINSTEALER = "Flying\nAt the beginning of your end step, exile the top card of each opponent's library. You may play those cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.\nWhenever a nonland permanent an opponent owns enters the battlefield under your control, they lose life equal to its mana value.";
const CHAOS_WAND = "{4}, {T}: Target opponent exiles cards from the top of their library until they exile an instant or sorcery card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of that library in a random order.";
const NGHATHROD = "Horrors you control have menace.\nWhenever a Horror you control deals combat damage to a player, that player mills that many cards.\nAt the beginning of your end step, choose target artifact or creature card in an opponent's graveyard that was put there from their library this turn. Put it onto the battlefield under your control.";
const WEALTH = 'Target opponent exiles the top X cards of their library. You may cast any number of spells with mana value X or less from among them without paying their mana costs.';
const CASUALTIES = 'Choose one or more —\n• Destroy target artifact.\n• Destroy target creature.\n• Destroy target enchantment.\n• Destroy target land.\n• Destroy target planeswalker.';
const UNDERDARK_RIFT = "{T}: Add {C}.\n{5}, {T}, Exile this land: Roll a d10. Put target artifact, creature, or planeswalker into its owner's library just beneath the top X cards of that library, where X is the result. Activate only as a sorcery.";
const ENTRAPMENT = "Target player sacrifices an attacking creature of their choice. You create X 1/1 white Soldier creature tokens, where X is that creature's toughness.";
const GARRUKS_WAKE = "Destroy all creatures you don't control and all planeswalkers you don't control.";
const PUTREFY = "Destroy target artifact or creature. It can't be regenerated.";

const noxious = (seat) => card('Noxious Gearhulk', 'Artifact Creature — Construct', NOXIOUS, { owner: seat, instanceId: `${seat}_noxious`, cmc: 6, power: '5', toughness: '4' });
const fiend = (seat) => card('Fiend of the Shadows', 'Creature — Vampire Wizard', FIEND, { owner: seat, instanceId: `${seat}_fiend`, cmc: 5, power: '3', toughness: '3' });
const dragon = (seat) => card('Brainstealer Dragon', 'Creature — Dragon Horror', BRAINSTEALER, { owner: seat, instanceId: `${seat}_bsd`, cmc: 7, power: '5', toughness: '5' });
const wand = (seat) => card('Chaos Wand', 'Artifact', CHAOS_WAND, { owner: seat, instanceId: `${seat}_wand`, cmc: 3 });
const captain = (seat) => card("Captain N'ghathrod", 'Legendary Creature — Horror Pirate', NGHATHROD, { owner: seat, instanceId: `${seat}_captain`, cmc: 5, power: '3', toughness: '4' });
const wealth = (seat, xValue) => card('Villainous Wealth', 'Sorcery', WEALTH, { owner: seat, instanceId: `${seat}_wealth`, manaCost: '{X}{B}{G}{U}', cmc: 3, xValue });
const casualties = (seat) => card('Casualties of War', 'Sorcery', CASUALTIES, { owner: seat, instanceId: `${seat}_cow`, manaCost: '{2}{B}{B}{G}{G}', cmc: 6 });
const rift = (seat) => card('Underdark Rift', 'Land', UNDERDARK_RIFT, { owner: seat, instanceId: `${seat}_rift`, cmc: 0 });
const entrapment = (seat) => card('Entrapment Maneuver', 'Instant', ENTRAPMENT, { owner: seat, instanceId: `${seat}_entrap`, manaCost: '{3}{W}', cmc: 4 });
const garruk = (seat) => card("In Garruk's Wake", 'Sorcery', GARRUKS_WAKE, { owner: seat, instanceId: `${seat}_wake`, cmc: 9 });
const putrefy = (seat) => card('Putrefy', 'Instant', PUTREFY, { owner: seat, instanceId: `${seat}_putrefy`, manaCost: '{1}{B}{G}', cmc: 3 });
/** A vanilla creature of one size — power and toughness both `size`. */
const bear = (seat, name, size, over = {}) => creature(seat, name, { power: String(size), toughness: String(size), ...over });
const library = (seat, rows) => rows.map(([name, typeLine, cmc], i) =>
  card(name, typeLine, '', { owner: seat, instanceId: `${seat}_lib${i}`, cmc: cmc ?? 1 }));
const activated = (source, re = null) => compileAbilities(source).find(a => a.kind === 'activated' && (!re || re.test(a.raw || '')));
const abilityItem = (source, ability, controller) => ({
  instanceId: `${source.instanceId}_ability_item`,
  card: {
    name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: ability.effectText || ability.raw, instanceId: `${source.instanceId}_ability`,
    isAbility: true, originalCard: source, ability
  },
  controller, targetCardId: null, countered: false, isAbility: true
});

describe("3E — Fiend of the Shadows: the damaged player is the payload's defender", () => {
  const hands = () => ({ playerHand: filler('player', 2), aiHand: filler('ai', 2), ai2Hand: filler('ai2', 2), ai3Hand: filler('ai3', 2) });

  it("payload.defender: 'ai3' — ai3 exiles a card from its hand under ai's permission; nobody else's hand moves", () => {
    const res = resolve(fourSeatState(hands()), trigger(fiend('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3, defender: 'ai3' } }));
    expect(res.requests).toBeUndefined();
    expect(res.state.ai3Hand).toHaveLength(1);
    expect(res.state.ai3Exile).toHaveLength(1);
    expect(res.state.ai3Exile[0].castPermission).toEqual({ by: 'ai', maxMv: null, free: false, includeLands: true, sourceName: 'Fiend of the Shadows' });
    expect(res.state.ai2Hand).toHaveLength(2);
    expect(res.state.playerHand).toHaveLength(2);
    expect(log(res)).toMatch(/"Fiend of the Shadows": AI3 exiles a card from their hand\./);
  });

  it('the damaged human is asked through pendingDiscardRequest (destination exile, the stamp on it)', () => {
    const res = resolve(fourSeatState(hands()), trigger(fiend('ai2'), 'ai2', 'combatDamageToPlayer', { payload: { damage: 1, defender: 'player' } }));
    expect(res.state.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, destination: 'exile' });
    expect(res.state.pendingDiscardRequest.castPermission).toMatchObject({ by: 'ai2', free: false, includeLands: true });
    expect(res.state.playerHand).toHaveLength(2);
  });

  it('a defender that has left the game refuses with the log line', () => {
    const res = resolve(withEliminated(fourSeatState(hands()), 'ai3'), trigger(fiend('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3, defender: 'ai3' } }));
    expect(log(res)).toMatch(/"Fiend of the Shadows": AI3 has left the game — nothing is exiled\./);
    expect(res.state.ai3Hand).toHaveLength(2);
    expect(res.state.stack).toEqual([]);
  });

  it("no payload seat at several opponents outside combat: refused; two seats: the sole opponent, today's request", () => {
    const pod = resolve(fourSeatState(hands()), trigger(fiend('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3 } }));
    expect(log(pod)).toMatch(/"Fiend of the Shadows": there is no defending player — nothing is exiled\./);
    const two = resolve(twoSeatState({ playerHand: filler('player', 2), aiHand: filler('ai', 2) }), trigger(fiend('ai'), 'ai', 'combatDamageToPlayer', { payload: { damage: 3 } }));
    expect(two.state.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, destination: 'exile' });
    expect(two.state.aiHand).toHaveLength(2);
  });
});

describe('3E — Brainstealer Dragon: "each opponent\'s library" is a SET — one card off every live opponent, no chooser', () => {
  const libs = () => ({ playerLibrary: filler('player', 2), aiLibrary: filler('ai', 2), ai2Library: filler('ai2', 2), ai3Library: filler('ai3', 2) });
  const stamp = (by) => ({ by, maxMv: null, free: false, includeLands: true, sourceName: 'Brainstealer Dragon', anyColor: true });

  it("ai's end step: ai2, ai3 and the human each exile their top card under ai's permission; ai's own library is untouched", () => {
    const res = resolve(fourSeatState({ ...libs(), activePlayer: 'ai', currentPhase: 'end' }), trigger(dragon('ai'), 'ai', 'endStep'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    for (const seat of ['player', 'ai2', 'ai3']) {
      expect(res.state[`${seat}Library`], seat).toHaveLength(1);
      expect(res.state[`${seat}Exile`], seat).toHaveLength(1);
      expect(res.state[`${seat}Exile`][0].castPermission).toEqual(stamp('ai'));
    }
    expect(res.state.aiLibrary).toHaveLength(2);
    expect(log(res)).toMatch(/"Brainstealer Dragon": each opponent \(AI2, AI3, PLAYER\) exiles the top card of their library\./);
  });

  it('a departed seat is simply absent, and the human controller is never asked', () => {
    const res = resolve(withEliminated(fourSeatState({ ...libs(), activePlayer: 'player', currentPhase: 'end' }), 'ai3'), trigger(dragon('player'), 'player', 'endStep'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    expect(res.state.ai3Library).toHaveLength(2);
    expect(res.state.aiExile.map(c => c.castPermission)).toEqual([stamp('player')]);
    expect(res.state.ai2Exile).toHaveLength(1);
    expect(log(res)).toMatch(/each opponent \(AI, AI2\) exiles the top card of their library\./);
  });

  it("two seats: the one opponent's card and today's line, no \"each opponent\"", () => {
    const res = resolve(twoSeatState({ aiLibrary: filler('ai', 2), currentPhase: 'end', activePlayer: 'player' }), trigger(dragon('player'), 'player', 'endStep'));
    expect(res.state.aiExile).toHaveLength(1);
    expect(res.state.aiExile[0].castPermission).toEqual(stamp('player'));
    expect(log(res)).toMatch(/"Brainstealer Dragon": AI exiles the top card of their library\./);
    expect(log(res)).not.toMatch(/each opponent/);
  });
});

describe("3E — Captain N'ghathrod: every live opponent's graveyard, the human's pick spanning them", () => {
  const milled = (seat, name, typeLine, cmc, state) =>
    card(name, typeLine, '', { owner: seat, instanceId: `${seat}_gy_${name.replace(/\W/g, '')}`, cmc, milledTurn: turnOrdinal(state) });
  const board = (controller) => {
    const base = fourSeatState({ activePlayer: controller, currentPhase: 'end' });
    return {
      ...base,
      aiGraveyard: [milled('ai', 'Ponder', 'Sorcery', 1, base)],
      ai2Graveyard: [milled('ai2', 'Steel Overseer', 'Artifact Creature — Myr', 2, base)],
      ai3Graveyard: [milled('ai3', 'Sheoldred', 'Legendary Creature — Praetor', 4, base)],
      playerGraveyard: [milled('player', 'Wurmcoil Engine', 'Artifact Creature — Phyrexian Wurm', 6, base)]
    };
  };

  it("the human's pick names `zones` for every live opponent's graveyard, its candidates across them", () => {
    const s = board('player');
    const req = resolve(s, trigger(captain('player'), 'player', 'endStep')).requests[0];
    expect(req).toMatchObject({
      type: 'cardPick', zone: 'aiGraveyard', zones: ['aiGraveyard', 'ai2Graveyard', 'ai3Graveyard'],
      count: 1, min: 1, action: 'returnToBattlefield', sourceCardName: "Captain N'ghathrod"
    });
    expect(req.candidateIds).toEqual(['ai2_gy_SteelOverseer', 'ai3_gy_Sheoldred']);
    expect(poolFor(s, req).map(c => c.instanceId)).toEqual(['ai2_gy_SteelOverseer', 'ai3_gy_Sheoldred']);
  });

  it("the table's intake copies a fixed field list and drops `zones`: the pool still finds every candidate by its seat's pile", () => {
    const s = board('player');
    const req = resolve(s, trigger(captain('player'), 'player', 'endStep')).requests[0];
    const stripped = { zone: req.zone, candidateIds: req.candidateIds, count: req.count, min: req.min, action: req.action };
    expect(poolFor(s, stripped).map(c => c.instanceId)).toEqual(['ai2_gy_SteelOverseer', 'ai3_gy_Sheoldred']);
    // A candidate that has since left every pile is simply absent, as before.
    expect(poolFor({ ...s, ai3Graveyard: [] }, stripped).map(c => c.instanceId)).toEqual(['ai2_gy_SteelOverseer']);
  });

  it("an eliminated opponent's graveyard is not a zone of the pick", () => {
    const req = resolve(withEliminated(board('player'), 'ai3'), trigger(captain('player'), 'player', 'endStep')).requests[0];
    expect(req.zones).toEqual(['aiGraveyard', 'ai2Graveyard']);
    expect(req.candidateIds).toEqual(['ai2_gy_SteelOverseer']);
  });

  it("ai takes the best across every opponent's graveyard and names whose it was", () => {
    const res = resolve(board('ai'), trigger(captain('ai'), 'ai', 'endStep'));
    expect(res.requests).toBeUndefined();
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Wurmcoil Engine']);
    expect(res.state.aiBattlefield[0].owner).toBe('player');
    expect(res.state.playerGraveyard).toEqual([]);
    expect(res.state.ai3Graveyard).toHaveLength(1);
    expect(log(res)).toMatch(/"Captain N'ghathrod": AI takes "Wurmcoil Engine" from PLAYER's graveyard\./);
  });

  it("two seats: today's request carries no `zones` and the pool is the one graveyard", () => {
    const base = twoSeatState({ currentPhase: 'end', activePlayer: 'player' });
    const s = { ...base, aiGraveyard: [milled('ai', 'Sol Ring', 'Artifact', 1, base)] };
    const req = resolve(s, trigger(captain('player'), 'player', 'endStep')).requests[0];
    expect(req.zones).toBeUndefined();
    expect(req.zone).toBe('aiGraveyard');
    expect(poolFor(s, req).map(c => c.name)).toEqual(['Sol Ring']);
  });
});

describe('3E — Chaos Wand: "target opponent" is the controller\'s choice at a pod', () => {
  const libs = () => ({
    aiLibrary: library('ai', [['Mountain', 'Basic Land — Mountain', 0], ['Lightning Bolt', 'Instant', 1]]),
    ai2Library: library('ai2', [['Sol Ring', 'Artifact', 1], ['Doom Blade', 'Instant', 2], ['Swamp', 'Basic Land — Swamp', 0]]),
    ai3Library: library('ai3', [['Wrath of God', 'Sorcery', 4]])
  });
  const wandItem = (controller) => { const w = wand(controller); return abilityItem(w, activated(w), controller); };

  it("the human parks a choosePlayer (librarySteal) among three; answered 'ai2' it digs ai2's library and pops", () => {
    const item = wandItem('player');
    const res = resolve(fourSeatState(libs()), item);
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toMatchObject({
      purpose: 'librarySteal', among: ['ai', 'ai2', 'ai3'], sourceCardName: 'Chaos Wand', payload: { itemId: item.instanceId, stamp: 'chosenSeat' }
    });
    const resumed = resumeRequest(res.state, res.state.pendingPlayerChoice, 'ai2', {});
    expect(resumed.state.stack).toEqual([]);
    expect(resumed.state.ai2Exile.map(c => c.name)).toEqual(['Doom Blade']);
    expect(resumed.state.ai2Exile[0].castPermission).toMatchObject({ by: 'player', free: true, includeLands: false, onLapse: 'bottomLibrary' });
    expect(resumed.state.ai2Library.map(c => c.name).sort()).toEqual(['Sol Ring', 'Swamp']);
    expect(resumed.state.aiLibrary).toHaveLength(2);
    expect(resumed.state.ai3Library).toHaveLength(1);
    expect(log(resumed)).toMatch(/"Chaos Wand": AI2 digs for an instant or sorcery\./);
  });

  it("ai3 digs the largest library (ai2's) by policy, no request", () => {
    const res = resolve(fourSeatState(libs()), wandItem('ai3'));
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    expect(res.state.ai2Exile.map(c => c.name)).toEqual(['Doom Blade']);
    expect(res.state.ai2Exile[0].castPermission.by).toBe('ai3');
    expect(res.state.aiLibrary).toHaveLength(2);
  });

  it('a stamped seat that has left refuses with the line; two seats: the one opponent, nothing asked', () => {
    const gone = resolve(withEliminated(fourSeatState(libs()), 'ai2'), { ...wandItem('player'), chosenSeat: 'ai2' });
    expect(log(gone)).toMatch(/"Chaos Wand": AI2 has left the game — nothing happens\./);
    expect(gone.state.ai2Library).toHaveLength(3);
    const two = resolve(twoSeatState({ aiLibrary: library('ai', [['Lightning Bolt', 'Instant', 1]]) }), wandItem('player'));
    expect(two.state.pendingPlayerChoice).toBeUndefined();
    expect(two.state.aiExile.map(c => c.name)).toEqual(['Lightning Bolt']);
  });
});

describe('3E — Villainous Wealth: "target opponent" is the controller\'s choice at a pod', () => {
  const libs = () => ({ aiLibrary: filler('ai', 3), ai2Library: filler('ai2', 5), ai3Library: filler('ai3', 2) });

  it("the human parks a choosePlayer (exileTop); answered 'ai2' it exiles ai2's top X, stamped, and the spell is spent", () => {
    const spell = spellItem(wealth('player', 2), 'player');
    const res = resolve(fourSeatState(libs()), spell);
    expect(res.requests).toBeUndefined();
    expect(res.state.pendingPlayerChoice).toMatchObject({ purpose: 'exileTop', among: ['ai', 'ai2', 'ai3'], sourceCardName: 'Villainous Wealth' });
    const resumed = resumeRequest(res.state, res.state.pendingPlayerChoice, 'ai2', {});
    expect(resumed.state.stack).toEqual([]);
    expect(resumed.state.ai2Library).toHaveLength(3);
    expect(resumed.state.ai2Exile).toHaveLength(2);
    expect(resumed.state.ai2Exile.map(c => c.castPermission)).toEqual([
      { by: 'player', maxMv: 2, free: true, sourceName: 'Villainous Wealth' },
      { by: 'player', maxMv: 2, free: true, sourceName: 'Villainous Wealth' }
    ]);
    expect(resumed.state.aiLibrary).toHaveLength(3);
    expect(resumed.state.playerGraveyard.map(c => c.name)).toEqual(['Villainous Wealth']);
    expect(log(resumed)).toMatch(/"Villainous Wealth" resolves \(X=2\)\./);
  });

  it("ai3 exiles from the largest library (ai2's) by policy; two seats: the one opponent, nothing asked", () => {
    const res = resolve(fourSeatState(libs()), spellItem(wealth('ai3', 2), 'ai3'));
    expect(res.state.pendingPlayerChoice).toBeUndefined();
    expect(res.state.ai2Exile).toHaveLength(2);
    expect(res.state.aiLibrary).toHaveLength(3);
    const two = resolve(twoSeatState({ aiLibrary: filler('ai', 3) }), spellItem(wealth('player', 2), 'player'));
    expect(two.state.pendingPlayerChoice).toBeUndefined();
    expect(two.state.aiExile).toHaveLength(2);
  });
});

describe("3E — E7: an AI seat's targeted trigger scans every live opponent's field, the largest board first", () => {
  // Boards two apart at least: the `politics` knob docks the table's leader
  // (highest life + board) by 2 in the board families, so a one-point edge
  // would not be "the largest board" to the policy.
  const boards = () => ({
    playerBattlefield: [bear('player', 'Sprite', 1)],
    aiBattlefield: [bear('ai', 'Bruiser', 8)],
    ai2Battlefield: [bear('ai2', 'Cub', 4)]
  });

  it("ai3's Noxious Gearhulk destroys the creature on the largest board (ai's) and gains its toughness", () => {
    const res = resolve(fourSeatState(boards()), trigger(noxious('ai3'), 'ai3', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Bruiser']);
    expect(res.state.ai3Life).toBe(48);
    expect(res.state.playerBattlefield).toHaveLength(1);
    expect(res.state.ai2Battlefield).toHaveLength(1);
  });

  it("an eliminated seat's board is never scanned", () => {
    const res = resolve(withEliminated(fourSeatState(boards()), 'ai'), trigger(noxious('ai3'), 'ai3', 'etb'));
    expect(res.state.aiBattlefield).toHaveLength(1);
    expect(res.state.ai2Graveyard.map(c => c.name)).toEqual(['Cub']);
  });

  it("two seats: the AI aims at the player's creature, as today", () => {
    const res = resolve(twoSeatState({ playerBattlefield: [bear('player', 'Sprite', 1)] }), trigger(noxious('ai'), 'ai', 'etb'));
    expect(res.state.playerBattlefield).toEqual([]);
    expect(res.state.aiLife).toBe(41);
  });
});

describe("3E — V4: an AI seat's modeless modal spell aims each mode across every opponent's field", () => {
  const solRing = (seat) => card('Sol Ring', 'Artifact', '', { owner: seat, instanceId: `${seat}_solring`, cmc: 1 });
  const forest = (seat) => card('Forest', 'Basic Land — Forest', '', { owner: seat, instanceId: `${seat}_forest`, cmc: 0 });

  it("ai2's Casualties of War: the artifact and creature modes take ai's (the largest board), the enchantment ai3's, the land the human's", () => {
    const s = fourSeatState({
      aiBattlefield: [bear('ai', 'Titan', 6), solRing('ai')],
      ai3Battlefield: [card('Rhystic Study', 'Enchantment', '', { owner: 'ai3', instanceId: 'ai3_rhystic', cmc: 3 })],
      playerBattlefield: [forest('player')]
    });
    const res = resolve(s, spellItem(casualties('ai2'), 'ai2'));
    expect(res.requests).toBeUndefined();
    expect(res.state.aiGraveyard.map(c => c.name).sort()).toEqual(['Sol Ring', 'Titan']);
    expect(res.state.ai3Graveyard.map(c => c.name)).toEqual(['Rhystic Study']);
    expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Forest']);
    expect(res.state.ai2Graveyard.map(c => c.name)).toEqual(['Casualties of War']);
    expect(log(res)).toMatch(/\[Modal\] "Casualties of War": AI2 chooses “Destroy target artifact\.” and “Destroy target creature\.” and “Destroy target enchantment\.” and “Destroy target land\.”\./);
  });

  it("two seats: the AI's modes aim at the player's permanents, as today", () => {
    const res = resolve(twoSeatState({ playerBattlefield: [bear('player', 'Titan', 6), forest('player')] }), spellItem(casualties('ai'), 'ai'));
    expect(res.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Forest', 'Titan']);
    expect(res.state.playerBattlefield).toEqual([]);
  });
});

describe("3E — the inline dice tuck: an AI seat aims Underdark Rift across every opponent's field", () => {
  it("ai's Rift with no target tucks the creature on the largest board (ai2's Serra) beneath the top N of ai2's library", () => {
    const source = rift('ai');
    const s = fourSeatState({
      aiBattlefield: [source],
      playerBattlefield: [bear('player', 'Sprite', 1)],
      ai2Battlefield: [bear('ai2', 'Serra Angel', 5)],
      ai3Battlefield: [bear('ai3', 'Cub', 2)],
      ai2Library: filler('ai2', 5)
    });
    loadRolls(3);
    const res = resolve(s, abilityItem(source, activated(source, /^\{5\}/), 'ai'));
    expect(res.handled).toBe(true);
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.ai2Library.map(c => c.instanceId)).toEqual(['ai2_f0', 'ai2_f1', 'ai2_f2', 'ai2_SerraAngel', 'ai2_f3', 'ai2_f4']);
    expect(res.state.playerBattlefield).toHaveLength(1);
    expect(res.state.ai3Battlefield).toHaveLength(1);
    expect(log(res)).toMatch(/rolls a d10 for "Underdark Rift": 3\./);
  });

  it("two seats: the AI tucks the player's creature, as today", () => {
    const source = rift('ai');
    loadRolls(2);
    const res = resolve(
      twoSeatState({ aiBattlefield: [source], playerBattlefield: [bear('player', 'Sprite', 1)], playerLibrary: filler('player', 4) }),
      abilityItem(source, activated(source, /^\{5\}/), 'ai'));
    expect(res.state.playerBattlefield).toEqual([]);
    expect(res.state.playerLibrary.map(c => c.instanceId)).toEqual(['player_f0', 'player_f1', 'player_Sprite', 'player_f2', 'player_f3']);
  });
});

describe('3E — Entrapment Maneuver: a registry effect that cannot ask decides by policy and says so only in a pod', () => {
  const entry = () => matchEffect(entrapment('player'));

  it('among the opponents WITH attackers the largest board is the victim, its cheapest attacker goes, and the line names the policy', () => {
    const s = fourSeatState({
      aiBattlefield: [bear('ai', 'Idle', 6)],
      ai2Battlefield: [bear('ai2', 'Knight', 3, { attacking: true }), bear('ai2', 'Squire', 2, { attacking: true })],
      ai3Battlefield: [bear('ai3', 'Ogre', 4, { attacking: true })]
    });
    const { mutations, requests } = entry().resolve({ state: s, item: { card: entrapment('player') }, controller: 'player' });
    expect(requests).toBeUndefined();
    expect(mutations.find(m => m.type === 'MOVE_CARD')).toMatchObject({ cardId: 'ai2_Squire', to: 'graveyard', controller: 'ai2' });
    expect(mutations.find(m => m.type === 'CREATE_TOKEN')).toMatchObject({ amount: 2, controller: 'player' });
    expect(mutations[0].message).toBe('"Entrapment Maneuver": AI2 (policy: largest board) sacrifices "Squire" (toughness 2) — 2 Soldier token(s) for the caster.');
  });

  it("one opponent with attackers: that one and no policy note; a human victim is asked; two seats: today's line", () => {
    const one = entry().resolve({ state: fourSeatState({ ai3Battlefield: [bear('ai3', 'Ogre', 4, { attacking: true })] }), item: { card: entrapment('ai') }, controller: 'ai' });
    expect(one.mutations[0].message).toBe('"Entrapment Maneuver": AI3 sacrifices "Ogre" (toughness 4) — 4 Soldier token(s) for the caster.');
    const human = entry().resolve({
      state: fourSeatState({ playerBattlefield: [bear('player', 'Mine', 8, { attacking: true })], ai3Battlefield: [bear('ai3', 'Ogre', 4, { attacking: true })] }),
      item: { card: entrapment('ai2') }, controller: 'ai2'
    });
    expect(human.requests[0]).toMatchObject({ type: 'cardPick', zone: 'playerBattlefield', action: 'sacrificeForTokens', candidateIds: ['player_Mine'], rider: { tokensFor: 'ai2' } });
    const two = entry().resolve({ state: twoSeatState({ aiBattlefield: [bear('ai', 'Ogre', 4, { attacking: true })] }), item: { card: entrapment('player') }, controller: 'player' });
    expect(two.mutations[0].message).toBe('"Entrapment Maneuver": AI sacrifices "Ogre" (toughness 4) — 4 Soldier token(s) for the caster.');
  });
});

describe("3E — In Garruk's Wake: `side: 'opponents'` is every live opponent's field", () => {
  it("ai2's Wake destroys the human's, ai's and ai3's creatures and keeps its own", () => {
    const s = fourSeatState({
      playerBattlefield: [bear('player', 'Sprite', 1)], aiBattlefield: [bear('ai', 'Bruiser', 6)],
      ai2Battlefield: [bear('ai2', 'Mine', 3)], ai3Battlefield: [bear('ai3', 'Cub', 2)]
    });
    const res = resolve(s, spellItem(garruk('ai2'), 'ai2'));
    expect(res.state.ai2Battlefield.map(c => c.name)).toEqual(['Mine']);
    for (const seat of ['player', 'ai', 'ai3']) {
      expect(res.state[`${seat}Battlefield`], seat).toEqual([]);
      expect(res.state[`${seat}Graveyard`], seat).toHaveLength(1);
    }
  });

  it("two seats: only the opponent's, as today", () => {
    const two = resolve(twoSeatState({ playerBattlefield: [bear('player', 'Mine', 3)], aiBattlefield: [bear('ai', 'Theirs', 2)] }), spellItem(garruk('player'), 'player'));
    expect(two.state.playerBattlefield.map(c => c.name)).toEqual(['Mine']);
    expect(two.state.aiBattlefield).toEqual([]);
  });
});

describe("3E — bestOpposingTarget: a registry removal with no target on the item values every live opponent's field", () => {
  it("ai3's Putrefy with no stamped target destroys the most valuable creature or artifact across three fields, never its own", () => {
    const s = fourSeatState({
      playerBattlefield: [bear('player', 'Sprite', 1)],
      aiBattlefield: [card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'ai_solring', cmc: 1 })],
      ai2Battlefield: [bear('ai2', 'Titan', 6, { cmc: 6 })],
      ai3Battlefield: [bear('ai3', 'Mine', 9, { cmc: 9 })]
    });
    const res = resolve(s, spellItem(putrefy('ai3'), 'ai3'));
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.ai2Graveyard.map(c => c.name)).toEqual(['Titan']);
    expect(res.state.ai3Battlefield).toHaveLength(1);
    expect(res.state.playerBattlefield).toHaveLength(1);
    expect(res.state.aiBattlefield).toHaveLength(1);
    expect(log(res)).toMatch(/"Putrefy" destroys "Titan"\./);
  });

  it("an eliminated seat's field is never a candidate; two seats: the opponent's best, as today", () => {
    const s = withEliminated(fourSeatState({ playerBattlefield: [bear('player', 'Sprite', 1)], ai2Battlefield: [bear('ai2', 'Titan', 6, { cmc: 6 })] }), 'ai2');
    const res = resolve(s, spellItem(putrefy('ai3'), 'ai3'));
    expect(res.state.playerBattlefield).toEqual([]);
    expect(res.state.ai2Battlefield).toHaveLength(1);
    const two = resolve(twoSeatState({ playerBattlefield: [bear('player', 'Sprite', 1), bear('player', 'Titan', 6, { cmc: 6 })] }), spellItem(putrefy('ai'), 'ai'));
    expect(two.state.playerBattlefield.map(c => c.name)).toEqual(['Sprite']);
  });
});

describe("3E — the rung resumer says when the stamped item waits for the table's next pass", () => {
  it('Gonti answered: the stamp is written, the look is asked on re-entry, and the log names the seat and the nested request', () => {
    const item = trigger(gonti('player'), 'player', 'etb');
    const parkedRes = resolve(fourSeatState({ ai3Library: filler('ai3', 5) }), item);
    const resumed = resumeRequest(parkedRes.state, parkedRes.state.pendingPlayerChoice, 'ai3', {});
    expect(resumed.state.stack.map(s => s.chosenSeat)).toEqual(['ai3']);
    expect(log(resumed)).toMatch(/\[Request\] "Gonti, Lord of Luxury": PLAYER chose AI3 — it asks PLAYER something further \(lookPick\) and resolves on the table's next pass\./);
    // The next pass reads the stamp and asks; nothing was consumed in between.
    expect(resolveScriptedItem(resumed.state, resumed.state.stack[0], {}).requests[0]).toMatchObject({ type: 'lookPick', libraryOwner: 'ai3' });
    expect(resumed.state.ai3Library).toHaveLength(5);
  });

  it('a re-resolution that completes logs nothing extra (Chaos Wand answered digs and pops)', () => {
    const w = wand('player');
    const item = abilityItem(w, activated(w), 'player');
    const parkedRes = resolve(fourSeatState({ ai2Library: library('ai2', [['Doom Blade', 'Instant', 2]]), ai3Library: filler('ai3', 1) }), item);
    const resumed = resumeRequest(parkedRes.state, parkedRes.state.pendingPlayerChoice, 'ai2', {});
    expect(resumed.state.stack).toEqual([]);
    expect(log(resumed)).not.toMatch(/next pass/);
  });
});

// ═══════════════ the shared CHOOSE_PLAYER fixture (3D's carrier through the applier)

describe("3E — 3D's CHOOSE_PLAYER carrier (choose-player.fixture.js) through the applier", () => {
  // 3D's `abilityTriggers.js` registers the real 'compiledAudience' resumer
  // at load; this branch has none, so a stub stands in for the duration of
  // the block and whatever was registered before is put back afterwards.
  const INNER = CHOOSE_PLAYER_MUTATION.resumeKey;
  let previous = null;
  beforeEach(() => {
    previous = resumerFor(INNER);
    registerResumer(INNER, (request, ctx) => ({
      decide: () => null,
      settle: (state, answers) => applyMutations(
        { ...state, logHistory: [...state.logHistory, `[test] ${request.sourceCardName}: ${answers[0].answer} chosen (rest seen: ${(request.payload.rest || []).length})`] },
        [{ type: 'CHANGE_LIFE', target: answers[0].answer, amount: -1 }], request.controller, ctx || {})
    }));
  });
  afterEach(() => { if (previous) registerResumer(INNER, previous); else unregisterResumer(INNER); });
  const gain = { type: 'CHANGE_LIFE', target: 'player', amount: 3 };

  it("the fixture mutation, emitted for the human, parks 3D's request shape under the applier's key with the rest of the batch", () => {
    expect(INNER).toBe('compiledAudience');
    const s = applyMutations(choosePlayerState(), [CHOOSE_PLAYER_MUTATION, gain], 'player', {});
    expect(s.playerLife).toBe(40);
    // `choosePlayerRequestOf` is the shape 3D codes against. The applier's
    // parked request differs in exactly two fields, and this pin says so
    // (Appendix C's `resumeKey: 'compiledAudience'` on the PARKED request is
    // amended by it): `resumeKey` is the applier's own (`CHOOSE_PLAYER_KEY`)
    // and the compiler's key rides `payload.innerResumeKey`. Everything
    // else — `who`, `audience`, the empty continuation, `among`, `purpose`,
    // `sourceCardName`, `prompt`, `payload.atom/atoms/ctx` — is 3D's.
    const expected = choosePlayerRequestOf(CHOOSE_PLAYER_MUTATION, [gain]);
    expect(s.pendingPlayerChoice).toEqual({
      ...expected,
      resumeKey: CHOOSE_PLAYER_KEY,
      payload: { ...expected.payload, innerResumeKey: INNER }
    });
    expect(expected.resumeKey).toBe(INNER);
    expect(s.logHistory).toEqual(['"Probe Discard": PLAYER chooses a player.']);
  });

  it('the parked request survives JSON and the transposition; a view built for ai2 reads the candidates swapped', () => {
    const s = applyMutations(choosePlayerState(), [CHOOSE_PLAYER_MUTATION, gain], 'player', {});
    const parked = s.pendingPlayerChoice;
    expect(JSON.parse(JSON.stringify(parked))).toEqual(parked);
    expect(swapSeats(swapSeats(s, 'player', 'ai2'), 'player', 'ai2').pendingPlayerChoice).toEqual(parked);
    expect(viewFor(s, 'ai2').pendingPlayerChoice).toMatchObject({ controller: 'player', who: 'player', among: ['ai2', 'ai', 'ai3'] });
  });

  it("answered 'ai2': the inner resumer sees the choice and an EMPTY rest; the applier applies the rest once", () => {
    const s = applyMutations(choosePlayerState(), [CHOOSE_PLAYER_MUTATION, gain], 'player', {});
    const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai2', {});
    expect(resumed.request).toBeNull();
    expect(resumed.state.pendingPlayerChoice).toBeNull();
    expect(resumed.state.ai2Life).toBe(39);
    expect(resumed.state.playerLife).toBe(43);
    expect(resumed.state.logHistory).toContain('[test] Probe Discard: ai2 chosen (rest seen: 0)');
  });
});

// ═══════════════ a seat that leaves while a choice is open (§0.4 R14)

describe('3E — an answer naming a seat that LEFT while the choice was open is made again — never by policy for the human', () => {
  const libs = { aiLibrary: filler('ai', 5), ai2Library: filler('ai2', 5), ai3Library: filler('ai3', 5) };
  const parkGonti = (over = {}) => resolve(fourSeatState({ ...libs, ...over }), trigger(gonti('player'), 'player', 'etb')).state;
  const leave = (state, seat) => dropRequestsFor(withEliminated(state, seat), seat);

  // The applier's carrier needs an inner resumer; a stub, scoped to the block.
  const INNER = 'testStaleInner';
  beforeEach(() => registerResumer(INNER, (request, ctx) => ({
    decide: () => null,
    settle: (state, answers) => applyMutations(state, [{ type: 'CHANGE_LIFE', target: answers[0].answer, amount: -2 }], request.controller, ctx || {})
  })));
  afterEach(() => unregisterResumer(INNER));
  const choose = { type: 'CHOOSE_PLAYER', controller: 'player', purpose: 'drain', among: ['ai', 'ai2', 'ai3'], resumeKey: INNER, sourceCardName: 'Test Drain', payload: { atom: { kind: 'life', amount: -2 } } };
  const gain = { type: 'CHANGE_LIFE', target: 'player', amount: 2 };
  const parkApplier = () => applyMutations(fourSeatState(), [choose, gain], 'player', {});

  it('the rung resumer: AI3 left → the human is asked again over the live candidates; nothing stamped, nothing consumed', () => {
    const parked = parkGonti();
    expect(parked.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
    const gone = withEliminated(parked, 'ai3');
    const again = resumeRequest(gone, gone.pendingPlayerChoice, 'ai3', {});
    expect(again.request).toBeNull();
    expect(again.state.pendingPlayerChoice).toMatchObject({
      type: 'choosePlayer', who: 'player', among: ['ai', 'ai2'], payload: { itemId: parked.stack[0].instanceId }
    });
    expect(again.state.stack).toHaveLength(1);
    expect(again.state.stack[0].chosenSeat).toBeUndefined();
    expect(again.state.ai3Library).toHaveLength(5);
    expect(log(again)).toMatch(/\[Request\] "Gonti, Lord of Luxury": AI3 has left the game — the choice is open again\./);
    // CHANGED IN WAVE 4 (verifier PROBLEM 6), from 2 to 1: the resumer used
    // to log its stale-answer reason and then RE-RESOLVE the unstamped item,
    // which re-entered `chosenSeatFor` and appended a SECOND
    // `"…": PLAYER chooses a player.` line for the one open question — two
    // lines per re-park round. It now parks the request itself, exactly as
    // the applier's and Forbidden Orchard's arms already did, so one round
    // adds one reason line and the "chooses a player" line stays the single
    // announcement of the original ask.
    expect(again.state.logHistory.filter(l => l === '"Gonti, Lord of Luxury": PLAYER chooses a player.')).toHaveLength(1);
    // The second answer is honoured: the stamp, then the look on the next pass.
    const done = resumeRequest(again.state, again.state.pendingPlayerChoice, 'ai2', {});
    expect(done.state.pendingPlayerChoice).toBeNull();
    expect(done.state.stack[0].chosenSeat).toBe('ai2');
    expect(resolveScriptedItem(done.state, done.state.stack[0], {}).requests[0]).toMatchObject({ type: 'lookPick', libraryOwner: 'ai2' });
  });

  it('the rung resumer: one live candidate left is taken, with the line; none left refuses through the rung and pops the item', () => {
    const one = withEliminated(withEliminated(parkGonti(), 'ai3'), 'ai2');
    const r1 = resumeRequest(one, one.pendingPlayerChoice, 'ai3', {});
    expect(r1.state.pendingPlayerChoice).toBeNull();
    expect(r1.state.stack[0].chosenSeat).toBe('ai');
    expect(log(r1)).toMatch(/AI3 has left the game — AI is the only player left\./);
    expect(log(r1)).toMatch(/PLAYER chose AI — it asks PLAYER something further \(lookPick\)/);
    const none = ['ai', 'ai2', 'ai3'].reduce((s, seat) => withEliminated(s, seat), parkGonti());
    const r0 = resumeRequest(none, none.pendingPlayerChoice, 'ai2', {});
    expect(r0.state.pendingPlayerChoice).toBeNull();
    expect(r0.state.stack).toEqual([]);
    expect(log(r0)).toMatch(/AI2 has left the game — no player is left to choose\./);
    expect(log(r0)).toMatch(/there is no legal player to choose — nothing to look at\./);
  });

  it("the applier's resumer: AI3 left → re-parked over the live candidates with the rest intact; the next answer applies the atom, then the rest, once", () => {
    const gone = withEliminated(parkApplier(), 'ai3');
    const again = resumeRequest(gone, gone.pendingPlayerChoice, 'ai3', {});
    expect(again.request).toBeNull();
    expect(again.state.playerLife).toBe(40);
    expect(again.state.pendingPlayerChoice).toEqual({ ...gone.pendingPlayerChoice, among: ['ai', 'ai2'] });
    expect(again.state.logHistory).toContain('[Request] "Test Drain": AI3 has left the game — PLAYER chooses again.');
    const done = resumeRequest(again.state, again.state.pendingPlayerChoice, 'ai2', {});
    expect(done.state.pendingPlayerChoice).toBeNull();
    expect(done.state.ai2Life).toBe(38);
    expect(done.state.playerLife).toBe(42);
  });

  it("the applier's resumer: one live candidate is taken; none applies the rest alone, with the line", () => {
    const one = withEliminated(withEliminated(parkApplier(), 'ai3'), 'ai2');
    const r1 = resumeRequest(one, one.pendingPlayerChoice, 'ai3', {});
    expect(r1.state.pendingPlayerChoice).toBeNull();
    expect([r1.state.aiLife, r1.state.playerLife]).toEqual([38, 42]);
    const none = ['ai', 'ai2', 'ai3'].reduce((s, seat) => withEliminated(s, seat), parkApplier());
    const r0 = resumeRequest(none, none.pendingPlayerChoice, 'ai3', {});
    expect(r0.state.pendingPlayerChoice).toBeNull();
    expect([r0.state.aiLife, r0.state.ai2Life, r0.state.ai3Life, r0.state.playerLife]).toEqual([40, 40, 40, 42]);
    expect(r0.state.logHistory).toContain('"Test Drain": AI3 has left the game — there is no legal player to choose; the effect does nothing.');
  });

  it('dropRequestsFor prunes the departed seat from `among` as it leaves; the last candidate leaving settles the choice through its resumer', () => {
    const parked = parkGonti();
    const one = leave(parked, 'ai3');
    expect(one.pendingPlayerChoice).toEqual({ ...parked.pendingPlayerChoice, among: ['ai', 'ai2'] });
    expect(one.stack).toHaveLength(1);
    const two = leave(one, 'ai2');
    expect(two.pendingPlayerChoice.among).toEqual(['ai']);
    const none = leave(two, 'ai');
    expect(none.pendingPlayerChoice).toBeNull();
    expect(none.stack).toEqual([]);
    expect(none.logHistory.join('\n')).toMatch(/no player was chosen — no player is left to choose\./);
    expect(none.logHistory.join('\n')).toMatch(/there is no legal player to choose — nothing to look at\./);
    // The applier's parked choice likewise — the rest of its batch is not lost.
    const a1 = leave(parkApplier(), 'ai3');
    expect(a1.pendingPlayerChoice.among).toEqual(['ai', 'ai2']);
    expect(a1.pendingPlayerChoice.payload.rest).toEqual([gain]);
    expect(a1.playerLife).toBe(40);
    const a0 = leave(leave(a1, 'ai'), 'ai2');
    expect(a0.pendingPlayerChoice).toBeNull();
    expect(a0.playerLife).toBe(42);
    expect(a0.logHistory).toContain('"Test Drain": no player was chosen — there is no legal player to choose; the effect does nothing.');
  });

  // Wave-4 fix — the reason line reads LIVENESS, not candidacy. Every arm
  // used to announce that a seat "has left the game" whenever the answer was
  // merely not a candidate: answering a parked Gonti with the live `player`
  // wrote a departure about a seat sitting at 40 life. `resumeRequest` is a
  // public engine entry point (the scenario harness and these tests call it
  // directly), even though Tabletop's `handlePlayerChoice` clamps to `among`.
  it('a LIVE seat that was never a candidate is "no longer a legal choice", not a departure', () => {
    const parked = parkGonti();
    expect(parked.seats.player.eliminated).toBeUndefined();
    const again = resumeRequest(parked, parked.pendingPlayerChoice, 'player', {});
    expect(log(again)).toMatch(/\[Request\] "Gonti, Lord of Luxury": PLAYER is no longer a legal choice — the choice is open again\./);
    expect(log(again)).not.toMatch(/PLAYER has left the game/);
    expect(again.state.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
    expect(again.state.stack[0].chosenSeat).toBeUndefined();
    // The applier's arm says the same thing about the same answer.
    const applier = parkApplier();
    const app = resumeRequest(applier, applier.pendingPlayerChoice, 'player', {});
    expect(app.state.logHistory).toContain('[Request] "Test Drain": PLAYER is no longer a legal choice — PLAYER chooses again.');
    expect(app.state.playerLife).toBe(40);
    // The shared reason itself, on two seats and on four: a DEPARTED seat
    // still reads as a departure, which is what every existing line pins.
    const two = seatedTwoState();
    expect(staleAnswerReason(two, null)).toBe('no player was chosen');
    expect(staleAnswerReason(two, 'ai')).toBe('AI is no longer a legal choice');
    expect(staleAnswerReason(withEliminated(two, 'ai'), 'ai')).toBe('AI has left the game');
    expect(staleAnswerReason(fourSeatState(), 'ai3')).toBe('AI3 is no longer a legal choice');
    expect(staleAnswerReason(withEliminated(fourSeatState(), 'ai3'), 'ai3')).toBe('AI3 has left the game');
  });

  it('a candidate list without a resumer that empties is dropped with a line; a departed seat not in `among` changes nothing', () => {
    const s = fourSeatState({ pendingPlayerChoice: { type: 'choosePlayer', who: 'player', purpose: 'drain', among: ['ai3'] } });
    const dropped = leave(s, 'ai3');
    expect(dropped.pendingPlayerChoice).toBeNull();
    expect(dropped.logHistory).toEqual(['[Request] "request" — AI3 has left the game and no player is left to choose; the request is dropped.']);
    const untouched = leave(s, 'ai2');
    expect(untouched.pendingPlayerChoice).toBe(s.pendingPlayerChoice);
  });

  // Wave-4 fix (latent — no request shape in the tree carries both fields
  // today; every `among` producer sets `remainingSeats: []`, and Chaos
  // Defiler's chain rides the nested `payload.among`). 4B's keep-sacrifice
  // walk is the obvious next request to grow an `among`, so the arm is made
  // safe now: emptying `among` used to `resumeRequest(…, null)`, which
  // records `{seat: audience, answer: null}` for the seat still parked and
  // walks on — closing that seat's OPEN question with a null. A parked seat
  // with no legal choice left makes none: the walk steps past it, exactly as
  // it does when the asked seat itself leaves.
  it('a walk whose `among` empties steps PAST the parked seat instead of answering for it', () => {
    const WALK = 'testWalkAmong';
    registerResumer(WALK, () => ({
      decide: (st, seat) => (seat === 'ai2' ? { ask: { type: 'cardPick', who: seat, sourceCardName: 'Walk Test' } } : `${seat}-inline`),
      settle: (st, batch) => ({ ...st, logHistory: [...(st.logHistory || []), `[test] settled ${batch.map(a => `${a.seat}=${a.answer}`).join(',')}`] })
    }));
    try {
      const parked = {
        type: 'cardPick', who: 'player', audience: 'player', controller: 'player', sourceCardName: 'Walk Test',
        resumeKey: WALK, remainingSeats: ['ai2'], answers: [{ seat: 'ai', answer: 'ai-inline' }],
        mode: 'simultaneous', among: ['ai3']
      };
      const gone = leave(fourSeatState({ pendingCardPick: parked }), 'ai3');
      expect(gone.pendingCardPick).toMatchObject({ audience: 'ai2', remainingSeats: [] });
      expect(gone.pendingCardPick.answers).toEqual([{ seat: 'ai', answer: 'ai-inline' }]);
      expect(gone.logHistory).toEqual([]);
      // The shape every `choosePlayer` in the tree has today — no walk left
      // to continue — still settles through its resumer with no answer.
      const alone = leave(fourSeatState({ pendingCardPick: { ...parked, remainingSeats: [], answers: [] } }), 'ai3');
      expect(alone.pendingCardPick).toBeNull();
      expect(alone.logHistory).toEqual(['[test] settled player=null']);
    } finally {
      unregisterResumer(WALK);
    }
  });
});

// ═══════════════ the CHOOSER itself leaves while its choice is open (§0.4 R14)

// Wave-4 fix, the verifier's PROBLEMS 1 and 2. Every stale-answer arm asked
// `seatIsHuman(state, controller)` before re-parking, and `seatIsHuman` reads
// the seat's KIND — never its `eliminated` stamp — so a request whose HUMAN
// chooser had just left the game was re-opened for a seat no longer at the
// table. `dropRequestsFor`'s addressee arm reaches those arms with an empty
// answer list (its `continuePast` settles the walk), so the departure of the
// asked seat produced "…— PLAYER chooses again." about a corpse, and the
// applier's `payload.rest` — every mutation of the batch after the choice —
// went with the slot `settleDepartedSeat` then nulled, in silence.
//
// The rule now: NOBODY WHO HAS LEFT CHOOSES, and nothing is asked of them
// twice. The rung declines through `chosenSeatFor`'s controller-liveness arm
// and pops its item; Forbidden Orchard's rider ceased to exist with its payer
// (CR 800.4a) and creates nothing; the applier's atom declines — at the PARK
// arm as well as at the resumer — and the tail of that seat's batch
// (`payload.rest`) goes with it; Chaos Defiler's chain picks no further
// field. Every line says which.
//
// THE FIX PASS (the adversarial verification of the fix itself) corrected two
// of those answers and closed two more arms:
//   · the applier's `payload.rest` is DROPPED with a line, not applied. The
//     first fix applied it, which re-entered `applyMutations` with a corpse
//     as controller: measured, that wrote life 40 → -10 and a
//     `playerDeckedOut` game-loss line onto a seat CR 800.4a clause 1 had
//     already emptied, AFTER its departure line — and `standingsFor` reads
//     life LIVE at game-over time, so the final standings printed a total
//     that seat never had.
//   · the Aura rung's `refused` arm carries the refusal on the ITEM
//     (`attachRefused`) instead of setting only the log line, so the Curse
//     enters attached to nobody rather than to the controller's first live
//     opponent under a line saying it enchants no one.
//   · the applier's PARK arm and Chaos Defiler's resumer read liveness too
//     (the fourth and fifth arms; §N4 is closed).
//   · HAS LEFT is `isEliminated` everywhere, never `!liveSeats().includes(…)`:
//     an id the state does not seat at all is not a corpse, so every seatless
//     two-key fixture reads exactly as it always has.
//
// DECLARED pod-only behaviour changes: before this fix, a Forbidden Orchard
// whose human payer left mid-choice still created the Spirit for
// `chooseOpponent`'s pick (it creates none now), and the mutations after a
// CHOOSE_PLAYER whose chooser left were applied for that chooser (they are
// dropped with a line now).
//
// Unreachable at two seats in every arm — nothing parks at one candidate, and
// a two-seat elimination is game over — so the two-seat regressions below pin
// the live-chooser paths unchanged.
describe('wave 4 — the seat that must CHOOSE has itself left the game: no choice is made and none is asked again', () => {
  const libs = { aiLibrary: filler('ai', 5), ai2Library: filler('ai2', 5), ai3Library: filler('ai3', 5) };
  const parkGonti = (state) => resolve(state, trigger(gonti('player'), 'player', 'etb')).state;
  const orchardPlan = [{ instanceId: 'p_orch', name: 'Forbidden Orchard', riders: [{ kind: 'opponentToken', text: '1/1 colorless Spirit creature token' }] }];

  const INNER = 'testChooserLeftInner';
  beforeEach(() => registerResumer(INNER, (request, ctx) => ({
    decide: () => null,
    settle: (state, answers) => applyMutations(state, [{ type: 'CHANGE_LIFE', target: answers[0].answer, amount: -2 }], request.controller, ctx || {})
  })));
  afterEach(() => unregisterResumer(INNER));
  const choose = (among) => ({ type: 'CHOOSE_PLAYER', controller: 'player', purpose: 'discard', among, resumeKey: INNER, sourceCardName: 'Probe', payload: {} });
  const rest = { type: 'CHANGE_LIFE', target: 'ai3', amount: -7 };

  it("the rung: the human's parked Gonti is dropped, not re-asked — the trigger declines and the item pops", () => {
    const parked = parkGonti(fourSeatState(libs));
    expect(parked.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
    const gone = dropRequestsFor(withEliminated(parked, 'player'), 'player', {});
    expect(gone.pendingPlayerChoice).toBeNull();
    expect(gone.stack).toEqual([]);
    expect(log(gone)).toMatch(/\[Request\] "Gonti, Lord of Luxury": PLAYER has left the game — the choice is not made\./);
    expect(log(gone)).toMatch(/\[Trigger\] "Gonti, Lord of Luxury": PLAYER has left the game — nothing to look at\./);
    expect(log(gone)).not.toMatch(/chooses a player\.[\s\S]*chooses a player\./);
    expect([gone.aiLibrary, gone.ai2Library, gone.ai3Library].map(l => l.length)).toEqual([5, 5, 5]);
    // The production path (CR 800.4a clause 1 pops the departed seat's spells
    // before clause 7 settles its requests) leaves no slot behind either.
    const elim = eliminateSeat(parked, 'player', 'life', null, {});
    expect(elim.pendingPlayerChoice).toBeFalsy();
    expect(elim.stack).toEqual([]);
  });

  it('the rung: `chosenSeatFor` refuses for a departed CONTROLLER, so a re-resolution can never re-park on it', () => {
    const parked = parkGonti(fourSeatState(libs));
    const item = parked.stack[0];
    const dead = withEliminated({ ...parked, pendingPlayerChoice: null }, 'player');
    const res = resolveScriptedItem(dead, item, {});
    expect(res.state.pendingPlayerChoice).toBeFalsy();
    expect(res.state.stack).toEqual([]);
    expect(log(res)).toMatch(/\[Trigger\] "Gonti, Lord of Luxury": PLAYER has left the game — nothing to look at\./);
    // Two seats, both live: the same rung is untouched — one opponent, no
    // choice, the look request exactly as it has always come out.
    const two = resolve(seatedTwoState({ aiLibrary: filler('ai', 5) }), trigger(gonti('player'), 'player', 'etb'));
    expect((two.state || {}).pendingPlayerChoice).toBeUndefined();
    expect(two.requests[0]).toMatchObject({ type: 'lookPick', libraryOwner: 'ai' });
    // The rung hands its look request back with NO state at two seats (the
    // shape every pre-pod pin asserts), seated or seatless, unchanged.
    const seatless = resolve(twoSeatState({ aiLibrary: filler('ai', 5) }), trigger(gonti('player'), 'player', 'etb'));
    expect(two.state).toBeUndefined();
    expect(seatless).toEqual(two);
  });

  // CHANGED in the fix pass (verifier P2), and this is the reason: the first
  // fix APPLIED `payload.rest` for the departed chooser, which re-entered
  // `applyMutations` with a corpse as its controller. `expect(gone.ai3Life)
  // .toBe(33)` was true, but so was `playerLife: -10` for a `CHANGE_LIFE
  // {target:'player'}` tail (after `=== PLAYER leaves the game ===`, and
  // `standingsFor` reads life LIVE at game-over time) and `playerDeckedOut:
  // true` plus a game-loss line for a `DRAW_CARDS {controller:'player'}` tail
  // — the wrong-status-line class this whole block exists to eradicate. The
  // tail of an effect goes with the seat whose effect it was, and says so.
  it("the applier: the departed chooser's atom declines and `payload.rest` goes with it, with a line", () => {
    const parked = applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3']), rest], 'player', {});
    expect(parked.pendingPlayerChoice.payload.rest).toEqual([rest]);
    expect(parked.ai3Life).toBe(40);
    const gone = eliminateSeat(parked, 'player', 'life', null, {});
    expect(gone.pendingPlayerChoice).toBeFalsy();
    expect(gone.ai3Life).toBe(40);                       // the rest went with the seat that owned it
    expect([gone.aiLife, gone.ai2Life]).toEqual([40, 40]);   // the atom declined: nobody chose
    expect(gone.logHistory).toContain('[Request] "Probe": PLAYER has left the game — no player is chosen; the rest of the effect goes with it.');
    expect(gone.logHistory.some(l => /PLAYER chooses again/.test(l))).toBe(false);
  });

  // The two tails the verifier measured, both of which wrote into the seat CR
  // 800.4a clause 1 had already emptied. Nothing after the departure line
  // touches the corpse, in either shape.
  it('the applier: no life total, no draw and no loss stamp is written onto the seat that has left', () => {
    const lifeTail = { type: 'CHANGE_LIFE', target: 'player', amount: -50 };
    const life = eliminateSeat(applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3']), lifeTail], 'player', {}), 'player', 'life', null, {});
    expect(life.playerLife).toBe(40);
    expect(life.logHistory.some(l => /PLAYER life total changes by -50/.test(l))).toBe(false);
    const drawTail = { type: 'DRAW_CARDS', controller: 'player', amount: 2 };
    const draw = eliminateSeat(applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3']), drawTail], 'player', {}), 'player', 'life', null, {});
    expect(draw.playerDeckedOut).toBeFalsy();
    expect(draw.logHistory.some(l => /that's a game loss/.test(l))).toBe(false);
    // Every line about PLAYER after it leaves is the departure itself.
    const after = draw.logHistory.slice(draw.logHistory.findIndex(l => /leaves the game/.test(l)) + 1);
    expect(after.filter(l => /PLAYER/.test(l))).toEqual([
      "PLAYER's cards leave the game: 0 permanent(s), 0 card(s) in hands, libraries, graveyards and exile, 0 spell(s) on the stack.",
      '[Request] "Probe": PLAYER has left the game — no player is chosen; the rest of the effect goes with it.'
    ]);
    // The LIVE chooser is untouched: its own tail still applies exactly once.
    const alive = applyMutations(fourSeatState(), [{ ...choose(['ai2']), controller: 'ai' }, rest], 'ai', {});
    expect(alive.pendingPlayerChoice).toBeUndefined();    // one candidate: answered inline
    expect(alive.ai2Life).toBe(38);                       // the atom
    expect(alive.ai3Life).toBe(33);                       // the rest, exactly once
  });

  // Wave-4 fix pass (verifier P3) — the applier's PARK arm reads liveness too.
  // `seatIsHuman` reads the seat's KIND, so a batch applied for a departed
  // seat opened a fresh question addressed to a corpse; through the resumer's
  // (now removed) tail, a second CHOOSE_PLAYER re-parked one and LEAKED it
  // where the caller runs no second sweep.
  it('the applier: a chooser that has already left is not parked, and a second CHOOSE_PLAYER leaks nothing', () => {
    const dead = withEliminated(fourSeatState(), 'player');
    const one = applyMutations(dead, [choose(['ai', 'ai2', 'ai3']), rest], 'player', {});
    expect(one.pendingPlayerChoice).toBeUndefined();
    expect(one.ai3Life).toBe(40);
    expect(one.logHistory).toEqual(['[Request] "Probe": PLAYER has left the game — no player is chosen; the rest of the effect goes with it.']);
    const bare = applyMutations(dead, [choose(['ai', 'ai2', 'ai3'])], 'player', {});
    expect(bare.logHistory).toEqual(['[Request] "Probe": PLAYER has left the game — no player is chosen; the effect does nothing.']);
    // Two CHOOSE_PLAYERs in one batch — the shape the compiler never emits
    // (abilities.js `if (parked) break;`) and a hand-written batch can. The
    // first parks for a LIVE human; when that human leaves, the settle drops
    // the tail, so the second never re-parks on the corpse.
    const twoAsks = applyMutations(fourSeatState(), [{ ...choose(['ai', 'ai2', 'ai3']), sourceCardName: 'Probe A' }, { ...choose(['ai', 'ai2', 'ai3']), sourceCardName: 'Probe B' }], 'player', {});
    expect(twoAsks.pendingPlayerChoice.sourceCardName).toBe('Probe A');
    const gone = dropRequestsFor(withEliminated(twoAsks, 'player'), 'player', {});
    expect(gone.pendingPlayerChoice).toBeNull();
    expect(gone.logHistory.some(l => /Probe B/.test(l))).toBe(false);
    // Two seats, both live: the applier parks for the human exactly as it did.
    const two = applyMutations(seatedTwoState(), [{ ...choose(['player', 'ai']), controller: 'player' }], 'player', {});
    expect(two.pendingPlayerChoice).toMatchObject({ who: 'player', among: ['player', 'ai'] });
  });

  it('the applier: an empty `rest` says the effect does nothing; a live chooser is still re-parked', () => {
    const bare = applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3'])], 'player', {});
    const gone = dropRequestsFor(withEliminated(bare, 'player'), 'player', {});
    expect(gone.pendingPlayerChoice).toBeNull();
    expect(gone.logHistory).toContain('[Request] "Probe": PLAYER has left the game — no player is chosen; the effect does nothing.');
    // The live-chooser arm is untouched: a stale answer still re-parks.
    const parked = applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3']), rest], 'player', {});
    const stale = withEliminated(parked, 'ai3');
    const again = resumeRequest(stale, stale.pendingPlayerChoice, 'ai3', {});
    expect(again.state.pendingPlayerChoice).toEqual({ ...stale.pendingPlayerChoice, among: ['ai', 'ai2'] });
    expect(again.state.ai3Life).toBe(40);
    // Two seats: one candidate, so the applier answers INLINE and the rest
    // rides along — the arm this fix touches is never entered.
    const two = applyMutations(seatedTwoState(), [{ ...choose(['ai']), controller: 'player' }, { type: 'CHANGE_LIFE', target: 'ai', amount: -7 }], 'player', {});
    expect(two.pendingPlayerChoice).toBeUndefined();
    expect(two.aiLife).toBe(31);                          // -2 from the atom, -7 from the rest
    expect(twoSeatState().aiLife).toBe(40);
  });

  // ─── fix pass 2 (verifier P2): the guard is the ARM's, not the route's
  //
  // The departed-chooser arm of the CHOOSE_PLAYER resumer sat INSIDE
  // `if (!(answered && among.includes(answered)))`, so the one route that
  // does not go through "the answer is stale" — a perfectly VALID answer,
  // arriving for a controller who has since left — skipped it entirely and
  // applied `payload.rest` with the corpse as its controller. That is the
  // exact write the arm exists to remove. Measured before the hoist: the
  // four-seat batch below, resumed with `'ai2'`, took ai3 40 → 33 and logged
  // no departure line at all. Hoisted above the branch, so every answer meets
  // it. No production route reaches the difference (`dropRequestsFor` nulls
  // the slot before anything can answer; Tabletop's `handlePlayerChoice`
  // reads the now-null slot), which is why this is a rule made total and not
  // a behaviour change any shipped path can see.
  it("the applier's resumer: a VALID answer for a chooser that has left is refused too, and the rest goes with it", () => {
    const parked = applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3']), rest], 'player', {});
    expect(parked.pendingPlayerChoice.among).toEqual(['ai', 'ai2', 'ai3']);
    const dead = withEliminated(parked, 'player');
    const answered = resumeRequest(dead, dead.pendingPlayerChoice, 'ai2', {});
    expect(answered.state.ai2Life).toBe(40);              // the atom declined: nobody chose
    expect(answered.state.ai3Life).toBe(40);              // the rest went with the seat that owned it
    expect([answered.state.playerLife, answered.state.aiLife]).toEqual([40, 40]);
    expect(answered.state.logHistory[answered.state.logHistory.length - 1])
      .toBe('[Request] "Probe": PLAYER has left the game — no player is chosen; the rest of the effect goes with it.');
    // …and every OTHER key of the state is untouched, deep: refusing writes
    // nothing but its line and the emptied slot.
    expect(answered.state).toEqual({
      ...dead,
      pendingPlayerChoice: null,
      logHistory: [...dead.logHistory, '[Request] "Probe": PLAYER has left the game — no player is chosen; the rest of the effect goes with it.']
    });
    // An empty tail says so, same arm, same route.
    const bare = applyMutations(fourSeatState(), [choose(['ai', 'ai2', 'ai3'])], 'player', {});
    const deadBare = withEliminated(bare, 'player');
    expect(resumeRequest(deadBare, deadBare.pendingPlayerChoice, 'ai2', {}).state.logHistory)
      .toContain('[Request] "Probe": PLAYER has left the game — no player is chosen; the effect does nothing.');
    // TWO SEATS, a LIVE human chooser answering validly: the arm is never
    // entered and the whole state is byte-identical to the pre-hoist answer —
    // a DEEP pin, not a `toMatchObject` (the wave-4 verifier's P5: the
    // two-seat halves of this block were all shallow).
    const start = seatedTwoState();
    const twoParked = applyMutations(start, [{ ...choose(['player', 'ai']), controller: 'player' }, { type: 'CHANGE_LIFE', target: 'ai', amount: -7 }], 'player', {});
    expect(twoParked).toEqual({
      ...start,
      logHistory: ['"Probe": PLAYER chooses a player.'],
      pendingPlayerChoice: {
        type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'discard',
        among: ['player', 'ai'], sourceCardName: 'Probe', prompt: null,
        resumeKey: CHOOSE_PLAYER_KEY,
        payload: { rest: [{ type: 'CHANGE_LIFE', target: 'ai', amount: -7 }], innerResumeKey: INNER },
        audience: 'player', remainingSeats: [], answers: [], mode: 'simultaneous'
      }
    });
    const twoAnswered = resumeRequest(twoParked, twoParked.pendingPlayerChoice, 'ai', {});
    expect(twoAnswered.state).toEqual({
      ...start,
      aiLife: 31,                                          // -2 from the atom, -7 from the rest
      lifeLostThisTurn: { player: 0, ai: 9 },
      logHistory: ['"Probe": PLAYER chooses a player.', 'AI life total changes by -2 (New: 38 HP).', 'AI life total changes by -7 (New: 31 HP).'],
      pendingPlayerChoice: null
    });
  });

  // Wave-4 fix pass (verifier P4) — the FOURTH arm, which the first fix's own
  // summary claimed to have covered and had not; it was declared as deferred
  // in NEXT_SESSION §N4, now closed. Chaos Defiler chains one `cardPick` per
  // opponent's field, and `dropRequestsFor`'s addressee arm settles the open
  // one with no answers, so the departed controller was handed the NEXT
  // field's pick — re-parked on a corpse (LEAKED through `dropRequestsFor`,
  // which runs no second sweep) and logged after the departure line.
  it('Chaos Defiler: a controller that has left picks no further field, and nothing is destroyed', () => {
    const boards = {
      aiBattlefield: [card('Sol Ring', 'Artifact', '', { owner: 'ai', instanceId: 'ai_sol', cmc: 1 })],
      ai2Battlefield: [card('Serra Angel', 'Creature — Angel', '', { owner: 'ai2', instanceId: 'ai2_serra', cmc: 5 })],
      ai3Battlefield: [card('Mind Stone', 'Artifact', '', { owner: 'ai3', instanceId: 'ai3_mind', cmc: 2 })]
    };
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const first = resolve(fourSeatState(boards), trigger(defiler('player'), 'player', 'etb'));
    expect(first.state.pendingCardPick).toMatchObject({ zone: 'ai2Battlefield', resumeKey: 'chaosDefiler', controller: 'player' });
    const gone = dropRequestsFor(withEliminated(first.state, 'player'), 'player', {});
    expect(gone.pendingCardPick).toBeNull();
    expect(gone.logHistory).toContain('[Trigger] "Chaos Defiler": PLAYER has left the game — nothing more is chosen and nothing is destroyed.');
    expect(gone.logHistory.some(l => /choose a nonland permanent AI3 controls/.test(l))).toBe(false);
    expect(['ai', 'ai2', 'ai3'].map(s => gone[`${s}Graveyard`].length)).toEqual([0, 0, 0]);
    // Through the production path the same holds, and no slot survives.
    const elim = eliminateSeat(first.state, 'player', 'life', null, {});
    expect(elim.pendingCardPick).toBeFalsy();
    expect(elim.logHistory).toContain('[Trigger] "Chaos Defiler": PLAYER has left the game — nothing more is chosen and nothing is destroyed.');
    expect(elim.logHistory.some(l => /" is destroyed at random\./.test(l))).toBe(false);
    expect(['ai', 'ai2', 'ai3'].map(s2 => elim[`${s2}Graveyard`].length)).toEqual([0, 0, 0]);
    // Two seats never reach the resumer at all: that rung hands back ONE
    // `cardPick` with `action: 'destroy'` and no `resumeKey`, so there is no
    // chain — the shape every pre-pod pin asserts, unchanged.
    const two = resolve(twoSeatState({ aiBattlefield: [card('Serra Angel', 'Creature — Angel', '', { owner: 'ai', instanceId: 'ai_serra', cmc: 5 })] }),
      trigger(defiler('player'), 'player', 'etb'));
    expect(two.requests[0].resumeKey).toBeUndefined();
    expect(two.requests[0]).toMatchObject({ action: 'destroy', zone: 'aiBattlefield' });
  });

  // Wave-4 fix pass (verifier P5) — HAS LEFT is the `eliminated` stamp, never
  // "not in `liveSeats`". The two read the same for a seat the state seats
  // and differ for an id it does not: `liveSeats` filters `seatsOf`, so a
  // controller of `'ai2'` on the SEATLESS two-key state (the coverage
  // report's shape, and a hundred rung fixtures) was refused with `AI2 has
  // left the game` — a line that is false, for a shape that used to decide
  // by policy and read a library. `auras.js` had already chosen `isEliminated`
  // for exactly this reason; both halves now read the same rule.
  it('an id the state does not seat is NOT a corpse: the seatless rung reads as it always has', () => {
    const seatless = twoSeatState({ aiLibrary: filler('ai', 4) });
    const res = resolve(seatless, trigger(gonti('ai2'), 'ai2', 'etb'));
    expect(log(res)).not.toMatch(/has left the game/);
    expect(log(res)).toMatch(/AI2 looks at the top 4 card\(s\) of AI's library/);
    // …while a seat the state DOES seat, and that is stamped eliminated,
    // still refuses — the arm this rule is for.
    const dead = withEliminated(fourSeatState({ aiLibrary: filler('ai', 4) }), 'ai2');
    const gone = resolve(dead, trigger(gonti('ai2'), 'ai2', 'etb'));
    expect(log(gone)).toMatch(/\[Trigger\] "Gonti, Lord of Luxury": AI2 has left the game — nothing to look at\./);
    expect(gone.state.aiLibrary).toHaveLength(4);
  });

  it('Forbidden Orchard: a payer that has left creates no Spirit and is not asked again (CR 800.4a)', () => {
    const parked = applyTapPlanSacrifices(fourSeatState(), orchardPlan, 'player', {});
    expect(parked.pendingPlayerChoice.resumeKey).toBe('orchardSpirit');
    const gone = dropRequestsFor(withEliminated(parked, 'player'), 'player', {});
    expect(gone.pendingPlayerChoice).toBeNull();
    expect(SEATS.every(seat => (gone[`${seat}Battlefield`] || []).length === 0)).toBe(true);
    expect(gone.logHistory).toEqual([
      '[Mana] "Forbidden Orchard": PLAYER chooses an opponent.',
      '[Mana] "Forbidden Orchard": PLAYER has left the game — no opponent is chosen; nothing is created.'
    ]);
    // The human chair AI-PLAYED never parks at all: the policy decides at tap
    // time, so this arm is not on that seat's path.
    const chair = fourSeatState();
    const played = applyTapPlanSacrifices({ ...chair, ai3Life: 4, seats: { ...chair.seats, player: { kind: 'ai', personaId: 'nissa' } } }, orchardPlan, 'player', {});
    expect(played.pendingPlayerChoice).toBeUndefined();
    expect(played.ai3Battlefield).toHaveLength(1);
    // Two seats: the sole opponent, inline, unchanged.
    const two = applyTapPlanSacrifices(seatedTwoState(), orchardPlan, 'player', {});
    expect(two.pendingPlayerChoice).toBeUndefined();
    expect(two.aiBattlefield).toHaveLength(1);
    expect(two.logHistory).toEqual([
      '[Mana] "Forbidden Orchard": AI creates a Spirit Token.',
      'AI creates 1 "Spirit Token" token(s) on the Battlefield.'
    ]);
  });
});

// ═══════════════ an Aura whose stamped player has left (§0.4 R14)

// Wave-4 fix, the verifier's PROBLEM 3. 3B stamps `attachedToPlayer` on the
// stack item at CAST time, so the named seat can leave while the Aura is
// still on the stack. The rung guarded its whole choice block on
// `!isSeatId(item.attachedToPlayer)`, so a stamp was never handed to
// `chosenSeatFor` and its liveness was never read; `attachAuraOnResolve`
// honoured it unconditionally; and `sweepOrphanedAuras` returned null for
// every player-attached Aura, so the Curse sat on the battlefield attached to
// a corpse — a permanent no trigger can ever see (`events.js` compares
// `attachedToPlayer` to a LIVE controller) and that CR 704.5m could not
// remove. `elimination.js` clause 4 already bins the Curses ON the
// battlefield when their player departs; this is the stack half of that rule.
describe('wave 4 — an "enchant player" Aura whose stamped seat has left enchants no one and is swept (CR 704.5m)', () => {
  const opulence = (seat) => card('Curse of Opulence', 'Enchantment — Aura Curse', CURSE_OF_OPULENCE, { owner: seat, instanceId: `${seat}_opulence`, cmc: 1 });

  it('the cast-time stamp naming a departed seat is refused; the Curse enters unattached and the sweep bins it', () => {
    const s = withEliminated(fourSeatState(), 'ai3');
    const res = resolve(s, spellItem(opulence('ai'), 'ai', { attachedToPlayer: 'ai3' }));
    expect(res.state.pendingPlayerChoice).toBeUndefined();   // an AI controller is never asked
    const entered = res.state.aiGraveyard.find(c => c.name === 'Curse of Opulence');
    expect(entered).toMatchObject({ name: 'Curse of Opulence' });
    expect(entered.attachRefused).toBeUndefined();
    expect(entered.attachedToPlayer).toBeUndefined();
    expect(log(res)).toMatch(/\[Aura\] "Curse of Opulence": AI3 has left the game — it enchants no one and the CR 704\.5m sweep puts it into the graveyard\./);
    const swept = sweepOrphanedAuras(res.state);
    expect(swept.aiBattlefield).toEqual([]);
    expect(swept.aiGraveyard.map(c => c.name)).toEqual(['Curse of Opulence']);
    expect(swept.logHistory.some(line => /the player it would enchant has left the game/.test(line))).toBe(true);
  });

  it('a Curse already on the battlefield attached to a seat that left is swept too, whatever route put it there', () => {
    // A scenario load / reanimation / enactor mutation reaches the
    // battlefield with no attachment step; elimination.js only unstamps the
    // Curses it can see as the seat departs.
    const s = withEliminated(fourSeatState({ ai2Battlefield: [hex('ai2', 'ai3')] }), 'ai3');
    const swept = sweepOrphanedAuras(s);
    expect(swept.ai2Battlefield).toEqual([]);
    expect(swept.ai2Graveyard.map(c => c.name)).toEqual(['Maddening Hex']);
    expect(swept.logHistory.join('\n')).toMatch(/the player it enchanted has left the game/);
    // A LIVE player keeps it, at four seats and at two — the same reference
    // back when nothing changed.
    const live = fourSeatState({ ai2Battlefield: [hex('ai2', 'player')] });
    expect(sweepOrphanedAuras(live)).toBe(live);
    const two = seatedTwoState({ aiBattlefield: [hex('ai', 'player')] });
    expect(sweepOrphanedAuras(two)).toBe(two);
    // An id the state does not seat at all reads exactly as it always has.
    const foreign = twoSeatState({ aiBattlefield: [hex('ai', 'ai2')] });
    expect(sweepOrphanedAuras(foreign)).toBe(foreign);
  });

  it('a LIVE stamp is read, not re-decided, and two seats are byte-identical', () => {
    const four = resolve(fourSeatState(), spellItem(opulence('ai'), 'ai', { attachedToPlayer: 'ai3' }));
    expect(four.state.aiBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai3', attachedToName: 'AI3' });
    expect(four.state.aiBattlefield[0].attachRefused).toBeUndefined();
    // Two seats: the stamp of the one opponent and no stamp at all resolve to
    // the same card, the same log — the pre-fix answer.
    const stamped = resolve(seatedTwoState(), spellItem(opulence('player'), 'player', { attachedToPlayer: 'ai' }));
    const bare = resolve(seatedTwoState(), spellItem(opulence('player'), 'player'));
    expect(stamped.state.playerBattlefield).toEqual(bare.state.playerBattlefield);
    expect(stamped.state.logHistory).toEqual(bare.state.logHistory);
    expect(bare.state.playerBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai', attachedToName: 'AI' });
    expect(log(bare)).toMatch(/"Curse of Opulence" resolves and enters the Battlefield attached to "AI"\./);
    // `attachAuraOnResolve` itself: the pure transformer reads liveness too.
    expect(attachAuraOnResolve(opulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3' }, fourSeatState()).attachedToPlayer).toBe('ai3');
    expect(attachAuraOnResolve(opulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3' }, withEliminated(fourSeatState(), 'ai3')))
      .toMatchObject({ attachRefused: 'departed' });
    expect(attachAuraOnResolve(opulence('ai'), { controller: 'ai' }, twoSeatState()).attachedToPlayer).toBe('player');
  });

  // Wave-4 fix pass (verifier P1) — the rung's `refused` arm set only the LOG
  // LINE. `auraItem` stayed the unstamped item, so `attachAuraOnResolve` fell
  // to its own default — the controller's FIRST live opponent — and the Curse
  // entered attached to a seat NOBODY chose, on a live player the CR 704.5m
  // sweep had no reason to bin. Two consecutive lines then contradicted each
  // other: `…enters the Battlefield attached to "AI".` immediately followed
  // by `…it enchants no one and the CR 704.5m sweep puts it into the
  // graveyard.` The refusal now rides on the item as `attachRefused` and
  // `attachAuraOnResolve` honours it before it reads any stamp.
  it("a refused choice enters attached to NOBODY — the enters line and the [Aura] line agree", () => {
    // The human's Curse parks its choice, then the human leaves: the exact
    // public entry point (`dropRequestsFor`) the controller-liveness arm was
    // written for.
    const item = spellItem(opulence('player'), 'player');
    const parked = resolveScriptedItem(stacked(fourSeatState(), item), item, {});
    expect(parked.state.pendingPlayerChoice).toMatchObject({ purpose: 'curse', among: ['player', 'ai', 'ai2', 'ai3'] });
    const gone = dropRequestsFor(withEliminated(parked.state, 'player'), 'player', {});
    const entered = gone.playerGraveyard.find(c => c.name === 'Curse of Opulence');
    expect(entered).toMatchObject({ name: 'Curse of Opulence' });
    expect(entered.attachRefused).toBeUndefined();
    expect(entered.attachedToPlayer).toBeUndefined();
    expect(entered.attachedToName).toBeUndefined();
    expect(gone.logHistory).toContain('[Stack Resolve] "Curse of Opulence" resolves and enters the Battlefield.');
    expect(gone.logHistory.some(l => /enters the Battlefield attached to/.test(l))).toBe(false);
    expect(gone.logHistory).toContain('[Aura] "Curse of Opulence": PLAYER has left the game — it enchants no one and the CR 704.5m sweep puts it into the graveyard.');
    const swept = sweepOrphanedAuras(gone);
    expect(swept.playerBattlefield).toEqual([]);
    expect(swept.playerGraveyard.map(c => c.name)).toEqual(['Curse of Opulence']);
    // The pure transformer honours a refusal carried on the item, whatever a
    // stale stamp beside it says, at four seats and at two.
    const stale = attachAuraOnResolve(opulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3', attachRefused: 'departed' }, fourSeatState());
    expect(stale.attachRefused).toBe('departed');
    expect(stale.attachedToPlayer).toBeUndefined();
    const nobody = attachAuraOnResolve(opulence('player'), { controller: 'player', attachRefused: 'nobody' }, seatedTwoState());
    expect(nobody.attachRefused).toBe('nobody');
    expect(nobody.attachedToPlayer).toBeUndefined();
    // Two seats never carry one: the rung's choice block is gated on `inPod`,
    // so the sole opponent is attached exactly as it always was.
    const two = resolve(seatedTwoState(), spellItem(opulence('player'), 'player'));
    expect(two.state.playerBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai', attachedToName: 'AI' });
    expect(two.state.playerBattlefield[0].attachRefused).toBeUndefined();
  });

  it('the human is still asked when nothing is stamped, and a stamped seat that is merely NOT a candidate is untouched', () => {
    const res = resolve(withEliminated(fourSeatState(), 'ai3'), spellItem(opulence('player'), 'player'));
    expect(res.state.pendingPlayerChoice).toMatchObject({ purpose: 'curse', among: ['player', 'ai', 'ai2'] });
    // "Enchant opponent" stamped with the CONTROLLER (never a candidate) is
    // a live seat: honoured, not refused — liveness, not candidacy.
    const self = resolve(fourSeatState(), spellItem(card('Ban of Creatures', 'Enchantment — Aura', ENCHANT_OPPONENT, { owner: 'ai', instanceId: 'ai_ban' }), 'ai', { attachedToPlayer: 'ai' }));
    expect(self.state.aiBattlefield[0]).toMatchObject({ attachedToPlayer: 'ai', attachedToName: 'AI' });
  });

  // ─── fix pass 2 (verifier P1): the CARD's own stale stamp, not the item's
  //
  // Every refusal test above hands `attachAuraOnResolve` a CLEAN card, so
  // `{ ...card, attachRefused }` looked like "attached to nothing". It is not,
  // for a card that has been attached BEFORE: the entry scrub in mutations.js
  // deliberately excludes `attachedTo`/`attachedToName` (they are the
  // attachment an entry is MAKING, handed in by the caller), so a Curse that
  // attached, left the battlefield and was recast still carries its old
  // stamps in hand — `applyMutations(s, [MOVE_CARD → hand])` on an attached
  // Curse is measured below and keeps both. The enters-line reads
  // `attachedToName`, so the log printed
  //   … enters the Battlefield attached to "AI2".
  //   [Aura] …: PLAYER has left the game — it enchants no one …
  // back to back, and the permanent sat stamped onto a live seat nobody chose
  // until the same SBA pass swept it. All three refusal arms strip the stamps
  // now, so the two lines can never disagree.
  describe('a refusal strips the CARD\'s own stale attachment stamp — the enters-line cannot contradict the [Aura] line', () => {
    // The stamps a previous attachment left on the card itself.
    const staleOpulence = (seat) => ({ ...opulence(seat), attachedToPlayer: 'ai2', attachedToName: 'AI2' });

    it('the zone change that produces the shape really does keep both stamps', () => {
      const attached = { ...opulence('player'), attachedToPlayer: 'ai2', attachedToName: 'AI2' };
      const bounced = applyMutations(fourSeatState({ playerBattlefield: [attached] }),
        [{ type: 'MOVE_CARD', cardId: attached.instanceId, to: 'hand' }], 'player', {});
      expect(bounced.playerHand[0]).toMatchObject({ attachedToPlayer: 'ai2', attachedToName: 'AI2' });
    });

    it('four seats, the item-carried refusal: the human leaves mid-choice and the Curse enters attached to nothing', () => {
      const item = spellItem(staleOpulence('player'), 'player');
      const parked = resolveScriptedItem(stacked(fourSeatState(), item), item, {});
      expect(parked.state.pendingPlayerChoice).toMatchObject({ purpose: 'curse', among: ['player', 'ai', 'ai2', 'ai3'] });
      const gone = dropRequestsFor(withEliminated(parked.state, 'player'), 'player', {});
      const entered = gone.playerGraveyard.find(c => c.name === 'Curse of Opulence');
      expect(entered).toMatchObject({ name: 'Curse of Opulence' });
    expect(entered.attachRefused).toBeUndefined();
      expect(entered.attachedToPlayer).toBeUndefined();
      expect(entered.attachedToName).toBeUndefined();
      expect(entered.attachedTo).toBeUndefined();
      // The two lines agree, and no live seat was enchanted by a choice
      // nobody made.
      expect(gone.logHistory).toContain('[Stack Resolve] "Curse of Opulence" resolves and enters the Battlefield.');
      expect(gone.logHistory.some(l => /enters the Battlefield attached to/.test(l))).toBe(false);
      expect(gone.logHistory).toContain('[Aura] "Curse of Opulence": PLAYER has left the game — it enchants no one and the CR 704.5m sweep puts it into the graveyard.');
      const swept = sweepOrphanedAuras(gone);
      expect(swept.playerBattlefield).toEqual([]);
      expect(swept.playerGraveyard.map(c => c.name)).toEqual(['Curse of Opulence']);
      expect(swept.logHistory.some(line => /the player it would enchant has left the game/.test(line))).toBe(true);
    });

    it('four seats, the departed-STAMP arm: the item names a corpse and the card names its old host', () => {
      const s = withEliminated(fourSeatState(), 'ai3');
      const res = resolve(s, spellItem(staleOpulence('ai'), 'ai', { attachedToPlayer: 'ai3' }));
      const entered = res.state.aiGraveyard.find(c => c.name === 'Curse of Opulence');
      expect(entered).toMatchObject({ name: 'Curse of Opulence' });
    expect(entered.attachRefused).toBeUndefined();
      expect(entered.attachedToPlayer).toBeUndefined();
      expect(entered.attachedToName).toBeUndefined();
      expect(log(res)).toContain('[Stack Resolve] "Curse of Opulence" resolves and enters the Battlefield.');
      expect(log(res)).not.toMatch(/enters the Battlefield attached to/);
    });

    // The protection arm is the one refusal a TWO-SEAT game reaches: the
    // other two need a pod (the rung's choice block is gated on `inPod`, and
    // a two-seat elimination is game over). It had the identical hole, so
    // this half is a two-player fix and is declared as one.
    it('two seats, the protection arm: a recast Curse on a protected opponent enters attached to nothing', () => {
      const s = stampPlayerProtection(seatedTwoState(), 'ai', { everything: true, source: "Teferi's Protection" });
      const res = resolve(s, spellItem(staleOpulence('player'), 'player'));
      const entered = res.state.playerGraveyard[0];
      expect(entered).toMatchObject({ name: 'Curse of Opulence' });
      expect(entered.attachRefused).toBeUndefined();
      expect(entered.attachedToPlayer).toBeUndefined();
      expect(entered.attachedToName).toBeUndefined();
      expect(log(res)).toContain('[Stack Resolve] "Curse of Opulence" resolves and enters the Battlefield.');
      expect(log(res)).not.toMatch(/attached to "AI2"/);
      const swept = sweepOrphanedAuras(res.state);
      expect(swept.playerBattlefield).toEqual([]);
      expect(swept.playerGraveyard.map(c => c.name)).toEqual(['Curse of Opulence']);
      // A CLEAN card on the same protected seat is unchanged — the only thing
      // this fix moves is the stale stamp.
      const clean = resolve(s, spellItem(opulence('player'), 'player'));
      expect(clean.state.playerGraveyard[0]).toEqual(entered);
      expect(clean.state.logHistory).toEqual(res.state.logHistory);
    });

    // The pure transformer, all three arms, on a card that carries the stamps
    // — and the unrefused arm still stamps exactly as it always did.
    it('`attachAuraOnResolve`: every refusal returns one shape, at four seats and at two', () => {
      // "Attached to nothing" is the ABSENCE of all three keys, deep — the
      // refused card is the bare Curse plus its reason and nothing else.
      const nothing = (c, why, base) => expect(c).toEqual({ ...base, attachRefused: why });
      nothing(attachAuraOnResolve(staleOpulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3', attachRefused: 'nobody' }, fourSeatState()), 'nobody', opulence('ai'));
      nothing(attachAuraOnResolve(staleOpulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3' }, withEliminated(fourSeatState(), 'ai3')), 'departed', opulence('ai'));
      nothing(attachAuraOnResolve(staleOpulence('player'), { controller: 'player' },
        stampPlayerProtection(seatedTwoState(), 'ai', { everything: true })), 'protection', opulence('player'));
      // A stale `attachedTo` (a permanent host from a previous life) goes the
      // same way: one shape for "attached to nothing", whichever arm made it.
      nothing(attachAuraOnResolve({ ...opulence('ai'), attachedTo: 'ai_bear', attachedToName: 'Bear' },
        { controller: 'ai', attachRefused: 'nobody' }, fourSeatState()), 'nobody', opulence('ai'));
      // Unrefused: the stamp is REPLACED, never merged with the stale one.
      const live = attachAuraOnResolve(staleOpulence('ai'), { controller: 'ai', attachedToPlayer: 'ai3' }, fourSeatState());
      expect(live).toMatchObject({ attachedToPlayer: 'ai3', attachedToName: 'AI3' });
      expect(live.attachRefused).toBeUndefined();
      // Two seats, both live and unprotected: byte-identical to the pre-fix
      // answer — the whole card, deep.
      const two = attachAuraOnResolve(opulence('player'), { controller: 'player' }, seatedTwoState());
      expect(two).toEqual({ ...opulence('player'), attachedToPlayer: 'ai', attachedToName: 'AI' });
    });
  });
});

// ═══════════════ re-entry while a choice is open

describe("3E — a resolver re-entered while the SAME item's choice is open decides nothing; another item's open choice takes the policy", () => {
  const libs = { aiLibrary: filler('ai', 5), ai2Library: filler('ai2', 5), ai3Library: filler('ai3', 9) };

  it('Gonti parked and resolved again: the same state back, no look, nothing consumed', () => {
    const parked = resolve(fourSeatState(libs), trigger(gonti('player'), 'player', 'etb')).state;
    expect(parked.pendingPlayerChoice).toMatchObject({ payload: { itemId: parked.stack[0].instanceId } });
    const again = resolveScriptedItem(parked, parked.stack[0], {});
    expect(again.handled).toBe(true);
    expect(again.requests).toBeUndefined();
    expect(again.state).toBe(parked);
  });

  it("another item's choice is open: the Esix rule — Gonti decides by policy (the largest library) and leaves that choice alone", () => {
    const other = {
      type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'librarySteal', among: ['ai', 'ai2', 'ai3'],
      sourceCardName: 'Other', resumeKey: 'rungChosenSeat', payload: { itemId: 'someone_else_item', stamp: 'chosenSeat' },
      audience: 'player', remainingSeats: [], answers: [], mode: 'simultaneous'
    };
    const s = fourSeatState({ ...libs, pendingPlayerChoice: other });
    const res = resolve(s, trigger(gonti('player'), 'player', 'etb'));
    expect(res.requests[0]).toMatchObject({ type: 'lookPick', libraryOwner: 'ai3' });
    if (res.state) expect(res.state.pendingPlayerChoice).toBe(other);
  });
});

// ═══════════════ poolFor: the cross-seat lookup is a pod-only branch

describe('3E — poolFor: the cross-seat lookup for a stripped candidate set is a pod-only branch', () => {
  it('two seats (seatless and seated): a candidate that changed piles while the pick was open still reads as gone — byte-identical to before', () => {
    const a = creature('player', 'A');
    const b = creature('player', 'B');
    const req = { zone: 'playerBattlefield', candidateIds: [a.instanceId, b.instanceId] };
    expect(poolFor(twoSeatState({ playerBattlefield: [a], aiBattlefield: [b] }), req)).toEqual([a]);
    expect(poolFor(seatedTwoState({ playerBattlefield: [a], aiBattlefield: [b] }), req)).toEqual([a]);
  });
  it("a pod: the ids `zone` does not hold are found in the other seats' piles of the same suffix, in seat order", () => {
    const a = creature('ai', 'A');
    const b = creature('ai2', 'B');
    const c = creature('ai3', 'C');
    const s = fourSeatState({ aiGraveyard: [a], ai2Graveyard: [b], ai3Graveyard: [c] });
    expect(poolFor(s, { zone: 'aiGraveyard', candidateIds: [a.instanceId, b.instanceId, c.instanceId] })).toEqual([a, b, c]);
    expect(poolFor(s, { zone: 'aiBattlefield', candidateIds: [a.instanceId] })).toEqual([]);
  });
});

// ═══════════════ Burning-Rune Demon in the AI-vs-AI harness (recorded deviation)

describe('3E — Burning-Rune Demon in the 0.8.0 AI-vs-AI harness (the recorded two-seat deviation): an AI-played player chair decides inline', () => {
  const libFor = (seat) => [
    card('Big', 'Sorcery', '', { owner: seat, instanceId: `${seat}_big`, cmc: 6 }),
    card('Small', 'Instant', '', { owner: seat, instanceId: `${seat}_small`, cmc: 1 }),
    card('Mid', 'Sorcery', '', { owner: seat, instanceId: `${seat}_mid`, cmc: 3 })
  ];
  const aiPlayedChair = { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'jace' } };

  it("two seats, the player chair AI-played: no chooseOne — the LOWER mana value reaches the AI's hand (the table's auto-answer used to pick option 0, the higher)", () => {
    const s = twoSeatState({ aiLibrary: libFor('ai'), seats: aiPlayedChair, turnOrder: ['player', 'ai'] });
    const res = resolve(s, trigger(demon('ai'), 'ai', 'etb'));
    expect(res.requests).toBeUndefined();
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Mid']);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Big']);
    expect(log(res)).toMatch(/AI reveals "Big" and "Mid" — PLAYER puts "Mid" into the AI's hand and "Big" into its graveyard\./);
  });

  it('the same two seats with a human in the chair: the chooseOne, exactly as before', () => {
    const s = twoSeatState({ aiLibrary: libFor('ai'), seats: DEFAULT_SEATS, turnOrder: ['player', 'ai'] });
    const res = resolve(s, trigger(demon('ai'), 'ai', 'etb'));
    expect(res.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', sourceCardName: 'Burning-Rune Demon' });
    expect(res.requests[0].labels[0]).toBe('"Big" to the AI\'s hand — "Mid" to its graveyard');
  });
});
