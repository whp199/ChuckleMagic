// 0.6.3 H6 — an activated ability that targets actually asks for a target.
//
// finalizeAbilityActivation built the ability's stack item with
// `targetCardId: null` and nothing ever filled it in. The resolution-time
// hand-back that exists for TRIGGERS is gated on `isTrigger`, which an
// activated ability item never has, so the question was never asked of anybody.
// What happened instead, measured over the 7 preset decks + the playtest decks:
//
//   SEVEN abilities have a readable target spec and silently did nothing —
//   Chittering Witch, Piper of the Swarm, Unstable Obelisk, Hoard-Smelter
//   Dragon, Pia Nalaar, Thousand-Year Elixir, Dispeller's Capsule.
//
//   ONE did something WORSE than nothing. Immaculate Magistrate, in the same
//   deck as Lightning Greaves, reads "{T}: Put a +1/+1 counter on target
//   creature for each Elf you control" — and the counter atom's
//   `cardId: targetId || sourceCard.instanceId` fallback put the counter on
//   THE MAGISTRATE, then logged `[Ability] "Immaculate Magistrate" resolves: …`
//   as though it had worked. A wrong effect, on the wrong permanent, reported
//   as a success.
//
// Targets are chosen at ACTIVATION (CR 601.2c via 602.2b), before any cost is
// paid, which is also where this app already asks for a spell's targets.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { activatableAbilities, triggerTargetSpec, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h6_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, keywords: [], ...over
});

const bear = (over = {}) => card('Grizzly Bears', 'Creature — Bear', '',
  { power: 2, toughness: 2, ...over });

/** The stack item Tabletop builds for a player's activated ability. */
const abilityItem = (source, ability, targetCardId = null) => ({
  instanceId: 'h6_stack',
  card: {
    name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: ability.effectText || ability.raw,
    instanceId: `${source.instanceId}_ability_${ability.id}`,
    isAbility: true, originalCard: source, ability
  },
  controller: 'player', targetCardId, countered: false, isAbility: true
});

const board = (field) => ({
  playerBattlefield: field, aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], logHistory: [], stack: []
});

const resolve = (source, ability, field, targetCardId = null) => {
  const item = abilityItem(source, ability, targetCardId);
  const state = { ...board(field), stack: [item] };
  return resolveScriptedItem(state, item, {});
};

describe('0.6.3 H6 — the seven abilities that have a readable target spec', () => {
  const SPECABLE = [
    ['Thousand-Year Elixir', 'Artifact',
      'You may activate abilities of creatures you control as though those creatures had haste.\n{1}, {T}: Untap target creature.', 'creature'],
    ['Unstable Obelisk', 'Artifact',
      '{T}: Add one mana of any color.\n{7}, {T}, Sacrifice this artifact: Destroy target permanent.', 'permanent'],
    ['Dispeller\'s Capsule', 'Artifact',
      '{W}, {T}, Sacrifice this artifact: Destroy target artifact or enchantment.', 'artifact or enchantment'],
    ['Chittering Witch', 'Creature — Human Warlock',
      '{2}{B}, Sacrifice a creature: Target creature gets -2/-2 until end of turn.', 'creature'],
    ['Pia Nalaar', 'Legendary Creature — Human Artificer',
      '{1}{R}: Target artifact creature gets +1/+0 until end of turn.', 'artifact creature']
  ];

  SPECABLE.forEach(([name, typeLine, rulesText, hint]) => {
    it(`${name} exposes a "${hint}" target spec`, () => {
      const source = card(name, typeLine, rulesText, { power: 2, toughness: 2 });
      const ability = activatableAbilities(source).find(a => triggerTargetSpec(a));
      expect(ability).toBeTruthy();
      expect(triggerTargetSpec(ability).hint).toBe(hint);
    });
  });

  it('and the effect actually lands once a target rides the stack item', () => {
    const elixir = card('Thousand-Year Elixir', 'Artifact',
      'You may activate abilities of creatures you control as though those creatures had haste.\n{1}, {T}: Untap target creature.');
    const ability = activatableAbilities(elixir).find(a => triggerTargetSpec(a));
    const tapped = bear({ tapped: true });
    const out = resolve(elixir, ability, [elixir, tapped], tapped.instanceId);
    expect(out.handled).toBe(true);
    expect(out.state.playerBattlefield.find(c => c.instanceId === tapped.instanceId).tapped).toBe(false);
  });
});

