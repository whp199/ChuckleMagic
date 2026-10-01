// 0.8.5 S19 — mana multipliers and land echoes. Reported from a game:
// Nyxbloom Ancient resolved and did nothing (the coverage report listed it
// among the cards with no rung at all).
//
// What this pins, end to end (compile → the statics scan → getManaProduction
// → solveManaPayment → the applied pool, and the AI's executor):
//
//   - "If you tap a permanent for mana, it produces three times as much of
//     that mana instead" compiles as a static, and the coverage predicate
//     (ownsStaticGrant / staticClauseServed) owns it by PROBE, not by phrase;
//   - a Forest under Nyxbloom taps for {G}{G}{G}; a dual for {G}{G}{G} or
//     {U}{U}{U}; Sol Ring for six; a Signet's {1} tap is scaled too;
//   - a Treasure is tapped AND sacrificed, so it is multiplied (CR 106.12);
//   - the Wild Growth bonus is the trigger's mana and is NOT tripled;
//   - two Mana Reflections give ×4, Nyxbloom under a Reflection ×6 (CR 616.1);
//   - the OPPONENT's lands are untouched — the multiplier is its controller's;
//   - solveManaPayment pays {G}{G} from ONE Forest and floats {G}; the pool
//     the appliers write carries it, and the phase change empties it;
//   - the AI's executor casts a spell affordable only through the multiplier
//     (and is blocked without it), and its TAP_CARD float carries the tripled
//     amount; the validator normalises the tap's colour with the same map;
//   - the four-seat table: ai2's Nyxbloom multiplies ai2's taps only;
//   - the land echo (Mirari's Wake: one more of a type the land produced;
//     Caged Sun: one more of the chosen colour, none while unchosen) rides
//     the land's option, lands only, added after the multiplier;
//   - the every-player forms (Zhur-Taa Ancient) echo every seat's lands
//     (EDHREC cluster 164; refused whole before it).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { getManaProduction, solveManaPayment, parseManaCost, MANA_COLORS } from '../../services/rules';
import { computeStatics, ownsStaticGrant, staticClauseServed, manaMultiplierOf } from '../statics';
import { compileAbilities } from '../abilities';
import { applyTapPlanSacrifices } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { progressPhase } from '../../services/gameEngine';

const NYXBLOOM = 'Trample\nIf you tap a permanent for mana, it produces three times as much of that mana instead.';
const REFLECTION = 'If you tap a permanent for mana, it produces twice as much of that mana instead.';
const WAKE = 'Creatures you control get +1/+1.\nWhenever you tap a land for mana, add one mana of any type that land produced.';
const RESURGENT = 'Whenever you tap a land for mana, add one additional mana of any type that land produced.\nWhenever you cast a creature spell, draw a card.';
const CAGED_SUN = "As this artifact enters, choose a color.\nCreatures you control of the chosen color get +1/+1.\nWhenever a land's ability causes you to add one or more mana of the chosen color, add an additional one mana of that color.";
const ZHUR_TAA = 'Whenever a player taps a land for mana, that player adds one mana of any type that land produced.';
const WILD_GROWTH = 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.';

const card = (id, name, typeLine, rulesText, over = {}) => ({
  instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false,
  owner: (id.match(/^(player|ai\d*)_/) || [])[1] || 'player', summoningSickness: false, ...over
});
const forest = (id, over = {}) => card(id, 'Forest', 'Basic Land — Forest', '({T}: Add {G}.)', over);
const island = (id, over = {}) => card(id, 'Island', 'Basic Land — Island', '({T}: Add {U}.)', over);
const nyxbloom = (id, over = {}) => card(id, 'Nyxbloom Ancient', 'Enchantment Creature — Elemental', NYXBLOOM, { power: '5', toughness: '5', manaCost: '{4}{G}{G}{G}', ...over });
const reflection = (id, over = {}) => card(id, 'Mana Reflection', 'Enchantment', REFLECTION, { manaCost: '{4}{G}{G}', ...over });
const treasure = (id, over = {}) => card(id, 'Treasure Token', 'Token Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.', { isToken: true, ...over });

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
const twoSeat = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerDeckedOut: false, aiDeckedOut: false, hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
  stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});
