// 0.7.0 P6 — conditional and parameterised attach clauses.
//
// The ceiling on the whole attach family was the shape of the statics record:
// `{ powerDelta, toughnessDelta, grantedKeywords: [] }`, a flat list of bare
// keyword strings with nowhere to put a COST or a CONDITION. `grantedKeywords:
// ['ward']` loses the `{2}`, and charging {0} is not what the card says — which
// is why 0.6.3 H3/H4 refused to grant it at all. That refusal was right on the
// record it had. This is the record it needed.
//
// Two rules this milestone is held to, both tested below:
//   · HOST_CONDITIONS is CLOSED. A condition the vocabulary does not recognise
//     grants nothing, on any host.
//   · The ANTHEM path is untouched. `NOT_A_STATIC` still refuses `as long as`
//     there, which is what stops Jor Kadeen handing out +3/+0 in a shipped
//     precon with none of the three artifacts it names.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, attachClauseServed, unclaimedStaticRestriction } from '../statics';
import { wardCost } from '../targeting';
import { blockPairError } from '../../services/combat';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `p6_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const host = (over = {}) => card('Bear', 'Creature — Bear', '',
  { instanceId: 'p6_host', manaCost: '{1}{G}', power: 2, toughness: 2, ...over });

const attached = (name, typeLine, rulesText) =>
  card(name, typeLine, rulesText, { instanceId: 'p6_src', attachedTo: 'p6_host' });

const rec = (source, h = host(), extra = []) =>
  computeStatics({ playerBattlefield: [source, h, ...extra], aiBattlefield: [] }).get('p6_host');

const shown = (r) => {
  if (!r) return 'nothing';
  const pt = `${r.powerDelta >= 0 ? '+' : ''}${r.powerDelta}/${r.toughnessDelta >= 0 ? '+' : ''}${r.toughnessDelta}`;
  const kw = r.grantedKeywords.length ? ` [${r.grantedKeywords.join(',')}]` : '';
  return (pt === '+0/+0' && !kw) ? 'nothing' : pt + kw;
};

const CHAMPIONS_HELM = attached("Champion's Helm", 'Artifact — Equipment',
  'Equipped creature gets +2/+2.\nAs long as equipped creature is legendary, it has hexproof. (It can\'t be the target of spells or abilities your opponents control.)\nEquip {1}');

const FAVOR = attached('Favor of the Overbeing', 'Enchantment — Aura',
  'Enchant creature\nAs long as enchanted creature is blue, it gets +1/+1 and has flying.\nAs long as enchanted creature is green, it gets +1/+1 and has vigilance.');

describe('P6 — a condition the vocabulary knows is evaluated against the host', () => {
  it("Champion's Helm gives hexproof to a legendary host and not to a Bear", () => {
    expect(shown(rec(CHAMPIONS_HELM))).toBe('+2/+2');
    expect(shown(rec(CHAMPIONS_HELM, host({ typeLine: 'Legendary Creature — Bear' }))))
      .toBe('+2/+2 [hexproof]');
  });

  it('Favor of the Overbeing reads the host\'s COLOUR, both clauses independently', () => {
    expect(shown(rec(FAVOR, host({ manaCost: '{1}{G}' })))).toBe('+1/+1 [vigilance]');
    expect(shown(rec(FAVOR, host({ manaCost: '{1}{U}' })))).toBe('+1/+1 [flying]');
    // A Simic creature satisfies BOTH, and gets both. That is what the card says.
    expect(shown(rec(FAVOR, host({ manaCost: '{G}{U}' })))).toBe('+2/+2 [flying,vigilance]');
    expect(shown(rec(FAVOR, host({ manaCost: '{1}{R}' })))).toBe('nothing');
  });

  it('Security Bypass reads "attacking alone" from the board', () => {
    const bypass = attached('Security Bypass', 'Enchantment — Aura',
      'Enchant creature\nAs long as enchanted creature is attacking alone, it can\'t be blocked.');
    expect(shown(rec(bypass))).toBe('nothing');
    expect(shown(rec(bypass, host({ attacking: true })))).toBe('+0/+0 [unblockable]');
    // …and NOT when a second creature is attacking beside it.
    const friend = card('Ally', 'Creature — Ally', '',
      { instanceId: 'p6_ally', power: 1, toughness: 1, attacking: true });
    expect(shown(rec(bypass, host({ attacking: true }), [friend]))).toBe('nothing');
  });

  it('a condition the CLOSED vocabulary does not know grants nothing', () => {
    const unknown = attached('Probe Aura', 'Enchantment — Aura',
      'Enchant creature\nAs long as enchanted creature is enchanted by two other Auras, it gets +5/+5.');
    expect(shown(rec(unknown, host({ typeLine: 'Legendary Creature — Bear' })))).toBe('nothing');
    expect(attachClauseServed(
      'As long as enchanted creature is enchanted by two other Auras, it gets +5/+5.')).toBe(false);
  });

  it('the ANTHEM path still refuses "as long as" — Jor Kadeen is untouched', () => {
    // The single most important regression guard in the milestone: this
    // vocabulary is new on the ATTACH path only.
    const jor = card('Jor Kadeen, the Prevailer', 'Legendary Creature — Human Warrior',
      'First strike\nMetalcraft — Creatures you control get +3/+0 as long as you control three or more artifacts.',
      { instanceId: 'p6_jor', power: 5, toughness: 4 });
    const bystander = card('Bear', 'Creature — Bear', '',
      { instanceId: 'p6_host', power: 2, toughness: 2 });
    expect(shown(computeStatics({ playerBattlefield: [jor, bystander], aiBattlefield: [] })
      .get('p6_host'))).toBe('nothing');
  });
});

describe('P6 — a granted ward carries its cost', () => {
  const WINGED_BOOTS = attached('Winged Boots', 'Artifact — Equipment',
    'Equipped creature has flying and ward {4}. (Whenever equipped creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {4}.)\nEquip {1}');

  it('Winged Boots grants flying AND a ward of 4', () => {
    const h = host();
    const map = computeStatics({ playerBattlefield: [WINGED_BOOTS, h], aiBattlefield: [] });
    expect(map.get('p6_host').grantedKeywords).toContain('flying');
    expect(map.get('p6_host').keywordParams.ward).toBe(4);
    expect(wardCost(h, map)).toBe(4);
  });

  it('wardCost takes the MAX of printed and granted, never the sum', () => {
    // Two wards are two separate triggers in real Magic and this engine's ward
    // flow charges one. Summing would OVER-charge, which is the direction that
    // silently changes games.
    const printed = host({ rulesText: 'Ward {2}', keywords: ['Ward'] });
    const map = computeStatics({ playerBattlefield: [WINGED_BOOTS, printed], aiBattlefield: [] });
    expect(wardCost(printed, map)).toBe(4);
  });

  it('a ward inside a QUOTED granted ability is not the host\'s ward', () => {
    const quoted = attached('Probe Blade', 'Artifact — Equipment',
      'Equipped creature has "Whenever this creature attacks, target creature gains ward {3}."');
    expect(rec(quoted)?.keywordParams?.ward).toBeUndefined();
  });

  it('a card with no statics map behaves exactly as before', () => {
    expect(wardCost(host())).toBe(0);
  });
});

describe('P6 — "can\'t be blocked except by creatures with X"', () => {
  const CANOPY = attached('Canopy Cover', 'Enchantment — Aura',
    "Enchant creature\nEnchanted creature can't be blocked except by creatures with flying or reach.\nEnchanted creature can't be the target of spells or abilities your opponents control.");

  it('refuses a ground blocker and allows a flier or a reach creature', () => {
    const h = host();
    const map = computeStatics({ playerBattlefield: [CANOPY, h], aiBattlefield: [] });
    const ground = card('Ogre', 'Creature — Ogre', '', { instanceId: 'p6_g', power: 3, toughness: 3 });
    const flier = card('Bird', 'Creature — Bird', 'Flying',
      { instanceId: 'p6_f', power: 2, toughness: 2, keywords: ['Flying'] });
    const spider = card('Spider', 'Creature — Spider', 'Reach',
      { instanceId: 'p6_s', power: 2, toughness: 4, keywords: ['Reach'] });
    expect(blockPairError(h, ground, map)).toMatch(/except by creatures with Flying or Reach/);
    expect(blockPairError(h, flier, map)).toBeNull();
    expect(blockPairError(h, spider, map)).toBeNull();
  });

  it('also reads the longhand form of hexproof', () => {
    expect(rec(CANOPY).grantedKeywords).toContain('hexproof');
  });

  it('a restriction phrased in something OTHER than keywords stays refused', () => {
    const odd = attached('Probe Cover', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked except by creatures with power 3 or greater.");
    expect(rec(odd)?.blockExcept ?? null).toBeNull();
    expect(unclaimedStaticRestriction(odd)).toMatch(/except/);
  });
});

describe('P6 — "commander" is a subject the format guarantees', () => {
  it('Guardian Augmenter buffs the commander and nobody else', () => {
    const aug = card('Guardian Augmenter', 'Creature — Dwarf Soldier',
      'Commander creatures you control get +2/+2.\nCommanders you control have hexproof.',
      { instanceId: 'p6_aug', power: 2, toughness: 3 });
    const commander = card('Kotis', 'Legendary Creature — Snake Warrior', '',
      { instanceId: 'p6_cmd', power: 3, toughness: 3, isCommander: true });
    const bear = card('Bear', 'Creature — Bear', '', { instanceId: 'p6_host', power: 2, toughness: 2 });
    const map = computeStatics({ playerBattlefield: [aug, commander, bear], aiBattlefield: [] });
    expect(map.get('p6_cmd').powerDelta).toBe(2);
    expect(map.get('p6_cmd').grantedKeywords).toContain('hexproof');
    expect(map.get('p6_host')).toBeUndefined();
    expect(map.get('p6_aug')).toBeUndefined();
  });
});

describe('P6 — the ONE "for each" an attach clause can compute', () => {
  const SUIT = attached('Thran Power Suit', 'Artifact — Equipment',
    'Equipped creature gets +1/+1 for each Aura and Equipment attached to it and has ward {2}.\nEquip {2}');

  it('counts what is actually attached, including itself', () => {
    // The Suit IS an Equipment attached to it, so one attachment is +1/+1.
    expect(shown(rec(SUIT))).toBe('+1/+1');
    const aura = card('Probe Aura', 'Enchantment — Aura', 'Enchant creature',
      { instanceId: 'p6_aura', attachedTo: 'p6_host' });
    expect(shown(rec(SUIT, host(), [aura]))).toBe('+2/+2');
  });

  it('its ward rides along', () => {
    expect(rec(SUIT).keywordParams.ward).toBe(2);
  });

  it('every OTHER "for each" is still refused — P5 stands', () => {
    expect(shown(rec(attached('Ancestral Mask', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature gets +2/+2 for each other enchantment on the battlefield.'))))
      .toBe('nothing');
    expect(shown(rec(attached('Blackblade Reforged', 'Legendary Artifact — Equipment',
      'Equipped creature gets +1/+1 for each land you control.\nEquip {7}'))))
      .toBe('nothing');
  });
});

describe('P6 — what is recorded but NOT claimed', () => {
  it('a type grant is recorded, is read by nobody, and is still named', () => {
    // `addedTypes` exists and holds the right data, but nothing passes the
    // statics map to `effectiveTypeLine`, so a creature that "is an Assassin in
    // addition to its other types" is an Assassin to nobody. Counting it would
    // be the "tested but wired to nothing" failure class.
    const regalia = attached('Brotherhood Regalia', 'Artifact — Equipment',
      "Equipped creature has ward {2}, is an Assassin in addition to its other types, and can't be blocked.\nEquip {3}");
    expect(rec(regalia).addedTypes).toEqual(['Assassin']);
    expect(unclaimedStaticRestriction(regalia)).toMatch(/in addition to its other types/);
  });
});
