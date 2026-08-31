// 0.5.0 B2 — "As ~ enters, choose …" (CR 614.12).
//
// A REPLACEMENT effect, not a triggered ability, and the distinction is the
// whole point: a trigger uses the stack, can be responded to, and leaves a
// window in which Cavern of Souls is on the battlefield with no chosen type.
// An as-enters choice is applied AS the permanent enters, so that window does
// not exist — which is why this is stamped inside `enterBattlefield`, beside
// `seedEnterCounters` (CR 614.1c), rather than on the trigger bus.
//
// Declared ZERO cards on its own. It is the machinery Herald's Horn, Roaming
// Throne, Chrome Mox and Cavern of Souls all need.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  asEntersChoice, creatureTypeOptions, defaultAsEntersAnswer,
  withAsEntersChoice, chosenValueOf, COLORS
} from '../asEnters';
import { enterBattlefield } from '../mutations';

const CAVERN = 'As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\'t be countered.';
const THRONE = 'Ward {2}\nAs this creature enters, choose a creature type.\nThis creature is the chosen type in addition to its other types.\nIf a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.';
const TREE_CITY = 'As Three Tree City enters, choose a creature type.\n{T}: Add {C}.';

const card = (name, rulesText, typeLine = 'Land') =>
  ({ instanceId: `id_${name}`, name, typeLine, rulesText, counters: {}, owner: 'player' });

const creature = (name, subtypes, manaCost = '{G}') => ({
  instanceId: `c_${name}`, name, typeLine: `Creature — ${subtypes}`,
  manaCost, rulesText: '', counters: {}, owner: 'player'
});

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

describe('recognising the clause', () => {
  it('reads all three real wordings', () => {
    expect(asEntersChoice(card('Cavern of Souls', CAVERN))).toEqual({ kind: 'creatureType' });
    expect(asEntersChoice(card('Roaming Throne', THRONE, 'Artifact Creature — Golem'))).toEqual({ kind: 'creatureType' });
    expect(asEntersChoice(card('Three Tree City', TREE_CITY))).toEqual({ kind: 'creatureType' });
  });

  it('reads the colour variant', () => {
    expect(asEntersChoice(card('X', 'As this enters, choose a color.'))).toEqual({ kind: 'color' });
  });

  it('is null for an ordinary permanent', () => {
    expect(asEntersChoice(card('Forest', '({T}: Add {G}.)'))).toBeNull();
    expect(asEntersChoice(null)).toBeNull();
  });

  it('is NOT confused by an activated ability that also says "choose a color"', () => {
    // Nykthos: "{2}, {T}: Choose a color. Add an amount…" — that is an
    // ACTIVATED ability, not an as-enters choice, and it is not in this
    // cluster at all.
    const nykthos = card('Nykthos, Shrine to Nyx',
      '{T}: Add {C}.\n{2}, {T}: Choose a color. Add an amount of mana of that color equal to your devotion to that color.');
    expect(asEntersChoice(nykthos)).toBeNull();
  });
});

describe('the options offered', () => {
  it('are the creature types that side actually owns, commonest first', () => {
    const s = state({
      playerBattlefield: [creature('E1', 'Elf Druid'), creature('E2', 'Elf Warrior')],
      playerLibrary: [creature('G1', 'Goblin')]
    });
    const opts = creatureTypeOptions(s, 'player');
    expect(opts[0]).toBe('Elf');
    expect(opts).toContain('Goblin');
  });

  it('fall back to something answerable when the deck has no creatures', () => {
    expect(creatureTypeOptions(state(), 'player').length).toBeGreaterThan(0);
  });

  it('read only that side', () => {
    // A type deliberately NOT in the empty-deck fallback list, or this asserts
    // nothing: a side with no creatures gets the fallback, which happens to
    // contain Zombie.
    const s = state({ aiBattlefield: [creature('Z', 'Sliver')] });
    expect(creatureTypeOptions(s, 'ai')).toContain('Sliver');
    expect(creatureTypeOptions(s, 'player')).not.toContain('Sliver');
  });
});

