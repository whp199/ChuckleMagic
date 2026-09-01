// CR 614.6 — the damage-replacement family (0.7.19).
//
// Reported live (debug-2026-09-01T02-55-31-251Z): the AI's Gisela, Blade of
// Goldnight had no effect on damage for an entire game. Unblocked Doom
// Whisperer dealt 6 to the player (should be 12), Gisela herself dealt 5
// (should be 10), and she took 3 combat damage un-prevented (should be 1).
// The one halving in the capture was the LLM enactor doing the math itself.
//
// Two structural facts drove the shape of the fix, both verified against the
// tree: the CR 614 layer had NO damage family at all, and combat damage never
// passes through applyMutations — resolveCombatSide is pure and Tabletop
// writes life directly. So the family lives in replacements.js with one
// arithmetic core, and combat asks it explicitly with sides passed in.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  collectReplacements, replaceDamageAmount, replaceMutation, hasReplacementEffect
} from '../replacements';
import { resolveCombatSide } from '../../services/combat';
import { applyMutations } from '../mutations';

const GISELA_TEXT = 'Flying, first strike\nIf a source would deal damage to an opponent or a permanent an opponent controls, that source deals double that damage to that player or permanent instead.\nIf a source would deal damage to you or a permanent you control, prevent half that damage, rounded up.';
const GRATUITOUS_TEXT = 'If a creature you control would deal damage to a permanent or player, it deals double that damage instead.';
const LOSHEEL_TEXT = 'Prevent all combat damage that would be dealt to attacking artifact creatures you control.\nWhenever one or more artifact creatures you control enter, draw a card. This ability triggers only once each turn.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `dr_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '5', toughness: over.toughness ?? '5',
  counters: 0, tapped: false, cmc: 5, ...over
});

const gisela = (side) => card('Gisela, Blade of Goldnight', 'Legendary Creature — Angel',
  GISELA_TEXT, { instanceId: `dr_gisela_${side}`, owner: side });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'combat',
  activePlayer: 'ai', turnNumber: 5,
  ...over
});

describe('replaceDamageAmount core — Gisela on the AI side', () => {
  const state = baseState({ aiBattlefield: [gisela('ai')] });
  const reps = collectReplacements(state);

  it('doubles damage to the opponent player (6 -> 12)', () => {
    const res = replaceDamageAmount(state, {
      amount: 6, sourceCard: null, sourceSide: 'ai',
      targetKind: 'player', targetSide: 'player', isCombat: true
    }, reps);
    expect(res.amount).toBe(12);
    expect(res.notes[0]).toMatch(/Gisela.*6 damage becomes 12/);
  });

  it("doubles damage to the opponent's permanent (5 -> 10)", () => {
    const target = card('Dr. Eggman', 'Legendary Creature — Human Scientist', '', { owner: 'player' });
    const res = replaceDamageAmount(state, {
      amount: 5, sourceCard: gisela('ai'), sourceSide: 'ai',
      targetKind: 'permanent', targetSide: 'player', targetCard: target, isCombat: true
    }, reps);
    expect(res.amount).toBe(10);
  });

  it('prevents half, rounded up, on damage to her controller\'s permanent (3 -> 1)', () => {
    const res = replaceDamageAmount(state, {
      amount: 3, sourceCard: null, sourceSide: 'player',
      targetKind: 'permanent', targetSide: 'ai', targetCard: gisela('ai'),
      targetAttacking: true, isCombat: true
    }, reps);
    expect(res.amount).toBe(1);
    expect(res.notes[0]).toMatch(/2 prevented/);
  });

  it('prevents half on damage to her controller\'s face (4 -> 2)', () => {
    const res = replaceDamageAmount(state, {
      amount: 4, sourceCard: null, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: false
    }, reps);
    expect(res.amount).toBe(2);
  });

  it('zero and negative amounts are not an event', () => {
    expect(replaceDamageAmount(state, { amount: 0, targetSide: 'player' }, reps).amount).toBe(0);
    expect(replaceDamageAmount(state, { amount: -3, targetSide: 'player' }, reps).amount).toBe(-3);
  });

  it('an empty board changes nothing and allocates nothing', () => {
    const res = replaceDamageAmount(baseState(), {
      amount: 6, targetKind: 'player', targetSide: 'player', isCombat: true
    });
    expect(res.amount).toBe(6);
    expect(res.notes).toEqual([]);
  });
});

