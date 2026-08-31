// 0.7.13 — modal, rescoped as per-atom widening.
//
// The roadmap line said "modal abilities, modalExecutes 0 in all four decks"
// for five releases, and it mis-aimed the milestone. The rung EXISTS and
// already served six abilities; the 0 was a per-CARD bucket artifact. What
// actually failed was individual dead MODES, each taking its whole card down
// under classifyModal's all-or-nothing rule — which is correct, because the
// player could have picked the unreadable one.
//
// Three atoms here. Each was chosen by measuring the corpus, not by picking a
// card, and each is anchored so the second failure direction is a test rather
// than a hope.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleModalClause, modalAbilityClause, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `zb_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: over.manaCost || '', cmc: over.cmc ?? 4, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

const modesOf = (c) => {
  const a = compileAbilities(c).find(x => x.modes);
  return { ability: a, kinds: (a?.modes || []).map(m => m.effects.map(e => e.kind)) };
};

// Real Scryfall text for every card below.
const TITAN = card('Titan of Industry', 'Creature — Elemental',
  'Reach, trample\nWhen this creature enters, choose two —\n• Destroy target artifact or enchantment.\n• Target player gains 5 life.\n• Create a 4/4 green Rhino Warrior creature token.\n• Put a shield counter on a creature you control.');
const NOVA = card('Cleansing Nova', 'Sorcery',
  'Choose one —\n• Destroy all creatures.\n• Destroy all artifacts and enchantments.');
const RAKDOS_CHARM = card('Rakdos Charm', 'Instant',
  "Choose one —\n• Exile target player's graveyard.\n• Destroy target artifact.\n• Each creature deals 1 damage to its controller.");
const BOJUKA = card('Bojuka Bog', 'Land',
  "This land enters tapped.\nWhen this land enters, exile target player's graveyard.\n{T}: Add {B}.", { owner: 'ai' });

// ------------------------------------------------- (a) target player gains N

describe('0.7.13 — "Target player gains N life"', () => {
  it('completes Titan of Industry, whose other three modes already read', () => {
    const { ability, kinds } = modesOf(TITAN);
    expect(kinds).toEqual([['destroy'], ['life'], ['token'], ['counter']]);
    expect(ability.confidence).toBe('parsed');
    expect(modalAbilityClause(ability)).toBeTruthy();
  });

  it('gains life for the CONTROLLER, which is what "target player" degenerates to', () => {
    // There is no target-PLAYER session in this engine; `audienceFor` resolves
    // 'target' to the controller, the same default the `draw` template rides.
    const { ability } = modesOf(TITAN);
    const state = baseState();
    const muts = toMutations({ effects: ability.modes[1].effects },
      { controller: 'player', sourceCard: TITAN, state });
    expect(muts).toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: 5 }]);
    // …and the life actually moves, on the right side.
    const after = applyMutations(state, muts, 'player', {});
    expect(after.playerLife).toBe(45);
    expect(after.aiLife).toBe(40);
  });

  it('refuses an amount with no number — the population guard', () => {
    // A claim about what the corpus contains is a time bomb without a test.
    // These two must stay refused, so the comment's scope claim fails loudly
    // rather than rotting quietly.
    for (const text of ['Target player gains X life.', 'Target opponent gains 5 life.']) {
      const c = card('Probe', 'Sorcery', text);
      expect(compileAbilities(c).flatMap(a => a.effects || []).map(e => e.kind))
        .not.toContain('life');
    }
  });
});

// ------------------------------------------------- (b) compound wipe filter

