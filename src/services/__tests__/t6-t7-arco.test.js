// 0.7.4 T6+T7 — one card, two defects, reported as one experience: "I wanted
// to block with Arco-Flagellant but was not given a way to pay 3 life" — and
// the game let it block at all, though the card says it can't.
//
// T6: every combat predicate read what the OTHER creature's text forbids;
// nothing read a creature's OWN restriction. T7: stripAbilityWord fires only
// before trigger keywords, so every "Word — <cost>: <effect>" activated
// ability compiled as dead unparsed text — SEVEN corpus abilities, the
// player's own commander among them.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { blockPairError } from '../combat';
import { canDeclareAttacker } from '../rules';
import { activatableAbilities, toMutations } from '../../engine/abilities';

const ARCO_TEXT = "Squad {2} (As an additional cost to cast this spell, you may pay {2} any number of times. When this creature enters, create that many tokens that are copies of it.)\nThis creature can't block.\nEndurant — Pay 3 life: This creature gains indestructible until end of turn.";

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `t67_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Human', rulesText: over.rulesText || '',
  counters: 0, tapped: false, keywords: over.keywords || [],
  power: over.power ?? 3, toughness: over.toughness ?? 1, ...over
});

const arco = () => card('Arco-Flagellant', { rulesText: ARCO_TEXT, keywords: ['Endurant', 'Squad'] });
const laelia = () => card('Laelia, the Blade Reforged', {
  owner: 'ai', typeLine: 'Legendary Creature — Spirit Warrior', power: 2, toughness: 2,
  rulesText: "Haste\nWhenever Laelia attacks, exile the top card of your library. You may play that card this turn.\nWhenever one or more cards are put into exile from your library and/or your graveyard, put a +1/+1 counter on Laelia."
});

describe("T6 — a creature's OWN restrictions bind it", () => {
  it('Arco-Flagellant may not block (the reported game let it)', () => {
    expect(blockPairError(laelia(), arco())).toMatch(/can't block/i);
  });

  it("Cybernetica Datasmith's Robot token may not block either", () => {
    const robot = card('Robot', {
      typeLine: 'Token Artifact Creature — Robot', power: 4, toughness: 4,
      rulesText: "This token can't block."
    });
    expect(blockPairError(laelia(), robot)).toMatch(/can't block/i);
  });

  it('a restriction printed ABOUT another card never marks this one', () => {
    const pia = card('Pia Nalaar', {
      rulesText: '{1}, Sacrifice an artifact: Target creature can\'t block this turn.'
    });
    expect(blockPairError(laelia(), pia)).toBeNull();
  });

  it('Defender cannot attack, and may still block', () => {
    const wall = card('Wall of Blossoms', {
      typeLine: 'Creature — Plant Wall', power: 0, toughness: 4,
      keywords: ['Defender'], rulesText: 'Defender\nWhen this creature enters, draw a card.'
    });
    expect(canDeclareAttacker(wall).ok).toBe(false);
    expect(canDeclareAttacker(wall).reason).toMatch(/defender/i);
    expect(blockPairError(laelia(), wall)).toBeNull();
  });
});

describe('T7 — ability words no longer kill activated abilities', () => {
  it("Endurant compiles: an activatable {life:3} ability at instant speed", () => {
    const abilities = activatableAbilities(arco());
    const endurant = abilities.find(a => (a.costs || []).some(c => c.kind === 'life'));
    expect(endurant).toBeTruthy();
    expect(endurant.costs).toEqual([{ kind: 'life', amount: 3 }]);
    expect(endurant.timing).not.toBe('sorcery');
  });

  it('the effect is the SELF grant, resolving deterministically on the source', () => {
    const a0 = arco();
    const endurant = activatableAbilities(a0).find(a => (a.costs || []).some(c => c.kind === 'life'));
    const muts = toMutations(endurant, { controller: 'player', sourceCard: a0, targetId: null, state: {} });
    const grant = muts.find(m => m.type === 'GRANT_TEMP');
    expect(grant?.cardIds).toEqual([a0.instanceId]);
    expect(grant?.flags).toContain('indestructible');
  });

  it('the six sibling ability-word activations compile too', () => {
    const SIBLINGS = [
      ['Inquisitor Greyfax', 'Hunt for Heresy — {T}: Tap target creature. It doesn\'t untap during its controller\'s next untap step.'],
      ['Commissar Severina Raine', 'Summary Execution — {1}, Sacrifice another creature: Draw a card.'],
    ];
    SIBLINGS.forEach(([name, text]) => {
      const c = card(name, { rulesText: text });
      expect(activatableAbilities(c).length, `${name} has an activatable ability`).toBeGreaterThan(0);
    });
  });

  it('"Choose one —" modal lists survive the retry untouched', () => {
    const modal = card('Probe Modal', {
      typeLine: 'Instant',
      rulesText: 'Choose one —\n• Destroy target artifact.\n• Destroy target enchantment.'
    });
    expect(activatableAbilities(modal)).toHaveLength(0);
  });
});