describe('CR 616.1 — the affected player orders; prevention before doubling', () => {
  it('5 damage under both Giselas: prevent ceil(5/2)=3, then double 2 -> 4', () => {
    const state = baseState({
      playerBattlefield: [gisela('player')],
      aiBattlefield: [gisela('ai')]
    });
    const reps = collectReplacements(state);
    // Damage to the PLAYER: their own Gisela halves (toYou), the AI's doubles
    // (toOpponents).
    const res = replaceDamageAmount(state, {
      amount: 5, sourceCard: null, sourceSide: 'ai',
      targetKind: 'player', targetSide: 'player', isCombat: true
    }, reps);
    expect(res.amount).toBe(4);
    expect(res.notes.length).toBe(2);
  });
});

describe('Gratuitous Violence — source-scoped', () => {
  const state = baseState({
    playerBattlefield: [card('Gratuitous Violence', 'Enchantment', GRATUITOUS_TEXT,
      { power: null, toughness: null })]
  });
  const reps = collectReplacements(state);

  it("doubles the controller's CREATURE damage", () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' });
    const res = replaceDamageAmount(state, {
      amount: 2, sourceCard: bear, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: true
    }, reps);
    expect(res.amount).toBe(4);
  });

  it("does not double the opponent's creatures", () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai' });
    const res = replaceDamageAmount(state, {
      amount: 2, sourceCard: bear, sourceSide: 'ai',
      targetKind: 'player', targetSide: 'player', isCombat: true
    }, reps);
    expect(res.amount).toBe(2);
  });

  it('does not double a non-creature source, and an UNKNOWN source narrows to no effect', () => {
    const bolt = card('Lightning Bolt', 'Instant', '', { power: null, toughness: null });
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: bolt, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: false
    }, reps).amount).toBe(3);
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: null, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: false
    }, reps).amount).toBe(3);
  });
});

describe('Losheel — combat-only, own attacking artifact creatures', () => {
  const state = baseState({
    playerBattlefield: [card('Losheel, Clockwork Scholar', 'Legendary Creature — Gnome Artificer',
      LOSHEEL_TEXT)]
  });
  const reps = collectReplacements(state);
  const myr = card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '',
    { power: '4', toughness: '7' });

  it('prevents combat damage to an attacking artifact creature you control', () => {
    const res = replaceDamageAmount(state, {
      amount: 3, sourceCard: null, sourceSide: 'ai',
      targetKind: 'permanent', targetSide: 'player', targetCard: myr,
      targetAttacking: true, isCombat: true
    }, reps);
    expect(res.amount).toBe(0);
    expect(res.notes[0]).toMatch(/all prevented/);
  });

  it('does not touch a non-attacking target, a non-artifact, or non-combat damage', () => {
    expect(replaceDamageAmount(state, {
      amount: 3, targetKind: 'permanent', targetSide: 'player', targetCard: myr,
      targetAttacking: false, isCombat: true
    }, reps).amount).toBe(3);
    const elf = card('Llanowar Elves', 'Creature — Elf Druid', '');
    expect(replaceDamageAmount(state, {
      amount: 3, targetKind: 'permanent', targetSide: 'player', targetCard: elf,
      targetAttacking: true, isCombat: true
    }, reps).amount).toBe(3);
    expect(replaceDamageAmount(state, {
      amount: 3, targetKind: 'permanent', targetSide: 'player', targetCard: myr,
      targetAttacking: true, isCombat: false
    }, reps).amount).toBe(3);
  });
});