const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, currentPhase: 'main1'
  };
  SEATS.forEach(seat => {
    ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = emptyPool();
  });
  return { ...s, ...over };
};
const bundlesOf = (production) => (production?.options || []).map(o => o.bundle);
const only = (bundle) => ({ ...emptyPool(), ...bundle });
// The pool every payment applier writes: pool − poolSpend + leftover.
const settle = (pool, payment) => {
  const next = { ...pool };
  MANA_COLORS.forEach(c => { next[c] = Math.max(0, (next[c] || 0) - (payment.poolSpend?.[c] || 0)) + (payment.leftover?.[c] || 0); });
  return next;
};

// -------------------------------------------------------------- the reader

describe('S19 — the sentence is a static the report can ask about', () => {
  it('reads the factor off the printed words and nothing else', () => {
    expect(manaMultiplierOf('If you tap a permanent for mana, it produces three times as much of that mana instead')).toBe(3);
    expect(manaMultiplierOf('If you tap a permanent for mana, it produces twice as much of that mana instead.')).toBe(2);
    expect(manaMultiplierOf('If you tap a permanent for mana, it produces an additional mana instead')).toBeNull();
    expect(manaMultiplierOf('Whenever you tap a permanent for mana, it produces three times as much of that mana')).toBeNull();
  });

  it('compiles Nyxbloom and Mana Reflection as exact statics beside the keyword line', () => {
    const abilities = compileAbilities(nyxbloom('player_nyx'));
    expect(abilities.find(a => /produces three times/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(compileAbilities(reflection('player_ref')).find(a => /twice as much/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
  });

  it('ownsStaticGrant and staticClauseServed own the sentence, by probe', () => {
    const nyx = nyxbloom('player_nyx');
    expect(ownsStaticGrant(nyx)).toBe(true);
    expect(staticClauseServed(nyx, 'If you tap a permanent for mana, it produces three times as much of that mana instead.')).toBe(true);
    expect(staticClauseServed(nyx, 'Trample')).toBe(false);
    expect(ownsStaticGrant(reflection('player_ref'))).toBe(true);
  });

  it('the land echoes compile as statics and are owned; the every-player form is refused whole', () => {
    const wake = card('player_wake', "Mirari's Wake", 'Enchantment', WAKE, { manaCost: '{3}{G}{W}' });
    expect(compileAbilities(wake).find(a => /tap a land for mana/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(staticClauseServed(wake, 'Whenever you tap a land for mana, add one mana of any type that land produced.')).toBe(true);
    const sun = card('player_sun', 'Caged Sun', 'Artifact', CAGED_SUN, { manaCost: '{6}' });
    expect(compileAbilities(sun).find(a => /land's ability/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(staticClauseServed(sun, "Whenever a land's ability causes you to add one or more mana of the chosen color, add an additional one mana of that color.")).toBe(true);
    const resurgent = card('player_zr', 'Zendikar Resurgent', 'Enchantment', RESURGENT, { manaCost: '{5}{G}{G}' });
    expect(compileAbilities(resurgent).find(a => /tap a land for mana/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
    // "Whenever a player taps a land" is every seat's lands — refused whole
    // until EDHREC cluster 164 gave the vocabulary that scope (Mana Flare,
    // Heartbeat of Spring, Dictate of Karametra): now every land echoes.
    const zhur = card('player_zt', 'Zhur-Taa Ancient', 'Creature — Beast', ZHUR_TAA, { power: '7', toughness: '5' });
    const s = twoSeat({ playerBattlefield: [zhur, forest('player_f1')], aiBattlefield: [forest('ai_f1')] });
    expect(bundlesOf(getManaProduction(s.playerBattlefield[1], { battlefield: s.playerBattlefield, staticsMap: computeStatics(s) }))).toEqual([only({ G: 2 })]);
    expect(bundlesOf(getManaProduction(s.aiBattlefield[0], { battlefield: s.aiBattlefield, staticsMap: computeStatics(s) }))).toEqual([only({ G: 2 })]);
  });
});

// ---------------------------------------------------------- the statics scan

describe('S19 — the scan stamps the factor on the controller\'s permanents', () => {
  it('every permanent of the controller carries ×3; the opponent\'s carry nothing', () => {
    const s = twoSeat({
      playerBattlefield: [nyxbloom('player_nyx'), forest('player_f1'), treasure('player_t1')],
      aiBattlefield: [forest('ai_f1')]
    });
    const statics = computeStatics(s);
    expect(statics.get('player_f1').manaMultiplier).toBe(3);
    expect(statics.get('player_t1').manaMultiplier).toBe(3);
    expect(statics.get('player_nyx').manaMultiplier).toBe(3);
    expect(statics.get('ai_f1')?.manaMultiplier).toBeUndefined();
  });

  it('two Mana Reflections are ×4 and Nyxbloom under a Reflection is ×6 (CR 616.1)', () => {
    const two = computeStatics(twoSeat({ playerBattlefield: [reflection('player_r1'), reflection('player_r2'), forest('player_f1')] }));
    expect(two.get('player_f1').manaMultiplier).toBe(4);
    const six = computeStatics(twoSeat({ playerBattlefield: [reflection('player_r1'), nyxbloom('player_nyx'), forest('player_f1')] }));
    expect(six.get('player_f1').manaMultiplier).toBe(6);
  });

  it('a board without a multiplier stamps no field at all', () => {
    const statics = computeStatics(twoSeat({ playerBattlefield: [forest('player_f1'), card('player_bear', 'Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' })] }));
    expect(statics.get('player_f1')).toBeUndefined();
  });
});

// ------------------------------------------------------- getManaProduction

describe('S19 — every tap option is scaled where it is minted', () => {
  const ctxFor = (s, seat = 'player') => ({ battlefield: s[`${seat}Battlefield`], staticsMap: computeStatics(s), allowTokenSelfSac: true });

  it('a Forest taps for {G}{G}{G}; a dual for three of either; Sol Ring for six', () => {
    const pool = card('player_pool', 'Breeding Pool', 'Land — Forest Island', 'As this land enters, you may pay 2 life. If you don\'t, it enters tapped.\n({T}: Add {G} or {U}.)');
    const ring = card('player_ring', 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.');
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), forest('player_f1'), pool, ring] });
    const ctx = ctxFor(s);
    expect(bundlesOf(getManaProduction(s.playerBattlefield[1], ctx))).toEqual([only({ G: 3 })]);
    expect(bundlesOf(getManaProduction(pool, ctx))).toEqual([only({ G: 3 }), only({ U: 3 })]);
    expect(bundlesOf(getManaProduction(ring, ctx))).toEqual([only({ C: 6 })]);
  });

  it('a Signet\'s costed tap is scaled too, and the cost stays {1}', () => {
    const signet = card('player_sig', 'Selesnya Signet', 'Artifact', '{1}, {T}: Add {G}{W}.');
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), signet] });
    expect(getManaProduction(signet, ctxFor(s)).options).toEqual([expect.objectContaining({ bundle: only({ G: 3, W: 3 }), cost: 1 })]);
  });

  it('a Treasure is tapped and sacrificed for its mana, so it is multiplied', () => {
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), treasure('player_t1')] });
    const opts = getManaProduction(s.playerBattlefield[1], ctxFor(s)).options;
    expect(opts.length).toBe(5);
    expect(opts.every(o => o.sacrifice === true)).toBe(true);
    expect(opts.find(o => o.bundle.R > 0).bundle).toEqual(only({ R: 3 }));
  });

  it('the Wild Growth bonus is the trigger\'s mana and is NOT tripled', () => {
    const growth = card('player_wg', 'Wild Growth', 'Enchantment — Aura', WILD_GROWTH, { attachedTo: 'player_f1' });
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), forest('player_f1'), growth] });
    expect(bundlesOf(getManaProduction(s.playerBattlefield[1], ctxFor(s)))).toEqual([only({ G: 4 })]);
  });

  it('the opponent\'s Forest is not multiplied by my Nyxbloom', () => {
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx')], aiBattlefield: [forest('ai_f1')] });
    expect(bundlesOf(getManaProduction(s.aiBattlefield[0], ctxFor(s, 'ai')))).toEqual([only({ G: 1 })]);
  });

  it('a caller with no statics map sees the printed card (the conservative side)', () => {
    expect(bundlesOf(getManaProduction(forest('player_f1'), {}))).toEqual([only({ G: 1 })]);
  });
});

