// 0.6.3 H7 — damage goes where the card points it.
//
// toMutations' `case damage:` ended with
//
//   out.push({ type: 'CHANGE_LIFE',
//              target: /opponent|player/i.test(e.target) ? opponent : controller,
//              amount: -e.amount })
//
// so every phrase the compiler could not read became a hit on a FACE — and, in
// the absence of the words "opponent" or "player", on the ability CONTROLLER's
// own face. Measured across the seven preset decks plus the playtest decks:
//
//   Bituminous Blast  "deals 4 damage to target creature"   -> 4 to the CASTER
//   Spit Flame        "deals 4 damage to target creature"   -> 4 to the CASTER
//   Shivan Hellkite   "deals 1 damage to any target"        -> 1 to its controller
//   Outpost Siege     same shape                            -> same
//   Sanguinary Priest same shape                            -> same
//   Blasphemous Act   "deals 13 damage to each creature"    -> 13 to the CASTER
//
// Ten damage rows in the corpus have the word "target" in their phrase, and for
// every one of them toMutations was byte-identical with and without a targetId.
//
// The order matters and is the 0.6.3 H6 lesson written down: the EMITTER comes
// first, the target spec second. A spec that says "ask the player for a target"
// while the emitter cannot use one charges a cost, poses a question, and does
// nothing — which is exactly what H6 shipped one rung over.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, triggerTargetSpec, compiledSpellTargetSpec, hasTargetedEffect } from '../abilities';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h7_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, keywords: [], ...over
});

const muts = (c, targetId = null) =>
  compileAbilities(c).flatMap(a => toMutations(a, { controller: 'player', sourceCard: c, targetId, state: {} }));

describe('0.6.3 H7 — a damage spell hits the creature, not the caster', () => {
  const BITUMINOUS = card('Bituminous Blast', 'Instant',
    'Cascade\nBituminous Blast deals 4 damage to target creature.');
  const SPIT_FLAME = card('Spit Flame', 'Instant',
    'Spit Flame deals 4 damage to target creature.\n{R}, Sacrifice a Dragon: Return this card from your graveyard to your hand.');

  it('Bituminous Blast damages what it was aimed at', () => {
    expect(muts(BITUMINOUS, 'victim'))
      .toContainEqual(expect.objectContaining({ type: 'DAMAGE_CREATURE', cardId: 'victim', amount: 4 }));
  });

  it('…and never the caster', () => {
    muts(BITUMINOUS, 'victim').forEach(m =>
      expect(m.type).not.toBe('CHANGE_LIFE'));
  });

  it('with no target chosen it refuses rather than burning a face', () => {
    expect(muts(SPIT_FLAME, null)).toEqual([]);
  });

  it('but damage is NOT given a target spec — the fix is the emitter alone', () => {
    // 0.6.3 H7a. `damage` was added to TARGETING_KINDS and then taken back out.
    // Measured over the 710-card corpus, adding it delivered exactly ONE new
    // working effect and that effect was a bug (Rip Apart annihilating a
    // planeswalker), while 18 rows gained a spec the emitter could not serve —
    // demanding a target, charging a cost, doing nothing. That is the 0.6.3 H6
    // hole this milestone quoted a warning about and then dug again.
    //
    // What survives is the part that carries the value: damage goes where the
    // card points it instead of to the caster's face. Aiming it needs the E7b
    // decision rung widened, not a battlefield-only spec.
    expect(compiledSpellTargetSpec(card('Plain Bolt', 'Instant',
      'Plain Bolt deals 4 damage to target creature.'))).toBeNull();
    expect(compiledSpellTargetSpec(BITUMINOUS)).toBeNull();
    expect(compiledSpellTargetSpec(SPIT_FLAME)).toBeNull();
    expect(muts(BITUMINOUS, null)).toEqual([]);
  });
});

