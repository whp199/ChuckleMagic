// 0.3.3 U2b — additional cast costs.
//
// "As an additional cost to cast this spell, discard a card." is a COST: it is
// paid on the way to the stack, not on resolution. Getting that wrong in the
// permissive direction is uniquely bad — the spell still draws its cards and
// nobody pays, which is a strictly better card than the one printed. So the
// tests below care most about the refusals.
//
// It reuses the activated-ability cost vocabulary (parseCostAtoms) rather than
// inventing a second one, per the standing rule that costs are all-or-nothing.
//
// Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, additionalCastCosts, compiledSpellEffects, toMutations, parseTokenSpec
} from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { createEmptyManaPool } from '../../services/gameEngine';

const spell = (name, rulesText, over = {}) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Sorcery',
  manaCost: '{1}{R}', cmc: 2, rulesText, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: createEmptyManaPool(), aiManaPool: createEmptyManaPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: true },
  aiCommandZone: { commander: null, taxCount: 0, inZone: true },
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

const handCard = (id, name, over = {}) => ({
  instanceId: id, owner: id.startsWith('ai') ? 'ai' : 'player',
  name, typeLine: 'Creature — Bear', cmc: 2, counters: {}, ...over
});

describe('the additional-cost clause is a COST, not spell text', () => {
  const voice = spell('Tormenting Voice',
    'As an additional cost to cast this spell, discard a card.\nDraw two cards.');

  it('compiles to a cost atom, not an effect', () => {
    const clause = compileAbilities(voice).find(a => a.kind === 'additionalCost');
    expect(clause).toBeDefined();
    expect(clause.costs).toEqual([{ kind: 'discard', amount: 1 }]);
    expect(clause.effects).toEqual([]);
  });

  it('additionalCastCosts reports it', () => {
    expect(additionalCastCosts(voice)).toEqual([{ kind: 'discard', amount: 1 }]);
  });

  it('does not block the spell rung — the card still resolves off its text', () => {
    const muts = compiledSpellEffects(voice)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: voice }));
    expect(muts).toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 2 }]);
  });

  it('reads a two-card cost (Cathartic Reunion)', () => {
    const reunion = spell('Cathartic Reunion',
      'As an additional cost to cast this spell, discard two cards.\nDraw three cards.');
    expect(additionalCastCosts(reunion)).toEqual([{ kind: 'discard', amount: 2 }]);
  });

  it('a card with no additional cost reports none', () => {
    expect(additionalCastCosts(spell('Plain', 'Draw two cards.'))).toEqual([]);
  });
});

describe('costs it cannot charge are REFUSED, so the spell is never free', () => {
  // The failure mode being guarded: compile the effect, silently skip the
  // cost, and hand the player a strictly better card than the one printed.
  const refuses = (text) => {
    const card = spell('Unchargeable', `As an additional cost to cast this spell, ${text}\nDraw two cards.`);
    return { costs: additionalCastCosts(card), executes: compiledSpellEffects(card).length > 0 };
  };

  // A sacrifice cost was refused here until 0.4.2 Y1b, for want of a
  // selection UI. It now reuses the activated-ability cost picker, so it is
  // chargeable and the spell reaches the compiled rung — see
  // y1-cast-sacrifice.test.js. The rule this describe block guards is
  // unchanged: a cost this engine cannot charge must refuse the whole card.
  it('refuses costs the atom parser cannot read at all', () => {
    const r = refuses('reveal a card with mana value 3 or greater from your hand.');
    expect(r.costs).toEqual([]);
    expect(r.executes).toBe(false);
  });

  it('refuses "exile a card from your graveyard"', () => {
    const r = refuses('exile a card from your graveyard.');
    expect(r.costs).toEqual([]);
    expect(r.executes).toBe(false);
  });

  it('accepts a life cost, which needs no choice', () => {
    const card = spell('Bloodletter', 'As an additional cost to cast this spell, pay 3 life.\nDraw two cards.');
    expect(additionalCastCosts(card)).toEqual([{ kind: 'life', amount: 3 }]);
    expect(compiledSpellEffects(card).length).toBeGreaterThan(0);
  });
});

