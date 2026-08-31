// 0.3.4 V5 — the three templates that convert the remaining modal cards.
//
// V4 built the modal machinery and unlocked only Boros Charm; the other three
// refused on one mode each. These are those three modes:
//
//   Akroma's Will              "protection from each color"
//   Farewell                   "Exile all graveyards"        (a ZONE wipe)
//   Return of the Wildspeaker  "draw cards equal to the greatest power among…"
//
// The protection one is the interesting case. targeting.js reads protection as
// a LIST OF COLOURS off the card's rules text, so a boolean GRANT_TEMP flag
// would have granted precisely nothing — it has to carry the colours.
//
// It also caught the paraphrase trap the project keeps warning about: the
// fixture written from memory said "protection from ALL colors"; the printed
// card says "protection from EACH color", and refused until probed.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compileAbilities, toMutations, soleModalClause, modalChooseCount } from '../abilities';
import { applyMutations } from '../mutations';
import { protectionFrom, canTarget } from '../targeting';
import { progressPhase } from '../../services/gameEngine';

const instant = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Instant',
  manaCost: '{2}{W}', cmc: 3, rulesText
});
const creature = (id, name, typeLine = 'Creature — Human', over = {}) => ({
  instanceId: id, owner: 'player', name, typeLine, power: 2, toughness: 2, counters: {}, ...over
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

describe('granted protection', () => {
  it('reads the printed wording — "each color"', () => {
    const atoms = parseEffectAtoms('Creatures you control gain lifelink, indestructible, and protection from each color until end of turn.');
    expect(atoms[0]).toMatchObject({ kind: 'massGrant', keywords: ['lifelink', 'indestructible'] });
    expect(atoms[0].protection).toEqual(['white', 'blue', 'black', 'red', 'green']);
  });

  it('reads a single colour too', () => {
    expect(parseEffectAtoms('Target creature gains protection from red until end of turn.')[0].protection)
      .toEqual(['red']);
  });

  it('carries the COLOURS, not a boolean — targeting.js reads a list', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Guy')] });
    const [ability] = compileAbilities(instant('Will',
      'Creatures you control gain protection from each color until end of turn.'));
    const res = applyMutations(state, toMutations(ability, { controller: 'player', state }), 'player', {});

    expect(res.playerBattlefield[0].tempProtection).toEqual(['white', 'blue', 'black', 'red', 'green']);
    expect(protectionFrom(res.playerBattlefield[0])).toContain('red');
  });

  it('actually stops a red spell targeting the creature', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Guy')] });
    const [ability] = compileAbilities(instant('Will',
      'Creatures you control gain protection from each color until end of turn.'));
    const res = applyMutations(state, toMutations(ability, { controller: 'player', state }), 'player', {});
    const protectedGuy = res.playerBattlefield[0];

    const redBolt = { name: 'Lightning Bolt', typeLine: 'Instant', manaCost: '{R}', colors: ['R'] };
    expect(canTarget(redBolt, 'ai', protectedGuy, 'player')).toBe(false);
  });

  it('and wears off at end of turn', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Guy')] });
    const [ability] = compileAbilities(instant('Will',
      'Creatures you control gain protection from each color until end of turn.'));
    const granted = applyMutations(state, toMutations(ability, { controller: 'player', state }), 'player', {});
    const next = progressPhase(granted);

    expect(next.playerBattlefield[0].tempProtection).toBeUndefined();
    expect(protectionFrom(next.playerBattlefield[0])).toEqual([]);
  });

  it('printed protection still works on its own', () => {
    const printed = creature('p1', 'Ward Guy', 'Creature — Human', { rulesText: 'Protection from black' });
    expect(protectionFrom(printed)).toEqual(['black']);
  });
});

