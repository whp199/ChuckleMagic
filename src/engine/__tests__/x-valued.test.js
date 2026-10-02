// 0.7.19 — the X-valued cluster: an X defined by a where-tail (or by the
// spell's own cast) resolves through ONE closed vocabulary and ONE resolver,
// an unresolvable X refuses the WHOLE ability, and a resolved zero is a
// logged deliberate nothing. Every oracle string below is verbatim from
// .scryfall-cache — the Elf-lord lesson: paraphrased fixtures pass while the
// real card refuses.

import { describe, it, expect } from 'vitest';
import {
  parseXDescriptor, resolveXAmount, parseTokenSpec, compileAbilities, compiledSpellEffects,
  toMutations, soleLookPick, soleDamageScryX, soleAnyTargetDamage,
  soleSelfImpulse, decisionServedTrigger, decisionServedActivated,
  hasVariableCountCost
} from '../abilities';
import { validateCosts, payNonManaCosts, costNeeds, autoCostChoices } from '../abilityCosts';
import { compiledTriggerMutations } from '../abilityTriggers';
import { enterBattlefield, seedEnterCountersX, applyMutations } from '../mutations';
import { matchEffect } from '../effects';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `xv_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText,
  manaCost: over.manaCost || '',
  power: over.power ?? null, toughness: over.toughness ?? null,
  counters: over.counters ?? 0, tapped: over.tapped ?? false,
  cmc: over.cmc ?? 0, ...over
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
  ...over
});

const creature = (name, side, power, toughness, over = {}) =>
  card(name, over.typeLine || 'Creature — Bear', '', {
    instanceId: `xv_${side}_${name.replace(/\W/g, '')}`,
    owner: side, power: String(power), toughness: String(toughness), ...over
  });

// ---------------------------------------------------------------------------
// The cards, verbatim from .scryfall-cache
// ---------------------------------------------------------------------------

const DEPLOY = () => card('Deploy to the Front', 'Sorcery',
  'Create X 1/1 white Soldier creature tokens, where X is the number of creatures on the battlefield.',
  { manaCost: '{5}{W}{W}', cmc: 7 });

const SHARK_TYPHOON = () => card('Shark Typhoon', 'Enchantment',
  'Whenever you cast a noncreature spell, create an X/X blue Shark creature token with flying, where X is that spell\'s mana value.\nCycling {X}{1}{U} ({X}{1}{U}, Discard this card: Draw a card.)\nWhen you cycle this card, create an X/X blue Shark creature token with flying.',
  { manaCost: '{5}{U}', cmc: 6 });

const CHASM_SKULKER = () => card('Chasm Skulker', 'Creature — Squid Horror',
  'Whenever you draw a card, put a +1/+1 counter on this creature.\nWhen this creature dies, create X 1/1 blue Squid creature tokens with islandwalk, where X is the number of +1/+1 counters on this creature. (They can\'t be blocked as long as defending player controls an Island.)',
  { manaCost: '{2}{U}', cmc: 3, power: '1', toughness: '1' });

const HOARD_SMELTER = () => card('Hoard-Smelter Dragon', 'Creature — Dragon',
  'Flying\n{3}{R}: Destroy target artifact. This creature gets +X/+0 until end of turn, where X is that artifact\'s mana value.',
  { manaCost: '{4}{R}{R}', cmc: 6, power: '5', toughness: '5' });

const HELLKITE_IGNITER = () => card('Hellkite Igniter', 'Creature — Dragon',
  'Flying, haste\n{1}{R}: This creature gets +X/+0 until end of turn, where X is the number of artifacts you control.',
  { manaCost: '{5}{R}{R}', cmc: 7, power: '5', toughness: '5' });

const STEEL_HELLKITE = () => card('Steel Hellkite', 'Artifact Creature — Dragon',
  'Flying\n{2}: This creature gets +1/+0 until end of turn.\n{X}: Destroy each nonland permanent with mana value X whose controller was dealt combat damage by this creature this turn. Activate only once each turn.',
  { manaCost: '{6}', cmc: 6, power: '5', toughness: '5' });

const CHAMELEON = () => card('Chameleon Colossus', 'Creature — Shapeshifter',
  'Changeling (This card is every creature type.)\nProtection from black\n{2}{G}{G}: This creature gets +X/+X until end of turn, where X is its power.',
  { manaCost: '{2}{G}{G}', cmc: 4, power: '4', toughness: '4' });

const BLUE_SUN = () => card("Blue Sun's Zenith", 'Instant',
  "Target player draws X cards. Shuffle Blue Sun's Zenith into its owner's library.",
  { manaCost: '{X}{U}{U}{U}', cmc: 3 });

const GRIM_HIRELING = () => card('Grim Hireling', 'Creature — Tiefling Rogue',
  'Whenever one or more creatures you control deal combat damage to a player, create two Treasure tokens.\n{B}, Sacrifice X Treasures: Target creature gets -X/-X until end of turn. Activate only as a sorcery.',
  { manaCost: '{3}{B}', cmc: 4, power: '3', toughness: '2' });

const BELISARIUS = () => card('Belisarius Cawl', 'Legendary Artifact Creature — Human',
  'Ultima Founding — {T}, Tap two untapped artifacts you control: Create a 2/2 white Astartes Warrior creature token with vigilance.\nMaster of Machines — {T}, Tap X untapped creatures you control: Look at the top X cards of your library. You may reveal an artifact card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
  { manaCost: '{2}{W}{U}', cmc: 4, power: '2', toughness: '5' });

const ALIBOU = () => card('Alibou, Ancient Witness', 'Legendary Artifact Creature — Golem',
  'Other artifact creatures you control have haste.\nWhenever one or more artifact creatures you control attack, Alibou deals X damage to any target and you scry X, where X is the number of tapped artifacts you control.',
  { manaCost: '{3}{R}{W}', cmc: 5, power: '4', toughness: '5' });

const ZEGANA = () => card('Prime Speaker Zegana', 'Legendary Creature — Merfolk Wizard',
  'Prime Speaker Zegana enters with X +1/+1 counters on it, where X is the greatest power among other creatures you control.\nWhen Prime Speaker Zegana enters, draw cards equal to its power.',
  { manaCost: '{2}{G}{G}{U}{U}', cmc: 6, power: '1', toughness: '1' });

const MARTIAL_COUP = (xValue) => card('Martial Coup', 'Sorcery',
  'Create X 1/1 white Soldier creature tokens. If X is 5 or more, destroy all other creatures.',
  { manaCost: '{X}{W}{W}', cmc: 2, ...(xValue !== undefined ? { xValue } : {}) });

const ENTRAPMENT = () => card('Entrapment Maneuver', 'Instant',
  'Target player sacrifices an attacking creature of their choice. You create X 1/1 white Soldier creature tokens, where X is that creature\'s toughness.',
  { manaCost: '{3}{W}', cmc: 4 });

const SCOURGE = () => card('Scourge of Valkas', 'Creature — Dragon',
  'Flying\nWhenever this creature or another Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.\n{R}: This creature gets +1/+0 until end of turn.',
  { manaCost: '{2}{R}{R}{R}', cmc: 5, power: '4', toughness: '4' });

const COMMUNE = () => card('Commune with Lava', 'Instant',
  'Exile the top X cards of your library. Until the end of your next turn, you may play those cards.',
  { manaCost: '{X}{R}{R}', cmc: 2 });

// ---------------------------------------------------------------------------
// The vocabulary
// ---------------------------------------------------------------------------

// 0.7.19 (count-dependent cluster) — the ZONE-COUNT half of this vocabulary
// now IS statics.js's `parseCountPhrase`, the same closed list the CDA parser
// reads, so a descriptor carries { zone, of, filter } instead of a `noun`
// singularised at parse time. That is not cosmetic: the old singulariser was
// naive (-ies -> -y, else drop -s), so "Elves" became "elve" and "Zombies"
// became "zomby" — nouns no type line matches, i.e. a silent FALSE ZERO on any
// tribe whose plural is irregular. The nouns are matched now with
// `singularCandidates` at evaluation time, against the DERIVED type line.
// Re-pinned below with the tribes that were wrong, and the refusals kept.
// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('parseXDescriptor — the closed vocabulary', () => {
  it('reads exactly the shapes it can serve and refuses everything else', () => {
    expect(parseXDescriptor('the number of creatures on the battlefield'))
      .toEqual({ kind: 'count', zone: 'battlefield', of: 'all', filter: 'creatures', tapped: null, attacking: null });
    expect(parseXDescriptor('the number of artifacts you control'))
      .toEqual({ kind: 'count', zone: 'battlefield', of: 'you', filter: 'artifacts', tapped: null, attacking: null });
    expect(parseXDescriptor('the number of tapped artifacts you control'))
      .toEqual({ kind: 'count', zone: 'battlefield', of: 'you', filter: 'artifacts', tapped: true, attacking: null });
    expect(parseXDescriptor("that spell's mana value")).toEqual({ kind: 'subjectMv' });
    expect(parseXDescriptor('the number of +1/+1 counters on this creature'))
      .toEqual({ kind: 'selfCounters', counterType: '+1/+1' });
    expect(parseXDescriptor('its power')).toEqual({ kind: 'selfPower' });
    expect(parseXDescriptor("that artifact's mana value")).toEqual({ kind: 'targetMv' });
    // Tarmogoyf's definition stays out until a card needs it.
    expect(parseXDescriptor('the number of different mana values among cards in all graveyards')).toBeNull();
    expect(parseXDescriptor("that creature's toughness")).toBeNull();
    // Still refused: a subject this engine cannot resolve, and a qualifier
    // outside the closed list.
    expect(parseXDescriptor('the number of creatures your opponents control with power 4 or greater')).toBeNull();
    expect(parseXDescriptor('the number of blocking Elves you control')).toBeNull();
  });

  it('counts the irregular plurals the old parse-time singulariser got wrong', () => {
    const st = {
      playerBattlefield: [
        { instanceId: 'p1', name: 'A', typeLine: 'Creature — Elf Druid' },
        { instanceId: 'p2', name: 'B', typeLine: 'Creature — Zombie Warrior' },
        { instanceId: 'p3', name: 'C', typeLine: 'Creature — Elf Warrior' }
      ],
      aiBattlefield: []
    };
    // "elves" -> "elve" and "zombies" -> "zomby" both matched nothing before.
    expect(resolveXAmount(parseXDescriptor('the number of Elves you control'),
      { state: st, controller: 'player' })).toBe(2);
    expect(resolveXAmount(parseXDescriptor('the number of Zombies you control'),
      { state: st, controller: 'player' })).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

describe('X-sized tokens', () => {
  it('Deploy to the Front counts BOTH battlefields at emission', () => {
    const deploy = DEPLOY();
    const fx = compiledSpellEffects(deploy);
    expect(fx).toHaveLength(1);
    const state = baseState({
      playerBattlefield: [creature('A', 'player', 2, 2), creature('B', 'player', 1, 1)],
      aiBattlefield: [creature('C', 'ai', 3, 3)]
    });
    const muts = toMutations(fx[0], { controller: 'player', sourceCard: deploy, state });
    const mint = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(mint).toBeTruthy();
    expect(mint.amount).toBe(3);
    expect(mint.power).toBe(1);
  });

  it('Deploy with no state refuses whole — an X nobody can count is not zero', () => {
    const deploy = DEPLOY();
    const fx = compiledSpellEffects(deploy);
    expect(toMutations(fx[0], { controller: 'player', sourceCard: deploy, state: null })).toEqual([]);
  });

  it("Shark Typhoon's cast trigger sizes the Shark by the SUBJECT's mana value", () => {
    const typhoon = SHARK_TYPHOON();
    const state = baseState({ playerBattlefield: [typhoon] });
    const muts = compiledTriggerMutations(typhoon, 'cast', {
      controller: 'player', subjectController: 'player',
      subject: { name: 'Probe Spell', typeLine: 'Instant', cmc: 4 }, state
    });
    const mint = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(mint).toBeTruthy();
    expect(mint.power).toBe(4);
    expect(mint.toughness).toBe(4);
    expect(mint.rulesText).toMatch(/flying/i);
  });

  it('Shark Typhoon refuses a CREATURE cast — the negated subject type narrows', () => {
    const typhoon = SHARK_TYPHOON();
    const state = baseState({ playerBattlefield: [typhoon] });
    const muts = compiledTriggerMutations(typhoon, 'cast', {
      controller: 'player', subjectController: 'player',
      subject: { name: 'Bear', typeLine: 'Creature — Bear', cmc: 2 }, state
    });
    expect(muts).toEqual([]);
  });

  it('Shark Typhoon with no subject emits nothing — an X nobody supplied', () => {
    const typhoon = SHARK_TYPHOON();
    const ability = compileAbilities(typhoon).find(a =>
      a.kind === 'triggered' && /cast a noncreature spell/i.test(a.trigger || ''));
    expect(ability).toBeDefined();
    expect(toMutations(ability, { controller: 'player', sourceCard: typhoon, state: baseState() }))
      .toEqual([]);
  });

  it("Shark Typhoon's cycle trigger stays refused — a bare X with no definition", () => {
    const typhoon = SHARK_TYPHOON();
    const cycle = compileAbilities(typhoon).find(a => /cycle this card/i.test(a.trigger || ''));
    expect(cycle).toBeDefined();
    expect((cycle.effects || []).some(e => e.kind === 'unparsed')).toBe(true);
  });

  it('Chasm Skulker mints one Squid per +1/+1 counter the dead copy carried', () => {
    const skulker = CHASM_SKULKER();
    const dies = compileAbilities(skulker).find(a => /dies/i.test(a.trigger || ''));
    expect(dies).toBeDefined();
    const muts = toMutations(dies, {
      controller: 'player',
      sourceCard: { ...skulker, counters: { '+1/+1': 3 } },
      state: baseState()
    });
    const mint = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(mint).toBeTruthy();
    expect(mint.amount).toBe(3);
    expect(mint.rulesText).toMatch(/islandwalk/i);
  });

  it('Chasm Skulker with no counters logs the deliberate nothing', () => {
    const skulker = CHASM_SKULKER();
    const dies = compileAbilities(skulker).find(a => /dies/i.test(a.trigger || ''));
    const muts = toMutations(dies, { controller: 'player', sourceCard: skulker, state: baseState() });
    expect(muts).toHaveLength(1);
    expect(muts[0].type).toBe('LOG_MESSAGE');
    expect(muts[0].message).toMatch(/X=0/);
  });
});

// ---------------------------------------------------------------------------
// Self pumps
// ---------------------------------------------------------------------------

describe('the self pump', () => {
  it('Hellkite Igniter: +X/+0 where X is the artifacts you control', () => {
    const igniter = HELLKITE_IGNITER();
    const ability = compileAbilities(igniter).find(a => a.kind === 'activated');
    expect(ability).toBeDefined();
    const state = baseState({
      playerBattlefield: [
        igniter,
        card('Sol Ring', 'Artifact', '', { instanceId: 'xv_sol' }),
        card('Mind Stone', 'Artifact', '', { instanceId: 'xv_mind' })
      ]
    });
    const muts = toMutations(ability, { controller: 'player', sourceCard: igniter, state });
    expect(muts).toEqual([
      { type: 'GRANT_TEMP', cardIds: [igniter.instanceId], tempPower: 2, tempToughness: 0 }
    ]);
  });

  it('Chameleon Colossus doubles, and doubles again off the pumped LIVE copy', () => {
    const colossus = CHAMELEON();
    const ability = compileAbilities(colossus).find(a => a.kind === 'activated');
    expect(ability).toBeDefined();
    const state = baseState({ playerBattlefield: [colossus] });
    const first = toMutations(ability, { controller: 'player', sourceCard: colossus, state });
    expect(first).toEqual([
      { type: 'GRANT_TEMP', cardIds: [colossus.instanceId], tempPower: 4, tempToughness: 4 }
    ]);
    const pumped = baseState({
      playerBattlefield: [{ ...colossus, tempPower: 4, tempToughness: 4 }]
    });
    const second = toMutations(ability, { controller: 'player', sourceCard: colossus, state: pumped });
    expect(second[0].tempPower).toBe(8);
  });

  it('Hoard-Smelter emits the destroy AND the pump together — never one of the two', () => {
    const dragon = HOARD_SMELTER();
    const ability = compileAbilities(dragon).find(a => a.kind === 'activated');
    expect(ability).toBeDefined();
    const target = card('Ornithopter of Paradise', 'Artifact Creature — Thopter', '',
      { instanceId: 'xv_art', owner: 'ai', cmc: 5 });
    const state = baseState({ playerBattlefield: [dragon], aiBattlefield: [target] });
    const muts = toMutations(ability, {
      controller: 'player', sourceCard: dragon, targetId: 'xv_art', state
    });
    expect(muts).toEqual([
      { type: 'MOVE_CARD', cardId: 'xv_art', to: 'graveyard', destroy: true },
      { type: 'GRANT_TEMP', cardIds: [dragon.instanceId], tempPower: 5, tempToughness: 0 }
    ]);
  });

  it('Hoard-Smelter refuses WHOLE when the target has no mana value', () => {
    const dragon = HOARD_SMELTER();
    const ability = compileAbilities(dragon).find(a => a.kind === 'activated');
    const target = card('Mystery Object', 'Artifact', '', { instanceId: 'xv_noMv', owner: 'ai', cmc: undefined });
    delete target.cmc;
    const state = baseState({ playerBattlefield: [dragon], aiBattlefield: [target] });
    const muts = toMutations(ability, {
      controller: 'player', sourceCard: dragon, targetId: 'xv_noMv', state
    });
    expect(muts).toEqual([]);
  });

  it('Steel Hellkite: the fixed pump emits inline and the limited X sweep uses its resolution branch', () => {
    const hellkite = STEEL_HELLKITE();
    const abilities = compileAbilities(hellkite).filter(a => a.kind === 'activated');
    const pump = abilities.find(a => /gets \+1\/\+0/i.test(a.effectText || ''));
    expect(pump).toBeDefined();
    const state = baseState({ playerBattlefield: [hellkite] });
    expect(toMutations(pump, { controller: 'player', sourceCard: hellkite, state })).toEqual([
      { type: 'GRANT_TEMP', cardIds: [hellkite.instanceId], tempPower: 1, tempToughness: 0 }
    ]);
    // The sweep reads combat history at resolution and enforces its
    // activation limit at payment; it cannot emit as a generic effect.
    const sweep = abilities.find(a => /destroy each nonland/i.test(a.effectText || ''));
    expect(sweep).toBeDefined();
    expect(sweep.effects.map(e=>e.kind)).toEqual(['damagedPlayerWipe']);
    expect(sweep.activationLimit).toBe(1);
    expect(toMutations(sweep,{controller:'ai',sourceCard:hellkite})).toEqual([]);
  });

  it("Scourge of Valkas's {R} pump is a new win, and its ETB routing is unmoved", () => {
    const scourge = SCOURGE();
    const pump = compileAbilities(scourge).find(a => a.kind === 'activated');
    expect(pump).toBeDefined();
    const state = baseState({ playerBattlefield: [scourge] });
    expect(toMutations(pump, { controller: 'player', sourceCard: scourge, state })).toEqual([
      { type: 'GRANT_TEMP', cardIds: [scourge.instanceId], tempPower: 1, tempToughness: 0 }
    ]);
    // The enters trigger stays soleAnyTargetDamage with a counted X — NOT
    // damageScryX (no scry in the sentence).
    const etb = compileAbilities(scourge).find(a => a.kind === 'triggered');
    expect(soleAnyTargetDamage(etb)).toEqual({
      xCount: { kind: 'count', zone: 'battlefield', of: 'you', filter: 'dragons', tapped: null, attacking: null }
    });
    expect(soleDamageScryX(etb)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Spell X: Blue Sun's Zenith, Martial Coup (registry)
// ---------------------------------------------------------------------------

describe("Blue Sun's Zenith", () => {
  it('draws the cast X and shuffles ITSELF away — never a NaN draw', () => {
    const bsz = BLUE_SUN();
    const fx = compiledSpellEffects(bsz);
    expect(fx).toHaveLength(1);
    const muts = toMutations(fx[0], {
      controller: 'player',
      sourceCard: { ...bsz, xValue: 4, instanceId: 'xv_s1' },
      state: baseState()
    });
    expect(muts).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 4 },
      { type: 'MOVE_CARD', cardId: 'xv_s1', to: 'library' },
      { type: 'SHUFFLE_LIBRARY', controller: 'player' }
    ]);
  });

  it('refuses WHOLE with no xValue on the stack card', () => {
    const bsz = BLUE_SUN();
    const fx = compiledSpellEffects(bsz);
    expect(toMutations(fx[0], { controller: 'player', sourceCard: bsz, state: baseState() }))
      .toEqual([]);
  });
});

describe('Martial Coup (named registry — the wipe must precede the mint)', () => {
  const resolveWith = (x) => {
    const mc = MARTIAL_COUP(x);
    const entry = matchEffect(mc);
    expect(entry?.id).toBe('martial-coup');
    return entry.resolve({ state: baseState(), item: { card: mc }, controller: 'player' }).mutations;
  };

  it('X=6: DESTROY_ALL creatures BEFORE CREATE_TOKEN 6', () => {
    const muts = resolveWith(6);
    const types = muts.map(m => m.type);
    expect(types.indexOf('DESTROY_ALL')).toBeGreaterThan(-1);
    expect(types.indexOf('DESTROY_ALL')).toBeLessThan(types.indexOf('CREATE_TOKEN'));
    expect(muts.find(m => m.type === 'CREATE_TOKEN').amount).toBe(6);
  });

  it('X=3: tokens only, no wipe', () => {
    const muts = resolveWith(3);
    expect(muts.some(m => m.type === 'DESTROY_ALL')).toBe(false);
    expect(muts.find(m => m.type === 'CREATE_TOKEN').amount).toBe(3);
  });

  it('X=0: a log line only', () => {
    const muts = resolveWith(0);
    expect(muts).toHaveLength(1);
    expect(muts[0].type).toBe('LOG_MESSAGE');
  });
});

// ---------------------------------------------------------------------------
// Grim Hireling — the variable-count cost, end to end
// ---------------------------------------------------------------------------

describe('Grim Hireling', () => {
  const treasure = (n) => card(`Treasure ${n}`, 'Token Artifact — Treasure',
    '{T}, Sacrifice this token: Add one mana of any color.',
    { instanceId: `xv_tr${n}`, isToken: true });

  const hirelingAbility = () => {
    const ability = compileAbilities(GRIM_HIRELING()).find(a => a.kind === 'activated');
    expect(ability).toBeDefined();
    return ability;
  };

  it('compiles: sorcery timing hoisted, sacrifice count X, pumpX effect', () => {
    const a = hirelingAbility();
    expect(a.timing).toBe('sorcery');
    expect(a.costs.some(c => c.kind === 'sacrifice' && c.count === 'X')).toBe(true);
    expect(a.effects.map(e => e.kind)).toEqual(['pumpX']);
    expect(hasVariableCountCost(a)).toBe(true);
  });

  it('validateCosts refuses with zero Treasures — no unpayable button', () => {
    const hireling = GRIM_HIRELING();
    const a = hirelingAbility();
    const state = baseState({ playerBattlefield: [hireling] });
    const check = validateCosts(a, hireling, state, 'player', { manaSolvable: true });
    expect(check.ok).toBe(false);
  });

  it('costNeeds marks the sacrifice variable (min 1) and payNonManaCosts records the count', () => {
    const hireling = GRIM_HIRELING();
    const a = hirelingAbility();
    const needs = costNeeds(a, hireling);
    expect(needs).toHaveLength(1);
    expect(needs[0].variable).toBe(true);
    expect(needs[0].min).toBe(1);
    expect(needs[0].count).toBeNull();
    const state = baseState({ playerBattlefield: [hireling, treasure(1), treasure(2), treasure(3)] });
    const paid = payNonManaCosts(state, a, hireling, 'player', { 0: ['xv_tr1', 'xv_tr2', 'xv_tr3'] });
    expect(paid.paid.sacrificed).toHaveLength(3);
    expect(paid.mutations).toContainEqual({type:'SACRIFICE_ALL',filter:{side:'player',cardIds:['xv_tr1','xv_tr2','xv_tr3']}});
  });

  it("autoCostChoices: the model's claimed picks set X; no claim pays with everything", () => {
    const hireling = GRIM_HIRELING();
    const a = hirelingAbility();
    const state = baseState({ playerBattlefield: [hireling, treasure(1), treasure(2), treasure(3)] });
    const claimed = autoCostChoices(state, a, hireling, 'player', { 0: ['xv_tr2'] });
    expect(claimed[0]).toEqual(['xv_tr2']);
    const all = autoCostChoices(state, a, hireling, 'player');
    expect(all[0]).toHaveLength(3);
  });

  it('-X/-X is the number of Treasures the payment consumed; no record refuses whole', () => {
    const hireling = GRIM_HIRELING();
    const a = hirelingAbility();
    const victim = creature('Victim', 'ai', 4, 4);
    const state = baseState({ playerBattlefield: [hireling], aiBattlefield: [victim] });
    const muts = toMutations(a, {
      controller: 'player', sourceCard: hireling, targetId: victim.instanceId, state,
      costPaid: { sacrificed: [{ name: 'T', cmc: 0 }, { name: 'T', cmc: 0 }, { name: 'T', cmc: 0 }], tapped: [] }
    });
    expect(muts).toEqual([
      { type: 'GRANT_TEMP', cardIds: [victim.instanceId], tempPower: -3, tempToughness: -3 }
    ]);
    expect(toMutations(a, {
      controller: 'player', sourceCard: hireling, targetId: victim.instanceId, state
    })).toEqual([]);
  });

  it('the -X/-X shrink is lethal through the SBA (temp toughness counts)', () => {
    const victim = creature('Victim', 'ai', 3, 3);
    const state = baseState({ aiBattlefield: [victim] });
    const next = applyMutations(state,
      [{ type: 'GRANT_TEMP', cardIds: [victim.instanceId], tempPower: -3, tempToughness: -3 }],
      'player', {});
    expect(next.aiBattlefield).toHaveLength(0);
    expect(next.aiGraveyard.map(c => c.instanceId)).toContain(victim.instanceId);
  });
});

// ---------------------------------------------------------------------------
// Belisarius Cawl — the cost-sized look-pick
// ---------------------------------------------------------------------------

describe('Belisarius Cawl', () => {
  const masterOfMachines = () => {
    const ability = compileAbilities(BELISARIUS()).find(a =>
      a.kind === 'activated' && (a.costs || []).some(c => c.kind === 'tapOther' && c.amount === 'X'));
    expect(ability).toBeDefined();
    return ability;
  };

  it('soleLookPick returns the NARROWED amountFromCost member', () => {
    const shape = soleLookPick(masterOfMachines());
    expect(shape).toEqual({
      amountFromCost: 'tappedCount',
      filter: { types: ['artifact'], basicOnly: false },
      to: 'hand',
      tapped: false,
      optional: true
    });
  });

  it('decisionServedActivated claims it; the trigger side does NOT (E12b narrowing)', () => {
    const a = masterOfMachines();
    expect(decisionServedActivated(a)).toBe(true);
    // A triggered look whose amount is a bare X has no cost to read it from:
    // the shape refuses, so no trigger rung can be counted as serving it.
    const fakeTrigger = {
      kind: 'triggered', trigger: 'When this creature enters', costs: [],
      effects: a.effects
    };
    expect(soleLookPick(fakeTrigger)).toBeNull();
    expect(decisionServedTrigger(fakeTrigger)).toBe(false);
  });

  const abilityItem = (controller, tapped) => {
    const cawl = BELISARIUS();
    const ability = masterOfMachines();
    return {
      instanceId: 'xv_item_cawl', controller, isAbility: true,
      costPaid: { sacrificed: [], tapped },
      card: {
        name: 'Belisarius Cawl Ability', typeLine: 'Activated Ability',
        manaCost: '', cmc: 0, isAbility: true,
        rulesText: ability.effectText, instanceId: 'xv_cawl_ab',
        originalCard: cawl, ability
      },
      countered: false
    };
  };

  it('player: the lookPick request carries X = the tapped count', () => {
    const item = abilityItem('player', ['xv_c1', 'xv_c2']);
    const state = baseState({ stack: [item] });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests?.[0]?.type).toBe('lookPick');
    expect(out.requests[0].amount).toBe(2);
    expect(out.requests[0].destination).toBe('hand');
  });

  it('AI: looks at the top X, takes the best artifact to hand, bottoms the rest', () => {
    const item = abilityItem('ai', ['xv_c1', 'xv_c2']);
    const lib = [
      card('Bauble', 'Artifact', '', { instanceId: 'xv_lib1', owner: 'ai', cmc: 1 }),
      card('Colossus', 'Artifact Creature — Golem', '', { instanceId: 'xv_lib2', owner: 'ai', cmc: 7 }),
      card('Under the Top', 'Instant', '', { instanceId: 'xv_lib3', owner: 'ai', cmc: 2 })
    ];
    const state = baseState({ stack: [item], aiLibrary: lib });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    expect((out.state.aiHand || []).map(c => c.instanceId)).toEqual(['xv_lib2']);
    // Only the top TWO were looked at; the third card never moved.
    expect(out.state.aiLibrary.some(c => c.instanceId === 'xv_lib3')).toBe(true);
  });

  it('X=0 resolves as a logged nothing', () => {
    const item = abilityItem('player', []);
    const state = baseState({ stack: [item] });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    expect(out.state.logHistory.join('\n')).toMatch(/X=0/);
  });
});

// ---------------------------------------------------------------------------
// Alibou — damage + scry, one X
// ---------------------------------------------------------------------------

describe('Alibou, Ancient Witness', () => {
  const attackAbility = () => {
    const ability = compileAbilities(ALIBOU()).find(a => a.kind === 'triggered');
    expect(ability).toBeDefined();
    return ability;
  };

  it('compiles to the sole damageScryX and decisionServedTrigger claims it', () => {
    const a = attackAbility();
    expect(a.effects.map(e => e.kind)).toEqual(['damageScryX']);
    expect(soleDamageScryX(a)).toEqual({
      xCount: { kind: 'count', zone: 'battlefield', of: 'you', filter: 'artifacts', tapped: true, attacking: null }
    });
    expect(decisionServedTrigger(a)).toBe(true);
  });

  it('is rung-only: the generic emitters refuse it', () => {
    const a = attackAbility();
    expect(toMutations(a, { controller: 'player', sourceCard: ALIBOU(), state: baseState() }))
      .toEqual([]);
  });

  const triggerItem = (controller) => {
    const alibou = ALIBOU();
    return {
      instanceId: 'xv_item_alibou', controller, isTrigger: true,
      card: {
        name: 'Alibou, Ancient Witness Attack Trigger', typeLine: 'Triggered Ability',
        manaCost: '', cmc: 0, isTrigger: true,
        rulesText: 'Whenever one or more artifact creatures you control attack, Alibou deals X damage to any target and you scry X, where X is the number of tapped artifacts you control.',
        instanceId: 'xv_alibou_tr', originalCard: alibou
      },
      triggerContext: { eventType: 'attack', subjectController: controller },
      countered: false
    };
  };

  it('player: every option carries the damage AND the scry, sized by tapped artifacts', () => {
    const item = triggerItem('player');
    const state = baseState({
      stack: [item],
      playerBattlefield: [
        { ...ALIBOU(), tapped: true },
        card('Sol Ring', 'Artifact', '', { instanceId: 'xv_sol2', tapped: true }),
        card('Mind Stone', 'Artifact', '', { instanceId: 'xv_mind2', tapped: false })
      ]
    });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    const req = out.requests?.[0];
    expect(req?.type).toBe('chooseOne');
    req.optionMutations.forEach(muts => {
      const scry = muts[muts.length - 1];
      expect(scry).toEqual({ type: 'LOOK_TOP', mode: 'scry', controller: 'player', amount: 2, sourceName: 'Alibou, Ancient Witness' });
    });
    expect(req.labels.every(l => /scry 2/.test(l))).toBe(true);
  });

  it('X=0 (no tapped artifacts) resolves as a logged nothing', () => {
    const item = triggerItem('player');
    const state = baseState({
      stack: [item],
      playerBattlefield: [{ ...ALIBOU(), tapped: false }]
    });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    expect(out.state.logHistory.join('\n')).toMatch(/X=0/);
  });

  it('AI: face damage plus the scry', () => {
    const item = triggerItem('ai');
    const state = baseState({
      stack: [item],
      aiBattlefield: [
        { ...ALIBOU(), owner: 'ai', instanceId: 'xv_alibou_ai', tapped: true },
        card('Sol Ring', 'Artifact', '', { instanceId: 'xv_sol3', owner: 'ai', tapped: true })
      ]
    });
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.state.playerLife).toBe(38);
  });
});

// ---------------------------------------------------------------------------
// Prime Speaker Zegana — both halves
// ---------------------------------------------------------------------------

describe('Prime Speaker Zegana', () => {
  it('enters with X = greatest power among OTHER creatures, then draws its power', () => {
    const zegana = ZEGANA();
    const lib = Array.from({ length: 8 }, (_, i) =>
      card(`Card ${i}`, 'Instant', '', { instanceId: `xv_zl${i}` }));
    const state = baseState({
      playerBattlefield: [creature('Big', 'player', 4, 4)],
      playerLibrary: lib
    });
    const next = enterBattlefield(state, zegana, 'player', {});
    const onField = next.playerBattlefield.find(c => c.instanceId === zegana.instanceId);
    expect(onField.counters['+1/+1']).toBe(4);
    // 1 base power + 4 counters = draw 5.
    expect(next.playerHand).toHaveLength(5);
  });

  it('on an empty board: no counters, and the ETB still draws its base 1', () => {
    const zegana = ZEGANA();
    const lib = Array.from({ length: 4 }, (_, i) =>
      card(`Card ${i}`, 'Instant', '', { instanceId: `xv_ze${i}` }));
    const state = baseState({ playerLibrary: lib });
    const next = enterBattlefield(state, zegana, 'player', {});
    const onField = next.playerBattlefield.find(c => c.instanceId === zegana.instanceId);
    expect(onField.counters['+1/+1'] || 0).toBe(0);
    expect(next.playerHand).toHaveLength(1);
  });

  it('seedEnterCountersX is closed to exactly this phrasing', () => {
    const other = card('Impostor', 'Creature — Wizard',
      'Impostor enters with X charge counters on it, where X is the number of cards in your hand.',
      { power: '1', toughness: '1' });
    const state = baseState({ playerBattlefield: [creature('Big', 'player', 4, 4)] });
    expect(seedEnterCountersX({ ...other, counters: 0 }, state, 'player').counters).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Entrapment Maneuver (named registry)
// ---------------------------------------------------------------------------

describe('Entrapment Maneuver', () => {
  it('AI victim: sacrifices its LOWEST-toughness attacker; the caster gets that many Soldiers', () => {
    const spell = ENTRAPMENT();
    const entry = matchEffect(spell);
    expect(entry?.id).toBe('entrapment-maneuver');
    const a1 = creature('Small', 'ai', 2, 2, { attacking: true });
    const a2 = creature('Tall', 'ai', 1, 4, { attacking: true });
    const state = baseState({ aiBattlefield: [a1, a2] });
    const { mutations } = entry.resolve({ state, item: { card: spell }, controller: 'player' });
    const move = mutations.find(m => m.type === 'MOVE_CARD');
    expect(move.cardId).toBe(a1.instanceId);
    const mint = mutations.find(m => m.type === 'CREATE_TOKEN');
    expect(mint.amount).toBe(2);
    expect(mint.controller).toBe('player');
  });

  it('player victim: a mandatory cardPick over exactly the attackers, toughness precomputed', () => {
    const spell = ENTRAPMENT();
    const entry = matchEffect(spell);
    const a1 = creature('Mine', 'player', 3, 3, { attacking: true });
    const idle = creature('Home', 'player', 5, 5);
    const state = baseState({ playerBattlefield: [a1, idle] });
    const { requests } = entry.resolve({ state, item: { card: spell }, controller: 'ai' });
    const req = requests[0];
    expect(req.type).toBe('cardPick');
    expect(req.action).toBe('sacrificeForTokens');
    expect(req.min).toBe(1);
    expect(req.candidateIds).toEqual([a1.instanceId]);
    expect(req.rider.tokensFor).toBe('ai');
    expect(req.rider.toughnessOf[a1.instanceId]).toBe(3);
  });

  it('no attackers: a logged nothing', () => {
    const spell = ENTRAPMENT();
    const entry = matchEffect(spell);
    const { mutations, requests } = entry.resolve({
      state: baseState({ aiBattlefield: [creature('Idle', 'ai', 2, 2)] }),
      item: { card: spell }, controller: 'player'
    });
    expect(requests).toBeUndefined();
    expect(mutations).toHaveLength(1);
    expect(mutations[0].type).toBe('LOG_MESSAGE');
  });
});

// ---------------------------------------------------------------------------
// Regression pins — routing that must NOT have moved
// ---------------------------------------------------------------------------

describe('regression pins', () => {
  it('parseTokenSpec still refuses the shapes it always refused', () => {
    expect(parseTokenSpec('create a 1/1 token')).toBeNull();
    // Bare X, no definition — Martial Coup's shape stays with the registry.
    expect(parseTokenSpec('Create X 1/1 white Soldier creature tokens')).toBeNull();
    // A definition the vocabulary cannot read narrows to a refusal.
    expect(parseTokenSpec("You create X 1/1 white Soldier creature tokens, where X is that creature's toughness")).toBeNull();
  });

  it('parseTokenSpec still reads the fixed forms unchanged', () => {
    const treasures = parseTokenSpec('create two Treasure tokens');
    expect(treasures?.amount).toBe(2);
    expect(treasures?.subtype).toBe('Treasure');
    const soldiers = parseTokenSpec('create two 1/1 white Soldier creature tokens');
    expect(soldiers?.amount).toBe(2);
    expect(soldiers?.power).toBe(1);
  });

  it("Commune with Lava's spell-X impulse is unmoved", () => {
    const fx = compiledSpellEffects(COMMUNE());
    expect(fx).toHaveLength(1);
    expect(soleSelfImpulse(fx[0])).toMatchObject({ fromX: true, amount: null });
  });

  it('a fixed self pump with a stray where-tail refuses', () => {
    const stray = card('Odd Print', 'Creature — Test',
      '{1}: This creature gets +1/+0 until end of turn, where X is the number of artifacts you control.');
    const ability = compileAbilities(stray).find(a => a.kind === 'activated');
    expect((ability?.effects || []).some(e => e.kind === 'unparsed')).toBe(true);
  });

  it('a pumpX without an X cost re-tags unparsed (nothing records its X)', () => {
    const fake = card('No X Cost', 'Creature — Test',
      '{B}, Sacrifice a Treasure: Target creature gets -X/-X until end of turn.');
    const ability = compileAbilities(fake).find(a => a.kind === 'activated');
    expect(ability).toBeDefined();
    expect((ability.effects || []).some(e => e.kind === 'unparsed')).toBe(true);
  });
});
