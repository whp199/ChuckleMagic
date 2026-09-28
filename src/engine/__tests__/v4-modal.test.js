// 0.3.4 V4 — modal spells, and the effects they are made of.
//
// The measurement reframed this milestone before a line was written. Modal
// looked like a choice-UI problem: seven of the top 200 are "Choose one —"
// cards. But scoring their MODES showed almost none compiled —
//
//   "Permanents you control gain indestructible until end of turn"  ✗
//   "Creatures you control gain flying, vigilance, and double strike" ✗
//   "Exile all artifacts"                                            ✗
//   "Non-Human creatures you control get +3/+3 until end of turn"    ✗
//
// — so a mode picker would have unlocked nothing at all. The mass grant, mass
// pump and exile-all templates came first for that reason, and they pay off
// wherever those phrasings appear, not just inside modal cards.
//
// It also surfaced a shipped bug: GRANT_TEMP set arbitrary keyword flags, but
// the end-of-turn cleanup deleted a HARDCODED list (hexproof, indestructible,
// haste…). A granted `flying` or `double strike` never wore off.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  parseEffectAtoms, compileAbilities, toMutations,
  soleModalClause, modalChooseCount, modalMutations
} from '../abilities';
import { applyMutations } from '../mutations';
import { progressPhase } from '../../services/gameEngine';

const instant = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant',
  manaCost: '{R}{W}', cmc: 2, rulesText
});

const creature = (id, name, typeLine = 'Creature — Human', over = {}) => ({
  instanceId: id, owner: 'player', name, typeLine,
  power: 2, toughness: 2, counters: {}, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerExile: [], aiExile: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerManaPool: {}, aiManaPool: {},
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  currentPhase: 'end', activePlayer: 'player', turnNumber: 1,
  ...over
});

describe('mass grants', () => {
  it('reads a multi-keyword grant', () => {
    const atoms = parseEffectAtoms('Creatures you control gain flying, vigilance, and double strike until end of turn.');
    expect(atoms[0]).toMatchObject({
      kind: 'massGrant', keywords: ['flying', 'vigilance', 'double strike'], scope: 'creature'
    });
  });

  it('reads a permanents-wide grant', () => {
    expect(parseEffectAtoms('Permanents you control gain indestructible until end of turn.')[0])
      .toMatchObject({ kind: 'massGrant', keywords: ['indestructible'], scope: 'permanent' });
  });

  it('grants to the controller\'s creatures only', () => {
    const state = baseState({
      playerBattlefield: [creature('p1', 'Mine'), creature('p2', 'Also Mine')],
      aiBattlefield: [creature('a1', 'Theirs')]
    });
    const [ability] = compileAbilities(instant('Mass', 'Creatures you control gain flying until end of turn.'));
    const muts = toMutations(ability, { controller: 'player', state });

    expect(muts).toHaveLength(1);
    expect(muts[0].cardIds.sort()).toEqual(['p1', 'p2']);
    expect(muts[0].flags).toEqual(['flying']);
  });

  it('a permanents-wide grant is not limited to creatures', () => {
    const state = baseState({
      playerBattlefield: [creature('p1', 'Guy'), creature('p2', 'Rock', 'Artifact')]
    });
    const [ability] = compileAbilities(instant('Mass', 'Permanents you control gain indestructible until end of turn.'));
    expect(toMutations(ability, { controller: 'player', state })[0].cardIds.sort()).toEqual(['p1', 'p2']);
  });

  it('emits NOTHING without state rather than guessing an empty board', () => {
    const [ability] = compileAbilities(instant('Mass', 'Creatures you control gain flying until end of turn.'));
    expect(toMutations(ability, { controller: 'player' })).toEqual([]);
  });

  it('REFUSES a keyword nothing implements', () => {
    // Granting something the engine cannot honour would look like it worked.
    // (The fixture used to be "protection from red", which 0.3.4 V5 taught it
    // — so it stopped being an example of an unimplemented keyword; then
    // "shadow", granted since EDHREC cluster 187 because combat.js reads it.)
    expect(parseEffectAtoms('Creatures you control gain horsemanship until end of turn.')
      .map(a => a.kind)).toEqual(['unparsed']);
  });

  it('reads a targeted grant', () => {
    const [ability] = compileAbilities(instant('Single', 'Target creature gains double strike until end of turn.'));
    const muts = toMutations(ability, { controller: 'player', targetId: 'X', state: baseState() });
    expect(muts).toHaveLength(1);
    expect(muts[0]).toMatchObject({ type: 'GRANT_TEMP', cardIds: ['X'], flags: ['double strike'] });
  });
});

describe('mass pump', () => {
  it('reads a filtered pump', () => {
    expect(parseEffectAtoms('Non-Human creatures you control get +3/+3 until end of turn.')[0])
      .toMatchObject({ kind: 'massPump', filter: 'non-human', power: 3, toughness: 3 });
  });

  it('honours a "non-" filter', () => {
    const state = baseState({
      playerBattlefield: [
        creature('p1', 'Human Guy', 'Creature — Human'),
        creature('p2', 'Beast', 'Creature — Beast')
      ]
    });
    const [ability] = compileAbilities(instant('Pump', 'Non-Human creatures you control get +3/+3 until end of turn.'));
    const muts = toMutations(ability, { controller: 'player', state });
    expect(muts[0].cardIds).toEqual(['p2']);
    expect(muts[0]).toMatchObject({ tempPower: 3, tempToughness: 3 });
  });
});