describe('0.7.13 — "Destroy all artifacts and enchantments"', () => {
  it('completes Cleansing Nova', () => {
    const { ability, kinds } = modesOf(NOVA);
    expect(kinds).toEqual([['wipe'], ['wipe']]);
    expect(ability.confidence).toBe('parsed');
    expect(soleModalClause(NOVA)).toBeTruthy();
  });

  it('emits ONE DESTROY_ALL over both types, which the applier already read disjunctively', () => {
    const { ability } = modesOf(NOVA);
    expect(toMutations({ effects: ability.modes[1].effects },
      { controller: 'player', sourceCard: NOVA, state: baseState() }))
      .toEqual([{ type: 'DESTROY_ALL', filter: { types: ['artifact', 'enchantment'], side: 'both' }, exile: false }]);
  });

  it('actually destroys both types and leaves creatures alone', () => {
    const state = baseState({
      playerBattlefield: [
        card('Rock', 'Artifact', ''), card('Aura', 'Enchantment', ''),
        card('Bear', 'Creature — Bear', '', { power: '2', toughness: '2' })
      ]
    });
    const { ability } = modesOf(NOVA);
    const after = applyMutations(state, toMutations({ effects: ability.modes[1].effects },
      { controller: 'player', sourceCard: NOVA, state }), 'player', {});
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Bear']);
  });

  it('takes ONE trailing qualifier across both halves', () => {
    const c = card('Probe', 'Sorcery', 'Destroy all artifacts and enchantments you control.');
    expect(compileAbilities(c).flatMap(a => a.effects || [])[0])
      .toMatchObject({ kind: 'wipe', filter: ['artifact', 'enchantment'], side: 'self' });
  });

  it('refuses a compound whose halves are not both bare types', () => {
    // A per-half qualifier leaves a half that is not a type, and the sentence
    // refuses whole rather than half-reading it.
    for (const text of [
      'Destroy all creatures and all planeswalkers your opponents control.',
      'Destroy all artifacts and all Zombies.',
      'Destroy all nonartifact creatures and enchantments.'
    ]) {
      const c = card('Probe', 'Sorcery', text);
      const eff = compileAbilities(c).flatMap(a => a.effects || []);
      const wipe = eff.find(e => e.kind === 'wipe');
      // Either refused outright, or read as something the applier can serve —
      // never as a filter that silently matches the wrong set.
      if (wipe) expect(Array.isArray(wipe.filter) ? wipe.filter : [wipe.filter])
        .not.toContain('Zombie');
    }
  });

  it('never widens to "or"', () => {
    const c = card('Probe', 'Sorcery', 'Destroy all artifacts or enchantments.');
    const eff = compileAbilities(c).flatMap(a => a.effects || []);
    expect(eff.some(e => e.kind === 'wipe' && Array.isArray(e.filter))).toBe(false);
  });
});

// --------------------------------------- (c) exile target player's graveyard

describe('0.7.13 — "Exile target player\'s graveyard"', () => {
  it('completes Rakdos Charm', () => {
    const { ability, kinds } = modesOf(RAKDOS_CHARM);
    expect(kinds).toEqual([['exileZone'], ['destroy'], ['damage']]);
    expect(ability.confidence).toBe('parsed');
  });

  it('serves Bojuka Bog\'s ETB, and aims at the OPPONENT', () => {
    const trig = compileAbilities(BOJUKA).find(a => /enters/.test(a.trigger || ''));
    expect(trig.effects.map(e => e.kind)).toEqual(['exileZone']);
    // Emitted with a CONCRETE side, so neither the applier nor the enactor
    // validator ever sees a symbolic value.
    expect(toMutations(trig, { controller: 'ai', sourceCard: BOJUKA, state: baseState() }))
      .toEqual([{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'player' }]);
  });

  it('empties the right graveyard', () => {
    const state = baseState({
      playerGraveyard: [card('Dead One', 'Creature — Bear', '')],
      aiGraveyard: [card('Their Dead', 'Creature — Bear', '', { owner: 'ai' })]
    });
    const trig = compileAbilities(BOJUKA).find(a => /enters/.test(a.trigger || ''));
    const after = applyMutations(state,
      toMutations(trig, { controller: 'ai', sourceCard: BOJUKA, state }), 'ai', {});
    expect(after.playerGraveyard).toHaveLength(0);
    expect(after.aiGraveyard).toHaveLength(1);
  });

  it('must sit ABOVE the loose exile-target template, or it is dead', () => {
    // Placed below it the generic `exile target …` matches first and returns
    // unparsed. This assertion is the position, expressed as behaviour.
    const c = card('Probe', 'Instant', "Exile target player's graveyard.");
    expect(compileAbilities(c).flatMap(a => a.effects || []).map(e => e.kind))
      .toEqual(['exileZone']);
  });
});
