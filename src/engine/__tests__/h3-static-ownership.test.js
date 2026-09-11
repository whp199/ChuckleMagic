// 0.6.3 H3 — a static is a sentence the PERMANENT states, not an effect one of
// its abilities produces.
//
// LORD_RE and GRANT_RE were global regexes swept over the whole rules-text
// blob, so the phrase "<subject> you control get +X/+Y [and have <kw>]" was
// matched wherever it appeared — inside an activated ability's effect, inside
// a triggered ability's effect, inside a one-shot spell, and inside a
// conditional static. Every one of those became a permanent, unconditional,
// free continuous effect on the battlefield.
//
// Measured against the seven shipped preset decks with the real computeStatics
// and a bystander creature: Elvish Warmaster and Ezuri, Renegade Leader stack
// to +5/+5 with deathtouch AND trample, on an empty board, for zero mana, in
// the Golgari Elves precon. Jor Kadeen gives +3/+0 with no artifacts at all.
//
// Same root mistake as 0.6.3 H1 one row over, and the same fix: walk sentence
// by sentence, anchor the subject, and refuse a sentence that belongs to
// another rung. The regression half matters more than the fix half — 0.3.0 R1
// exists because a change here silently disabled every lord in the Elf deck.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, staticClauses, ownsStaticGrant } from '../statics';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h3_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

// Bystanders wide enough that a SUBTYPE-scoped lord is visible. A Bear-only
// probe cannot see "Other Elves you control get +1/+1" at all.
const BYSTANDERS = [
  ['Bear', 'Creature — Bear'],
  ['Elf', 'Creature — Elf Warrior'],
  ['Rat', 'Creature — Rat Rogue'],
  ['Servo', 'Artifact Creature — Servo']
].map(([n, t]) => card(n, t, '', { power: 2, toughness: 2 }));

/** What `source` grants the named bystander, as a compact string. */
const grantsTo = (source, who = 'Bear') => {
  const target = BYSTANDERS.find(b => b.name === who);
  const map = computeStatics({ playerBattlefield: [source, ...BYSTANDERS], aiBattlefield: [] });
  const r = map.get(target.instanceId);
  if (!r) return 'nothing';
  const pt = `${r.powerDelta >= 0 ? '+' : ''}${r.powerDelta}/${r.toughnessDelta >= 0 ? '+' : ''}${r.toughnessDelta}`;
  const kw = r.grantedKeywords.length ? ` [${r.grantedKeywords.join(',')}]` : '';
  return (pt === '+0/+0' && !kw) ? 'nothing' : pt + kw;
};

