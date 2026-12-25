// 0.7.21 ZH — transform Auras: "Enchanted permanent is a colorless land …
// and loses all other card types and abilities."
//
// Reported live: Dr. Eggman under Imprisoned in the Moon fired its end-step
// trigger every turn. The statics layer only ever ADDED (types, keywords,
// P/T); nothing could say a permanent had lost an ability. One record now —
// losesAbilities, typeLineOverride, base P/T, granted keywords, a mana grant —
// read by the seams that already existed: effectiveTypeLine, getStats,
// hasKeywordWithStatics, getManaProduction, the event bus, both activation
// gates. Every Aura text below is real Scryfall wording.

import { describe, it, expect } from 'vitest';
import { computeStatics, attachedTransformOf, hasLostAllAbilities, ownsStaticGrant, unclaimedStaticRestriction } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { getStats, hasKeywordWithStatics, getManaProduction, canDeclareAttacker } from '../../services/rules';
import { emitEvent } from '../events';
import { compileAbilities } from '../abilities';
import { respondableOptions } from '../priority';
import { validateAiAction } from '../../services/aiValidation';

const aura = (name, rulesText, hostId, over = {}) => ({
  instanceId: `player_${name.replace(/\W/g, '')}`, owner: 'player', name, typeLine: 'Enchantment — Aura',
  rulesText, counters: 0, attachedTo: hostId, ...over
});
const IMPRISONED = (hostId) => aura('Imprisoned in the Moon',
  'Enchant creature, land, or planeswalker\nEnchanted permanent is a colorless land with "{T}: Add {C}" and loses all other card types and abilities.', hostId);
const DARKSTEEL = (hostId) => aura('Darksteel Mutation',
  'Enchant creature\nEnchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities, card types, and creature types.', hostId);
const DRYADS = (hostId) => aura('Song of the Dryads', 'Enchant permanent\nEnchanted permanent is a colorless Forest land.', hostId);
const KENRITH = (hostId) => aura("Kenrith's Transformation",
  "Enchant creature\nWhen Kenrith's Transformation enters, draw a card.\nEnchanted creature loses all abilities and is a green Elk creature with base power and toughness 3/3. (It loses all other card types and creature types.)", hostId);
const WITNESS = (hostId) => aura('Witness Protection',
  'Enchant creature\nEnchanted creature loses all abilities and is a green and white Citizen creature named Legitimate Businessperson with base power and toughness 1/1. (It loses all other colors, card types, and creature types.)', hostId);
const LIGNIFY = (hostId) => aura('Lignify', 'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all other abilities.', hostId);

// A commander-shaped host: an end-step trigger, an activated ability, flying.
const HOST = {
  instanceId: 'ai_host', owner: 'ai', name: 'End Step Engine', typeLine: 'Legendary Creature — Human Artificer',
  rulesText: 'Flying\nAt the beginning of your end step, draw a card.\n{2}: Draw a card.',
  power: '3', toughness: '3', counters: 0, tapped: false, summoningSickness: false
};
const lib = (side, n) => Array.from({ length: n }, (_, i) => ({ instanceId: `${side}_lib${i}`, owner: side, name: `Card ${i}`, typeLine: 'Instant', rulesText: '' }));
const state = (playerField, aiField, over = {}) => ({
  playerBattlefield: playerField, aiBattlefield: aiField, playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: lib('player', 4), aiLibrary: lib('ai', 4),
  playerLife: 40, aiLife: 40, aiManaPool: {}, playerManaPool: {}, stack: [], logHistory: [],
  turnNumber: 5, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'end', ...over
});

describe('ZH — the reader', () => {
  it('reads the six printings into one record shape', () => {
    expect(attachedTransformOf('Enchanted permanent is a colorless land with "{T}: Add {C}" and loses all other card types and abilities.'))
      .toMatchObject({ losesAbilities: true, typeLine: 'Land', mana: 'C', basePower: null, keywords: [] });
    expect(attachedTransformOf('Enchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities, card types, and creature types.'))
      .toMatchObject({ losesAbilities: true, typeLine: 'Artifact Creature — Insect', basePower: 0, baseToughness: 1, keywords: ['indestructible'] });
    expect(attachedTransformOf('Enchanted permanent is a colorless Forest land.'))
      .toMatchObject({ losesAbilities: true, typeLine: 'Land — Forest', mana: 'G' });
    expect(attachedTransformOf('Enchanted creature loses all abilities and is a green Elk creature with base power and toughness 3/3.'))
      .toMatchObject({ typeLine: 'Creature — Elk', basePower: 3, baseToughness: 3 });
    expect(attachedTransformOf('Enchanted creature loses all abilities and is a green and white Citizen creature named Legitimate Businessperson with base power and toughness 1/1.'))
      .toMatchObject({ typeLine: 'Creature — Citizen', basePower: 1, baseToughness: 1 });
    expect(attachedTransformOf('Enchanted creature is a Treefolk with base power and toughness 0/4 and loses all other abilities.'))
      .toMatchObject({ typeLine: null, setSubtypes: ['Treefolk'], basePower: 0, baseToughness: 4 });
  });

  it('refuses what it is not: a type addition, a plain grant, a non-attach sentence', () => {
    expect(attachedTransformOf('Enchanted creature gets +3/+1, has flying, and is a Demon in addition to its other types.')).toBeNull();
    expect(attachedTransformOf('Enchanted creature has flying.')).toBeNull();
    expect(attachedTransformOf('Creatures you control lose all abilities.')).toBeNull();
  });
});