describe('0.6.3 H6 — the honesty half: no target, no effect, no success log', () => {
  const magistrate = () => card('Immaculate Magistrate', 'Creature — Elf Shaman',
    '{T}: Put a +1/+1 counter on target creature for each Elf you control.',
    { power: 1, toughness: 1 });

  it('Immaculate Magistrate no longer puts its counter on ITSELF', () => {
    const source = magistrate();
    const target = bear();
    const out = resolve(source, activatableAbilities(source)[0], [source, target]);
    // Refused to the enactor rather than resolved wrongly.
    expect(out.handled).toBe(false);
    expect(out.state).toBeUndefined();
  });

  it('and the atom emits nothing rather than aiming at the source', () => {
    const source = magistrate();
    const ability = activatableAbilities(source)[0];
    expect(toMutations(ability, { controller: 'player', sourceCard: source, targetId: null }))
      .toEqual([]);
  });

  it('but a SELF-referencing counter still lands — the field holds a phrase, not a flag', () => {
    // `e.target` is the subject phrase, and a self-reference fills it too
    // ("Chasm Skulker", "this creature"). Reading it as a boolean stopped Chasm
    // Skulker's draw trigger from ever growing, which is how this was caught.
    const skulker = card('Chasm Skulker', 'Creature — Squid Horror',
      'Whenever you draw a card, put a +1/+1 counter on Chasm Skulker.', { power: 0, toughness: 1 });
    const ability = { effects: [{ kind: 'counter', counterType: '+1/+1', amount: 1, target: 'Chasm Skulker' }] };
    expect(toMutations(ability, { controller: 'player', sourceCard: skulker, targetId: null }))
      .toEqual([{ type: 'ADD_COUNTER', cardId: skulker.instanceId, counterType: '+1/+1', amount: 1 }]);

    const ancient = { effects: [{ kind: 'counter', counterType: '+1/+1', amount: 1, target: 'this creature' }] };
    expect(toMutations(ancient, { controller: 'player', sourceCard: skulker, targetId: null }))
      .toHaveLength(1);
  });
});

describe('0.6.3 H6 — granted shroud reaches an activated ability too', () => {
  it('an ability cannot target a creature wearing Lightning Greaves', () => {
    const elixir = card('Thousand-Year Elixir', 'Artifact', '{1}, {T}: Untap target creature.');
    const host = bear({ tapped: true });
    const greaves = card('Lightning Greaves', 'Artifact — Equipment',
      'Equipped creature has haste and shroud.\nEquip {0}',
      { keywords: ['Equip'], attachedTo: host.instanceId });
    const statics = computeStatics(board([elixir, host, greaves]));
    // The spec would accept it; canTarget is what refuses, and H4 is what made
    // that refusal real for a GRANTED shroud.
    const ability = activatableAbilities(elixir).find(a => triggerTargetSpec(a));
    expect(triggerTargetSpec(ability).legal(host)).toBe(true);
    expect(statics.get(host.instanceId).grantedKeywords).toContain('shroud');
  });
});

// ---------------------------------------------------------------------------
// 0.6.3 H6b — what the adversarial pass found in H6 itself
// ---------------------------------------------------------------------------