describe('0.6.3 H3 — the shipped over-claims, all measured in the preset decks', () => {
  it('an ACTIVATED mass pump is not an anthem — Elvish Warmaster', () => {
    const c = card('Elvish Warmaster', 'Creature — Elf Warrior',
      'Whenever one or more other Elves you control enter, create a 1/1 green Elf Warrior creature token.\n{5}{G}{G}: Elves you control get +2/+2 and gain deathtouch until end of turn.',
      { power: 1, toughness: 1 });
    expect(grantsTo(c, 'Elf')).toBe('nothing');
  });

  it('… and Ezuri, so the two stop stacking to a free +5/+5', () => {
    const warmaster = card('Elvish Warmaster', 'Creature — Elf Warrior',
      '{5}{G}{G}: Elves you control get +2/+2 and gain deathtouch until end of turn.',
      { power: 1, toughness: 1 });
    const ezuri = card('Ezuri, Renegade Leader', 'Legendary Creature — Elf Warrior',
      '{G}: Regenerate another target Elf.\n{2}{G}{G}{G}: Elf creatures you control get +3/+3 and gain trample until end of turn.',
      { power: 2, toughness: 2 });
    const elf = BYSTANDERS.find(b => b.name === 'Elf');
    const map = computeStatics({ playerBattlefield: [warmaster, ezuri, ...BYSTANDERS], aiBattlefield: [] });
    expect(map.get(elf.instanceId)).toBeUndefined();
  });

  it('a TRIGGERED mass pump is not an anthem — Terror of Mount Velus', () => {
    expect(grantsTo(card('Terror of Mount Velus', 'Creature — Dragon',
      'Flying, trample\nWhen this creature enters, creatures you control gain double strike until end of turn.',
      { power: 7, toughness: 7 }))).toBe('nothing');
  });

  it('… including behind an ability-word prefix — Company Commander', () => {
    expect(grantsTo(card('Company Commander', 'Creature — Human Soldier',
      'Bring it Down! — Whenever this creature attacks, creatures you control gain deathtouch until end of turn.',
      { power: 3, toughness: 3 }))).toBe('nothing');
  });

  it('an ACTIVATED sacrifice effect is not an anthem — Bitter Reunion', () => {
    expect(grantsTo(card('Bitter Reunion', 'Enchantment',
      'When this enchantment enters, draw a card.\n{1}, Sacrifice this enchantment: Creatures you control gain haste until end of turn.')))
      .toBe('nothing');
  });

  it('a CONDITIONAL anthem is not an unconditional one — Jor Kadeen', () => {
    expect(grantsTo(card('Jor Kadeen, the Prevailer', 'Legendary Creature — Human Warrior',
      'First strike\nMetalcraft — Creatures you control get +3/+0 as long as you control three or more artifacts.',
      { power: 5, toughness: 4 }))).toBe('nothing');
  });

  it('a GRAVEYARD-conditional static grants nothing from the battlefield — Anger', () => {
    // Doubly wrong before: it granted haste from the battlefield, where the
    // condition is false by definition, and grants nothing from the graveyard,
    // which computeStatics never scans. Refusing is the honest half.
    expect(grantsTo(card('Anger', 'Creature — Incarnation',
      'Haste\nAs long as this card is in your graveyard and you control a Mountain, creatures you control have haste.',
      { power: 2, toughness: 2 }))).toBe('nothing');
  });

  it('a VARIABLE amount is not a flat one — Joraga Warcaller with no counters', () => {
    expect(grantsTo(card('Joraga Warcaller', 'Creature — Elf Warrior',
      'Multikicker {1}{G}\nThis creature enters with a +1/+1 counter on it for each time it was kicked.\nOther Elf creatures you control get +1/+1 for each +1/+1 counter on this creature.',
      { power: 0, toughness: 1 }), 'Elf')).toBe('nothing');
  });

  it('a CLASS level you have not bought is not in play — Barbarian Class', () => {
    // "Creatures you control have haste." is LEVEL THREE, behind "{2}{R}:
    // Level 3". This engine has no level tracking, so reading it as a static
    // handed the player a free three-level Class the moment it entered.
    expect(grantsTo(card('Barbarian Class', 'Enchantment — Class',
      '(Gain the next level as a sorcery to add its ability.)\nIf you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll.\n{1}{R}: Level 2\nWhenever you roll one or more dice, target creature you control gets +2/+0 and gains menace until end of turn.\n{2}{R}: Level 3\nCreatures you control have haste.')))
      .toBe('nothing');
  });

  it('a LEVELER band you have not reached is not in play — Kabira Vindicator', () => {
    expect(grantsTo(card('Kabira Vindicator', 'Creature — Human Knight',
      'Level up {2}{W} ({2}{W}: Put a level counter on this. Level up only as a sorcery.)\nLEVEL 2-4\n3/6\nOther creatures you control get +1/+1.\nLEVEL 5+\n4/8\nOther creatures you control get +2/+2.',
      { power: 2, toughness: 3 }))).toBe('nothing');
  });

  it('a TURN-SCOPED static refuses rather than applying on both turns', () => {
    // "During your turn, creatures you control get +1/+0 and have trample."
    // is a real continuous ability, and granting it unconditionally was right
    // half the time and silent about it. Refusing is named by the report.
    // Deliberately NOT evaluated: no card with this wording is in the corpus.
    expect(grantsTo(card('Street Riot', 'Enchantment',
      'During your turn, creatures you control get +1/+0 and have trample.'))).toBe('nothing');
    expect(grantsTo(card('Vibrating Sphere', 'Artifact',
      'During your turn, creatures you control get +2/+0.\nDuring turns other than yours, creatures you control get -0/-2.')))
      .toBe('nothing');
  });

  it('a one-shot SPELL is never on the battlefield, so it is never a static', () => {
    // Harmless in play — computeStatics only scans battlefields — but the
    // coverage report asks about a CARD, not a board, and counted all four.
    const spells = [
      card('Heroic Intervention', 'Instant', 'Permanents you control gain hexproof and indestructible until end of turn.'),
      card('Overwhelming Stampede', 'Sorcery', 'Until end of turn, creatures you control gain trample and get +X/+X, where X is the greatest power among creatures you control.'),
      card('For the Emperor!', 'Instant', 'Creatures you control get +2/+2 and gain vigilance and lifelink until end of turn.'),
      card('Boros Charm', 'Instant', 'Choose one —\n• Boros Charm deals 4 damage to target player or planeswalker.\n• Permanents you control gain indestructible until end of turn.\n• Target creature gains double strike until end of turn.')
    ];
    spells.forEach(s => expect([s.name, grantsTo(s)]).toEqual([s.name, 'nothing']));
    spells.forEach(s => expect([s.name, ownsStaticGrant(s)]).toEqual([s.name, false]));
  });
});

