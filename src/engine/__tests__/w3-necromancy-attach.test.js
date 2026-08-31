// 0.7.7 W3 — Necromancy attaches itself to what it reanimates.
//
// Reported live: "I used Necromancy to reanimate Sheoldred Whispering One
// again but the enchantment wasn't attached to it." The reanimate registry
// entry claims ONE sentence and drops its riders — the class 0.7.4 T2 named,
// with Necromancy listed by name as a member. The attach is not cosmetic:
// since 0.7.6 V2 every host-bound rule reads attachedTo, and Necromancy's own
// "when this enchantment leaves the battlefield, that creature's controller
// sacrifices it" is exactly such a rule.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect } from '../effects';

const NECROMANCY = "You may cast this spell as though it had flash. If you cast it any time a sorcery couldn't have been cast, the controller of the permanent it becomes sacrifices it at the beginning of the next cleanup step.\nWhen this enchantment enters, if it's on the battlefield, it becomes an Aura with \"enchant creature put onto the battlefield with Necromancy.\" Put target creature card from a graveyard onto the battlefield under your control and attach this enchantment to it. When this enchantment leaves the battlefield, that creature's controller sacrifices it.";

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `w3_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Enchantment', rulesText: over.rulesText || '',
  counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

const wrapperFor = (source) => ({
  name: `${source.name} ETB Trigger`, typeLine: 'Triggered Ability', isTrigger: true,
  instanceId: `${source.instanceId}_t`, rulesText: source.rulesText, originalCard: source
});

describe('W3 — the attach rider survives the pick', () => {
  it('the graveyardPick request carries attachSource for Necromancy', () => {
    const necro = card('Necromancy', { rulesText: NECROMANCY });
    const sheoldred = card('Sheoldred, Whispering One', {
      instanceId: 'w3_sheol', typeLine: 'Legendary Creature — Phyrexian Praetor',
      rulesText: 'Swampwalk\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent\'s upkeep, that player sacrifices a creature of their choice.'
    });
    const state = baseState({ playerBattlefield: [necro], playerGraveyard: [sheoldred] });
    const entry = matchEffect(wrapperFor(necro));
    expect(entry?.id).toBe('reanimate');
    const out = entry.resolve({ item: { card: wrapperFor(necro), controller: 'player' }, state, controller: 'player' });
    const req = (out.requests || [])[0];
    expect(req?.type).toBe('graveyardPick');
    expect(req.attachSource).toBe(true);
  });

  it('an ordinary reanimation carries no attach marker', () => {
    const zombify = card('Zombify', {
      typeLine: 'Sorcery',
      rulesText: 'Return target creature card from your graveyard to the battlefield.'
    });
    const body = card('Body', { instanceId: 'w3_body', typeLine: 'Creature — Zombie' });
    const state = baseState({ playerGraveyard: [body] });
    const entry = matchEffect(zombify);
    expect(entry?.id).toBe('reanimate');
    const out = entry.resolve({ item: { card: zombify, controller: 'player' }, state, controller: 'player' });
    expect((out.requests || [])[0]?.attachSource).toBeFalsy();
  });
});
