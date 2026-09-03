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
// Fixtures are hand-built (§11.5); the shared `aim-seats` / `choose-player`
// fixtures of 3C / 3D land in the same wave and are wired by the integrator.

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
import { applyMutations, applyTapPlanSacrifices } from '../mutations';
import { resumeRequest } from '../requests';
import { registerResumer, unregisterResumer } from '../resumers';
import { fireTriggers } from '../../services/triggers';
import { aimSeats, aimOrder, aimFieldKeys } from '../polarity';
import { attachAuraOnResolve, enchantAudience } from '../auras';
import { emitEvent } from '../events';
import { compileAbilities } from '../abilities';
import { DEFAULT_SEATS } from '../seats';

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
    expect(req.optionMutations[1]).toEqual([{
      type: 'CHANGE_LIFE', target: 'ai2', amount: -3, isDamage: true,
      sourceCard: { name: 'Lightning Bolt', typeLine: 'Instant', instanceId: 'player_bolt' }, sourceSide: 'player'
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
    expect(res.requests[0].optionMutations[0].map(m => m.type)).toEqual(['MOVE_CARD', 'MOVE_CARD', 'SHUFFLE_LIBRARY']);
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
});

// ═══════════════════════════════════════════════ the CHOOSE_PLAYER applier

describe('3E — the CHOOSE_PLAYER pseudo-mutation: the human parks with the rest, an AI answers inline', () => {
  // A stand-in for 3D's 'compiledAudience' resumer: the atom becomes a life
  // change for the chosen seat, then `payload.rest` applies.
  const KEY = 'testCompiledAudience';
  beforeEach(() => {
    registerResumer(KEY, (request, ctx) => ({
      decide: () => null,
      settle: (state, answers) => {
        const chosen = answers[0].answer;
        return applyMutations(
          { ...state, logHistory: [...state.logHistory, `[test] ${request.sourceCardName}: ${chosen} chosen`] },
          [{ type: 'CHANGE_LIFE', target: chosen, amount: request.payload.atom.amount }, ...(request.payload.rest || [])],
          request.controller, ctx || {});
      }
    }));
  });
  afterEach(() => unregisterResumer(KEY));
  const choose = (controller, over = {}) => ({
    type: 'CHOOSE_PLAYER', controller, purpose: 'drain', among: SEATS.filter(s => s !== controller),
    resumeKey: KEY, sourceCardName: 'Test Drain', payload: { atom: { kind: 'life', amount: -2 } }, ...over
  });
  const gain = (seat) => ({ type: 'CHANGE_LIFE', target: seat, amount: 2 });

  it('the human parks pendingPlayerChoice carrying the REST of the batch, applies nothing after it', () => {
    const s = applyMutations(fourSeatState(), [choose('player'), gain('player'), { type: 'LOG_MESSAGE', message: 'after' }], 'player', {});
    expect(s.playerLife).toBe(40);
    const parked = s.pendingPlayerChoice;
    expect(parked).toMatchObject({
      type: 'choosePlayer', who: 'player', controller: 'player', purpose: 'drain', among: ['ai', 'ai2', 'ai3'],
      sourceCardName: 'Test Drain', resumeKey: KEY, audience: 'player', remainingSeats: [], answers: [], mode: 'simultaneous'
    });
    expect(parked.payload).toEqual({ atom: { kind: 'life', amount: -2 }, rest: [gain('player'), { type: 'LOG_MESSAGE', message: 'after' }] });
    expect(s.logHistory).toEqual(['"Test Drain": PLAYER chooses a player.']);
    expect(JSON.parse(JSON.stringify(parked))).toEqual(parked);
  });

  it("resumed with 'ai3', the atom applies to ai3 and then the rest", () => {
    const s = applyMutations(fourSeatState(), [choose('player'), gain('player')], 'player', {});
    const resumed = resumeRequest(s, s.pendingPlayerChoice, 'ai3', {});
    expect(resumed.request).toBeNull();
    expect(resumed.state.pendingPlayerChoice).toBeNull();
    expect(resumed.state.ai3Life).toBe(38);
    expect(resumed.state.playerLife).toBe(42);
    expect(resumed.state.aiLife).toBe(40);
    expect(resumed.state.logHistory).toContain('[test] Test Drain: ai3 chosen');
  });

  it('an AI controller never parks: the policy answers and the rest applies in the same call', () => {
    const s = applyMutations(fourSeatState({ playerLife: 25, aiLife: 40, ai3Life: 30 }), [choose('ai2'), gain('ai2')], 'ai2', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.playerLife).toBe(23);   // the lowest life
    expect(s.ai2Life).toBe(42);
  });

  it('one live candidate answers inline for the human; an eliminated seat is never among the candidates', () => {
    const s = applyMutations(withEliminated(withEliminated(fourSeatState(), 'ai'), 'ai3'), [choose('player'), gain('player')], 'player', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.ai2Life).toBe(38);
    expect(s.playerLife).toBe(42);
  });

  it('no resumer registered: the choice is discarded with a line and the rest still applies', () => {
    const s = applyMutations(fourSeatState(), [choose('player', { resumeKey: 'nobodyRegisteredThis' }), gain('player')], 'player', {});
    expect(s.pendingPlayerChoice).toBeUndefined();
    expect(s.playerLife).toBe(42);
    expect(s.logHistory).toContain('[Request] no resumer for nobodyRegisteredThis — the choice is discarded.');
  });
});

// ═══════════════════════════════════════════════════════════ aimSeats

describe('3E — aimSeats: live seats in the aim order; aimOrder / aimFieldKeys are its two-seat readings', () => {
  const harm = [{ kind: 'destroy', target: 'creature' }];
  const gift = [{ kind: 'targetGrant', keywords: ['double strike'], target: 'creature' }];
  const s = () => withEliminated(fourSeatState({
    aiBattlefield: [creature('ai', 'Bear')],
    ai2Battlefield: [creature('ai2', 'Dragon', { power: '6', toughness: '6' }), creature('ai2', 'Wyrm', { power: '5', toughness: '5' })],
    ai3Battlefield: [creature('ai3', 'Titan', { power: '9', toughness: '9' })]
  }), 'ai3');

  it('harm: the opponents first, the largest live board leading, then the controller; the eliminated seat absent', () => {
    expect(aimSeats(null, harm, 'player', s())).toEqual(['ai2', 'ai', 'player']);
  });
  it('gift: the controller first', () => {
    expect(aimSeats(null, gift, 'player', s())).toEqual(['player', 'ai2', 'ai']);
  });
  it('printed restrictions are rules', () => {
    expect(aimSeats({ opponentOnly: true }, gift, 'player', s())).toEqual(['ai2', 'ai']);
    expect(aimSeats({ ownSideOnly: true }, harm, 'ai2', s())).toEqual(['ai2']);
    expect(aimSeats(null, harm, 'ai2', s())).toEqual(['ai', 'player', 'ai2']);
  });
  it('two seats, and no state at all, read exactly aimOrder', () => {
    expect(aimSeats(null, harm, 'player', twoSeatState())).toEqual(['ai', 'player']);
    expect(aimSeats(null, harm, 'ai', null)).toEqual(['player', 'ai']);
    expect(aimOrder(null, gift, 'ai')).toEqual(['ai', 'player']);
    expect(aimFieldKeys(null, harm, 'player')).toEqual(['aiBattlefield', 'playerBattlefield']);
    expect(aimFieldKeys({ opponentOnly: true }, harm, 'player', s())).toEqual(['ai2Battlefield', 'aiBattlefield']);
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
