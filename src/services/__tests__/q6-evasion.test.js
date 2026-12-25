// 0.7.1 Q6 — evasion at block declaration, from a live report.
//
// Reported: "I clicked 'let AI declare blocks' and it chose to block my Wharf
// Infiltrator with Inquisitor Greyfax." Wharf Infiltrator is a 1/1 with SKULK
// ("can't be blocked by creatures with greater power") and Greyfax is a 3/3.
// The block was illegal and nothing anywhere noticed: `blockPairError` checked
// unblockable, flying/reach and 0.7.0 P6's blockExcept, and stopped.
//
// §3 of the snapshot has said so in words since 0.4.3 — "blocking restrictions
// generally are not checked at all". This is that sentence coming due.
//
// The vocabulary was MEASURED across the 710-card corpus cache before it was
// built, so it is what the decks hold rather than what the CR lists:
//   skulk 2 · shadow 1 · fear 2 · landwalk 1 · protection 4
//   intimidate 0 · horsemanship 0   <- added when cards that have them were read
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { blockPairError, assignAiBlocks } from '../combat';

const creature = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `q6_${name.replace(/\W/g, '')}`,
  name, typeLine, rulesText: '', manaCost: '', keywords: [], counters: 0,
  power: '2', toughness: '2', ...over
});

// The two cards from the report.
const WHARF = creature('Wharf Infiltrator', 'Creature — Human Horror', {
  power: '1', toughness: '1', manaCost: '{1}{U}', keywords: ['Skulk'],
  rulesText: "Skulk (This creature can't be blocked by creatures with greater power.)\nWhenever this creature deals combat damage to a player, you may draw a card. If you do, discard a card."
});
const GREYFAX = creature('Inquisitor Greyfax', 'Legendary Creature — Human Inquisitor', {
  power: '3', toughness: '3', manaCost: '{2}{W}{U}{B}', keywords: ['Vigilance']
});

const BEAR = creature('Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}' });
const MEMNITE = creature('Memnite', 'Artifact Creature — Construct',
  { power: '1', toughness: '1', instanceId: 'q6_memnite' });

describe('Q6 — SKULK, the reported bug', () => {
  it("a 3/3 cannot block a 1/1 with skulk", () => {
    expect(blockPairError(WHARF, GREYFAX)).toMatch(/Skulk.*power 3 is greater than 1/);
  });

  it('an equal-power creature CAN block it — skulk is "greater", not "equal or greater"', () => {
    expect(blockPairError(WHARF, MEMNITE)).toBeNull();
  });

  it('THE AI ASSIGNMENT PATH refuses it too, which is where the report came from', () => {
    // Declaration and resolution reading the same predicate is the whole point
    // of this file's header; the AI's assignment is a third reader and had the
    // same blind spot.
    const { assignments } = assignAiBlocks({
      attackers: [{ ...WHARF, attacking: true }],
      blockers: [GREYFAX],
      aiLife: 40
    });
    expect(assignments[WHARF.instanceId]).toBeUndefined();
  });

  it('reads power THROUGH the statics layer, not the printed value', () => {
    // Skulk is about CURRENT power: an anthem on the blocker makes it too big,
    // and an Equipment on the attacker makes it big enough to be blocked.
    const statics = new Map([
      ['q6_memnite', { powerDelta: 2, toughnessDelta: 0, grantedKeywords: [] }]
    ]);
    expect(blockPairError(WHARF, MEMNITE, statics)).toMatch(/power 3 is greater than 1/);
  });
});

