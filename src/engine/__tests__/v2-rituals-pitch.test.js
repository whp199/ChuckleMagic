// 0.3.4 V2 — ritual mana and alternative ("pitch") casting costs.
//
// Two clusters from the play-rate corpus, both blocked for different reasons:
//
//   Dark Ritual (#28)  — compiled a `mana` atom perfectly and emitted nothing,
//                        because toMutations had no case for it. Every drop of
//                        mana in the engine until now came through
//                        getManaProduction and the tap flow; a spell that adds
//                        mana had no verb at all.
//   Pitch spells       — Fierce Guardianship (#76), Force of Will, Flawless
//                        Maneuver, Deflecting Swat. One line blocked all four:
//                        "If you control a commander, you may cast this spell
//                        without paying its mana cost." Fierce Guardianship
//                        compiled its counter and still fell to the enactor.
//
// THE ASYMMETRY THAT MATTERS: ignoring an ALTERNATIVE cost is safe, because
// paying the printed mana cost is always legal. Ignoring an ADDITIONAL cost
// (0.3.3 U2b) is cheating — the player gets the effect without paying. They
// are therefore different clause kinds, and only one of them may be skipped.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, compiledSpellEffects, toMutations, freeCastOption, canCastFree
} from '../abilities';
import { applyMutations } from '../mutations';

const instant = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant',
  manaCost: '{B}', cmc: 1, rulesText
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [],
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const commander = { instanceId: 'cmd1', owner: 'player', isCommander: true, typeLine: 'Legendary Creature — Elf', counters: {} };

describe('ritual mana', () => {
  const ritual = instant('Dark Ritual', 'Add {B}{B}{B}.');

  it('compiles to ADD_MANA', () => {
    const muts = compiledSpellEffects(ritual)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: ritual }));
    expect(muts).toEqual([{ type: 'ADD_MANA', controller: 'player', mana: { B: 3 } }]);
  });

  it('actually fills the pool', () => {
    const res = applyMutations(baseState(), [
      { type: 'ADD_MANA', controller: 'player', mana: { B: 3 } }
    ], 'player', {});
    expect(res.playerManaPool.B).toBe(3);
  });

  it('adds to whatever is already floating', () => {
    const state = baseState({ playerManaPool: { W: 0, U: 0, B: 1, R: 0, G: 0, C: 0 } });
    const res = applyMutations(state, [
      { type: 'ADD_MANA', controller: 'player', mana: { B: 3 } }
    ], 'player', {});
    expect(res.playerManaPool.B).toBe(4);
  });

  it('aims at the right pool', () => {
    const res = applyMutations(baseState(), [
      { type: 'ADD_MANA', controller: 'ai', mana: { R: 3 } }
    ], 'player', {});
    expect(res.aiManaPool.R).toBe(3);
    expect(res.playerManaPool.R).toBe(0);
  });

  it('reads a mixed-colour ritual', () => {
    const muts = compiledSpellEffects(instant('Mixed', 'Add {W}{U}.'))
      .flatMap(a => toMutations(a, { controller: 'player' }));
    expect(muts[0].mana).toEqual({ W: 1, U: 1 });
  });

  it('REFUSES a ritual whose amount depends on the board', () => {
    // "Add {R} for each card in target opponent's hand" needs a count at
    // resolution, and a ritual that guesses is worse than one that asks.
    const muts = compileAbilities(instant('Variable', "Add {R} for each card in target opponent's hand."))
      .flatMap(a => toMutations(a, { controller: 'player' }));
    expect(muts).toEqual([]);
  });

  it('leaves a colour choice to its controller', () => {
    const muts = compileAbilities(instant('Choice', 'Add {B} or {R}.'))
      .flatMap(a => toMutations(a, { controller: 'player' }));
    expect(muts).toMatchObject([{ type: 'ADD_CHOSEN_MANA', controller: 'player', amount: 1, palette: ['B', 'R'] }]);
  });

  it('keeps Cabal Ritual’s threshold with the mana instruction it replaces', () => {
    expect(compiledSpellEffects(instant('Cabal Ritual',
      'Add {B}{B}{B}.\nThreshold — Add {B}{B}{B}{B}{B} instead if there are seven or more cards in your graveyard.'))[0].effects)
      .toEqual([{kind:'mana',produces:'{B}{B}{B}',threshold:{min:7,produces:'{B}{B}{B}{B}{B}'}}]);
  });

  it('does not disturb a land\'s mana ability', () => {
    // Lands resolve mana through getManaProduction and the tap flow, never
    // through toMutations — mana-kind abilities are not activatable ones.
    const island = {
      instanceId: 'player_l1', owner: 'player', name: 'Island',
      typeLine: 'Basic Land — Island', rulesText: '{T}: Add {U}.'
    };
    expect(compiledSpellEffects(island)).toEqual([]);
  });
});