describe('exile all graveyards', () => {
  it('is a ZONE wipe, not a permanent wipe', () => {
    expect(parseEffectAtoms('Exile all graveyards.')[0])
      .toMatchObject({ kind: 'exileZone', zone: 'graveyard', side: 'both' });
  });

  it('empties both graveyards into exile', () => {
    const state = baseState({
      playerGraveyard: [creature('g1', 'Mine')],
      aiGraveyard: [{ ...creature('g2', 'Theirs'), owner: 'ai' }]
    });
    const res = applyMutations(state, [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' }], 'player', {});

    expect(res.playerGraveyard).toHaveLength(0);
    expect(res.aiGraveyard).toHaveLength(0);
    expect(res.playerExile.map(c => c.name)).toEqual(['Mine']);
    expect(res.aiExile.map(c => c.name)).toEqual(['Theirs']);
  });

  it('sends each card to its OWNER\'s exile (CR 400.3)', () => {
    // A card owned by the player sitting in the AI's graveyard.
    const state = baseState({ aiGraveyard: [creature('g1', 'Borrowed')] });
    const res = applyMutations(state, [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' }], 'player', {});
    expect(res.playerExile.map(c => c.name)).toEqual(['Borrowed']);
    expect(res.aiExile).toHaveLength(0);
  });

  it('says so when there is nothing to exile', () => {
    const res = applyMutations(baseState(), [{ type: 'EXILE_ZONE', zone: 'graveyard' }], 'player', {});
    expect(res.logHistory.some(l => /No cards in any graveyard/i.test(l))).toBe(true);
  });

  it('does not collide with the permanent-wipe form', () => {
    expect(parseEffectAtoms('Exile all creatures.')[0]).toMatchObject({ kind: 'wipe', exile: true });
  });
});

describe('draw equal to the greatest power', () => {
  it('parses the variable count', () => {
    expect(parseEffectAtoms('Draw cards equal to the greatest power among non-Human creatures you control.')[0])
      .toMatchObject({ kind: 'draw', variable: 'greatestPower', filter: 'non-human' });
  });

  it('draws the biggest matching power', () => {
    const state = baseState({
      playerBattlefield: [
        creature('p1', 'Small', 'Creature — Beast', { power: 2 }),
        creature('p2', 'Big', 'Creature — Beast', { power: 7 }),
        creature('p3', 'Human', 'Creature — Human', { power: 9 })   // filtered out
      ]
    });
    const [ability] = compileAbilities(instant('Return',
      'Draw cards equal to the greatest power among non-Human creatures you control.'));
    const muts = toMutations(ability, { controller: 'player', state });
    expect(muts).toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 7 }]);
  });

  it('emits nothing with no matching creature', () => {
    const state = baseState({ playerBattlefield: [creature('p1', 'Human', 'Creature — Human', { power: 9 })] });
    const [ability] = compileAbilities(instant('Return',
      'Draw cards equal to the greatest power among non-Human creatures you control.'));
    expect(toMutations(ability, { controller: 'player', state })).toEqual([]);
  });

  it('emits nothing without state rather than drawing zero', () => {
    const [ability] = compileAbilities(instant('Return',
      'Draw cards equal to the greatest power among non-Human creatures you control.'));
    expect(toMutations(ability, { controller: 'player' })).toEqual([]);
  });
});

describe('the modal cards V4 left behind now compile', () => {
  const akroma = instant("Akroma's Will",
    'Choose one. If you control a commander as you cast this spell, you may choose both instead.\n• Creatures you control gain flying, vigilance, and double strike until end of turn.\n• Creatures you control gain lifelink, indestructible, and protection from each color until end of turn.');
  const farewell = {
    ...instant('Farewell', 'Choose one or more —\n• Exile all artifacts.\n• Exile all creatures.\n• Exile all enchantments.\n• Exile all graveyards.'),
    typeLine: 'Sorcery'
  };
  const wildspeaker = instant('Return of the Wildspeaker',
    'Choose one —\n• Draw cards equal to the greatest power among non-Human creatures you control.\n• Non-Human creatures you control get +3/+3 until end of turn.');

  it("Akroma's Will — two modes, both readable", () => {
    const modal = soleModalClause(akroma);
    expect(modal).toBeTruthy();
    expect(modal.modes).toHaveLength(2);
  });

  it("…and its commander clause allows both", () => {
    const modal = soleModalClause(akroma);
    expect(modalChooseCount(modal, baseState(), 'player')).toBe(1);
    expect(modalChooseCount(modal, baseState({
      playerBattlefield: [creature('cmd', 'Boss', 'Legendary Creature — Angel', { isCommander: true })]
    }), 'player')).toBe(2);
  });

  it('Farewell — four modes, all of them choosable', () => {
    const modal = soleModalClause(farewell);
    expect(modal.modes).toHaveLength(4);
    expect(modalChooseCount(modal, baseState(), 'player')).toBe(4);
  });

  it('Return of the Wildspeaker — two modes', () => {
    expect(soleModalClause(wildspeaker).modes).toHaveLength(2);
  });
});