describe('0.6.3 H3 — the regression set: every legitimate static still works', () => {
  // 0.3.0 R1 exists because a change in this file silently disabled every lord
  // in the Elf deck. This table is the guard against doing it again.
  const KEEP = [
    ['Elvish Archdruid', 'Creature — Elf Druid',
      'Other Elf creatures you control get +1/+1.\n{T}: Add {G} for each Elf you control.', 'Elf', '+1/+1'],
    ['Imperious Perfect', 'Creature — Elf Warrior',
      'Other Elves you control get +1/+1.\n{G}, {T}: Create a 1/1 green Elf Warrior creature token.', 'Elf', '+1/+1'],
    ['Canopy Tactician', 'Creature — Elf Warrior',
      'Other Elves you control get +1/+1.\n{T}: Add {G}{G}{G}.', 'Elf', '+1/+1'],
    ['Dwynen, Gilt-Leaf Daen', 'Legendary Creature — Elf Archer',
      'Reach\nOther Elf creatures you control get +1/+1.\nWhenever Dwynen, Gilt-Leaf Daen attacks, you gain 1 life for each attacking Elf you control.', 'Elf', '+1/+1'],
    ['Eldrazi Monument', 'Artifact',
      'Creatures you control get +1/+1 and have flying and indestructible.\nAt the beginning of your upkeep, sacrifice a creature. If you can\'t, sacrifice Eldrazi Monument.',
      'Bear', '+1/+1 [flying,indestructible]'],
    ['Garruk\'s Uprising', 'Enchantment',
      'When this enchantment enters, if you control a creature with power 4 or greater, draw a card.\nCreatures you control have trample.\nWhenever a creature you control with power 4 or greater enters, draw a card.',
      'Bear', '+0/+0 [trample]'],
    ['Ultramarines Honour Guard', 'Creature — Human Soldier',
      'Other creatures you control get +1/+1.', 'Bear', '+1/+1'],
    // Ability-word prefixes: the static hides behind an italicised label.
    ['Inquisitor Greyfax', 'Legendary Creature — Human Advisor',
      'Vigilance\nUnquestionable Wisdom — Other creatures you control get +1/+0 and have vigilance.',
      'Bear', '+1/+0 [vigilance]'],
    ['Cryptothrall', 'Creature — Eldrazi Drone',
      'Protector — Other artifact creatures you control have hexproof.', 'Servo', '+0/+0 [hexproof]'],
    // Keyword-only lords (0.3.1 S4), including non-creature targets.
    ['Ogre Slumlord', 'Creature — Ogre Rogue',
      'Rats you control have deathtouch.\nWhenever another nontoken creature dies, create a 1/1 black Rat creature token.',
      'Rat', '+0/+0 [deathtouch]'],
    ['Cyberdrive Awakener', 'Creature — Phyrexian Praetor',
      'Flying\nWhen this creature enters, each noncreature artifact you control becomes an artifact creature with base power and toughness 4/4 until end of turn.\nOther artifact creatures you control have flying.',
      'Servo', '+0/+0 [flying]'],
    ['Thopter Engineer', 'Creature — Human Artificer',
      'When this creature enters, create a 1/1 colorless Thopter artifact creature token with flying.\nArtifact creatures you control have haste.',
      'Servo', '+0/+0 [haste]']
  ];

  KEEP.forEach(([name, typeLine, rulesText, who, expected]) => {
    it(`${name} still grants ${expected}`, () => {
      expect(grantsTo(card(name, typeLine, rulesText, { power: 2, toughness: 2 }), who)).toBe(expected);
    });
  });

  it('a lord grants nothing to a creature of the wrong type', () => {
    const archdruid = card('Elvish Archdruid', 'Creature — Elf Druid',
      'Other Elf creatures you control get +1/+1.', { power: 2, toughness: 2 });
    expect(grantsTo(archdruid, 'Bear')).toBe('nothing');
  });
});