// ------------------------------------------------------------- the solver

describe('S19 — the solver pays from the multiplied output and floats the rest', () => {
  it('pays {G}{G} from ONE Forest and floats {G}; the phase change empties it', () => {
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), forest('player_f1'), forest('player_f2')] });
    const statics = computeStatics(s);
    const payment = solveManaPayment(parseManaCost('{G}{G}'), s.playerManaPool, s.playerBattlefield, 0, { battlefield: s.playerBattlefield, staticsMap: statics });
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan.map(t => t.name)).toEqual(['Forest']);
    expect(payment.tapPlan[0].produces).toEqual(only({ G: 3 }));
    expect(payment.leftover).toEqual(only({ G: 1 }));
    const pool = settle(s.playerManaPool, payment);
    expect(pool).toEqual(only({ G: 1 }));
    const tapped = { ...s, playerManaPool: pool, playerBattlefield: s.playerBattlefield.map(c => c.instanceId === 'player_f1' ? { ...c, tapped: true } : c) };
    const next = progressPhase(tapped);
    expect(next.currentPhase).toBe('beginCombat');
    expect(next.playerManaPool).toEqual(emptyPool());
  });

  it('pays a seven-drop from two Forests and a Sol Ring', () => {
    const ring = card('player_ring', 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.');
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), forest('player_f1'), forest('player_f2'), ring] });
    const payment = solveManaPayment(parseManaCost('{4}{G}{G}{G}'), s.playerManaPool, s.playerBattlefield, 0, { battlefield: s.playerBattlefield, staticsMap: computeStatics(s) });
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan.length).toBeLessThanOrEqual(3);
    const without = solveManaPayment(parseManaCost('{4}{G}{G}{G}'), s.playerManaPool, s.playerBattlefield.slice(1), 0, { battlefield: s.playerBattlefield.slice(1) });
    expect(without.ok).toBe(false);
  });

  it('a Treasure alone pays {R}{R}{R} under Nyxbloom, and is sacrificed by the applier', () => {
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), treasure('player_t1')] });
    const ctx = { battlefield: s.playerBattlefield, staticsMap: computeStatics(s), allowTokenSelfSac: true };
    const payment = solveManaPayment(parseManaCost('{R}{R}{R}'), s.playerManaPool, s.playerBattlefield, 0, ctx);
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan).toEqual([expect.objectContaining({ name: 'Treasure Token', sacrifice: true, produces: only({ R: 3 }) })]);
    const after = applyTapPlanSacrifices(s, payment.tapPlan, 'player', { tokensData: [] });
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Nyxbloom Ancient']);
  });

  it('a pre-floated tripled Forest is spent as {G}{G}{G}, never double-counted', () => {
    // The manual float path tags the source with what it floated; the solver
    // reserves that mana to the source and charges the pool for exactly it.
    const f1 = forest('player_f1', { tapped: true, floatingFrom: only({ G: 3 }) });
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), f1], playerManaPool: only({ G: 3 }) });
    const payment = solveManaPayment(parseManaCost('{1}{G}'), s.playerManaPool, s.playerBattlefield, 0, { battlefield: s.playerBattlefield, staticsMap: computeStatics(s) });
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan.map(t => t.instanceId)).toEqual(['player_f1']);
    expect(settle(s.playerManaPool, payment)).toEqual(only({ G: 1 }));
  });
});