describe('0.6.3 H7 — "any target" is refused, not guessed', () => {
  const HELLKITE = card('Shivan Hellkite', 'Creature — Dragon',
    'Flying\n{1}{R}: This creature deals 1 damage to any target.', { power: 5, toughness: 5 });

  it('Shivan Hellkite stops burning its own controller', () => {
    expect(muts(HELLKITE, null)).toEqual([]);
  });

  it('but delivers once something is pointed at', () => {
    expect(muts(HELLKITE, 'victim'))
      .toContainEqual(expect.objectContaining({ type: 'DAMAGE_CREATURE', cardId: 'victim', amount: 1 }));
  });

  it('and is NOT offered a battlefield-only target spec', () => {
    // "any target" spans creature, player AND planeswalker. legalForFilter
    // finds no type word and returns () => true, which would offer every
    // permanent and no face — a spec that cannot express the card. True for
    // every damage atom since H7a, not just this one.
    const ability = compileAbilities(HELLKITE).find(a => a.kind === 'activated');
    expect(triggerTargetSpec(ability)).toBeNull();
  });
});

describe('0.6.3 H7 — the face is still a legal destination when the card says so', () => {
  const FACE = [
    ['Llanowar Wastes', 'Land', '{T}: Add {C}.\n{T}: Add {B} or {G}. This land deals 1 damage to you.', 'player', -1],
    ['Knight Paladin', 'Creature — Human Knight', 'When this creature enters, it deals 4 damage to each opponent.', 'ai', -4],
    ['Thunderbreak Regent', 'Creature — Dragon',
      'Flying\nWhenever a Dragon you control becomes the target of a spell or ability an opponent controls, this creature deals 3 damage to that player.', 'ai', -3]
  ];
  FACE.forEach(([name, typeLine, rulesText, side, amount]) => {
    it(`${name} still hits a face`, () => {
      expect(muts(card(name, typeLine, rulesText, { power: 2, toughness: 2 }), null))
        .toContainEqual(expect.objectContaining({ type: 'CHANGE_LIFE', target: side, amount }));
    });
  });

  it('Theater of Horrors keeps its opponent half', () => {
    // "target opponent or planeswalker" — hitting the face is a legal choice
    // of the card. The planeswalker half stays unreachable and is recorded.
    expect(muts(card('Theater of Horrors', 'Enchantment',
      '{3}{R}: This enchantment deals 1 damage to target opponent or planeswalker.'), null))
      .toContainEqual(expect.objectContaining({ type: 'CHANGE_LIFE', target: 'ai', amount: -1 }));
  });

  it('Vrondiss still damages ITSELF, and its dice trigger still counts as untargeted', () => {
    // 0.6.2 G3. Adding `damage` to TARGETING_KINDS made hasTargetedEffect read
    // this atom's "itself" phrase as a target, which routed the trigger to the
    // stack and stopped it firing at all — caught by the suite.
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Shaman',
      'Whenever you roll a 1 on a die, this creature deals 1 damage to itself.', { power: 5, toughness: 5 });
    expect(muts(vrondiss, null))
      .toContainEqual(expect.objectContaining({ type: 'DAMAGE_CREATURE', cardId: vrondiss.instanceId, amount: 1 }));
    compileAbilities(vrondiss).forEach(a => expect(hasTargetedEffect(a)).toBe(false));
  });
});