describe('granted keywords actually wear off', () => {
  it('GRANT_TEMP records what it granted', () => {
    const res = applyMutations(baseState({ playerBattlefield: [creature('p1', 'Guy')] }),
      [{ type: 'GRANT_TEMP', cardIds: ['p1'], flags: ['flying', 'double strike'] }], 'player', {});
    const c = res.playerBattlefield[0];
    expect(c.flying).toBe(true);
    expect(c['double strike']).toBe(true);
    expect(c.tempGrants.sort()).toEqual(['double strike', 'flying']);
  });

  it('and the end-of-turn cleanup removes exactly that', () => {
    // Shipped bug: the cleanup deleted a hardcoded list, so a granted `flying`
    // stuck to the creature for the rest of the game.
    const granted = applyMutations(baseState({ playerBattlefield: [creature('p1', 'Guy')] }),
      [{ type: 'GRANT_TEMP', cardIds: ['p1'], flags: ['flying'] }], 'player', {});
    const next = progressPhase(granted);
    const c = next.playerBattlefield[0];
    expect(c.flying).toBeUndefined();
    expect(c.tempGrants).toBeUndefined();
  });

  it('but printed keywords survive', () => {
    const flier = creature('p1', 'Bird', 'Creature — Bird', { rulesText: 'Flying' });
    const next = progressPhase(baseState({ playerBattlefield: [flier] }));
    expect(next.playerBattlefield[0].rulesText).toMatch(/flying/i);
  });
});

describe('exile-all wipes', () => {
  it('reads "Exile all artifacts"', () => {
    expect(parseEffectAtoms('Exile all artifacts.')[0]).toMatchObject({ kind: 'wipe', filter: 'artifact', exile: true });
  });

  it('sends permanents to exile, not the graveyard', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Rock', 'Artifact')] });
    const res = applyMutations(state, [
      { type: 'DESTROY_ALL', filter: { types: ['artifact'], side: 'both' }, exile: true }
    ], 'player', {});
    expect(res.playerExile.map(c => c.name)).toEqual(['Rock']);
    expect(res.playerGraveyard).toHaveLength(0);
  });

  it('INDESTRUCTIBLE does not save you from exile', () => {
    // Which is exactly why Farewell is played over a Wrath.
    const state = baseState({
      playerBattlefield: [creature('p1', 'Tough', 'Creature — Beast', { rulesText: 'Indestructible' })]
    });
    const destroyed = applyMutations(state, [
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } }
    ], 'player', {});
    expect(destroyed.playerBattlefield).toHaveLength(1); // survives a wrath

    const exiled = applyMutations(state, [
      { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' }, exile: true }
    ], 'player', {});
    expect(exiled.playerBattlefield).toHaveLength(0);
    expect(exiled.playerExile).toHaveLength(1);
  });
});

describe('modal clauses', () => {
  const borosCharm = instant('Boros Charm',
    'Choose one —\n• Boros Charm deals 4 damage to target player or planeswalker.\n• Permanents you control gain indestructible until end of turn.\n• Target creature gains double strike until end of turn.');

  it('groups the header with its bullets', () => {
    const modal = soleModalClause(borosCharm);
    expect(modal).toBeTruthy();
    expect(modal.modes).toHaveLength(3);
    expect(modal.choose).toBe(1);
  });

  it('every mode carries its own compiled effects', () => {
    const modal = soleModalClause(borosCharm);
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([
      ['damage'], ['massGrant'], ['targetGrant']
    ]);
  });

  it('resolves only the chosen mode', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Guy')] });
    const modal = soleModalClause(borosCharm);
    const muts = modalMutations(modal, [1], { controller: 'player', sourceCard: borosCharm, state });
    expect(muts.map(m => m.type)).toEqual(['GRANT_TEMP']);
    expect(muts[0].flags).toEqual(['indestructible']);
  });

  it('a card with ONE unreadable mode refuses entirely', () => {
    // The player could have picked that mode. (Akroma's Will used to be the
    // fixture here; 0.3.4 V5 taught it "protection from all colors", so it
    // compiles now and its assertion moved to v5-templates.)
    const half = instant('Half Known',
      'Choose one —\n• Creatures you control gain flying until end of turn.\n• Untangle the metaphysical weave.');
    expect(soleModalClause(half)).toBeNull();
  });

  it('"you may choose both" needs a commander on the battlefield', () => {
    const twoMode = instant('Willish',
      'Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Creatures you control gain flying until end of turn.\n• Creatures you control gain vigilance until end of turn.');
    const modal = soleModalClause(twoMode);
    expect(modalChooseCount(modal, baseState(), 'player')).toBe(1);
    expect(modalChooseCount(modal, baseState({
      playerBattlefield: [creature('cmd', 'Boss', 'Legendary Creature — Elf', { isCommander: true })]
    }), 'player')).toBe(2);
  });

  it('"choose one or more" allows every mode', () => {
    const farewellish = instant('Farewellish',
      'Choose one or more —\n• Exile all artifacts.\n• Exile all creatures.');
    const modal = soleModalClause(farewellish);
    expect(modalChooseCount(modal, baseState(), 'player')).toBe(2);
  });
});