// ------------------------------------------------------- the AI's seat

describe('S19 — the AI casts through its own multiplier', () => {
  const state = (withNyxbloom) => twoSeat({
    activePlayer: 'ai', priorityPlayer: 'ai',
    aiBattlefield: [...(withNyxbloom ? [nyxbloom('ai_nyx')] : []), forest('ai_f1')],
    aiHand: [card('ai_spell', 'Kodama\'s Reach', 'Sorcery — Arcane', 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.', { manaCost: '{2}{G}', cmc: 3 })]
  });

  it('a {2}{G} spell is castable off one Forest under Nyxbloom, and blocked without it', () => {
    const cast = applyAiAction(state(true), { type: 'CAST_SPELL', cardId: 'ai_spell' }, { tokensData: [] });
    const castState = cast.state || cast;
    expect(castState.logHistory.join('\n')).not.toMatch(/Blocked AI casting/);
    expect(castState.aiHand.map(c => c.instanceId)).not.toContain('ai_spell');
    expect(castState.aiBattlefield.find(c => c.instanceId === 'ai_f1').tapped).toBe(true);
    const blocked = applyAiAction(state(false), { type: 'CAST_SPELL', cardId: 'ai_spell' }, { tokensData: [] });
    const blockedState = blocked.state || blocked;
    // 0.51.0 fix pass 2 — the refusal comes back as `notes`, never in the public log
    expect(blocked.notes.join('\n')).toMatch(/Blocked AI casting/);
    expect(blockedState.logHistory.join('\n')).not.toMatch(/Blocked AI casting/);
    expect(blockedState.aiHand.map(c => c.instanceId)).toContain('ai_spell');
  });

  it('the AI\'s TAP_CARD float carries the tripled amount, and the validator keeps the colour', () => {
    const s = state(true);
    const checked = validateAiAction(s, { type: 'TAP_CARD', cardId: 'ai_f1', addMana: 'G' });
    expect(checked).toMatchObject({ ok: true, action: { addMana: 'G' } });
    const tapped = applyAiAction(s, checked.action, { tokensData: [] });
    const tappedState = tapped.state || tapped;
    expect(tappedState.aiManaPool.G).toBe(3);
    expect(tappedState.aiBattlefield.find(c => c.instanceId === 'ai_f1').floatingFrom).toEqual(only({ G: 3 }));
  });
});

// ------------------------------------------------------- the four-seat table

describe('S19 — four seats: ai2\'s Nyxbloom multiplies ai2\'s taps only', () => {
  const table = () => fourSeat({
    playerBattlefield: [forest('player_f1')],
    aiBattlefield: [forest('ai_f1')],
    ai2Battlefield: [nyxbloom('ai2_nyx'), forest('ai2_f1'), treasure('ai2_t1')],
    ai3Battlefield: [forest('ai3_f1'), reflection('ai3_ref')]
  });

  it('stamps ai2\'s permanents ×3 and ai3\'s ×2, and nobody else\'s', () => {
    const statics = computeStatics(table());
    expect(statics.get('ai2_f1').manaMultiplier).toBe(3);
    expect(statics.get('ai2_t1').manaMultiplier).toBe(3);
    expect(statics.get('ai3_f1').manaMultiplier).toBe(2);
    expect(statics.get('player_f1')).toBeUndefined();
    expect(statics.get('ai_f1')).toBeUndefined();
  });

  it('ai2 pays {G}{G}{G} from one Forest; player and ai cannot', () => {
    const s = table();
    const statics = computeStatics(s);
    const pay = (seat) => solveManaPayment(parseManaCost('{G}{G}{G}'), s[`${seat}ManaPool`], s[`${seat}Battlefield`], 0, { battlefield: s[`${seat}Battlefield`], staticsMap: statics, allowTokenSelfSac: true });
    expect(pay('ai2')).toMatchObject({ ok: true });
    expect(pay('ai2').tapPlan.map(t => t.name)).toEqual(['Forest']);
    expect(pay('player').ok).toBe(false);
    expect(pay('ai').ok).toBe(false);
    // ai3's Reflection doubles: {G}{G} from one Forest, not {G}{G}{G}.
    expect(solveManaPayment(parseManaCost('{G}{G}'), s.ai3ManaPool, s.ai3Battlefield, 0, { battlefield: s.ai3Battlefield, staticsMap: statics }).tapPlan.map(t => t.name)).toEqual(['Forest']);
    expect(pay('ai3').ok).toBe(false);
  });

  it('ai2\'s pool floats the excess and the turn\'s phase change empties it', () => {
    const s = fourSeat({ ai2Battlefield: [nyxbloom('ai2_nyx'), forest('ai2_f1')], activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const payment = solveManaPayment(parseManaCost('{G}'), s.ai2ManaPool, s.ai2Battlefield, 0, { battlefield: s.ai2Battlefield, staticsMap: computeStatics(s) });
    expect(payment.leftover).toEqual(only({ G: 2 }));
    expect(settle(s.ai2ManaPool, payment)).toEqual(only({ G: 2 }));
  });
});

// ------------------------------------------------------------ the land echo

describe('S19 — the land echo rides the land\'s option, after the multiplier', () => {
  const wake = (id) => card(id, "Mirari's Wake", 'Enchantment', WAKE, { manaCost: '{3}{G}{W}' });
  const sun = (id, chosenColor) => card(id, 'Caged Sun', 'Artifact', CAGED_SUN, { manaCost: '{6}', ...(chosenColor ? { chosenColor } : {}) });
  const ctxFor = (s, seat = 'player') => ({ battlefield: s[`${seat}Battlefield`], staticsMap: computeStatics(s) });

  it("Mirari's Wake: a Forest taps for {G}{G}, a dual for {G}{G} or {U}{U}, a rock is untouched", () => {
    const pool = card('player_pool', 'Breeding Pool', 'Land — Forest Island', '({T}: Add {G} or {U}.)');
    const ring = card('player_ring', 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.');
    const s = twoSeat({ playerBattlefield: [wake('player_wake'), forest('player_f1'), pool, ring], aiBattlefield: [forest('ai_f1')] });
    const ctx = ctxFor(s);
    expect(bundlesOf(getManaProduction(s.playerBattlefield[1], ctx))).toEqual([only({ G: 2 })]);
    expect(bundlesOf(getManaProduction(pool, ctx))).toEqual([only({ G: 2 }), only({ U: 2 })]);
    expect(bundlesOf(getManaProduction(ring, ctx))).toEqual([only({ C: 2 })]);
    expect(bundlesOf(getManaProduction(s.aiBattlefield[0], ctxFor(s, 'ai')))).toEqual([only({ G: 1 })]);
  });

  it('Caged Sun echoes the chosen colour only, and nothing while unchosen', () => {
    const chosen = twoSeat({ playerBattlefield: [sun('player_sun', 'Green'), forest('player_f1'), island('player_i1')] });
    expect(bundlesOf(getManaProduction(chosen.playerBattlefield[1], ctxFor(chosen)))).toEqual([only({ G: 2 })]);
    expect(bundlesOf(getManaProduction(chosen.playerBattlefield[2], ctxFor(chosen)))).toEqual([only({ U: 1 })]);
    const unchosen = twoSeat({ playerBattlefield: [sun('player_sun', null), forest('player_f1')] });
    expect(bundlesOf(getManaProduction(unchosen.playerBattlefield[1], ctxFor(unchosen)))).toEqual([only({ G: 1 })]);
    expect(computeStatics(unchosen).get('player_f1')).toBeUndefined();
  });

  it('the echo is added after the multiplier and is not tripled; echoes stack', () => {
    const s = twoSeat({ playerBattlefield: [nyxbloom('player_nyx'), wake('player_wake'), sun('player_sun', 'Green'), forest('player_f1')] });
    // 1 × 3 (Nyxbloom) + 1 (the Wake) + 1 (the Sun) — neither trigger's mana is scaled.
    expect(bundlesOf(getManaProduction(s.playerBattlefield[3], ctxFor(s)))).toEqual([only({ G: 5 })]);
    const payment = solveManaPayment(parseManaCost('{G}{G}{G}{G}{G}'), s.playerManaPool, s.playerBattlefield, 0, ctxFor(s));
    expect(payment.ok).toBe(true);
    expect(payment.tapPlan.map(t => t.name)).toEqual(['Forest']);
  });

  it('a four-seat table: ai3\'s Wake echoes ai3\'s lands only', () => {
    const s = fourSeat({ ai3Battlefield: [wake('ai3_wake'), forest('ai3_f1')], ai2Battlefield: [forest('ai2_f1')] });
    expect(bundlesOf(getManaProduction(s.ai3Battlefield[1], ctxFor(s, 'ai3')))).toEqual([only({ G: 2 })]);
    expect(bundlesOf(getManaProduction(s.ai2Battlefield[0], ctxFor(s, 'ai2')))).toEqual([only({ G: 1 })]);
  });
});