describe('the AI pays additional costs at cast time', () => {
  const voice = { ...spell('Tormenting Voice',
    'As an additional cost to cast this spell, discard a card.\nDraw two cards.'),
  instanceId: 'ai_s1', owner: 'ai' };

  it('discards to cast, and the spell reaches the stack', () => {
    const state = baseState({
      aiHand: [voice, handCard('ai_h1', 'Spare Bear', { cmc: 9 })]
    });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_s1' }, { sandboxMode: true });

    expect(res.state.stack).toHaveLength(1);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Spare Bear']);
    expect(res.state.aiHand).toHaveLength(0);
  });

  it('cannot pay with the spell itself — a lone copy in hand blocks the cast', () => {
    const state = baseState({ aiHand: [voice] });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_s1' }, { sandboxMode: true });

    expect(res.state.stack).toHaveLength(0);
    expect(res.state.aiHand).toHaveLength(1);
    expect(res.state.aiGraveyard).toHaveLength(0);
    // 0.51.0 fix pass 2 — the refusal is handed back as `notes`, never written to the public log
    expect(res.notes.some(l => /additional cost is to discard/.test(l))).toBe(true);
    expect(res.state.logHistory.some(l => /additional cost is to discard/.test(l))).toBe(false);
  });

  it('SANDBOX MODE FORGIVES MANA, NOT THE PRINTED COST', () => {
    // Sandbox is the rules escape hatch for mana. Letting it skip the card's
    // own cost would make Tormenting Voice a free "draw two".
    const state = baseState({ aiHand: [voice, handCard('ai_h1', 'Spare Bear')] });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_s1' }, { sandboxMode: true });
    expect(res.state.aiGraveyard).toHaveLength(1);
  });

  it('pays a life cost', () => {
    const bloodletter = { ...spell('Bloodletter',
      'As an additional cost to cast this spell, pay 3 life.\nDraw two cards.'),
    instanceId: 'ai_s2', owner: 'ai' };
    const state = baseState({ aiLife: 40, aiHand: [bloodletter] });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_s2' }, { sandboxMode: true });

    expect(res.state.aiLife).toBe(37);
    expect(res.state.stack).toHaveLength(1);
  });
});

describe('predefined artifact tokens', () => {
  it('reads "create two Treasure tokens", which has no power/toughness', () => {
    const spec = parseTokenSpec('create two Treasure tokens');
    expect(spec).toMatchObject({ kind: 'token', amount: 2, subtype: 'Treasure' });
    expect(spec.typeLine).toMatch(/Artifact/);
  });

  it('the Treasure it makes can actually be tapped for mana', () => {
    // The rules text is what getManaProduction reads, so a Treasure that does
    // not carry it is a blank artifact.
    const spec = parseTokenSpec('create a Treasure token');
    expect(spec.rulesText).toMatch(/Add one mana of any color/i);
  });

  it('reads Clue and Food too', () => {
    expect(parseTokenSpec('create a Clue token')).toMatchObject({ subtype: 'Clue' });
    expect(parseTokenSpec('create three Food tokens')).toMatchObject({ subtype: 'Food', amount: 3 });
  });

  it('still refuses a token it cannot build faithfully', () => {
    expect(parseTokenSpec('create a 1/1 token')).toBeNull();
    expect(parseTokenSpec("create a token that's a copy of target creature")).toBeNull();
  });

  it('Big Score compiles to draw + two real Treasures', () => {
    const bigScore = spell('Big Score',
      'As an additional cost to cast this spell, discard a card.\nDraw two cards and create two Treasure tokens.',
      { typeLine: 'Instant' });
    expect(additionalCastCosts(bigScore)).toEqual([{ kind: 'discard', amount: 1 }]);

    const muts = compiledSpellEffects(bigScore)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: bigScore }));
    expect(muts.map(m => m.type)).toEqual(['DRAW_CARDS', 'CREATE_TOKEN']);
    expect(muts[1]).toMatchObject({ amount: 2, name: 'Treasure Token' });
  });

  it('the created Treasure lands on the battlefield with its ability intact', () => {
    const muts = [{
      type: 'CREATE_TOKEN', controller: 'player', name: 'Treasure Token',
      typeLine: 'Token Artifact — Treasure', amount: 2, power: null, toughness: null,
      rulesText: '{T}, Sacrifice this token: Add one mana of any color.', custom: true
    }];
    const res = applyMutations(baseState(), muts, 'player', {});
    expect(res.playerBattlefield).toHaveLength(2);
    expect(res.playerBattlefield[0].rulesText).toMatch(/Add one mana of any color/i);
  });
});