describe('the default, which is also the AI\'s answer', () => {
  it('names the commonest creature type that side owns', () => {
    const s = state({ aiBattlefield: [creature('E1', 'Elf'), creature('E2', 'Elf'), creature('G', 'Goblin')] });
    expect(defaultAsEntersAnswer(s, 'ai', 'creatureType')).toBe('Elf');
  });

  it('names the colour that side has most of', () => {
    const s = state({ playerHand: [
      creature('A', 'Elf', '{G}{G}'), creature('B', 'Elf', '{G}'), creature('C', 'Merfolk', '{U}')
    ] });
    expect(defaultAsEntersAnswer(s, 'player', 'color')).toBe('Green');
    expect(COLORS).toContain('Green');
  });
});

describe('stamped AS it enters — the window that must not exist', () => {
  it('the AI\'s Cavern is on the battlefield already carrying its type', () => {
    const s = state({ aiBattlefield: [creature('E', 'Elf')] });
    const next = enterBattlefield(s, card('Cavern of Souls', CAVERN), 'ai', {});
    const cavern = next.aiBattlefield.find(c => c.name === 'Cavern of Souls');
    expect(chosenValueOf(cavern)).toBe('Elf');
    // and no prompt for the AI
    expect(next.pendingAsEntersChoice).toBeUndefined();
  });

  it('the PLAYER\'s is stamped too, AND leaves a prompt to change it', () => {
    const s = state({ playerBattlefield: [creature('E', 'Elf')] });
    const next = enterBattlefield(s, card('Cavern of Souls', CAVERN), 'player', {});
    const cavern = next.playerBattlefield.find(c => c.name === 'Cavern of Souls');
    // The board is never in a state where the choice is missing…
    expect(chosenValueOf(cavern)).toBe('Elf');
    // …but the player still gets to change it.
    expect(next.pendingAsEntersChoice).toMatchObject({
      cardName: 'Cavern of Souls', kind: 'creatureType', chosen: 'Elf'
    });
    expect(next.pendingAsEntersChoice.options).toContain('Elf');
  });

  it('honours an answer supplied by the caller, with no prompt', () => {
    const s = state({ playerBattlefield: [creature('E', 'Elf')] });
    const next = enterBattlefield(s, card('Cavern of Souls', CAVERN), 'player', {}, { asEntersAnswer: 'Goblin' });
    expect(chosenValueOf(next.playerBattlefield.find(c => c.name === 'Cavern of Souls'))).toBe('Goblin');
    expect(next.pendingAsEntersChoice).toBeUndefined();
  });

  it('leaves an ordinary permanent completely alone', () => {
    const next = enterBattlefield(state(), card('Forest', '({T}: Add {G}.)'), 'player', {});
    expect(next.pendingAsEntersChoice).toBeUndefined();
    expect(chosenValueOf(next.playerBattlefield[0])).toBeNull();
  });

  it('re-entry grants a FRESH choice (CR 614.12), defaulting to the previous answer', () => {
    // 0.5.1 review: the old behavior kept the stamp for the card's whole
    // LIFETIME — a blinked or reanimated card is a new object and the choice
    // is granted again on every entry. (The old comment feared undo/snapshot
    // restores, but those restore serialized state wholesale and never run
    // enterBattlefield.) The previous life's answer survives as the default,
    // so the prompt reopens pre-filled rather than the engine re-guessing.
    const already = withAsEntersChoice(card('Cavern of Souls', CAVERN), 'creatureType', 'Sliver');
    const next = enterBattlefield(state(), already, 'player', {});
    expect(chosenValueOf(next.playerBattlefield[0])).toBe('Sliver');
    expect(next.pendingAsEntersChoice).toMatchObject({ kind: 'creatureType', chosen: 'Sliver' });
  });
});
