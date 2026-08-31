// 0.6.0 E6 — "can't be blocked", three forms: a statics grant from an
// attached aura/equipment (Aqueous Form, Aether Tunnel), a granted
// until-end-of-turn flag (Rogue's Passage), and a creature's own standalone
// sentence. Every qualified form ("except …", "as long as …", swampwalk
// reminder text) must NOT read as plain unblockable — an evasion the engine
// invents is worse than one it misses.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics, hasKeywordWithStatics } from '../statics';
import { isUnblockableAttacker, blockPairError, blockDeclarationError } from '../../services/combat';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e6_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const stateWith = (playerField, aiField = []) => ({
  playerBattlefield: playerField, aiBattlefield: aiField,
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: []
});

describe('E6 — the statics grant (Aqueous Form, Aether Tunnel)', () => {
  it('an attached Aqueous Form grants unblockable to its host', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2 });
    const aura = card('Aqueous Form', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked.\nWhenever enchanted creature attacks, scry 1. (Look at the top card of your library. You may put that card on the bottom.)",
      { attachedTo: bear.instanceId });
    const statics = computeStatics(stateWith([bear, aura]));
    expect(hasKeywordWithStatics(bear, 'unblockable', statics)).toBe(true);
    expect(isUnblockableAttacker(bear, statics)).toBe(true);
  });

  it("Canopy Cover's 'except by' form grants NOTHING (inexpressible)", () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2 });
    const aura = card('Canopy Cover', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked except by creatures with flying or reach.\nEnchanted creature can't be the target of spells or abilities your opponents control.",
      { attachedTo: bear.instanceId });
    const statics = computeStatics(stateWith([bear, aura]));
    expect(hasKeywordWithStatics(bear, 'unblockable', statics)).toBe(false);
  });
});

describe('E6 — the block is refused AT DECLARATION with a reason', () => {
  it('a blocker cannot be assigned to an unblockable attacker', () => {
    const attacker = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2, attacking: true });
    const aura = card('Aether Tunnel', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature gets +1/+0 and can't be blocked.",
      { attachedTo: attacker.instanceId });
    const blocker = card('Wall of Blossoms', 'Creature — Plant Wall', '', { power: 0, toughness: 4, owner: 'ai' });
    const statics = computeStatics(stateWith([attacker, aura], [blocker]));
    const err = blockDeclarationError(attacker, blocker, { staticsMap: statics });
    expect(err).toMatch(/can't be blocked/);
  });

  it('swampwalk reminder text does NOT make Sheoldred plainly unblockable', () => {
    const sheoldred = card('Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor',
      "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.",
      { power: 6, toughness: 6 });
    expect(isUnblockableAttacker(sheoldred, null)).toBe(false);
    const blocker = card('Wall', 'Creature — Wall', '', { power: 0, toughness: 4 });
    expect(blockPairError(sheoldred, blocker, null)).toBeNull();
  });

  it("a creature's own standalone sentence counts (Invisible Stalker wording)", () => {
    const stalker = card('Invisible Stalker', 'Creature — Human Rogue',
      "Hexproof (This creature can't be the target of spells or abilities your opponents control.)\nThis creature can't be blocked.",
      { power: 1, toughness: 1 });
    expect(isUnblockableAttacker(stalker, null)).toBe(true);
  });
});

describe("E6 — Rogue's Passage: the granted until-end-of-turn flag", () => {
  it('the activated ability compiles and its grant makes the target unblockable', () => {
    const passage = card("Rogue's Passage", 'Land',
      "{T}: Add {C}.\n{4}, {T}: Target creature can't be blocked this turn.");
    const grant = compileAbilities(passage)
      .flatMap(a => a.effects || [])
      .find(e => e.kind === 'targetGrant' && (e.keywords || []).includes('unblockable'));
    expect(grant).toBeTruthy();

    const bear = card('Grizzly Bears', 'Creature — Bear', '', { power: 2, toughness: 2 });
    const muts = toMutations({ effects: [grant] },
      { controller: 'player', sourceCard: passage, targetId: bear.instanceId, state: null });
    const next = applyMutations(stateWith([bear]), muts, 'player', {});
    const granted = next.playerBattlefield.find(c => c.instanceId === bear.instanceId);
    expect(isUnblockableAttacker(granted, null)).toBe(true);
  });
});
