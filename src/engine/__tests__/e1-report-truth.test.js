// 0.6.0 E1 — the report tells the truth, and the engine stops mis-executing.
//
// Scoped from the four-decks measurement (docs/milestones/four-decks-060.md): the coverage
// report lied about ~10 cards, and two of the misparses it hid were LIVE
// mis-executions — Missy dealt 1 unconditional damage every end step with no
// villainous choice offered, and Davros made his Dalek unconditionally.
// These pins are the engine half; the classify()-order half lives in
// scripts/coverage-report.mjs and is exercised by running the report.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, parseTokenSpec } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { hasCostModifier, unclaimedStaticRestriction } from '../statics';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e1_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

describe('E1(c) — Missy: the unanchored damage template stops claiming a villainous choice', () => {
  const missy = () => card('Missy', 'Legendary Creature — Time Lord Rogue',
    "Whenever another nonartifact creature dies, return it to the battlefield under your control face down and tapped. It's a 2/2 Cyberman artifact creature.\nAt the beginning of your end step, each opponent faces a villainous choice — Each artifact creature you control deals 1 damage to that opponent, or you draw a card and chaos ensues.",
    { power: 3, toughness: 5 });

  it('the end-step trigger emits NOTHING deterministically (no unconditional damage)', () => {
    const state = {
      playerBattlefield: [missy()], aiBattlefield: [],
      playerLife: 40, aiLife: 40, stack: [], logHistory: []
    };
    const muts = compiledTriggerMutations(missy(), 'endStep', {
      controller: 'player', subjectController: 'player', state
    });
    expect(muts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([]);
  });

  it('a damage capture that runs into another clause refuses', () => {
    const abilities = compileAbilities(card('Probe', 'Instant',
      'This spell deals 1 damage to that opponent, or you draw a card.'));
    const atoms = abilities.flatMap(a => a.effects || []);
    expect(atoms.some(e => e.kind === 'damage')).toBe(false);
  });

  it('legitimate "or" targets still parse (creature or planeswalker)', () => {
    const abilities = compileAbilities(card('Probe Bolt', 'Instant',
      'Probe Bolt deals 2 damage to target creature or planeswalker.'));
    const atoms = abilities.flatMap(a => a.effects || []);
    expect(atoms.some(e => e.kind === 'damage')).toBe(true);
  });
});

describe('E1(c) — Davros: a conditional keyword tail refuses the token clause', () => {
  it('the Dalek is not made unconditionally', () => {
    expect(parseTokenSpec(
      'create a 3/3 black Dalek artifact creature token with menace if an opponent lost 3 or more life this turn'
    )).toBeNull();
  });

  it('an unconditional keyword tail still parses', () => {
    expect(parseTokenSpec('create a 3/3 black Dalek artifact creature token with menace')).toMatchObject({
      power: 3, toughness: 3, keywords: 'menace'
    });
  });
});

describe('E1(e) — mass grant/pump stop claiming "Target creature you control …"', () => {
  it('a targeted grant is not a mass grant with filter "target"', () => {
    const abilities = compileAbilities(card('Probe Trick', 'Instant',
      'Target creature you control gains indestructible until end of turn.'));
    const atoms = abilities.flatMap(a => a.effects || []);
    expect(atoms.some(e => e.kind === 'massGrant')).toBe(false);
  });

  it('a real mass grant still compiles (Flawless Maneuver wording)', () => {
    const abilities = compileAbilities(card('Probe Wave', 'Instant',
      'Creatures you control gain indestructible until end of turn.'));
    const atoms = abilities.flatMap(a => a.effects || []);
    expect(atoms.some(e => e.kind === 'massGrant')).toBe(true);
  });
});

describe('E1(b) — hasCostModifier owns affinity (the rung 0.4.4 A3 shipped)', () => {
  it('Emry reads as cost-modified', () => {
    expect(hasCostModifier(card('Emry, Lurker of the Loch', 'Legendary Creature — Merfolk Wizard',
      'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen Emry enters, mill four cards.\n{T}: Choose target artifact card in your graveyard. You may cast that card this turn. (You still pay its costs. Timing rules still apply.)'
    ))).toBe(true);
  });

  it('an unrecognised affinity noun claims nothing (the honest direction)', () => {
    expect(hasCostModifier(card('Probe Golem', 'Artifact Creature — Golem',
      'Affinity for Wastes'))).toBe(false);
  });
});

describe('E1(d) — inexpressible attach clauses are named, not counted', () => {
  // E6 made the PLAIN "can't be blocked" real, so Aether Tunnel no longer
  // reports — the check now names only what statics still cannot express.
  it('Aether Tunnel is fully claimed once E6 grants plain unblockable', () => {
    expect(unclaimedStaticRestriction(card('Aether Tunnel', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature gets +1/+0 and can't be blocked."
    ))).toBeNull();
  });

  // 0.7.0 P6 — three of these retired, ONE-FOR-ONE with the capability that
  // replaces each. E1's rule is unchanged: a clause the scan cannot express is
  // NAMED rather than counted. What changed is which clauses it can express.
  it('Security Bypass now reports only its QUOTED ability, not its condition', () => {
    // "attacking alone" is in the closed HOST_CONDITIONS vocabulary now, so the
    // can't-be-blocked half is real. The granted triggered ability is not, and
    // that is what the card is still refused for.
    const bypass = card('Security Bypass', 'Enchantment — Aura',
      'Enchant creature\nAs long as enchanted creature is attacking alone, it can\'t be blocked.\nEnchanted creature has "Whenever this creature deals combat damage to a player, it connives."');
    expect(unclaimedStaticRestriction(bypass)).toMatch(/Whenever this creature deals combat damage/);
  });

  it('Canopy Cover is fully claimed once blockExcept and the paraphrase land', () => {
    // "except by creatures with flying or reach" is `blockExcept`, and "can't
    // be the target of spells or abilities your opponents control" IS hexproof
    // written out longhand.
    expect(unclaimedStaticRestriction(card('Canopy Cover', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked except by creatures with flying or reach.\nEnchanted creature can't be the target of spells or abilities your opponents control."
    ))).toBeNull();
  });

  it("Brotherhood Regalia's ward is served; its TYPE GRANT is still named", () => {
    // The ward {2} is real now — the record carries the cost. The type grant is
    // recorded and read by nobody, so the clause does nothing in play and the
    // card is still refused for it. Wiring a consumer for `addedTypes` is what
    // retires this arm, and not a moment before.
    expect(unclaimedStaticRestriction(card('Brotherhood Regalia', 'Artifact — Equipment',
      "Equipped creature has ward {2}, is an Assassin in addition to its other types, and can't be blocked.\nEquip legendary creature {1}\nEquip {3}"
    ))).toMatch(/in addition to its other types/);
  });

  it('an "except by" the vocabulary CANNOT express is still named', () => {
    // The retirement is one-for-one, not wholesale: a restriction phrased in
    // anything but keywords this file knows stays refused.
    expect(unclaimedStaticRestriction(card('Probe Cover', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked except by creatures with power 3 or greater."
    ))).toMatch(/except/);
  });

  it('a clean pump aura reports nothing', () => {
    expect(unclaimedStaticRestriction(card('Probe Boots', 'Artifact — Equipment',
      'Equipped creature gets +1/+1 and has haste.\nEquip {1}'))).toBeNull();
  });
});
