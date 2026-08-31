// 0.6.0 E2 — the reanimate registry stops resolving ability-embedded text at
// cast.
//
// matchEffect tested RECURSION_TO_FIELD against a card's FULL rules text and
// resolveScriptedItem consults it for every resolving stack item — so casting
// Kroxa and Kunoros (a creature whose recursion lives behind a reflexive
// "When you do" gate inside a trigger) performed a FREE, costless reanimation
// at cast: no trigger, no exile-five cost. Probe-pinned 2026-08-21 while
// scoping the four-decks corpus. Deck-4 re-measuring LOWER after this is the
// pass condition (the 0.3.2 "worse on purpose" rule).
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect } from '../effects';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e2_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const KROXA_TEXT = "Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, each player may mill three cards, then discards a card. Then you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.";
const SHEOLDRED_TEXT = "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.";
const LILIANA_TEXT = '+1: Create a 2/2 black Zombie creature token. Mill two cards.\n−3: Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types.\n−7: Destroy all non-Zombie creatures.';

describe('E2 — spells still claim', () => {
  it('Reanimate and Unburial Rites match', () => {
    expect(matchEffect(card('Reanimate', 'Sorcery',
      "Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to that card's mana value."
    ))?.id).toBe('reanimate');
    expect(matchEffect(card('Unburial Rites', 'Sorcery',
      'Return target creature card from your graveyard to the battlefield.\nFlashback {3}{W} (You may cast this card from your graveyard for its flashback cost. Then exile it.)'
    ))?.id).toBe('reanimate');
  });
});

describe('E2 — permanents do NOT claim at cast', () => {
  const permanents = [
    card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT),
    card('Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor', SHEOLDRED_TEXT),
    card("Liliana, Death's Majesty", 'Legendary Planeswalker — Liliana', LILIANA_TEXT),
    card('Sister Hospitaller', 'Creature — Human Cleric',
      'Medicus Ministorum — When this creature enters, return target creature card from your graveyard to the battlefield. You gain life equal to its mana value.'),
    card('Necromancy', 'Enchantment',
      'You may cast this spell as though it had flash. If you cast it any time a sorcery couldn\'t have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step.\nWhen this enchantment enters, if it\'s on the battlefield, it becomes an Aura with "enchant creature put onto the battlefield with Necromancy." Put target creature card from a graveyard onto the battlefield under your control and attach this enchantment to it. When this enchantment leaves the battlefield, that creature\'s controller sacrifices it.')
  ];

  permanents.forEach(c => {
    it(`${c.name} is not claimed by the reanimate entry`, () => {
      expect(matchEffect(c)?.id).not.toBe('reanimate');
    });
  });

  it('THE REPORTED SHAPE: casting Kroxa issues no graveyardPick request', () => {
    const kroxa = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT,
      { manaCost: '{2}{W}{B}{R}', cmc: 5, power: 6, toughness: 6 });
    const dead = card('Dead Bear', 'Creature — Bear', '', { instanceId: 'e2_dead1' });
    const item = { instanceId: 'e2_s1', card: kroxa, controller: 'player', targetCardId: null, countered: false };
    const state = {
      playerBattlefield: [], aiBattlefield: [], playerGraveyard: [dead], aiGraveyard: [],
      playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
      playerLife: 40, aiLife: 40, stack: [item], logHistory: []
    };
    const res = resolveScriptedItem(state, item, {});
    expect(res.requests?.some(r => r.type === 'graveyardPick')).toBeFalsy();
    if (res.state) {
      // The creature enters; the graveyard is untouched.
      expect(res.state.playerGraveyard.map(c => c.name)).toEqual(['Dead Bear']);
    }
  });
});

describe('E2 — trigger/ability wrappers still resolve the recursion', () => {
  it("a wrapper for Liliana's −3 claims (the designed loyalty path)", () => {
    const wrapper = {
      instanceId: 'e2_w1', name: "Liliana, Death's Majesty Ability",
      typeLine: 'Triggered Ability', rulesText: LILIANA_TEXT,
      isAbility: true,
      originalCard: card("Liliana, Death's Majesty", 'Legendary Planeswalker — Liliana', LILIANA_TEXT)
    };
    expect(matchEffect(wrapper)?.id).toBe('reanimate');
  });

  it("a wrapper for Kroxa's trigger still refuses — the reflexive gate has a cost this entry cannot charge", () => {
    const wrapper = {
      instanceId: 'e2_w2', name: 'Kroxa and Kunoros Trigger',
      typeLine: 'Triggered Ability', rulesText: KROXA_TEXT,
      isTrigger: true,
      originalCard: card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA_TEXT)
    };
    expect(matchEffect(wrapper)?.id).not.toBe('reanimate');
  });
});