describe('0.6.3 H7 — a swallowed clause still refuses whole', () => {
  it('Demanding Dragon does not drain 5 while dropping its "unless"', () => {
    // "target opponent unless that player sacrifices a creature of their
    // choice" — the unless-clause is the half that gets dropped, so the
    // anchored face list must not match it (0.6.2 G8).
    expect(muts(card('Demanding Dragon', 'Creature — Dragon',
      'Flying\nWhenever this creature enters or attacks, it deals 5 damage to target opponent unless that player sacrifices a creature of their choice.',
      { power: 5, toughness: 5 }), null)).toEqual([]);
  });

  it('mass damage is not a face hit — Blasphemous Act', () => {
    // "deals 13 damage to each creature" was 13 to the CASTER.
    expect(muts(card('Blasphemous Act', 'Sorcery',
      'This spell costs {1} less to cast for each creature on the battlefield.\nBlasphemous Act deals 13 damage to each creature.'), null))
      .toEqual([]);
  });

  it('…and is not a SINGLE hit either, whatever id happens to ride the item', () => {
    // Only a phrase that says "target" may consume a target id. The AI stamps
    // action.targetCardId onto any ability's stack item, so without the
    // word-test a stray id would deal Blasphemous Act's thirteen to exactly
    // one creature — mass damage silently narrowed to a single kill.
    const MASS = [
      ['Blasphemous Act', 'Sorcery', 'Blasphemous Act deals 13 damage to each creature.'],
      ['Piru, the Volatile', 'Legendary Creature — Dragon Spirit',
        'Flying, lifelink\nAt the beginning of each upkeep, Piru deals 7 damage to each nonlegendary creature.']
    ];
    MASS.forEach(([n, t, r]) =>
      expect([n, muts(card(n, t, r, { power: 6, toughness: 6 }), 'someCreature')]).toEqual([n, []]));
    // 3D — the Pestilence shape is served WHOLE now: one hit per creature on
    // every field (none on this empty board — and never one at the stray id)
    // and one to EVERY face, the controller's included (CR 102.1–102.3).
    const spitter = card('Plague Spitter', 'Creature — Horror',
      'At the beginning of your upkeep, this creature deals 1 damage to each creature and each player.', { power: 6, toughness: 6 });
    const spat = muts(spitter, 'someCreature');
    expect(spat.some(m => m.type === 'DAMAGE_CREATURE')).toBe(false);
    expect(spat.map(m => [m.type, m.target, m.amount])).toEqual([['CHANGE_LIFE', 'player', -1], ['CHANGE_LIFE', 'ai', -1]]);
  });
});

describe('0.6.3 H7a — damage does not annihilate what it cannot damage', () => {
  // DAMAGE_CREATURE finds its victim by a bare instanceId scan with no type
  // check, and getStats returns toughness 0 for a card with no printed P/T, so
  // the lethal test `marked >= tough` was `N >= 0` — always true. ONE damage
  // destroyed a planeswalker or an artifact outright. Latent for as long as the
  // mutation existed; H7 made it reachable by letting a damage atom aim at
  // "target creature or planeswalker" (Rip Apart), which is the single new
  // effect adding damage to TARGETING_KINDS delivered in the whole corpus.
  it('a planeswalker and an artifact survive 1 damage; a 2/2 creature also survives', async () => {
    const { applyMutations } = await import('../mutations');
    const perm = (id, name, typeLine, over = {}) => ({
      instanceId: id, name, typeLine, rulesText: '', counters: 0, owner: 'ai', keywords: [], ...over
    });
    const state = {
      playerBattlefield: [], playerGraveyard: [], aiGraveyard: [], logHistory: [],
      playerLife: 40, aiLife: 40, stack: [],
      aiBattlefield: [
        perm('w1', 'Chandra, Torch of Defiance', 'Legendary Planeswalker — Chandra', { counters: { loyalty: 4 } }),
        perm('a1', 'Sol Ring', 'Artifact'),
        perm('c1', 'Grizzly Bears', 'Creature — Bear', { power: 2, toughness: 2 })
      ]
    };
    const out = applyMutations(state, [
      { type: 'DAMAGE_CREATURE', cardId: 'w1', amount: 1, sourceName: 'Rip Apart' },
      { type: 'DAMAGE_CREATURE', cardId: 'a1', amount: 1, sourceName: 'Rip Apart' },
      { type: 'DAMAGE_CREATURE', cardId: 'c1', amount: 1, sourceName: 'Rip Apart' }
    ], 'player', {});
    expect(out.aiGraveyard.map(c => c.name)).toEqual([]);
    expect(out.aiBattlefield.map(c => c.name))
      .toEqual(['Chandra, Torch of Defiance', 'Sol Ring', 'Grizzly Bears']);
  });

  it('…and lethal damage still kills a creature', async () => {
    const { applyMutations } = await import('../mutations');
    const bear = { instanceId: 'c1', name: 'Grizzly Bears', typeLine: 'Creature — Bear',
      rulesText: '', power: 2, toughness: 2, counters: 0, owner: 'ai', keywords: [] };
    const out = applyMutations({
      playerBattlefield: [], aiBattlefield: [bear], playerGraveyard: [], aiGraveyard: [],
      logHistory: [], playerLife: 40, aiLife: 40, stack: []
    }, [{ type: 'DAMAGE_CREATURE', cardId: 'c1', amount: 2, sourceName: 'Spit Flame' }], 'player', {});
    expect(out.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});