describe('0.6.3 H3 — staticClauses and ownsStaticGrant are the shared answer', () => {
  it('keeps the sentence a permanent states and drops the ones it activates', () => {
    const ezuri = card('Ezuri, Renegade Leader', 'Legendary Creature — Elf Warrior',
      'Other Elf creatures you control get +1/+1.\n{G}: Regenerate another target Elf.\n{2}{G}{G}{G}: Elf creatures you control get +3/+3 and gain trample until end of turn.',
      { power: 2, toughness: 2 });
    expect(staticClauses(ezuri)).toEqual(['Other Elf creatures you control get +1/+1']);
  });

  it('strips an ability-word prefix rather than refusing over it', () => {
    expect(staticClauses(card('Cryptothrall', 'Creature — Eldrazi Drone',
      'Protector — Other artifact creatures you control have hexproof.')))
      .toEqual(['Other artifact creatures you control have hexproof']);
  });

  it('ownsStaticGrant answers true only when the grant actually runs', () => {
    const real = card('Ultramarines Honour Guard', 'Creature — Human Soldier',
      'Other creatures you control get +1/+1.');
    const fake = card('Elvish Warmaster', 'Creature — Elf Warrior',
      '{5}{G}{G}: Elves you control get +2/+2 and gain deathtouch until end of turn.');
    expect(ownsStaticGrant(real)).toBe(true);
    expect(ownsStaticGrant(fake)).toBe(false);
  });
});