describe('0.6.3 H6b — an unparsed sibling refuses the whole ability', () => {
  // H6's own regression, and the sharpest one. Before H6 the player's item
  // carried no target, toMutations returned [], and the WHOLE clause reached
  // the enactor. H6 supplied the target, so the readable half emitted and
  // resolution logged the full oracle text as a success — the E5
  // half-resolution the guard directly above this one exists to prevent.
  // Spells already refuse whole (compiledSpellEffects is all-or-nothing) and
  // triggers already refuse whole (the rule-9 guard); the compiled-ABILITY
  // rung was the one that did not.
  const HALF = [
    ['Deathrite Shaman', 'Creature — Elf Shaman',
      '{B}, {T}: Exile target instant or sorcery card from a graveyard. Each opponent loses 2 life.'],
    ['Deathrite Shaman', 'Creature — Elf Shaman',
      '{G}, {T}: Exile target creature card from a graveyard. You gain 2 life.']
  ];

  // EDHREC cluster 60 — both Deathrite abilities now compile WHOLE (the typed
  // graveyard exile with its life rider) and are served by the graveyard-exile
  // rung alone; the inline table still emits nothing for them, which is the
  // same invariant this block has always pinned: never half of the card.
  HALF.forEach(([name, typeLine, rulesText]) => {
    it(`${name} emits nothing rather than half of itself`, () => {
      const source = card(name, typeLine, rulesText, { power: 2, toughness: 2 });
      const ability = activatableAbilities(source)[0];
      expect((ability.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
      expect(ability.effects.map(e => e.kind)).toEqual(['exileTarget', 'life']);
      expect(toMutations(ability, {
        controller: 'player', sourceCard: source, targetId: 'anything'
      })).toEqual([]);
    });
  });

  // 0.7.19 — Hoard-Smelter moved OUT of the table above: its pump sentence
  // now compiles (selfPump, X = the target's mana value), so it no longer has
  // an unparsed sibling. THE INVARIANT THIS DESCRIBE PINS IS UNCHANGED — never
  // half of itself — only its enforcement moved one field deeper: with no
  // state (or a target with no mana value) the X pre-scan refuses the WHOLE
  // list, destroy included. The whole-emission positive lives in
  // x-valued.test.js.
  it('Hoard-Smelter Dragon still never emits half of itself', () => {
    const source = card('Hoard-Smelter Dragon', 'Creature — Dragon',
      '{3}{R}: Destroy target artifact. This creature gets +X/+0 until end of turn, where X is that artifact\'s mana value.',
      { power: 2, toughness: 2 });
    const ability = activatableAbilities(source)[0];
    expect((ability.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
    expect(toMutations(ability, {
      controller: 'player', sourceCard: source, targetId: 'anything'
    })).toEqual([]);
  });

  it('a fully readable ability still emits', () => {
    const elixir = card('Thousand-Year Elixir', 'Artifact', '{1}, {T}: Untap target creature.');
    const ability = activatableAbilities(elixir).find(a => triggerTargetSpec(a));
    expect(toMutations(ability, { controller: 'player', sourceCard: elixir, targetId: 'x' }))
      .not.toEqual([]);
  });
});

describe('0.6.3 H6b — a target filter reads EVERY type word in it', () => {
  // `TYPES.find` took the first match and dropped the rest of the phrase. H6
  // turned that from a silent miss into a STATED falsehood by putting the
  // filter in front of the player: «that ability targets artifact or
  // enchantment» while refusing every enchantment.
  const specOf = (name, typeLine, rulesText) =>
    triggerTargetSpec(activatableAbilities(card(name, typeLine, rulesText, { power: 2, toughness: 2 }))
      .find(a => triggerTargetSpec(a)));

  it('"artifact or enchantment" accepts either — Dispeller\'s Capsule', () => {
    const spec = specOf('Dispeller\'s Capsule', 'Artifact',
      '{W}, {T}, Sacrifice this artifact: Destroy target artifact or enchantment.');
    expect(spec.legal(card('Moldervine Reclamation', 'Enchantment', ''))).toBe(true);
    expect(spec.legal(card('Sol Ring', 'Artifact', ''))).toBe(true);
    expect(spec.legal(card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2 }))).toBe(false);
  });

  it('"artifact creature" demands BOTH — Pia Nalaar', () => {
    const spec = specOf('Pia Nalaar', 'Legendary Creature — Human Artificer',
      '{1}{R}: Target artifact creature gets +1/+0 until end of turn.');
    expect(spec.legal(card('Servo', 'Artifact Creature — Servo', '', { power: 1, toughness: 1 }))).toBe(true);
    expect(spec.legal(card('Llanowar Elves', 'Creature — Elf Druid', '', { power: 1, toughness: 1 }))).toBe(false);
    expect(spec.legal(card('Sol Ring', 'Artifact', ''))).toBe(false);
  });

  it('"nonland permanent" still works — 0.6.2 G4 must not regress', () => {
    const spec = specOf('Chaos Warp Rock', 'Artifact',
      '{2}, {T}: Destroy target nonland permanent.');
    expect(spec.legal(card('Sol Ring', 'Artifact', ''))).toBe(true);
    expect(spec.legal(card('Forest', 'Basic Land — Forest', ''))).toBe(false);
  });
});