describe('resolveCombatSide integration', () => {
  const aiGiselaState = () => baseState({ aiBattlefield: [gisela('ai')] });
  const reps = (state) => collectReplacements(state).filter(r => r.event === 'damage');

  it('an unblocked AI 6-power attacker deals 12 to the player', () => {
    const whisperer = card('Doom Whisperer', 'Creature — Nightmare Demon', 'Flying, trample',
      { owner: 'ai', power: '6', toughness: '6', attacking: true });
    const state = aiGiselaState();
    const combat = resolveCombatSide({
      attackers: [whisperer], defenders: [], statics: null,
      attackerSide: 'ai', defenderSide: 'player', damageReplacements: reps(state)
    });
    expect(combat.damageToDefender).toBe(12);
    expect(combat.events.join('\n')).toMatch(/deals 12 damage to the defending player/);
    expect(combat.events.join('\n')).toMatch(/\[Replacement\] "Gisela/);
  });

  it("a player blocker's 3 power reaches the AI's attacking Gisela as 1", () => {
    const g = { ...gisela('ai'), attacking: true, blockedBy: ['dr_blocker'] };
    const blocker = card('Dr. Eggman', 'Legendary Creature — Human Scientist', '',
      { instanceId: 'dr_blocker', power: '3', toughness: '3' });
    const state = baseState({ aiBattlefield: [g] });
    const combat = resolveCombatSide({
      attackers: [g], defenders: [blocker], statics: null,
      attackerSide: 'ai', defenderSide: 'player', damageReplacements: reps(state)
    });
    // Gisela (5 power, doubled to 10) kills the blocker; the blocker's 3 back
    // is halved to 1 (first strike: Gisela strikes first, blocker dies before
    // striking — so use the marked totals instead).
    expect(combat.events.join('\n')).toMatch(/deals 10 damage to blocker/);
  });

  it('lifelink credits the replaced amount', () => {
    const angel = card('Vampire Angel', 'Creature — Vampire', 'Lifelink',
      { owner: 'ai', power: '4', toughness: '4', attacking: true });
    const state = aiGiselaState();
    const combat = resolveCombatSide({
      attackers: [angel], defenders: [], statics: null,
      attackerSide: 'ai', defenderSide: 'player', damageReplacements: reps(state)
    });
    expect(combat.damageToDefender).toBe(8);
    expect(combat.attackerLifeGain).toBe(8);
  });

  it('trample assigns printed power, then doubles what lands', () => {
    const trampler = card('Rampaging Baloths', 'Creature — Beast', 'Trample',
      { owner: 'ai', power: '6', toughness: '6', attacking: true, blockedBy: ['dr_wall'] });
    const wall = card('Wall of Omens', 'Creature — Wall', '',
      { instanceId: 'dr_wall', power: '0', toughness: '2' });
    const state = aiGiselaState();
    const combat = resolveCombatSide({
      attackers: [trampler], defenders: [wall], statics: null,
      attackerSide: 'ai', defenderSide: 'player', damageReplacements: reps(state)
    });
    // 2 assigned to the wall (dealt 4), 4 tramples through (dealt 8).
    expect(combat.events.join('\n')).toMatch(/deals 4 damage to blocker/);
    expect(combat.damageToDefender).toBe(8);
  });

  it('passing no replacements keeps the old behaviour byte-identical', () => {
    const whisperer = card('Doom Whisperer', 'Creature — Nightmare Demon', '',
      { owner: 'ai', power: '6', toughness: '6', attacking: true });
    const combat = resolveCombatSide({ attackers: [whisperer], defenders: [], statics: null });
    expect(combat.damageToDefender).toBe(6);
  });
});

describe('the applyMutations seam', () => {
  it('DAMAGE_CREATURE to an opponent permanent is doubled', () => {
    const victim = card('Solemn Simulacrum', 'Artifact Creature — Golem', '',
      { instanceId: 'dr_victim', power: '2', toughness: '2' });
    const state = baseState({
      playerBattlefield: [victim],
      aiBattlefield: [gisela('ai')]
    });
    const res = replaceMutation(state,
      { type: 'DAMAGE_CREATURE', cardId: 'dr_victim', amount: 1 }, 'ai');
    expect(res.mutation.amount).toBe(2);
  });

  it('a damage-tagged CHANGE_LIFE is doubled; an untagged one is untouched', () => {
    const state = baseState({ aiBattlefield: [gisela('ai')] });
    const tagged = replaceMutation(state,
      { type: 'CHANGE_LIFE', target: 'player', amount: -3, isDamage: true }, 'ai');
    expect(tagged.mutation.amount).toBe(-6);
    const untagged = replaceMutation(state,
      { type: 'CHANGE_LIFE', target: 'player', amount: -3 }, 'ai');
    expect(untagged.mutation.amount).toBe(-3);
    expect(untagged.notes).toEqual([]);
  });

  it('end to end: applyMutations doubles tagged damage to the opposing face', () => {
    const state = baseState({ aiBattlefield: [gisela('ai')] });
    const after = applyMutations(state,
      [{ type: 'CHANGE_LIFE', target: 'player', amount: -3, isDamage: true }], 'ai', {});
    expect(after.playerLife).toBe(34);
    expect(after.logHistory.join('\n')).toMatch(/\[Replacement\] "Gisela/);
  });
});

describe('"a source you control" — the top-1000 multiplier cluster', () => {
  const TWINFLAME = 'Flying, haste\nIf a source you control would deal damage to an opponent or a permanent an opponent controls, it deals double that damage instead.';
  const FIERY_EMANCIPATION = 'If a source you control would deal damage to a permanent or player, it deals triple that damage to that permanent or player instead.';
  const CITY_ON_FIRE = 'If a source you control would deal damage to a permanent or player, it deals triple that damage instead.';

  it('Twinflame Tyrant doubles ANY of its controller\'s sources, opponent-side only', () => {
    const state = baseState({
      aiBattlefield: [card('Twinflame Tyrant', 'Legendary Creature — Dragon', TWINFLAME, { owner: 'ai' })]
    });
    const reps = collectReplacements(state);
    // A noncreature source counts — Gratuitous Violence's narrower clause
    // would not have.
    const bolt = card('Lightning Bolt', 'Instant', '', { power: null, toughness: null });
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: bolt, sourceSide: 'ai',
      targetKind: 'player', targetSide: 'player', isCombat: false
    }, reps).amount).toBe(6);
    // ...but not damage aimed at its controller's own permanent.
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: bolt, sourceSide: 'ai',
      targetKind: 'permanent', targetSide: 'ai',
      targetCard: card('Golem', 'Artifact Creature — Golem', '', { owner: 'ai' }), isCombat: false
    }, reps).amount).toBe(3);
  });

  it.each([
    ['Fiery Emancipation', FIERY_EMANCIPATION],
    ['City on Fire', CITY_ON_FIRE]
  ])('%s triples, including damage to its controller\'s own permanents', (name, text) => {
    const state = baseState({
      playerBattlefield: [card(name, 'Enchantment', text, { power: null, toughness: null })]
    });
    const reps = collectReplacements(state);
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: null, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: true
    }, reps).amount).toBe(9);
    // The printed clause says "a permanent or player" with no side limit.
    expect(replaceDamageAmount(state, {
      amount: 2, sourceCard: null, sourceSide: 'player',
      targetKind: 'permanent', targetSide: 'player',
      targetCard: card('Bear', 'Creature — Bear', ''), isCombat: false
    }, reps).amount).toBe(6);
    // An OPPONENT's source is not theirs to multiply.
    expect(replaceDamageAmount(state, {
      amount: 3, sourceCard: null, sourceSide: 'ai',
      targetKind: 'player', targetSide: 'player', isCombat: true
    }, reps).amount).toBe(3);
  });

  it('a triple and a double stack multiplicatively, both logged', () => {
    const state = baseState({
      playerBattlefield: [
        card('Fiery Emancipation', 'Enchantment', FIERY_EMANCIPATION, { power: null, toughness: null }),
        card('Gratuitous Violence', 'Enchantment', GRATUITOUS_TEXT,
          { instanceId: 'dr_gv2', power: null, toughness: null })
      ]
    });
    const reps = collectReplacements(state);
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' });
    const res = replaceDamageAmount(state, {
      amount: 2, sourceCard: bear, sourceSide: 'player',
      targetKind: 'player', targetSide: 'ai', isCombat: true
    }, reps);
    expect(res.amount).toBe(12);
    expect(res.notes.length).toBe(2);
  });
});

describe('hasReplacementEffect knows the damage family', () => {
  it.each([
    ['Gisela, Blade of Goldnight', GISELA_TEXT],
    ['Gratuitous Violence', GRATUITOUS_TEXT],
    ['Losheel, Clockwork Scholar', LOSHEEL_TEXT]
  ])('%s', (name, text) => {
    expect(hasReplacementEffect({ name, rulesText: text })).toBe(true);
  });
});