describe('free casting — the pitch cycle', () => {
  const fierce = instant('Fierce Guardianship',
    'If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.');

  it('the free-cast line stops blocking the spell rung', () => {
    // Before V2 this one line made the whole card unreadable, even though the
    // counter half compiled perfectly.
    const muts = compiledSpellEffects(fierce)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: fierce }));
    expect(muts.map(m => m.type)).toEqual(['COUNTER_STACK_ITEM']);
  });

  it('recognises the condition', () => {
    expect(freeCastOption(fierce)).toEqual({ condition: { kind: 'controlCommander' } });
  });

  it('is free only while you control a commander', () => {
    expect(canCastFree(fierce, baseState({ playerBattlefield: [commander] }), 'player')).toBe(true);
    expect(canCastFree(fierce, baseState({ playerBattlefield: [] }), 'player')).toBe(false);
  });

  it('reads the controlling side, not both', () => {
    const state = baseState({ aiBattlefield: [{ ...commander, owner: 'ai' }] });
    expect(canCastFree(fierce, state, 'ai')).toBe(true);
    expect(canCastFree(fierce, state, 'player')).toBe(false);
  });

  it('a plain counterspell has no free cast', () => {
    expect(freeCastOption(instant('Counterspell', 'Counter target spell.'))).toBeNull();
  });
});

describe('what free casting refuses', () => {
  it('Force of Will keeps its counter but gets NO free cast — its alternative is a real cost', () => {
    const fow = instant('Force of Will',
      "You may pay 1 life and exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target spell.");
    // The counter resolves…
    expect(compiledSpellEffects(fow)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: fow }))
      .map(m => m.type)).toEqual(['COUNTER_STACK_ITEM']);
    // …and the card is simply hard-cast, which is always legal.
    expect(freeCastOption(fow)).toBeNull();
    expect(canCastFree(fow, baseState({ playerBattlefield: [commander] }), 'player')).toBe(false);
  });

  it("Force of Negation's counter reads with its exile rider folded on (the EDHREC counter-tax checkpoint)", () => {
    // Until then the rider refused the card whole; it is now a flag on the
    // counter atom the applier reads to exile the countered spell.
    const effects = compiledSpellEffects(instant('Force of Negation',
      "If it's not your turn, you may exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target noncreature spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard."));
    expect(effects).toHaveLength(1);
    expect(effects[0].effects).toMatchObject([{ kind: 'counterSpell', exileInstead: true }]);
  });

  it('an ADDITIONAL cost is still charged — only alternatives may be skipped', () => {
    // The whole asymmetry in one test: skipping this would hand the player a
    // free "draw two".
    const voice = {
      instanceId: 'player_s2', owner: 'player', name: 'Tormenting Voice', typeLine: 'Sorcery',
      manaCost: '{1}{R}', cmc: 2,
      rulesText: 'As an additional cost to cast this spell, discard a card.\nDraw two cards.'
    };
    const kinds = compileAbilities(voice).map(a => a.kind);
    expect(kinds).toContain('additionalCost');
    expect(kinds).not.toContain('altCast');
  });
});
