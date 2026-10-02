// 0.7.19 — life sized by a board count.
//
// Five cards printed the same shape and every one of them was dead for the
// same reason: a "for each <phrase>" / "equal to the number of <phrase>" /
// "where X is <phrase>" suffix that no template read, so the plain `you gain N
// life` template matched the PREFIX, the suffix walk found nothing, and the
// whole sentence refused. The new templates sit above the plain ones and carry
// their magnitude on the shared `xFrom` rail, so `toMutations`' pre-scan
// refuses the whole ability when the count cannot be evaluated rather than
// emitting a life change of NaN or of an invented zero.
//
// Every oracle string below is verbatim from .scryfall-cache (gitignored, so
// embedded rather than read).

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, modalAbilityClause, modalMutations } from '../abilities';
import { compiledTriggerMutations, triggerEventsOf } from '../abilityTriggers';
import { triggerReachable } from '../events';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `cd_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText,
  manaCost: over.manaCost || '',
  power: over.power ?? '1', toughness: over.toughness ?? '1',
  counters: over.counters ?? 0, tapped: over.tapped ?? false, cmc: over.cmc ?? 0,
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 4,
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  ...over
});

// The artifact whose death is the event Marionette Master watches.
const servo = () => card('Servo', 'Artifact Creature — Servo', '',
  { instanceId: 'cd_servo', power: '1', toughness: '1' });

const elf = (id, over = {}) =>
  card(id, 'Creature — Elf Warrior', '', { instanceId: id, power: '1', toughness: '1', ...over });

// ---------------------------------------------------------------------------
// The cards, verbatim
// ---------------------------------------------------------------------------

const SHAMAN = () => card('Shaman of the Pack', 'Creature — Elf Shaman',
  'When this creature enters, target opponent loses life equal to the number of Elves you control.',
  { manaCost: '{1}{B}{G}', power: '3', toughness: '2', instanceId: 'cd_shaman' });

const WELLWISHER = () => card('Wellwisher', 'Creature — Elf',
  '{T}: You gain 1 life for each Elf on the battlefield.',
  { manaCost: '{1}{G}', power: '1', toughness: '1', instanceId: 'cd_well' });

const DWYNEN = () => card('Dwynen, Gilt-Leaf Daen', 'Legendary Creature — Elf Warrior',
  'Reach (This creature can block creatures with flying.)\nOther Elf creatures you control get +1/+1.\nWhenever Dwynen attacks, you gain 1 life for each attacking Elf you control.',
  { manaCost: '{2}{G}{G}', power: '3', toughness: '4', instanceId: 'cd_dwynen' });

const GUILTFEEDER = () => card('Guiltfeeder', 'Creature — Horror',
  "Fear (This creature can't be blocked except by artifact creatures and/or black creatures.)\nWhenever this creature attacks and isn't blocked, defending player loses 1 life for each card in their graveyard.",
  { manaCost: '{3}{B}{B}', power: '0', toughness: '4', instanceId: 'cd_guilt' });

const MARIONETTE = (over = {}) => card('Marionette Master', 'Creature — Human Artificer',
  'Fabricate 3 (When this creature enters, put three +1/+1 counters on it or create three 1/1 colorless Servo artifact creature tokens.)\nWhenever an artifact you control is put into a graveyard from the battlefield, target opponent loses life equal to this creature\'s power.',
  { manaCost: '{4}{B}{B}', power: '1', toughness: '3', instanceId: 'cd_marionette', ...over });

const SHADOWSAGE = () => card('Skemfar Shadowsage', 'Creature — Elf Cleric',
  'When this creature enters, choose one —\n• Each opponent loses X life, where X is the greatest number of creatures you control that have a creature type in common.\n• You gain X life, where X is the greatest number of creatures you control that have a creature type in common.',
  { manaCost: '{3}{B}', power: '2', toughness: '5', instanceId: 'cd_sage' });

const lifeMut = (muts) => muts.find(m => m.type === 'CHANGE_LIFE');

// ---------------------------------------------------------------------------

// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('Shaman of the Pack — an ETB drain sized by a tribe', () => {
  it('drains one life per Elf, counting itself', () => {
    const shaman = SHAMAN();
    const [etb] = compileAbilities(shaman);
    expect(etb.effects.map(e => e.kind)).toEqual(['life']);

    const state = baseState({ playerBattlefield: [shaman, elf('e1'), elf('e2')] });
    const muts = compiledTriggerMutations(shaman, 'etb',
      { controller: 'player', subjectController: 'player', subject: shaman, state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -3 });
  });

  it('drains from the AI\'s side when the AI controls it', () => {
    const shaman = SHAMAN();
    const state = baseState({ aiBattlefield: [shaman, elf('e1')] });
    const muts = compiledTriggerMutations(shaman, 'etb',
      { controller: 'ai', subjectController: 'ai', subject: shaman, state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'player', amount: -2 });
  });

  it('applies through the one applier', () => {
    const shaman = SHAMAN();
    const state = baseState({ playerBattlefield: [shaman, elf('e1'), elf('e2')] });
    const muts = compiledTriggerMutations(shaman, 'etb',
      { controller: 'player', subjectController: 'player', subject: shaman, state });
    expect(applyMutations(state, muts, 'player').aiLife).toBe(37);
  });
});

describe('Wellwisher — an activated gain sized by both battlefields', () => {
  it('counts Elves on BOTH sides', () => {
    const well = WELLWISHER();
    const [ability] = compileAbilities(well);
    expect(ability.kind).toBe('activated');
    expect(ability.confidence).toBe('parsed');
    expect(ability.costs.map(c => c.kind)).toContain('tap');

    const state = baseState({
      playerBattlefield: [well, elf('e1')],
      aiBattlefield: [elf('e2')]
    });
    const muts = toMutations(ability, { controller: 'player', sourceCard: well, state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'player', amount: 3 });
  });

  it('emits nothing at all without a board to count', () => {
    // The pre-scan's rule: an X nobody can resolve refuses the WHOLE ability,
    // so the card falls to the enactor intact rather than gaining zero.
    const well = WELLWISHER();
    const [ability] = compileAbilities(well);
    expect(toMutations(ability, { controller: 'player', sourceCard: well })).toEqual([]);
  });
});

describe('Dwynen — an attack trigger sized by the attackers', () => {
  it('counts only the Elves that are attacking', () => {
    const dwynen = DWYNEN();
    const attack = compileAbilities(dwynen).find(a => a.kind === 'triggered');
    expect(attack.effects.map(e => e.kind)).toEqual(['life']);
    expect(triggerEventsOf(attack.trigger)).toEqual(['attack']);

    const state = baseState({
      playerBattlefield: [
        { ...dwynen, attacking: true },
        elf('e1', { attacking: true }),
        elf('e2')
      ]
    });
    const attacker = { ...dwynen, attacking: true };
    const muts = compiledTriggerMutations(attacker, 'attack',
      { controller: 'player', subjectController: 'player', subject: attacker, state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'player', amount: 2 });
  });
});

describe("Guiltfeeder — the trigger that was firing at the wrong step", () => {
  it('classifies as attackUnblocked, NOT the generic attack event', () => {
    const guilt = GUILTFEEDER();
    const trig = compileAbilities(guilt).find(a => a.kind === 'triggered');
    // The whole point: the attack bus fires at DECLARE ATTACKERS, before any
    // block exists, so routing this wording there fired it every combat.
    expect(triggerEventsOf(trig.trigger)).toEqual(['attackUnblocked']);
    expect(triggerReachable(guilt, trig)).toBe(true);
  });

  it("drains one life per card in the DEFENDING player's graveyard", () => {
    const guilt = GUILTFEEDER();
    const state = baseState({
      playerBattlefield: [{ ...guilt, attacking: true }],
      aiGraveyard: [card('a', 'Instant', ''), card('b', 'Land', ''),
        card('c', 'Sorcery', ''), card('d', 'Creature — Bear', '')],
      playerGraveyard: [card('mine', 'Instant', '')]
    });
    const attacker = { ...guilt, attacking: true };
    const muts = compiledTriggerMutations(attacker, 'attackUnblocked',
      { controller: 'player', subjectController: 'player', subject: attacker, state });
    // FOUR — the defender's yard, not the attacker's one card.
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -4 });
  });

  it('emits a computed ZERO rather than falling silent, and the applier no-ops it', () => {
    // A resolved zero is a real answer, not a refusal. Emitting it is what
    // keeps "deliberately drained nothing" distinguishable from "could not
    // read the card" — and the applier ignores a zero amount.
    const guilt = GUILTFEEDER();
    const state = baseState({ playerBattlefield: [{ ...guilt, attacking: true }] });
    const attacker = { ...guilt, attacking: true };
    const muts = compiledTriggerMutations(attacker, 'attackUnblocked',
      { controller: 'player', subjectController: 'player', subject: attacker, state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: 0 });
    expect(applyMutations(state, muts, 'player').aiLife).toBe(40);
  });
});

describe("Marionette Master — a drain sized by the source's live power", () => {
  it('reads the counters Fabricate put on it, off the LIVE board', () => {
    const master = MARIONETTE({ counters: { '+1/+1': 3 } });
    const dies = compileAbilities(master).find(a => a.kind === 'triggered' && /put into a graveyard/i.test(a.trigger));
    expect(dies.effects.map(e => e.kind)).toEqual(['life']);

    const state = baseState({ playerBattlefield: [master] });
    const muts = compiledTriggerMutations(master, 'dies',
      { controller: 'player', subjectController: 'player', subject: servo(), state });
    // Printed 1 power plus three +1/+1 counters.
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -4 });
  });

  it('includes an anthem the snapshot never saw', () => {
    const master = MARIONETTE();
    const anthem = card('Glorious Anthem', 'Enchantment',
      'Creatures you control get +1/+1.', { instanceId: 'cd_anthem' });
    const state = baseState({ playerBattlefield: [master, anthem] });
    const muts = compiledTriggerMutations(master, 'dies',
      { controller: 'player', subjectController: 'player', subject: servo(), state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -2 });
  });

  it('falls back to the snapshot when the source has left the board', () => {
    const master = MARIONETTE();
    const state = baseState({ playerBattlefield: [] });
    const muts = compiledTriggerMutations(master, 'dies',
      { controller: 'player', subjectController: 'player', subject: servo(), state });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -1 });
  });
});

describe('Skemfar Shadowsage — both modes on the tribal max', () => {
  it('compiles both modes and the modal rung claims the ability', () => {
    const sage = SHADOWSAGE();
    const [etb] = compileAbilities(sage);
    expect(etb.kind).toBe('triggered');
    const modal = modalAbilityClause(etb);
    expect(modal).not.toBeNull();
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['life'], ['life']]);
  });

  it('drains or gains the size of the biggest shared creature type', () => {
    const sage = SHADOWSAGE();
    const state = baseState({
      playerBattlefield: [
        sage,
        card('E1', 'Creature — Elf Warrior', '', { instanceId: 'E1' }),
        card('E2', 'Creature — Elf Cleric', '', { instanceId: 'E2' }),
        card('B1', 'Creature — Bear', '', { instanceId: 'B1' })
      ]
    });
    const modal = modalAbilityClause(compileAbilities(sage)[0]);
    // Shadowsage is itself an Elf Cleric, so Elf is three.
    expect(lifeMut(modalMutations(modal, [0], { controller: 'player', sourceCard: sage, state })))
      .toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -3 });
    expect(lifeMut(modalMutations(modal, [1], { controller: 'player', sourceCard: sage, state })))
      .toEqual({ type: 'CHANGE_LIFE', target: 'player', amount: 3 });
  });
});

// ---------------------------------------------------------------------------
// Refusal fences
// ---------------------------------------------------------------------------
//
// Arming a rung is a widening. Each of these is a sentence the new templates
// could plausibly claim and must not: a partial read is worse than no read,
// because the ability then resolves reporting full success.

describe('refusal fences', () => {
  const compiledEffectKinds = (text) => {
    const c = card('Fence', 'Creature — Elf', text, { instanceId: 'cd_fence' });
    return compileAbilities(c).flatMap(a => (a.effects || []).map(e => e.kind));
  };

  it('refuses when a SIBLING clause rides along unread', () => {
    // Half of this sentence is readable. Serving that half and logging the
    // whole card as resolved is the E5 half-resolution.
    expect(compiledEffectKinds(
      '{T}: You gain 1 life for each Elf on the battlefield and draw a card.'))
      .toEqual(['unparsed']);
  });

  it('refuses a count outside the vocabulary in every new template', () => {
    expect(compiledEffectKinds(
      'When this creature enters, target opponent loses life equal to the number of different mana values among cards in all graveyards.'))
      .toEqual(['unparsed']);
    expect(compiledEffectKinds(
      '{T}: You gain 1 life for each creature your opponents control with power 4 or greater.'))
      .toEqual(['unparsed']);
    expect(compiledEffectKinds(
      'When this creature enters, each opponent loses X life, where X is the number of Zombies your opponents control with power 4 or greater.'))
      .toEqual(['unparsed']);
  });

  it('leaves the plain printed-amount templates exactly where they were', () => {
    // The new block sits ABOVE these; it must not shadow them.
    expect(compiledEffectKinds('When this creature enters, you gain 3 life.')).toEqual(['life']);
    expect(compiledEffectKinds('When this creature enters, each opponent loses 2 life.')).toEqual(['life']);
    const plain = card('Plain', 'Creature — Elf',
      'When this creature enters, each opponent loses 2 life.', { instanceId: 'cd_plain' });
    const muts = compiledTriggerMutations(plain, 'etb',
      { controller: 'player', subjectController: 'player', subject: plain,
        state: baseState({ playerBattlefield: [plain] }) });
    expect(lifeMut(muts)).toEqual({ type: 'CHANGE_LIFE', target: 'ai', amount: -2 });
  });

  it('refuses a count with no board, rather than resolving it as zero', () => {
    const shaman = SHAMAN();
    const [etb] = compileAbilities(shaman);
    expect(toMutations(etb, { controller: 'player', sourceCard: shaman })).toEqual([]);
  });
});