describe('0.6.3 H3 — ownsStaticGrant covers EVERY static this module owns', () => {
  // The first draft answered only for the anthem patterns and demoted every
  // Equipment and every cost reducer in the corpus to "not executable". The
  // report reads this predicate, so a narrow answer is a false coverage DROP
  // — the mirror image of the over-claim H3 set out to fix.
  const OWNED = [
    ['Ultramarines Honour Guard', 'Creature — Human Soldier', 'Other creatures you control get +1/+1.'],
    ['Garruk\'s Uprising', 'Enchantment', 'Creatures you control have trample.'],
    ['Lightning Greaves', 'Artifact — Equipment', 'Equipped creature has haste and shroud.\nEquip {0}'],
    ['Champion\'s Helm', 'Artifact — Equipment', 'Equipped creature gets +2/+2.\nEquip {2}'],
    ['Audacity', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +2/+0 and has trample.'],
    ['Aether Tunnel', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature gets +1/+0 and can\'t be blocked.'],
    ['Etherium Sculptor', 'Artifact Creature — Vedalken Artificer', 'Artifact spells you cast cost {1} less to cast.'],
    ['Ghostly Prison', 'Enchantment', 'Creatures can\'t attack you unless their controller pays {2} for each creature they control that\'s attacking you.']
  ];
  OWNED.forEach(([name, typeLine, rulesText]) => {
    it(`owns ${name}`, () => expect(ownsStaticGrant(card(name, typeLine, rulesText))).toBe(true));
  });

  const NOT_OWNED = [
    ['Elvish Warmaster', 'Creature — Elf Warrior', '{5}{G}{G}: Elves you control get +2/+2 and gain deathtouch until end of turn.'],
    ['Jor Kadeen, the Prevailer', 'Legendary Creature — Human Warrior', 'First strike\nMetalcraft — Creatures you control get +3/+0 as long as you control three or more artifacts.'],
    ['Anger', 'Creature — Incarnation', 'Haste\nAs long as this card is in your graveyard and you control a Mountain, creatures you control have haste.'],
    ['For the Emperor!', 'Instant', 'Creatures you control get +2/+2 and gain vigilance and lifelink until end of turn.']
  ];
  NOT_OWNED.forEach(([name, typeLine, rulesText]) => {
    const conditional = ['Jor Kadeen, the Prevailer', 'Anger'].includes(name);
    it(`${conditional ? 'owns the conditional grant on' : 'does NOT own'} ${name}`, () =>
      expect(ownsStaticGrant(card(name, typeLine, rulesText))).toBe(conditional));
  });
});

describe('0.6.3 H3 — multi-face cards', () => {
  // services/scryfall.js stores a double-faced card as
  // "[Front] <front>\n\n[Back] <back>". The marker sat in front of the subject
  // and defeated the anchor, refusing an ELF LORD outright — the one
  // regression 0.3.0 R1 exists to prevent. And "Sorcery" in the back half of
  // an Adventure's type line is not a reason to call the front face a one-shot.
  const THRANDUIL_TEXT = 'Other Elves you control get +1/+1.\nLandfall — Whenever a land you control enters, create a 1/1 green Elf creature token.';

  it('an Adventure creature with a Sorcery half is still a permanent', () => {
    expect(grantsTo(card('Thranduil, Sindarin Liege', 'Legendary Creature — Elf Noble // Sorcery — Adventure',
      THRANDUIL_TEXT, { power: 3, toughness: 3 }), 'Elf')).toBe('+1/+1');
  });

  it('the [Front] marker comes off before the anchor is applied', () => {
    expect(grantsTo(card('Thranduil, Sindarin Liege', 'Legendary Creature — Elf Noble',
      `[Front] ${THRANDUIL_TEXT}\n\n[Back] Create two 1/1 green Elf creature tokens.`,
      { power: 3, toughness: 3 }), 'Elf')).toBe('+1/+1');
  });

  it('the BACK face grants nothing — this engine has no transform', () => {
    expect(grantsTo(card('Two-Faced Thing', 'Creature — Human',
      '[Front] Vigilance\n\n[Back] Creatures you control get +3/+3.',
      { power: 1, toughness: 1 }))).toBe('nothing');
  });

  it('a true one-shot is still refused', () => {
    expect(ownsStaticGrant(card('Heroic Intervention', 'Instant',
      'Permanents you control gain hexproof and indestructible until end of turn.'))).toBe(false);
    expect(ownsStaticGrant(card('Fire // Ice', 'Instant // Instant',
      'Fire deals 2 damage divided as you choose among one or two targets.'))).toBe(false);
  });
});

describe('0.6.3 H3 — gates that hide behind an ability word, and a subject that inverts', () => {
  const grants = (name, typeLine, rulesText, who = 'Bear') =>
    grantsTo(card(name, typeLine, rulesText, { power: 2, toughness: 2 }), who);

  it('an UNSOLVED Case grants nothing — "Solved —" is a gate, not a label', () => {
    // Stripping the ability-word prefix is exactly what exposes this clause,
    // so the strip needs to know which labels are conditions.
    expect(grants('Case of the Gateway Express', 'Enchantment — Case',
      'When this Case enters, target creature gets +1/+0 and gains first strike until end of turn.\nTo solve — Three or more creatures attacked this turn.\nSolved — Creatures you control get +1/+0.'))
      .toBe('nothing');
  });

  it('"Max speed —" is a gate too', () => {
    expect(grants('Tsagan, Raider Warlord', 'Legendary Creature — Dinosaur Berserker',
      'Max speed — Other creatures you control have first strike.')).toBe('nothing');
  });

  it('a flavour label is still stripped, not refused', () => {
    expect(grants('Inquisitor Greyfax', 'Legendary Creature — Human Advisor',
      'Unquestionable Wisdom — Other creatures you control get +1/+0 and have vigilance.'))
      .toBe('+1/+0 [vigilance]');
  });

  it('a NEGATED subject inverts the word it negates: the nonlegendary Servo flies, a legendary one does not', () => {
    // Until the EDHREC statics-vocabulary checkpoint a `non` prefix was refused
    // outright (the hyphen split "Non-Human" into the subtype it excluded).
    // `subjectWordMatches` now negates whatever the word reads.
    expect(grants('Cybermen Squadron', 'Artifact Creature — Cyberman',
      'Nonlegendary artifact creatures you control have flying.', 'Servo')).toBe('+0/+0 [flying]');
    const squadron = card('Cybermen Squadron', 'Artifact Creature — Cyberman',
      'Nonlegendary artifact creatures you control have flying.', { power: 3, toughness: 3 });
    const legend = card('Legendary Servo', 'Legendary Artifact Creature — Servo', '', { instanceId: 'h3_legend_servo', power: 1, toughness: 1 });
    const map = computeStatics({ playerBattlefield: [squadron, legend], aiBattlefield: [] });
    expect(map.get('h3_legend_servo')).toBeUndefined();
  });

  it('a subtype is a WORD, not a substring — Rats do not include Pirates', () => {
    // Planar Portal ships Ogre Slumlord, Piper of the Swarm and Dire Fleet
    // Daredevil in the same 100 cards, so its Pirates had deathtouch and menace.
    const slumlord = card('Ogre Slumlord', 'Creature — Ogre Rogue',
      'Rats you control have deathtouch.', { power: 2, toughness: 3 });
    const pirate = card('Dire Fleet Daredevil', 'Creature — Human Pirate', '', { power: 2, toughness: 1 });
    const map = computeStatics({ playerBattlefield: [slumlord, pirate, ...BYSTANDERS], aiBattlefield: [] });
    expect(map.get(pirate.instanceId)).toBeUndefined();
    // …and a real Rat still gets it.
    expect(grantsTo(slumlord, 'Rat')).toBe('+0/+0 [deathtouch]');
  });
});

describe('0.6.3 H3 — the four amendments the adversarial pass measured', () => {
  const attached = (name, typeLine, rulesText, hostName) =>
    card(name, typeLine, rulesText, { attachedTo: BYSTANDERS.find(b => b.name === hostName).instanceId });

  it('Joraga Warcaller SCALES with its own counters instead of refusing', () => {
    // A named member of the 0.3.0 R1 Elf lord set, in the Golgari Elves precon.
    // Reading its "+1/+1" flat was wrong in every direction; a blanket refusal
    // on "for each" was a regression. This is the one variable magnitude the
    // vocabulary can compute, because the source is right there in the scan.
    const warcaller = (counters) => card('Joraga Warcaller', 'Creature — Elf Warrior',
      'Multikicker {1}{G}\nThis creature enters with a +1/+1 counter on it for each time it was kicked.\nOther Elf creatures you control get +1/+1 for each +1/+1 counter on this creature.',
      { power: 0, toughness: 1, counters: { '+1/+1': counters } });
    expect(grantsTo(warcaller(0), 'Elf')).toBe('nothing');
    expect(grantsTo(warcaller(1), 'Elf')).toBe('+1/+1');
    expect(grantsTo(warcaller(3), 'Elf')).toBe('+3/+3');
  });

  it('a "for each" it cannot compute is still refused', () => {
    expect(grantsTo(card('Clamavus', 'Creature — Astartes Warrior',
      'Other creatures you control get +1/+1 for each +1/+1 counter on it.',
      { power: 2, toughness: 2 }))).toBe('nothing');
  });

  it('a COLOUR subject reads the card\'s colours: Murkfiend Liege grants its green and blue creatures and nobody else', () => {
    // Until the EDHREC statics-vocabulary checkpoint a colour was "a subject a
    // type line can never carry" and was refused outright (ownsStaticGrant
    // asks the pattern, so the refusal kept the claim honest). It is now read
    // off the card's colours (engine/colors.js), and the claim is real.
    const murkfiend = card('Murkfiend Liege', 'Creature — Horror',
      'Other green creatures you control get +1/+1.\nOther blue creatures you control get +1/+1.',
      { power: 4, toughness: 4 });
    // The colourless bystanders still get nothing…
    expect(grantsTo(murkfiend)).toBe('nothing');
    expect(ownsStaticGrant(murkfiend)).toBe(true);
    // …a green creature gets +1/+1, a red one nothing.
    const green = card('Green Bear', 'Creature — Bear', '', { instanceId: 'h3_green', colors: ['G'], power: 2, toughness: 2 });
    const red = card('Red Bear', 'Creature — Bear', '', { instanceId: 'h3_red', colors: ['R'], power: 2, toughness: 2 });
    const colourMap = computeStatics({ playerBattlefield: [murkfiend, green, red], aiBattlefield: [] });
    expect(colourMap.get('h3_green').powerDelta).toBe(1);
    expect(colourMap.get('h3_red')).toBeUndefined();

    // 0.7.0 P6 — `commander` came OUT of the inexpressible set, because it is
    // the one subject this FORMAT guarantees has exactly one referent per
    // player and the game already stamps `isCommander`. matchesSubtype answers
    // it from that flag rather than from the type line, so the grant is real
    // and the claim is honest. The rest of the vocabulary is untouched:
    // Murkfiend Liege's colour subject above still reaches nobody.
    const bastion = card('Bastion Protector', 'Creature — Giant Soldier',
      'Commander creatures you control get +2/+2 and have indestructible.', { power: 3, toughness: 3 });
    expect(ownsStaticGrant(bastion)).toBe(true);
    // …and it lands on a COMMANDER and on nobody else.
    const commander = card('Kotis', 'Legendary Creature — Snake Warrior', '',
      { instanceId: 'h3_cmdr', power: 3, toughness: 3, isCommander: true });
    const map = computeStatics({
      playerBattlefield: [bastion, commander, ...BYSTANDERS], aiBattlefield: []
    });
    expect(map.get('h3_cmdr').powerDelta).toBe(2);
    expect(map.get(BYSTANDERS.find(b => b.name === 'Bear').instanceId)).toBeUndefined();
  });

  it('a keyword broader on the board than the card grants it is DROPPED', () => {
    // 0.7.0 P5 amends the ATTACH half of this rule, and the amendment is a
    // narrowing of the refusal rather than of the grant. H3 vetoed the whole
    // clause for one unserveable keyword, which threw away a grant the card
    // plainly makes: Dragonfire Blade really does give +2/+2, and "hexproof
    // from monocolored" is the only part nobody can serve. The over-claim H3
    // exists to stop is granting PLAIN hexproof, and that still does not
    // happen — the keyword is dropped as one item and the P/T survives.
    expect(grantsTo(attached('Dragonfire Blade', 'Artifact — Equipment',
      'Equipped creature gets +2/+2 and has hexproof from monocolored.\nEquip {2}', 'Bear'))).toBe('+2/+2');
    // The ANTHEM path is untouched: Hellraiser Goblin's drawback would be
    // silently dropped, and a drawback is not one item in a keyword list — it
    // governs the sentence. Still refuses whole.
    expect(grantsTo(card('Hellraiser Goblin', 'Creature — Goblin Berserker',
      'Creatures you control have haste and attack each combat if able.', { power: 3, toughness: 3 })))
      .toBe('nothing');
  });

  it('a CONDITIONAL tail still refuses the whole attach clause', () => {
    // The half of H3's rule P5 does NOT relax, and the sharpest edge in the
    // release: a condition governs the +X/+Y exactly as much as the keyword,
    // so reducing this to an unconditional +2/+2 is the silent over-claim the
    // whole file exists to prevent.
    expect(grantsTo(attached('Probe Blade', 'Artifact — Equipment',
      'Equipped creature gets +2/+2 and has flying if you control an Island.\nEquip {2}', 'Bear')))
      .toBe('nothing');
  });

  it('…but a keyword the vocabulary does not know is simply not read', () => {
    // Bear Umbra: the tail is a QUOTED triggered ability yielding no keyword,
    // so the correct +2/+2 must survive. Akroma's Memorial: `protection` is not
    // in the vocabulary, so nothing corrupt was read and the five keywords stay.
    // Dropping a keyword we don't know UNDER-claims, which is the safe way to
    // be wrong; broadening one we do know is the over-claim nobody notices.
    expect(grantsTo(attached('Bear Umbra', 'Enchantment — Aura',
      'Enchant creature\nEnchanted creature gets +2/+2 and has "Whenever this creature attacks, untap all lands you control."', 'Bear'))).toBe('+2/+2');
    expect(grantsTo(card('Akroma\'s Memorial', 'Legendary Artifact',
      'Creatures you control have flying, first strike, vigilance, trample, haste, and protection from black and from red.')))
      .toBe('+0/+0 [flying,first strike,trample,haste,vigilance]');
  });

  it('the ability-word prefix no longer eats a "Ward—" subject', () => {
    // /^[A-Z][^—:.]{0,44}—/ matched `Permanents you control have "Ward—` and
    // emitted "Sacrifice a permanent" as a static sentence. It granted nothing
    // either way, but the report would have named the mangled fragment.
    expect(staticClauses(card('Mishra, Tamer of Mak Fawa', 'Legendary Creature — Human Artificer',
      'Permanents you control have "Ward—Sacrifice a permanent."')))
      .not.toContain('Sacrifice a permanent');
  });
});
