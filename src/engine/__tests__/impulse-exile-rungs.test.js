// 0.7.19 — the impulse-exile cluster at the RUNGS: what actually happens.
//
// The compiler half is impulse-exile-cluster.test.js. This file drives each
// shape through `resolveScriptedItem` (and, where the trigger bus is part of
// the claim, through `emitEvent` first) and checks the STAMP — because the
// stamp is the whole card. `free`, `includeLands`, the expiry and the live
// conditions are each the difference between the printed card and a strictly
// better one, and every one of them is invisible until something reads it.
//
// Both sides, every time: the player's path returns a REQUEST and the AI's
// resolves inline, and a shape served for one side only is half a milestone.
//
// EVERY oracle string is verbatim Scryfall text.

import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { applyMutations } from '../mutations';
import { castableFromExile, castCostUnderPermission, ghostHandEntries, evaluateCondition, compileAbilities } from '../abilities';
import { progressPhase } from '../../services/gameEngine';
import { withCombatDamageDealt } from '../../services/combat';
import { emitEvent } from '../events';
import { parseManaCost } from '../../services/rules';

const IGNITE = 'Exile the top three cards of your library. Until the end of your next turn, you may play those cards. If this spell was cast from a graveyard, you may play cards this way without paying their mana costs.\nFlashback {7}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)';
const APEX = 'Exile the top seven cards of your library. Until end of turn, you may cast spells from among them.\nIf this spell was cast from your hand, add ten mana of any one color.';
const ETALI = "Whenever Etali attacks, exile the top card of each player's library, then you may cast any number of spells from among those cards without paying their mana costs.";
const THEATER = 'At the beginning of your upkeep, exile the top card of your library.\nDuring your turn, if an opponent lost life this turn, you may play lands and cast spells from among cards exiled with this enchantment.\n{3}{R}: This enchantment deals 1 damage to target opponent or planeswalker.';
const DREAM_PILLAGER = 'Flying\nWhenever this creature deals combat damage to a player, exile that many cards from the top of your library. Until end of turn, you may cast spells from among those exiled cards.';
const SPINEROCK = 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {R}.\n{R}, {T}: You may play the exiled card without paying its mana cost if an opponent was dealt 7 or more damage this turn.';
const MOSSWORT = 'Hideaway 4 (When this land enters, look at the top four cards of your library, exile one face down, then put the rest on the bottom in a random order.)\nThis land enters tapped.\n{T}: Add {G}.\n{G}, {T}: You may play the exiled card without paying its mana cost if creatures you control have total power 10 or greater.';
const GONTI = "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell.";
const FIEND = 'Flying\nWhenever this creature deals combat damage to a player, that player exiles a card from their hand. You may play that card for as long as it remains exiled.\nSacrifice a Human: Regenerate this creature.';
const BRAINSTEALER = "Flying\nAt the beginning of your end step, exile the top card of each opponent's library. You may play those cards for as long as they remain exiled. If you cast a spell this way, you may spend mana as though it were mana of any color to cast it.\nWhenever a nonland permanent an opponent owns enters the battlefield under your control, they lose life equal to its mana value.";
const CHAOS_WAND = "{4}, {T}: Target opponent exiles cards from the top of their library until they exile an instant or sorcery card. You may cast that card without paying its mana cost. Then put the exiled cards that weren't cast this way on the bottom of that library in a random order.";
const NGHATHROD = "Horrors you control have menace.\nWhenever a Horror you control deals combat damage to a player, that player mills that many cards.\nAt the beginning of your end step, choose target artifact or creature card in an opponent's graveyard that was put there from their library this turn. Put it onto the battlefield under your control.";

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `ir_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '',
  manaCost: over.manaCost || '', cmc: over.cmc ?? 2,
  counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  lifeLostThisTurn: { player: 0, ai: 0 },
  damageToPlayersThisTurn: { player: 0, ai: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 1,
  ...over
});

const triggerItem = (original, controller, eventType, over = {}) => ({
  instanceId: `ir_item_${original.instanceId}`,
  card: {
    name: `${original.name} Trigger`, typeLine: 'Triggered Ability',
    rulesText: original.rulesText, instanceId: `ir_tw_${original.instanceId}`,
    isTrigger: true, originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: {
    eventType, subjectName: original.name, subjectController: controller,
    subject: original, ...(over.payload ? { payload: over.payload } : {})
  }
});

const libraryOf = (side, names) => names.map((n, i) => card(n.name, n.typeLine, {
  owner: side, instanceId: `ir_${side}_lib_${i}`, cmc: n.cmc ?? 2, manaCost: n.manaCost || ''
}));

// ────────────────────────────────────────────────── Ignite the Future (P1.2)

describe('0.7.19 rung — Ignite the Future’s window is free only from a graveyard', () => {
  const ignite = card('Ignite the Future', 'Sorcery',
    { rulesText: IGNITE, manaCost: '{3}{R}', cmc: 4, instanceId: 'ir_ignite' });
  const lib = () => libraryOf('player', [
    { name: 'Sol Ring', typeLine: 'Artifact', cmc: 1 },
    { name: 'Grizzly Bears', typeLine: 'Creature — Bear', cmc: 2 },
    { name: 'Mountain', typeLine: 'Basic Land — Mountain', cmc: 0 }
  ]);

  const resolve = (over) => {
    const item = { instanceId: 'ir_ig_i', card: ignite, controller: 'player', countered: false, ...over };
    const state = baseState({ playerLibrary: lib(), stack: [item] });
    return resolveScriptedItem(state, item, {});
  };

  it('cast from HAND: three cards exiled, playable but PAID FOR', () => {
    const res = resolve({ castFrom: 'hand' });
    expect(res.handled).toBe(true);
    expect(res.state.playerExile).toHaveLength(3);
    expect(res.state.playerExile.every(c => c.castPermission.free === false)).toBe(true);
    // "you may PLAY those cards" covers a land, unlike "cast".
    expect(res.state.playerExile.every(c => c.castPermission.includeLands === true)).toBe(true);
  });

  it('cast from a GRAVEYARD (the flashback marker): the same three, free', () => {
    // `exileOnResolve` is stamped by both cast paths on a flashback cast and on
    // nothing else, so it IS the cast-from-a-graveyard bit. Reading a second
    // source for the same fact is how the two would drift.
    const res = resolve({ castFrom: 'graveyard', exileOnResolve: true });
    // Four cards in exile: the three impulsed, plus Ignite itself, which
    // flashback exiles on resolution and which carries NO permission of its own.
    const stamped = res.state.playerExile.filter(c => c.castPermission);
    expect(stamped).toHaveLength(3);
    expect(stamped.every(c => c.castPermission.free === true)).toBe(true);
    expect(res.state.logHistory.join('\n')).toMatch(/was cast from a graveyard/);
  });

  it('and the flashback cast itself exiles the spell, not bins it', () => {
    const res = resolve({ castFrom: 'graveyard', exileOnResolve: true });
    expect(res.state.playerGraveyard.map(c => c.name)).not.toContain('Ignite the Future');
    expect(res.state.playerExile.map(c => c.name)).toContain('Ignite the Future');
  });
});

// ───────────────────────────────────────────────────── Apex of Power (P3.2)

describe('0.7.19 rung — Apex of Power’s cast-from-hand ritual', () => {
  const apex = (over = {}) => card('Apex of Power', 'Sorcery',
    { rulesText: APEX, manaCost: '{7}{R}{R}{R}', cmc: 10, instanceId: 'ir_apex', ...over });
  const bigLib = (side) => libraryOf(side, Array.from({ length: 8 }, (_, i) =>
    ({ name: `Card${i}`, typeLine: 'Instant', cmc: i })));

  it('PLAYER, from hand: exiles once before the color choice and resumes with mana only', () => {
    const c = apex();
    const item = { instanceId: 'ir_apex_i', card: c, controller: 'player', countered: false, castFrom: 'hand' };
    const res = resolveScriptedItem(baseState({ playerLibrary: bigLib('player'), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    const [req] = res.requests;
    expect(req.type).toBe('chooseOne');
    expect(req.labels).toHaveLength(5);          // five colours; {C} is not one
    expect(req.resumeKey).toBe('apexMana');
    expect(req.payload.amount).toBe(10);
    expect(res.state.playerExile).toHaveLength(7);
    expect(res.state.playerLibrary).toHaveLength(1);
    expect(Object.values(res.state.playerManaPool).some(n=>n>0)).toBe(false);
  });

  it('AI, from hand: seven exiled and ten mana of ONE colour, chosen by policy', () => {
    const c = apex({ owner: 'ai', instanceId: 'ir_apex_ai' });
    const item = { instanceId: 'ir_apex_ai_i', card: c, controller: 'ai', countered: false, castFrom: 'hand' };
    const res = resolveScriptedItem(baseState({ aiLibrary: bigLib('ai'), stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile).toHaveLength(7);
    const pool = res.state.aiManaPool;
    const colours = Object.entries(pool).filter(([, n]) => n > 0);
    expect(colours).toHaveLength(1);
    expect(colours[0][1]).toBe(10);
  });

  it('cast from EXILE: the impulse still happens and NO mana is added', () => {
    const c = apex({ owner: 'ai', instanceId: 'ir_apex_ex' });
    const item = { instanceId: 'ir_apex_ex_i', card: c, controller: 'ai', countered: false, castFrom: 'exile' };
    const res = resolveScriptedItem(baseState({ aiLibrary: bigLib('ai'), stack: [item] }), item, {});
    expect(res.state.aiExile).toHaveLength(7);
    expect(Object.values(res.state.aiManaPool).filter(n => n > 0)).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/not cast from a hand/);
  });

  it('a stack item with NO castFrom reads as not-from-hand — unknowable narrows', () => {
    const c = apex({ owner: 'ai', instanceId: 'ir_apex_old' });
    const item = { instanceId: 'ir_apex_old_i', card: c, controller: 'ai', countered: false };
    const res = resolveScriptedItem(baseState({ aiLibrary: bigLib('ai'), stack: [item] }), item, {});
    expect(Object.values(res.state.aiManaPool).filter(n => n > 0)).toEqual([]);
  });
});

// ──────────────────────────────────────────────────── Dream Pillager (P1.3)

describe('0.7.19 rung — Dream Pillager exiles as many as it hit for', () => {
  const pillager = (side) => card('Dream Pillager', 'Creature — Dragon',
    { rulesText: DREAM_PILLAGER, cmc: 7, owner: side, instanceId: `ir_dp_${side}` });

  it('four combat damage exiles four, castable this turn at full cost', () => {
    const dp = pillager('player');
    const item = triggerItem(dp, 'player', 'combatDamageToPlayer', { payload: { damage: 4 } });
    const state = baseState({
      playerBattlefield: [dp],
      playerLibrary: libraryOf('player', Array.from({ length: 6 }, (_, i) => ({ name: `L${i}`, typeLine: 'Instant' }))),
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerExile).toHaveLength(4);
    expect(res.state.playerExile.every(c => c.castPermission.free === false)).toBe(true);
    // "you may CAST spells from among those exiled cards" — no land may be played.
    expect(res.state.playerExile.every(c => c.castPermission.includeLands === false)).toBe(true);
  });

  it('zero damage exiles nothing and says so', () => {
    const dp = pillager('ai');
    const item = triggerItem(dp, 'ai', 'combatDamageToPlayer', { payload: { damage: 0 } });
    const state = baseState({
      aiBattlefield: [dp],
      aiLibrary: libraryOf('ai', [{ name: 'Sol Ring', typeLine: 'Artifact' }]),
      stack: [item], activePlayer: 'ai'
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiExile).toEqual([]);
    expect(res.state.aiLibrary).toHaveLength(1);
    expect(res.state.logHistory.join('\n')).toMatch(/no damage was dealt/);
  });
});

// ───────────────────────────────── the damage tracker + hideaway conditions

describe('0.7.19 — damageToPlayersThisTurn is DAMAGE, not life loss', () => {
  it('a tagged damage mutation counts; an untagged life loss does not', () => {
    const dealt = applyMutations(baseState(),
      [{ type: 'CHANGE_LIFE', target: 'ai', amount: -7, isDamage: true }], 'player', {});
    expect(dealt.damageToPlayersThisTurn).toEqual({ player: 0, ai: 7 });
    expect(dealt.lifeLostThisTurn).toEqual({ player: 0, ai: 7 });

    // Necropotence. Paying seven life must NOT open Spinerock Knoll, which is
    // the whole reason this is a second tracker.
    const paid = applyMutations(baseState(),
      [{ type: 'CHANGE_LIFE', target: 'ai', amount: -7 }], 'player', {});
    expect(paid.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0 });
    expect(paid.lifeLostThisTurn).toEqual({ player: 0, ai: 7 });
  });

  it('life GAIN never decreases it', () => {
    let s = applyMutations(baseState(),
      [{ type: 'CHANGE_LIFE', target: 'ai', amount: -3, isDamage: true }], 'player', {});
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount: 5 }], 'ai', {});
    expect(s.damageToPlayersThisTurn.ai).toBe(3);
  });

  it('the combat writer feeds the same tracker from the same figures', () => {
    expect(withCombatDamageDealt({ player: 1, ai: 0 }, { playerDamage: 0, aiDamage: 6 }))
      .toEqual({ player: 1, ai: 6 });
  });

  it('and it is cleared with the turn', () => {
    const s = baseState({
      currentPhase: 'end', damageToPlayersThisTurn: { player: 0, ai: 9 }
    });
    const next = progressPhase(s);
    expect(next.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0 });
  });
});

describe('0.7.19 — the hideaway payoffs are GATED on their printed condition', () => {
  const hidden = (over = {}) => card('Hidden Bomb', 'Sorcery',
    { owner: 'player', instanceId: 'ir_hidden', hideawayOf: 'ir_knoll', cmc: 6, ...over });

  const activateKnoll = (land, state) => {
    const ability = compileAbilities(land).find(a =>
      (a.effects || []).some(e => e.kind === 'playHideaway'));
    const item = {
      instanceId: 'ir_pay_i',
      card: {
        name: `${land.name} Ability`, typeLine: 'Activated Ability', isAbility: true,
        rulesText: ability.raw, instanceId: 'ir_pay_c', originalCard: land, ability
      },
      controller: 'player', countered: false
    };
    return resolveScriptedItem({ ...state, stack: [item] }, item, {});
  };

  it('Spinerock Knoll: 6 damage grants nothing, 7 grants the free cast', () => {
    const knoll = card('Spinerock Knoll', 'Land', { rulesText: SPINEROCK, cmc: 0, instanceId: 'ir_knoll' });
    const base = baseState({ playerBattlefield: [knoll], playerExile: [hidden()] });

    const short = activateKnoll(knoll, { ...base, damageToPlayersThisTurn: { player: 0, ai: 6 } });
    expect(short.handled).toBe(true);
    expect(short.state.playerExile[0].castPermission).toBeUndefined();
    expect(short.state.logHistory.join('\n')).toMatch(/7 or more damage/);

    const enough = activateKnoll(knoll, { ...base, damageToPlayersThisTurn: { player: 0, ai: 7 } });
    expect(enough.state.playerExile[0].castPermission).toMatchObject({ by: 'player', free: true });
    expect(Number.isFinite(enough.state.playerExile[0].castPermission.expiresAfterTurn)).toBe(true);
  });

  it('Spinerock Knoll: seven life PAID is not seven damage DEALT', () => {
    const knoll = card('Spinerock Knoll', 'Land', { rulesText: SPINEROCK, cmc: 0, instanceId: 'ir_knoll' });
    const paid = baseState({
      playerBattlefield: [knoll], playerExile: [hidden()],
      lifeLostThisTurn: { player: 0, ai: 7 }, damageToPlayersThisTurn: { player: 0, ai: 0 }
    });
    const res = activateKnoll(knoll, paid);
    expect(res.state.playerExile[0].castPermission).toBeUndefined();
  });

  it('Mosswort Bridge: total EFFECTIVE power, so an anthem counts', () => {
    const bridge = card('Mosswort Bridge', 'Land', { rulesText: MOSSWORT, cmc: 0, instanceId: 'ir_knoll' });
    const bear = (i) => card(`Bear${i}`, 'Creature — Bear',
      { instanceId: `ir_bear_${i}`, power: 3, toughness: 3 });
    const three = baseState({
      playerBattlefield: [bridge, bear(1), bear(2), bear(3)],
      playerExile: [hidden()]
    });
    expect(evaluateCondition(three, { kind: 'totalPower', min: 10 }, 'player', bridge)).toBe(false);
    const short = activateKnoll(bridge, three);
    expect(short.state.playerExile[0].castPermission).toBeUndefined();

    const four = baseState({
      playerBattlefield: [bridge, bear(1), bear(2), bear(3), bear(4)],
      playerExile: [hidden()]
    });
    expect(evaluateCondition(four, { kind: 'totalPower', min: 10 }, 'player', bridge)).toBe(true);
    const enough = activateKnoll(bridge, four);
    expect(enough.state.playerExile[0].castPermission).toMatchObject({ free: true });
  });

  it('an absent tracker reads as zero — unknowable narrows to "condition unmet"', () => {
    const bare = { playerBattlefield: [] };
    // 3D — Spinerock Knoll's "AN opponent was dealt" is a set condition over
    // every live opponent: `scope: 'each'` (additive; the answer is unchanged).
    expect(evaluateCondition(bare, { kind: 'damageDealt', who: 'opponent', scope: 'each', min: 1 }, 'player', null)).toBe(false);
  });
});

// ─────────────────────────────────────────────────── Theater of Horrors (P1.5)

describe('0.7.19 rung — Theater of Horrors stamps three LIVE conditions', () => {
  const theater = card('Theater of Horrors', 'Enchantment',
    { rulesText: THEATER, cmc: 3, instanceId: 'ir_theater' });

  const afterUpkeep = () => {
    const item = triggerItem(theater, 'player', 'upkeep');
    const state = baseState({
      playerBattlefield: [theater],
      playerLibrary: libraryOf('player', [
        { name: 'Lightning Bolt', typeLine: 'Instant', cmc: 1, manaCost: '{R}' },
        { name: 'Mountain', typeLine: 'Basic Land — Mountain', cmc: 0 }
      ]),
      stack: [item]
    });
    return resolveScriptedItem(state, item, {});
  };

  it('exiles one card with an UNBOUNDED, conditional permission', () => {
    const res = afterUpkeep();
    expect(res.handled).toBe(true);
    expect(res.state.playerExile).toHaveLength(1);
    expect(res.state.playerExile[0].castPermission).toEqual({
      by: 'player', maxMv: null, free: false, includeLands: true,
      sourceName: 'Theater of Horrors',
      whileSourcePresent: 'ir_theater',
      duringTurnOf: 'player',
      requiresOpponentLostLife: true
    });
    // No expiry: the card is bounded by its conditions, not by a clock.
    expect(res.state.playerExile[0].castPermission.expiresAfterTurn).toBeUndefined();
  });

  it('is not castable until ALL THREE conditions hold, checked through the one answer', () => {
    const res = afterUpkeep();
    const exiled = res.state.playerExile[0];
    const live = (over) => ({ ...res.state, ...over });

    // No opponent life loss yet.
    expect(castableFromExile(exiled, live({}), 'player')).toBe(false);
    // Life lost, but it is the OPPONENT's turn.
    expect(castableFromExile(exiled,
      live({ lifeLostThisTurn: { player: 0, ai: 3 }, activePlayer: 'ai' }), 'player')).toBe(false);
    // Life lost, my turn, but Theater has left the battlefield.
    expect(castableFromExile(exiled,
      live({ lifeLostThisTurn: { player: 0, ai: 3 }, playerBattlefield: [] }), 'player')).toBe(false);
    // All three.
    const open = live({ lifeLostThisTurn: { player: 0, ai: 3 } });
    expect(castableFromExile(exiled, open, 'player')).toBe(true);
  });

  it('and the GHOST HAND — the surface the player actually clicks — agrees', () => {
    // The risk this test exists for: `castableFromExile` is read by the ghost
    // hand, both cast paths, the AI's cast and the validator. A typo'd field
    // name silently never fires, and only a real read catches it.
    const res = afterUpkeep();
    expect(ghostHandEntries(res.state, 'player')).toEqual([]);
    const open = { ...res.state, lifeLostThisTurn: { player: 0, ai: 3 } };
    expect(ghostHandEntries(open, 'player').map(e => e.card.name)).toEqual(['Lightning Bolt']);
    expect(ghostHandEntries(open, 'player')[0].zone).toBe('exile');
  });

  it('survives the JSON round-trip the save/resume path performs', () => {
    const res = afterUpkeep();
    const open = { ...res.state, lifeLostThisTurn: { player: 0, ai: 3 } };
    const revived = JSON.parse(JSON.stringify(open));
    expect(castableFromExile(revived.playerExile[0], revived, 'player')).toBe(true);
  });
});

// ─────────────────────────────────────────────────── Etali, Primal Storm (P2.1)

describe('Etali exiles from both libraries and offers casting during resolution', () => {
  const etali = card('Etali, Primal Storm', 'Legendary Creature — Elder Dinosaur',
    { rulesText: ETALI, cmc: 6, instanceId: 'ir_etali', power: 6, toughness: 6 });

  const attackWith = (controller) => {
    const mine = controller === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    const state = baseState({
      [mine]: [{ ...etali, owner: controller }],
      activePlayer: controller,
      playerLibrary: libraryOf('player', [{ name: 'Doom Blade', typeLine: 'Instant', cmc: 2 }]),
      aiLibrary: libraryOf('ai', [{ name: 'Sol Ring', typeLine: 'Artifact', cmc: 1 }])
    });
    const item = triggerItem({ ...etali, owner: controller }, controller, 'attack');
    return resolveScriptedItem({ ...state, stack: [item] }, item, {});
  };

  it('both players lose their top card, and the attacker may cast either free', () => {
    const res = attackWith('player');
    expect(res.handled).toBe(true);
    expect(res.state.playerLibrary).toHaveLength(0);
    expect(res.state.aiLibrary).toHaveLength(0);
    // Exile is owner-keyed; the permission is not.
    expect(res.state.playerExile.map(c => c.name)).toEqual(['Doom Blade']);
    expect(res.state.aiExile.map(c => c.name)).toEqual(['Sol Ring']);
    [...res.state.playerExile, ...res.state.aiExile].forEach(c => {
      expect(c.castPermission).toMatchObject({ by: 'player', free: true, resolutionOnly: res.state.pendingResolutionCast.sourceItemId });
    });
    expect(ghostHandEntries(res.state, 'player').map(e => e.card.name).sort())
      .toEqual(['Doom Blade', 'Sol Ring']);
  });

  it('finishing the resolving ability closes the window and strips both stamps', () => {
    const res = attackWith('player');
    const next = finishResolutionCast(res.state);
    expect(next.playerExile[0].castPermission).toBeUndefined();
    expect(next.aiExile[0].castPermission).toBeUndefined();
    // Stripped, not moved: Etali says nothing about giving the cards back.
    expect(next.playerExile).toHaveLength(1);
    expect(next.aiExile).toHaveLength(1);
    expect(ghostHandEntries(next, 'player')).toEqual([]);
  });

  it('and the AI’s Etali takes the same two cards for ITSELF', () => {
    const res = attackWith('ai');
    [...res.state.playerExile, ...res.state.aiExile].forEach(c => {
      expect(c.castPermission.by).toBe('ai');
    });
  });
});

// ────────────────────────────────── Brainstealer Dragon + anyColor (P2.2/2.3)

describe('0.7.19 rung — Brainstealer Dragon’s unbounded, any-colour permission', () => {
  const dragon = (side) => card('Brainstealer Dragon', 'Creature — Dragon Horror',
    { rulesText: BRAINSTEALER, cmc: 7, owner: side, instanceId: `ir_bsd_${side}` });

  const endStep = (controller) => {
    const mine = controller === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    const theirLib = controller === 'player' ? 'aiLibrary' : 'playerLibrary';
    const d = dragon(controller);
    const state = baseState({
      [mine]: [d], activePlayer: controller, currentPhase: 'end',
      [theirLib]: libraryOf(controller === 'player' ? 'ai' : 'player',
        [{ name: 'Cryptic Command', typeLine: 'Instant', cmc: 4, manaCost: '{1}{U}{U}{U}' }])
    });
    const item = triggerItem(d, controller, 'endStep');
    return resolveScriptedItem({ ...state, stack: [item] }, item, {});
  };

  it('takes one card off the OPPONENT’s library, playable but paid for, forever', () => {
    const res = endStep('player');
    expect(res.state.aiExile).toHaveLength(1);
    expect(res.state.aiExile[0].castPermission).toEqual({
      by: 'player', maxMv: null, free: false, includeLands: true,
      sourceName: 'Brainstealer Dragon', anyColor: true
    });
    // Unbounded: no expiry, so the end-of-turn sweep leaves it alone.
    const next = progressPhase({ ...res.state, currentPhase: 'end' });
    expect(next.aiExile[0].castPermission).toBeTruthy();
  });

  it('the any-colour rider folds every pip into generic — but only for that card', () => {
    const res = endStep('player');
    const stolen = res.state.aiExile[0];
    const printed = parseManaCost('{1}{U}{U}{U}');
    const folded = castCostUnderPermission(stolen, res.state, 'player', printed);
    expect(folded.generic).toBe(4);
    expect(folded.pips.U).toBe(0);

    // A card in hand with no permission is untouched — the whole hazard is a
    // cost-folder reachable from a normal cast.
    const inHand = card('Cryptic Command', 'Instant', { manaCost: '{1}{U}{U}{U}', cmc: 4 });
    expect(castCostUnderPermission(inHand, res.state, 'player', printed)).toBe(printed);

    // And a stamped card the OTHER player looks at gets nothing.
    expect(castCostUnderPermission(stolen, res.state, 'ai', printed)).toBe(printed);
  });

  it('a stamp WITHOUT the rider leaves the cost exactly as printed', () => {
    const plain = { ...card('Cryptic Command', 'Instant', { manaCost: '{1}{U}{U}{U}', instanceId: 'ir_plain' }),
      castPermission: { by: 'player', free: false, includeLands: true } };
    const st = baseState({ aiExile: [plain] });
    const printed = parseManaCost('{1}{U}{U}{U}');
    expect(castCostUnderPermission(plain, st, 'player', printed)).toBe(printed);
  });
});

// ──────────────────────────────────────────────── Gonti, Lord of Luxury (P2.4)

describe('0.7.19 rung — Gonti looks at the OPPONENT’s library', () => {
  const gonti = (side) => card('Gonti, Lord of Luxury', 'Legendary Creature — Aetherborn Rogue',
    { rulesText: GONTI, cmc: 4, owner: side, instanceId: `ir_gonti_${side}` });

  it('AI side: takes the best card, bottoms the rest into the PLAYER’s library', () => {
    const g = gonti('ai');
    const state = baseState({
      aiBattlefield: [g], activePlayer: 'ai',
      playerLibrary: libraryOf('player', [
        { name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', cmc: 1 },
        { name: 'Craterhoof Behemoth', typeLine: 'Creature — Beast', cmc: 8, manaCost: '{5}{G}{G}{G}' },
        { name: 'Forest', typeLine: 'Basic Land — Forest', cmc: 0 },
        { name: 'Cultivate', typeLine: 'Sorcery', cmc: 3 },
        { name: 'Deep Sleep', typeLine: 'Sorcery', cmc: 5 }
      ])
    });
    const item = triggerItem(g, 'ai', 'etb');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    // Deterministic: highest mana value among the top four.
    expect(res.state.playerExile.map(c => c.name)).toEqual(['Craterhoof Behemoth']);
    expect(res.state.playerExile[0].castPermission).toEqual({
      by: 'ai', maxMv: null, free: false, includeLands: false,
      sourceName: 'Gonti, Lord of Luxury', anyColor: true, anyType: true, faceDown: true
    });
    // The leftovers go back to the PLAYER's library, not the AI's: three
    // bottomed under the one card that was never looked at.
    expect(res.state.playerLibrary).toHaveLength(4);
    expect(res.state.playerLibrary[0].name).toBe('Deep Sleep');
    expect(res.state.aiLibrary).toHaveLength(0);
    // Not tagged as a hideaway — that key belongs to a different payoff.
    expect(res.state.playerExile[0].hideawayOf).toBeUndefined();
  });

  it('PLAYER side: a lookPick request naming the opponent’s library and the stamp', () => {
    const g = gonti('player');
    const state = baseState({
      playerBattlefield: [g],
      aiLibrary: libraryOf('ai', [
        { name: 'Ponder', typeLine: 'Sorcery', cmc: 1 },
        { name: 'Island', typeLine: 'Basic Land — Island', cmc: 0 }
      ])
    });
    const item = triggerItem(g, 'player', 'etb');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    const [req] = res.requests;
    expect(req).toMatchObject({
      type: 'lookPick', amount: 4, destination: 'exile',
      libraryOwner: 'ai', hideawayOf: null
    });
    expect(req.grantPermission).toMatchObject({ by: 'player', free: false, anyColor: true });
    // Nothing applied: the pick is the player's to make.
    expect(res.state).toBeUndefined();
  });

  it('REGRESSION: an ordinary look-pick still carries NO libraryOwner', () => {
    // The concentrated risk of this change: Harald, Elvish Rejuvenator and
    // hideaway all use this request. Absent means "the controller's own", so
    // every one of them must stay bit-identical.
    const harald = card('Harald, King of Skemfar', 'Legendary Creature — Elf Warrior', {
      rulesText: 'When Harald enters, look at the top five cards of your library. You may reveal an Elf, Warrior, or Tyvar card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
      cmc: 3, instanceId: 'ir_harald'
    });
    const state = baseState({
      playerBattlefield: [harald],
      playerLibrary: libraryOf('player', [{ name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', cmc: 1 }])
    });
    const item = triggerItem(harald, 'player', 'etb');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.requests[0].libraryOwner).toBeUndefined();
    expect(res.requests[0].grantPermission).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────── Chaos Wand (P2.5)

describe('0.7.19 rung — Chaos Wand digs, stamps, and puts the rest back', () => {
  const wand = (side) => card('Chaos Wand', 'Artifact',
    { rulesText: CHAOS_WAND, cmc: 3, owner: side, instanceId: `ir_wand_${side}` });

  const activate = (controller, oppLibrary) => {
    const mine = controller === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    const oppKey = controller === 'player' ? 'aiLibrary' : 'playerLibrary';
    const w = wand(controller);
    const ability = compileAbilities(w).find(a => a.kind === 'activated');
    const item = {
      instanceId: 'ir_wand_i',
      card: {
        name: 'Chaos Wand Ability', typeLine: 'Activated Ability', isAbility: true,
        rulesText: ability.raw, instanceId: 'ir_wand_c', originalCard: w, ability
      },
      controller, countered: false
    };
    const state = baseState({ [mine]: [w], [oppKey]: oppLibrary, activePlayer: controller });
    return resolveScriptedItem({ ...state, stack: [item] }, item, {});
  };

  const oppDeck = () => libraryOf('ai', [
    { name: 'Mountain', typeLine: 'Basic Land — Mountain', cmc: 0 },
    { name: 'Sol Ring', typeLine: 'Artifact', cmc: 1 },
    { name: 'Lightning Bolt', typeLine: 'Instant', cmc: 1, manaCost: '{R}' },
    { name: 'Shivan Dragon', typeLine: 'Creature — Dragon', cmc: 6 }
  ]);

  it('stops on the first instant, exiles it free for this turn, bottoms the rest', () => {
    const res = activate('player', oppDeck());
    expect(res.handled).toBe(true);
    expect(res.state.aiExile.map(c => c.name)).toEqual(['Lightning Bolt']);
    expect(res.state.aiExile[0].castPermission).toMatchObject({
      by: 'player', free: true, includeLands: false, onLapse: 'bottomLibrary'
    });
    expect(Number.isFinite(res.state.aiExile[0].castPermission.expiresAfterTurn)).toBe(true);
    // Shivan Dragon was never dug; the two passed-over cards sit under it.
    expect(res.state.aiLibrary).toHaveLength(3);
    expect(res.state.aiLibrary[0].name).toBe('Shivan Dragon');
    expect(res.state.aiLibrary.slice(1).map(c => c.name).sort()).toEqual(['Mountain', 'Sol Ring']);
  });

  it('an UNCAST hit goes to the bottom of its OWNER’s library at end of turn', () => {
    const res = activate('player', oppDeck());
    const next = progressPhase({ ...res.state, currentPhase: 'end' });
    expect(next.aiExile).toEqual([]);
    expect(next.aiLibrary.map(c => c.name)).toContain('Lightning Bolt');
    expect(next.aiLibrary[next.aiLibrary.length - 1].name).toBe('Lightning Bolt');
    // Never into the caster's deck — that would be a card swap nobody asked for.
    expect(next.playerLibrary).toEqual([]);
    expect(next.logHistory.join('\n')).toMatch(/puts it on the bottom of its owner's library/);
  });

  it('a library with NO instant or sorcery is turned over and shuffled back', () => {
    const res = activate('player', libraryOf('ai', [
      { name: 'Mountain', typeLine: 'Basic Land — Mountain', cmc: 0 },
      { name: 'Sol Ring', typeLine: 'Artifact', cmc: 1 }
    ]));
    expect(res.state.aiExile).toEqual([]);
    expect(res.state.aiLibrary).toHaveLength(2);
    expect(res.state.logHistory.join('\n')).toMatch(/finds nothing matching/);
  });

  it('an EMPTY library digs nothing and says so', () => {
    const res = activate('player', []);
    expect(res.state.aiExile).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/no library to dig through/);
  });

  it('and the AI’s Chaos Wand digs the PLAYER’s library for itself', () => {
    const res = activate('ai', libraryOf('player', [
      { name: 'Wrath of God', typeLine: 'Sorcery', cmc: 4 }
    ]));
    expect(res.state.playerExile.map(c => c.name)).toEqual(['Wrath of God']);
    expect(res.state.playerExile[0].castPermission.by).toBe('ai');
  });
});

// ────────────────────────────────────────────────── Fiend of the Shadows (P3.1)

describe('0.7.19 rung — Fiend of the Shadows takes a card OUT OF A HAND', () => {
  const fiend = (side) => card('Fiend of the Shadows', 'Creature — Vampire Wizard',
    { rulesText: FIEND, cmc: 5, owner: side, instanceId: `ir_fiend_${side}` });

  it('AI damaged: the shed heuristic picks, and the card is exiled with a stamp', () => {
    const f = fiend('player');
    const state = baseState({
      playerBattlefield: [f],
      aiHand: [
        card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'ir_f_h1', cmc: 0 }),
        card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'ir_f_h2', cmc: 0 }),
        card('Emrakul', 'Legendary Creature — Eldrazi', { owner: 'ai', instanceId: 'ir_f_h3', cmc: 15 })
      ]
    });
    const item = triggerItem(f, 'player', 'combatDamageToPlayer', { payload: { damage: 3 } });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiHand).toHaveLength(2);
    // Owner-keyed exile; the permission names the other player.
    expect(res.state.aiExile).toHaveLength(1);
    expect(res.state.aiExile[0].castPermission).toEqual({
      by: 'player', maxMv: null, free: false, includeLands: true,
      sourceName: 'Fiend of the Shadows'
    });
    expect(res.state.aiGraveyard).toEqual([]);
    expect(ghostHandEntries(res.state, 'player')).toHaveLength(1);
  });

  it('exiling from a hand is NOT discarding — no discard event fires', () => {
    const f = fiend('player');
    const nath = card('Nath of the Gilt-Leaf', 'Legendary Creature — Elf Rogue', {
      rulesText: 'Whenever an opponent discards a card, you may create a 1/1 green Elf Warrior creature token.',
      instanceId: 'ir_nath'
    });
    const state = baseState({
      playerBattlefield: [f, nath],
      aiHand: [card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'ir_f_h9', cmc: 0 })]
    });
    const item = triggerItem(f, 'player', 'combatDamageToPlayer', { payload: { damage: 1 } });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.state.logHistory.join('\n')).not.toMatch(/discard/i);
  });

  it('PLAYER damaged: the request carries the destination AND the stamp', () => {
    const f = fiend('ai');
    const state = baseState({
      aiBattlefield: [f], activePlayer: 'ai',
      playerHand: [
        card('Doom Blade', 'Instant', { instanceId: 'ir_f_p1', cmc: 2 }),
        card('Swamp', 'Basic Land — Swamp', { instanceId: 'ir_f_p2', cmc: 0 })
      ]
    });
    const item = triggerItem(f, 'ai', 'combatDamageToPlayer', { payload: { damage: 2 } });
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.state.pendingDiscardRequest).toMatchObject({
      side: 'player', count: 1, destination: 'exile'
    });
    expect(res.state.pendingDiscardRequest.castPermission).toMatchObject({ by: 'ai', free: false, includeLands: true });
    expect(res.state.logHistory.join('\n')).toMatch(/must exile 1 card\(s\) from their hand/);
  });

  it('REGRESSION: an ordinary DISCARD still has no destination and still bins', () => {
    const state = baseState({
      aiHand: [card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'ir_d1', cmc: 0 })]
    });
    const res = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.aiExile).toEqual([]);
    expect(res.logHistory.join('\n')).toMatch(/AI discards 1 card/);
  });
});

// ───────────────────────────────────────────── Captain N'ghathrod (P3.3)

describe("0.7.19 rung — Captain N'ghathrod takes what was milled THIS TURN", () => {
  const captain = (side) => card("Captain N'ghathrod", 'Legendary Creature — Horror Pirate',
    { rulesText: NGHATHROD, cmc: 5, owner: side, instanceId: `ir_cap_${side}` });

  it('MILL stamps the turn it moved each card', () => {
    const state = baseState({
      aiLibrary: libraryOf('ai', [
        { name: 'Steel Overseer', typeLine: 'Artifact Creature — Construct', cmc: 2 },
        { name: 'Ponder', typeLine: 'Sorcery', cmc: 1 }
      ])
    });
    const res = applyMutations(state, [{ type: 'MILL', controller: 'ai', amount: 2 }], 'player', {});
    expect(res.aiGraveyard.every(c => c.milledTurn === 2)).toBe(true);   // turn 1, player active
  });

  it('AI side: takes the biggest artifact or creature milled this turn', () => {
    const cap = captain('ai');
    const milled = (name, typeLine, cmc, milledTurn) =>
      card(name, typeLine, { owner: 'player', instanceId: `ir_gy_${name}`, cmc, milledTurn });
    const state = baseState({
      aiBattlefield: [cap], activePlayer: 'ai', turnNumber: 1, currentPhase: 'end',
      playerGraveyard: [
        milled('Ponder', 'Sorcery', 1, 3),                       // wrong type
        milled('Steel Overseer', 'Artifact Creature', 2, 3),
        milled('Sheoldred', 'Legendary Creature — Praetor', 4, 3),
        milled('Griselbrand', 'Legendary Creature — Demon', 8, 2) // milled LAST turn
      ]
    });
    const item = triggerItem(cap, 'ai', 'endStep');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    // Griselbrand is bigger and is NOT taken: it was milled on an earlier turn.
    expect(res.state.aiBattlefield.map(c => c.name)).toContain('Sheoldred');
    expect(res.state.aiBattlefield.map(c => c.name)).not.toContain('Griselbrand');
    expect(res.state.playerGraveyard.map(c => c.name)).toContain('Griselbrand');
    // Stolen, not owned: it goes home when it dies (T2).
    const stolen = res.state.aiBattlefield.find(c => c.name === 'Sheoldred');
    expect(stolen.owner).toBe('player');
    // And the stamp does not ride onto the battlefield (CR 400.7).
    expect(stolen.milledTurn).toBeUndefined();
  });

  it('PLAYER side: a cardPick restricted to exactly the qualifying cards', () => {
    const cap = captain('player');
    const milled = (name, typeLine, cmc, milledTurn) =>
      card(name, typeLine, { owner: 'ai', instanceId: `ir_agy_${name}`, cmc, milledTurn });
    const state = baseState({
      playerBattlefield: [cap], currentPhase: 'end', turnNumber: 1,
      aiGraveyard: [
        milled('Ponder', 'Sorcery', 1, 2),
        milled('Sol Ring', 'Artifact', 1, 2),
        milled('Shivan Dragon', 'Creature — Dragon', 6, 1)
      ]
    });
    const item = triggerItem(cap, 'player', 'endStep');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    const [req] = res.requests;
    expect(req).toMatchObject({ type: 'cardPick', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1 });
    expect(req.candidateIds).toEqual(['ir_agy_Sol Ring']);
  });

  it('nothing milled this turn: the trigger resolves and does nothing, out loud', () => {
    const cap = captain('player');
    const state = baseState({
      playerBattlefield: [cap], currentPhase: 'end',
      aiGraveyard: [card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'ir_old_sr', cmc: 1 })]
    });
    const item = triggerItem(cap, 'player', 'endStep');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.map(c => c.name)).toEqual(["Captain N'ghathrod"]);
    expect(res.state.logHistory.join('\n')).toMatch(/nothing was milled from an opponent's library this turn/);
  });

  it('the trigger reaches the rung through the real event bus, not just by hand', () => {
    const cap = captain('player');
    const state = baseState({
      playerBattlefield: [cap], currentPhase: 'end', turnNumber: 1,
      aiGraveyard: [card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'ir_bus_sr', cmc: 1, milledTurn: 2 })]
    });
    const fired = emitEvent(state, { type: 'endStep', controller: 'player' }, {});
    expect(fired.stacked).toContain("Captain N'ghathrod");
    const item = fired.state.stack[fired.state.stack.length - 1];
    const res = resolveScriptedItem(fired.state, item, {});
    expect(res.requests?.[0]?.candidateIds).toEqual(['ir_bus_sr']);
  });
});
