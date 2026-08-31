// 0.3.1 S6 — the last coverage cluster, plus a measurement-honesty fix.
//
// Two things here:
//
// 1. The compiler now knows statics.js owns COST MODIFIERS. Without that,
//    Etherium Sculptor and friends compiled as unreadable spell text and the
//    coverage report called them silent — while statics.js had been
//    discounting their spells correctly since S4. Every rung has to know which
//    other rung owns a clause, or the measurement lies about the engine.
//
// 2. Generic land ramp: "search your library for a basic land card, put that
//    card onto the battlefield tapped". Solemn Simulacrum, Sakura-Tribe Elder,
//    Farhaven Elf, Wood Elves — all previously silent.
//
// All oracle text is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { matchEffect, parseLandRamp } from '../effects';

const card = (name, rulesText, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W+/g, '_')}`,
  name, typeLine: over.typeLine || 'Creature — Human', rulesText,
  power: over.power ?? '2', toughness: over.toughness ?? '2', ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerLibrary: [], aiLibrary: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player', ...over
});

describe('S6 — cost modifiers are recognised as statics, not unknown text', () => {
  it.each([
    ['Etherium Sculptor', 'Artifact spells you cast cost {1} less to cast.'],
    ['Foundry Inspector', 'Artifact spells you cast cost {1} less to cast.'],
    ['Lodestone Golem', 'Nonartifact spells cost {1} more to cast.']
  ])('%s compiles as static', (name, text) => {
    const [ability] = compileAbilities(card(name, text, { typeLine: 'Artifact Creature — Construct' }));
    expect(ability.kind).toBe('static');
  });

  it('a card whose only line is a cost modifier has no unreadable clause', () => {
    const abilities = compileAbilities(card('Etherium Sculptor',
      'Artifact spells you cast cost {1} less to cast.', { typeLine: 'Artifact Creature — Vedalken Artificer' }));
    expect(abilities.every(a => a.kind === 'static')).toBe(true);
    expect(abilities.flatMap(a => a.effects || []).filter(e => e.kind === 'unparsed')).toHaveLength(0);
  });

  it('anthems and keyword grants still classify as static too', () => {
    expect(compileAbilities(card('Canopy Tactician', 'Other Elves you control get +1/+1.'))[0].kind).toBe('static');
    expect(compileAbilities(card('Bronze Guardian', 'Other artifacts you control have ward {2}.'))[0].kind).toBe('static');
  });
});

describe('S6 — generic land ramp', () => {
  it('parses the common ramp shapes', () => {
    expect(parseLandRamp('When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.'))
      .toMatchObject({ basicOnly: true, tapped: true, count: 1 });
    // Wood Elves fetches a Forest, and it arrives UNTAPPED
    expect(parseLandRamp('When this creature enters, search your library for a Forest card, put that card onto the battlefield, then shuffle.'))
      .toMatchObject({ basicOnly: false, subtype: 'forest', tapped: false });
  });

  // 0.7.0 P2 — a permanent is not intercepted by the scripted rung at CAST.
  // Its ramp is an ETB trigger and resolves through the trigger wrapper; while
  // the creature itself matched, casting it ran the search and, on the player's
  // side where the entry returns a REQUEST, Solemn never entered the
  // battlefield. `etbTriggerFor` is the wrapper events.js actually builds.
  const etbTriggerFor = (c) => ({
    instanceId: `${c.instanceId}_trigger`, name: `${c.name} ETB Trigger`,
    typeLine: 'Triggered Ability', isTrigger: true, originalCard: c,
    // A SELF ETB's fallbackRules is prose with no clause in it — the entry has
    // to read through to the original card, and this pins that.
    rulesText: `Enters the battlefield ability of ${c.name}.`
  });

  it('Solemn Simulacrum ramps on ETB, through its trigger and not on cast', () => {
    const solemn = card('Solemn Simulacrum',
      'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.\nWhen this creature dies, draw a card.',
      { typeLine: 'Artifact Creature — Golem' });
    expect(matchEffect(solemn)).toBeNull();
    expect(matchEffect(etbTriggerFor(solemn))?.id).toBe('land-ramp-search');
  });

  it('asks the player to pick, and resolves the AI automatically', () => {
    const solemn = card('Solemn Simulacrum',
      'When this creature enters, you may search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.',
      { typeLine: 'Artifact Creature — Golem' });
    const trigger = etbTriggerFor(solemn);
    const entry = matchEffect(trigger);

    const req = entry.resolve({
      state: baseState(), item: { card: trigger, controller: 'player' }, controller: 'player'
    }).requests[0];
    expect(req).toMatchObject({ type: 'search', basicOnly: true });
    expect(req.slotConfig[0]).toMatchObject({ id: 'battlefield', count: 1, tapped: true });

    const forest = card('Forest', '', { instanceId: 'f1', typeLine: 'Basic Land — Forest' });
    const res = entry.resolve({
      state: baseState({ aiLibrary: [forest] }), item: { card: trigger, controller: 'ai' }, controller: 'ai'
    });
    expect(res.mutations).toContainEqual({
      type: 'MOVE_CARD', cardId: 'f1', to: 'battlefield', controller: 'ai', tapped: true, summoningSickness: false
    });
  });

  it('a search behind an activation cost does NOT fire on entry', () => {
    // Evolving Wilds must not ramp the moment it enters — fetch-land owns it,
    // and only when its sacrifice ability is activated.
    const wilds = card('Evolving Wilds',
      '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.',
      { typeLine: 'Land', power: null, toughness: null });
    expect(parseLandRamp(wilds.rulesText)).toBeNull();
    expect(matchEffect(wilds)?.id).not.toBe('land-ramp-search');
  });

  it('but it DOES fire once that ability is on the stack', () => {
    // An activated ability's stack item carries only its effect half, so the
    // colon is already gone by the time we see it (0.3.0 R2's effectText).
    const elder = card('Sakura-Tribe Elder',
      'Sacrifice this creature: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.');
    expect(matchEffect(elder)?.id).not.toBe('land-ramp-search');
    const abilityItem = {
      name: 'Sakura-Tribe Elder Ability', isAbility: true, originalCard: elder,
      rulesText: 'Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'
    };
    expect(matchEffect(abilityItem)?.id).toBe('land-ramp-search');
  });

  it('the named ramp SPELLS keep their own entry', () => {
    const cultivate = card('Cultivate',
      'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the rest into your hand, then shuffle.',
      { typeLine: 'Sorcery', power: null, toughness: null });
    expect(matchEffect(cultivate)?.id).toBe('ramp-search');
  });
});
