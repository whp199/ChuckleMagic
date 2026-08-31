// 0.7.0 P2(a) — a registry entry reads the clause that is RESOLVING, not the
// whole card, and does not claim a permanent at cast.
//
// The scripted rung sits ABOVE the compiled rung in resolution.js and answers
// `handled: true`. So an entry matching a card it was never meant for does not
// merely add an effect — it REPLACES the card's resolution. On the player's
// side, where these entries return a REQUEST rather than mutations, the stack
// item is popped by the completion handler and the permanent never enters the
// battlefield at all.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect, registryTextOf } from '../effects';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `p2_${name.replace(/\W/g, '')}`,
  owner: 'player', name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

// The wrapper events.js builds for a SELF ETB trigger: no `ability`, and a
// `rulesText` that is prose with no clause in it.
const etbTriggerFor = (c) => ({
  ...c, name: `${c.name} ETB Trigger`, typeLine: 'Triggered Ability',
  instanceId: `${c.instanceId}_trigger`, isTrigger: true, originalCard: c,
  rulesText: `Enters the battlefield ability of ${c.name}.`
});

// The wrapper Tabletop and aiExecutor build for an activated / loyalty
// ability: it KNOWS which ability was chosen.
const abilityWrapperFor = (c, ability) => ({
  ...c, name: `${c.name} Ability`, typeLine: 'Activated Ability',
  instanceId: `${c.instanceId}_ability`, isAbility: true, originalCard: c, ability,
  rulesText: ability.effectText || ability.raw
});

const TEZZERET = card('Tezzeret, Master of the Bridge', 'Legendary Planeswalker — Tezzeret',
  'Creature and planeswalker spells you cast have affinity for artifacts.\n' +
  '+2: Tezzeret, Master of the Bridge deals X damage to each opponent, where X is the number of artifacts you control.\n' +
  '−3: Return target artifact card from your graveyard to your hand.\n' +
  '−8: Exile the top ten cards of your library. Put all artifact cards exiled this way onto the battlefield.',
  { loyalty: '5' });

const LILIANA = card("Liliana, Death's Majesty", 'Legendary Planeswalker — Liliana',
  '+1: Create a 2/2 black Zombie creature token. Mill two cards.\n' +
  '−3: Return target creature card from your graveyard to the battlefield. That creature is a Zombie in addition to its other types.\n' +
  '−7: Destroy all non-Zombie creatures.', { loyalty: '5' });

const SOLEMN = card('Solemn Simulacrum', 'Artifact Creature — Golem',
  'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\n' +
  'When this creature dies, you may draw a card.');

describe('P2(a) — a permanent is not claimed by the scripted rung at cast', () => {
  it('Tezzeret no longer matches at card level, so casting him lets him enter', () => {
    // He matched `recursion-to-hand` on his −3's text. Casting the planeswalker
    // returned a free artifact to hand and Tezzeret never arrived.
    expect(matchEffect(TEZZERET)).toBeNull();
  });

  it('Solemn Simulacrum ramps through its ETB trigger, not on cast', () => {
    expect(matchEffect(SOLEMN)).toBeNull();
    expect(matchEffect(etbTriggerFor(SOLEMN))?.id).toBe('land-ramp-search');
  });

  it('an instant or sorcery IS its effect and still matches at card level', () => {
    expect(matchEffect(card('Regrowth', 'Sorcery',
      'Return target card from your graveyard to your hand.'))?.id).toBe('recursion-to-hand');
    expect(matchEffect(card('Exhume', 'Sorcery',
      'Each player puts a creature card from their graveyard onto the battlefield.'))?.id).toBe('reanimate');
  });
});

describe('P2(a) — an ability wrapper reads ITS ability, not the whole card', () => {
  const wrapperIds = (c, abilities) =>
    abilities.map(a => matchEffect(abilityWrapperFor(c, a))?.id ?? null);

  it("only Tezzeret's −3 is a recursion; his +2 and −8 are not", () => {
    expect(wrapperIds(TEZZERET, [
      { raw: '+2: Tezzeret deals X damage to each opponent, where X is the number of artifacts you control.',
        effectText: 'Tezzeret deals X damage to each opponent, where X is the number of artifacts you control.' },
      { raw: '−3: Return target artifact card from your graveyard to your hand.',
        effectText: 'Return target artifact card from your graveyard to your hand.' },
      { raw: '−8: Exile the top ten cards of your library. Put all artifact cards exiled this way onto the battlefield.',
        effectText: 'Exile the top ten cards of your library. Put all artifact cards exiled this way onto the battlefield.' }
    ])).toEqual([null, 'recursion-to-hand', null]);
  });

  it("only Liliana's −3 reanimates; her +1 mints a Zombie and her −7 wipes", () => {
    expect(wrapperIds(LILIANA, [
      { raw: '+1: Create a 2/2 black Zombie creature token. Mill two cards.',
        effectText: 'Create a 2/2 black Zombie creature token. Mill two cards.' },
      { raw: '−3: Return target creature card from your graveyard to the battlefield. That creature is a Zombie in addition to its other types.',
        effectText: 'Return target creature card from your graveyard to the battlefield. That creature is a Zombie in addition to its other types.' },
      { raw: '−7: Destroy all non-Zombie creatures.',
        effectText: 'Destroy all non-Zombie creatures.' }
    ])).toEqual([null, 'reanimate', null]);
  });
});

describe('P2(a) — registryTextOf keeps the fallback that four decks depend on', () => {
  it('an ability wrapper that knows its ability reads the ability', () => {
    const a = { raw: '−3: Return target artifact card from your graveyard to your hand.',
      effectText: 'Return target artifact card from your graveyard to your hand.' };
    expect(registryTextOf(abilityWrapperFor(TEZZERET, a)))
      .toBe('Return target artifact card from your graveyard to your hand.');
  });

  it('a TRIGGER wrapper with no ability reads through to the original card', () => {
    // Its own rulesText is `fallbackRules` prose with no clause in it, so
    // preferring that would silence every ETB tutor and ramp creature at once.
    expect(registryTextOf(etbTriggerFor(SOLEMN))).toBe(SOLEMN.rulesText);
  });

  it('a bare card reads its own text', () => {
    expect(registryTextOf(SOLEMN)).toBe(SOLEMN.rulesText);
    expect(registryTextOf(null)).toBe('');
  });
});