describe('ZH — Imprisoned in the Moon on the opponent\'s commander', () => {
  const s = () => state([IMPRISONED('ai_host')], [HOST]);

  it('is a Land with no abilities, no keywords, and taps for {C}', () => {
    const map = computeStatics(s());
    expect(hasLostAllAbilities(map, HOST)).toBe(true);
    expect(effectiveTypeLine(HOST, map)).toBe('Legendary Land'); // CR 205.4b
    expect(hasKeywordWithStatics(HOST, 'flying', map)).toBe(false);
    expect(getManaProduction(HOST, { staticsMap: map })).toEqual({ options: [{ bundle: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 }, cost: 0 }], usableWhileSick: true });
    expect(canDeclareAttacker(HOST, map).ok).toBe(false);
  });

  it('its end-step trigger does NOT fire while enchanted — and does once the Aura is gone', () => {
    const quiet = emitEvent(s(), { type: 'endStep', controller: 'ai' }, {});
    expect(quiet.state.aiHand).toHaveLength(0);
    expect(quiet.fired).toEqual([]);
    const free = emitEvent(state([], [HOST]), { type: 'endStep', controller: 'ai' }, {});
    expect(free.state.aiHand).toHaveLength(1);
  });

  it('its activated ability is refused for the AI and skipped by the priority scan', () => {
    const st = { ...s(), aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 5, C: 0 } };
    const abilityId = compileAbilities(HOST).find(a => a.kind === 'activated')?.id;
    const v = validateAiAction(st, { type: 'ACTIVATE_ABILITY', cardId: 'ai_host', abilityId });
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/lost all its abilities/);
    expect(respondableOptions(st, 'ai').abilities).toEqual([]);
    const withoutAura = { ...st, playerBattlefield: [] };
    expect(respondableOptions(withoutAura, 'ai').abilities.length).toBeGreaterThan(0);
  });
});

describe('ZH — the other printings', () => {
  it('Darksteel Mutation: a 0/1 indestructible Insect artifact creature, its flying gone', () => {
    const map = computeStatics(state([DARKSTEEL('ai_host')], [HOST]));
    expect(effectiveTypeLine(HOST, map)).toBe('Legendary Artifact Creature — Insect');
    expect(getStats(HOST, map.get('ai_host'))).toMatchObject({ power: 0, toughness: 1 });
    expect(hasKeywordWithStatics(HOST, 'indestructible', map)).toBe(true);
    expect(hasKeywordWithStatics(HOST, 'flying', map)).toBe(false);
    expect(canDeclareAttacker(HOST, map).ok).toBe(true);
  });
  it('Song of the Dryads: a Forest that taps for {G} and nothing else', () => {
    const map = computeStatics(state([DRYADS('ai_host')], [HOST]));
    expect(effectiveTypeLine(HOST, map)).toBe('Legendary Land — Forest');
    expect(getManaProduction(HOST, { staticsMap: map }).options[0].bundle.G).toBe(1);
    expect(hasLostAllAbilities(map, HOST)).toBe(true);
  });
  it('Kenrith\'s, Witness Protection, Lignify: the base P/T and the type', () => {
    const k = computeStatics(state([KENRITH('ai_host')], [HOST]));
    expect(effectiveTypeLine(HOST, k)).toBe('Legendary Creature — Elk');
    expect(getStats(HOST, k.get('ai_host'))).toMatchObject({ power: 3, toughness: 3 });
    const w = computeStatics(state([WITNESS('ai_host')], [HOST]));
    expect(effectiveTypeLine(HOST, w)).toBe('Legendary Creature — Citizen');
    expect(getStats(HOST, w.get('ai_host'))).toMatchObject({ power: 1, toughness: 1 });
    const l = computeStatics(state([LIGNIFY('ai_host')], [HOST]));
    expect(effectiveTypeLine(HOST, l)).toBe('Legendary Creature — Treefolk');
    expect(getStats(HOST, l.get('ai_host'))).toMatchObject({ power: 0, toughness: 4 });
  });
  it('a +1/+1 counter still applies on top of the set base (layer 7c after 7b)', () => {
    const counted = { ...HOST, counters: 2 };
    const map = computeStatics(state([KENRITH('ai_host')], [counted]));
    expect(getStats(counted, map.get('ai_host'))).toMatchObject({ power: 5, toughness: 5 });
  });
});

describe('ZH — the compiler and the report agree with the rung', () => {
  it('files the transform sentence as a static the statics rung owns, with no dropped restriction', () => {
    [IMPRISONED, DARKSTEEL, DRYADS, KENRITH, WITNESS, LIGNIFY].forEach(mk => {
      const card = mk(null);
      const statics = compileAbilities(card).filter(a => a.kind === 'static');
      expect({ name: card.name, statics: statics.length }).toEqual({ name: card.name, statics: 1 });
      expect(ownsStaticGrant(card)).toBe(true);
      expect(unclaimedStaticRestriction(card)).toBeFalsy();
    });
  });
});