describe('Q6 — SHADOW cuts both ways (CR 702.28)', () => {
  const DAUTHI = creature('Dauthi Horror', 'Creature — Dauthi Horror', {
    power: '2', toughness: '1', manaCost: '{B}{B}', keywords: ['Shadow'],
    rulesText: "Shadow (This creature can block or be blocked by only creatures with shadow.)\nThis creature can't be blocked by white creatures."
  });

  it('a normal creature cannot block a shadow attacker', () => {
    expect(blockPairError(DAUTHI, BEAR)).toMatch(/can be blocked only by creatures with Shadow/);
  });

  it('a SHADOW creature cannot block a normal attacker — the half usually missed', () => {
    expect(blockPairError(BEAR, DAUTHI)).toMatch(/can block only creatures with Shadow/);
  });

  it('shadow blocks shadow', () => {
    expect(blockPairError(DAUTHI, { ...DAUTHI, instanceId: 'q6_d2' })).toBeNull();
  });

  it("also honours its printed colour ban, separately from shadow", () => {
    const whiteShadow = creature('White Shade', 'Creature — Shade',
      { manaCost: '{W}{W}', keywords: ['Shadow'] });
    expect(blockPairError(DAUTHI, whiteShadow)).toMatch(/can't be blocked by white creatures/);
  });
});

describe('Q6 — FEAR (CR 702.36)', () => {
  const NIHILITH = creature('Nihilith', 'Creature — Horror', {
    power: '4', toughness: '4', manaCost: '{4}{B}', keywords: ['Fear'],
    rulesText: 'Fear (This creature can\'t be blocked except by artifact creatures and/or black creatures.)'
  });

  it('a green creature cannot block it', () => {
    expect(blockPairError(NIHILITH, BEAR)).toMatch(/artifact creatures and\/or black creatures/);
  });

  it('an artifact creature can, and so can a black one', () => {
    expect(blockPairError(NIHILITH, MEMNITE)).toBeNull();
    expect(blockPairError(NIHILITH, creature('Shade', 'Creature — Shade', { manaCost: '{B}{B}' })))
      .toBeNull();
  });
});

describe('Q6 — LANDWALK, which needs the defending board', () => {
  const SHEOLDRED = creature('Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor', {
    power: '6', toughness: '6', manaCost: '{5}{B}{B}', keywords: ['Swampwalk'],
    rulesText: "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)"
  });
  const swamp = { instanceId: 'q6_sw', name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '' };

  it('refuses the block when the defending player controls a Swamp', () => {
    expect(blockPairError(SHEOLDRED, BEAR, null, { defendingField: [BEAR, swamp] }))
      .toMatch(/Swampwalk.*controls a Swamp/);
  });

  it('allows it when they do not', () => {
    expect(blockPairError(SHEOLDRED, BEAR, null, { defendingField: [BEAR] })).toBeNull();
  });

  it('is NOT checked when no board is supplied, and that is deliberate', () => {
    // This is the 0.7.0 P6 follow-up: landwalk is not a property of the two
    // creatures alone. An unwired call site UNDER-enforces rather than
    // inventing an answer from a board it cannot see.
    expect(blockPairError(SHEOLDRED, BEAR)).toBeNull();
  });
});

describe('Q6 — PROTECTION (CR 702.16e)', () => {
  const COLOSSUS = creature('Chameleon Colossus', 'Artifact Creature — Shapeshifter', {
    power: '4', toughness: '4', manaCost: '{2}{G}{G}', keywords: ['Changeling', 'Protection'],
    rulesText: 'Changeling\nProtection from black\n{2}{G}{G}: This creature gets +X/+X until end of turn, where X is its power.'
  });

  it('a black creature cannot block a creature with protection from black', () => {
    const shade = creature('Shade', 'Creature — Shade', { manaCost: '{B}{B}' });
    expect(blockPairError(COLOSSUS, shade)).toMatch(/protection from black/);
  });

  it('any other colour can', () => {
    expect(blockPairError(COLOSSUS, BEAR)).toBeNull();
  });
});

describe('Q6 — what was left out at first', () => {
  it('horsemanship is enforced: only another creature with it may block (CR 702.31b)', () => {
    const rider = creature('Probe', 'Creature — Probe', { keywords: ['Horsemanship'] });
    expect(blockPairError(rider, BEAR)).toMatch(/Horsemanship/);
    expect(blockPairError(rider, { ...rider, instanceId: 'q6_b3' })).toBeNull();
    expect(blockPairError(BEAR, rider)).toBeNull();
  });

  it('EDHREC cluster 354 — intimidate is enforced: a colorless intimidator is blocked only by artifact creatures', () => {
    const intimidator = creature('Probe', 'Creature — Probe', { keywords: ['Intimidate'] });
    expect(blockPairError(intimidator, BEAR)).toMatch(/Intimidate/);
  });

  it('a vanilla pair is still a legal block', () => {
    expect(blockPairError(BEAR, { ...BEAR, instanceId: 'q6_b2' })).toBeNull();
  });
});
