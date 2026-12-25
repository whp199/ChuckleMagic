// 0.3.2 T3 — control change is real.
//
// T1 and T2 are invisible plumbing without this: the payoff of knowing who
// owns a card is being able to let someone else control it. Two printed
// shapes are supported and no more —
//
//   Mind Control     "Gain control of target creature"          (aura-anchored)
//   Act of Treason   "… until end of turn. Untap it. It gains haste …"
//
// Reversion rides on two markers that the ALREADY-EXISTING sweeps notice:
// `controlUntilEndOfTurn` (progressPhase's cleanup) and `controlSourceId`
// (state-based actions). Nothing here schedules anything.
//
// Oracle text below is real Scryfall wording.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { compileAbilities, toMutations, compiledSpellEffects, compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { progressPhase } from '../../services/gameEngine';
import { validateEnactorMutations } from '../../services/aiValidation';
import { hasKeyword } from '../../services/rules';

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [],
  currentPhase: 'end', activePlayer: 'player', turnNumber: 1,
  ...over
});

const aiCreature = (over = {}) => ({
  instanceId: 'ai_c1', owner: 'ai',
  name: 'Grave Titan', typeLine: 'Creature — Giant',
  power: 6, toughness: 6, counters: {},
  tapped: false, summoningSickness: false,
  ...over
});

describe('GAIN_CONTROL moves the permanent, not its ownership', () => {
  it('moves an AI creature onto the player battlefield', () => {
    const res = applyMutations(baseState({ aiBattlefield: [aiCreature()] }), [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player' }
    ], 'player', {});

    expect(res.playerBattlefield.map(c => c.instanceId)).toEqual(['ai_c1']);
    expect(res.aiBattlefield).toHaveLength(0);
    // Ownership is untouched — that is the entire point of T1.
    expect(res.playerBattlefield[0].owner).toBe('ai');
  });

  it('leaves the taken creature summoning sick without haste (CR 302.6)', () => {
    const res = applyMutations(baseState({ aiBattlefield: [aiCreature()] }), [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player' }
    ], 'player', {});
    expect(res.playerBattlefield[0].summoningSickness).toBe(true);
  });

  it('untap + haste make it able to attack immediately', () => {
    const res = applyMutations(baseState({ aiBattlefield: [aiCreature({ tapped: true })] }), [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', untap: true, haste: true }
    ], 'player', {});

    const taken = res.playerBattlefield[0];
    expect(taken.tapped).toBe(false);
    expect(taken.summoningSickness).toBe(false);
    expect(hasKeyword(taken, 'haste')).toBe(true);
  });

  it('clears combat flags — a stolen attacker is no longer attacking', () => {
    const res = applyMutations(baseState({
      aiBattlefield: [aiCreature({ attacking: true, blockedBy: ['x'] })]
    }), [{ type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player' }], 'player', {});

    expect(res.playerBattlefield[0].attacking).toBe(false);
    expect(res.playerBattlefield[0].blockedBy).toEqual([]);
  });

  it('is a no-op when the side already controls the card', () => {
    const res = applyMutations(baseState({ playerBattlefield: [aiCreature()] }), [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player' }
    ], 'player', {});
    expect(res.playerBattlefield).toHaveLength(1);
    expect(res.aiBattlefield).toHaveLength(0);
  });
});

describe('until-end-of-turn control (Act of Treason)', () => {
  const steal = (state) => applyMutations(state, [
    { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', untap: true, haste: true, duration: 'endOfTurn' }
  ], 'player', {});

  it('marks the permanent so the end-of-turn cleanup can find it', () => {
    const res = steal(baseState({ aiBattlefield: [aiCreature()] }));
    expect(res.playerBattlefield[0].controlUntilEndOfTurn).toBe(true);
  });

  it('is handed back when the turn rolls over', () => {
    const stolen = steal(baseState({ aiBattlefield: [aiCreature()] }));
    // progressPhase from 'end' wraps the turn and runs its cleanup pass.
    const next = progressPhase(stolen);

    expect(next.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_c1']);
    expect(next.playerBattlefield).toHaveLength(0);
    expect(next.aiBattlefield[0].controlUntilEndOfTurn).toBeUndefined();
    expect(next.logHistory.some(l => /returns to its owner at end of turn/.test(l))).toBe(true);
  });

  it('the granted haste does not survive the turn either', () => {
    const stolen = steal(baseState({ aiBattlefield: [aiCreature()] }));
    const next = progressPhase(stolen);
    expect(hasKeyword(next.aiBattlefield[0], 'haste')).toBe(false);
  });

  it('but PRINTED haste survives the cleanup', () => {
    const hasty = aiCreature({ rulesText: 'Haste', name: 'Goblin Guide' });
    const stolen = applyMutations(baseState({ aiBattlefield: [hasty] }), [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', haste: true, duration: 'endOfTurn' }
    ], 'player', {});
    const next = progressPhase(stolen);
    expect(hasKeyword(next.aiBattlefield[0], 'haste')).toBe(true);
  });

  it('a creature that dies while borrowed goes to its OWNER\'s graveyard', () => {
    // T2 and T3 meeting: the case the whole release exists for.
    const stolen = steal(baseState({ aiBattlefield: [aiCreature()] }));
    const dead = applyMutations(stolen, [
      { type: 'MOVE_CARD', cardId: 'ai_c1', to: 'graveyard' }
    ], 'player', {});

    expect(dead.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_c1']);
    expect(dead.playerGraveyard).toHaveLength(0);
  });
});

describe('source-anchored control (Mind Control)', () => {
  const aura = {
    instanceId: 'player_aura_1', owner: 'player',
    name: 'Mind Control', typeLine: 'Enchantment — Aura',
    rulesText: 'Enchant creature\nYou control enchanted creature.',
    attachedTo: 'ai_c1', attachedToName: 'Grave Titan'
  };

  it('keeps the creature while the aura is on the battlefield', () => {
    const stolen = applyMutations(baseState({
      aiBattlefield: [aiCreature()],
      playerBattlefield: [aura]
    }), [{ type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', sourceId: 'player_aura_1' }], 'player', {});

    expect(stolen.playerBattlefield.map(c => c.instanceId).sort()).toEqual(['ai_c1', 'player_aura_1']);
    const settled = runStateBasedActions(stolen);
    expect(settled.playerBattlefield.some(c => c.instanceId === 'ai_c1')).toBe(true);
  });

  it('hands the creature back when the aura leaves', () => {
    const stolen = applyMutations(baseState({
      aiBattlefield: [aiCreature()],
      playerBattlefield: [aura]
    }), [{ type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', sourceId: 'player_aura_1' }], 'player', {});

    // Destroy the aura. The SBA sweep notices the dangling controlSourceId.
    const auraGone = applyMutations(stolen, [
      { type: 'MOVE_CARD', cardId: 'player_aura_1', to: 'graveyard' }
    ], 'player', {});

    expect(auraGone.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_c1']);
    expect(auraGone.playerBattlefield).toHaveLength(0);
    expect(auraGone.playerGraveyard.map(c => c.instanceId)).toEqual(['player_aura_1']);
    expect(auraGone.aiBattlefield[0].controlSourceId).toBeUndefined();
  });

  it('does NOT hand it back at end of turn — that control is indefinite', () => {
    const stolen = applyMutations(baseState({
      aiBattlefield: [aiCreature()],
      playerBattlefield: [aura]
    }), [{ type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', sourceId: 'player_aura_1' }], 'player', {});

    const next = progressPhase(stolen);
    expect(next.playerBattlefield.some(c => c.instanceId === 'ai_c1')).toBe(true);
  });
});

describe('the compiler reads the two printed shapes and nothing looser', () => {
  const spell = (name, rulesText) => ({
    instanceId: 'player_s1', owner: 'player', name, typeLine: 'Sorcery', rulesText
  });

  it('compiles Act of Treason, all three sentences', () => {
    const card = spell('Act of Treason',
      'Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.');
    const [ability] = compileAbilities(card);
    expect(ability.effects.map(e => e.kind)).toEqual(['gainControl', 'untapIt', 'grantHasteIt']);
    expect(ability.effects[0].duration).toBe('endOfTurn');
  });

  it('folds "Untap it" and "It gains haste" into the one GAIN_CONTROL', () => {
    const card = spell('Act of Treason',
      'Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.');
    const muts = compiledSpellEffects(card)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: card, targetId: 'ai_c1' }));

    expect(muts).toHaveLength(1);
    expect(muts[0]).toMatchObject({
      type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player',
      duration: 'endOfTurn', untap: true, haste: true
    });
  });

  // EDHREC cluster 152 — only the printed "for as long as you control …"
  // anchors control to its source. A plain one-shot "gain control of target
  // creature" (Agent of Treachery, Captivating Vampire, Keiga's death trigger)
  // lasts after the source is gone (CR 611.2); anchoring it handed Keiga's
  // creature straight back, its source already in the graveyard.
  it('the permanent form lasts; only "for as long as you control" anchors to its source', () => {
    const card = { instanceId: 'player_a1', owner: 'player', name: 'Agent',
      typeLine: 'Creature — Human Rogue', rulesText: 'When this creature enters, gain control of target permanent.' };
    const [ability] = compileAbilities(card);
    const muts = toMutations(ability, { controller: 'player', sourceCard: card, targetId: 'ai_c1' });
    expect(muts[0].duration).toBeUndefined();
    expect(muts[0].sourceId).toBeUndefined();

    const bound = { instanceId: 'player_a2', owner: 'player', name: 'Binder', typeLine: 'Creature — Human',
      rulesText: '{T}: Gain control of target creature for as long as you control this creature.' };
    const steal = compileAbilities(bound).find(a => a.kind === 'activated');
    expect(toMutations(steal, { controller: 'player', sourceCard: bound, targetId: 'ai_c1' })[0].sourceId).toBe('player_a2');
  });

  it('emits NOTHING without a target — silence is the safe answer', () => {
    const card = spell('Act of Treason',
      'Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.');
    const muts = compiledSpellEffects(card)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: card, targetId: null }));
    expect(muts).toEqual([]);
  });

  it('a stray "Untap it" with no control clause does nothing at all', () => {
    const card = spell('Nonsense', 'Untap it.');
    const [ability] = compileAbilities(card);
    const muts = toMutations(ability, { controller: 'player', sourceCard: card, targetId: 'ai_c1' });
    expect(muts).toEqual([]);
  });

  it('refuses wordings it cannot read faithfully', () => {
    for (const text of [
      'Gain control of all creatures until end of turn',
      'You control enchanted creature',
      'Exchange control of two target creatures',
      'Gain control of target creature for as long as you control Xantcha'
    ]) {
      const card = spell('Unreadable', text);
      const compiled = compileAbilities(card);
      const gains = compiled.flatMap(a => a.effects || []).filter(e => e.kind === 'gainControl');
      expect(gains).toHaveLength(0);
    }
  });

  it('offers a creature-only target picker for Act of Treason', () => {
    const card = spell('Act of Treason',
      'Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.');
    const spec = compiledSpellTargetSpec(card);
    expect(spec).not.toBeNull();
    expect(spec.legal({ typeLine: 'Creature — Giant' })).toBe(true);
    expect(spec.legal({ typeLine: 'Land' })).toBe(false);
  });
});

describe('the compiled SPELL rung resolves without the LLM', () => {
  it('Act of Treason resolves end to end off its own text', () => {
    const card = {
      instanceId: 'player_s1', owner: 'player', name: 'Act of Treason', typeLine: 'Sorcery',
      rulesText: 'Gain control of target creature until end of turn. Untap it. It gains haste until end of turn.'
    };
    const item = { instanceId: 'stk1', card, controller: 'player', targetCardId: 'ai_c1' };
    const state = baseState({ aiBattlefield: [aiCreature({ tapped: true })], stack: [item] });

    const res = resolveScriptedItem(state, item, {});

    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.map(c => c.instanceId)).toEqual(['ai_c1']);
    expect(res.state.playerBattlefield[0].tapped).toBe(false);
    expect(res.state.playerBattlefield[0].owner).toBe('ai');
    // The sorcery itself is in its owner's graveyard.
    expect(res.state.playerGraveyard.map(c => c.instanceId)).toEqual(['player_s1']);
    expect(res.state.stack).toHaveLength(0);
  });

  it('a fully-read sorcery with no target resolves too', () => {
    const card = { instanceId: 'player_s2', owner: 'player', name: 'Big Heal', typeLine: 'Sorcery', rulesText: 'You gain 5 life.' };
    const item = { instanceId: 'stk2', card, controller: 'player' };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});

    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(45);
  });

  it('a spell with ONE unreadable clause falls through entirely', () => {
    // All-or-nothing: resolving half a spell is worse than delegating it.
    const card = {
      instanceId: 'player_s3', owner: 'player', name: 'Half Read', typeLine: 'Sorcery',
      rulesText: 'You gain 5 life. Untangle the metaphysical weave in a way no template covers.'
    };
    expect(compiledSpellEffects(card)).toEqual([]);
    const item = { instanceId: 'stk3', card, controller: 'player' };
    expect(resolveScriptedItem(baseState({ stack: [item] }), item, {}).handled).toBe(false);
  });

  it('permanents are not resolved through the spell rung', () => {
    // A creature's text describes what it does on the battlefield; it must
    // still enter play rather than firing its clauses once and dying.
    const card = { instanceId: 'player_p1', owner: 'player', name: 'Some Creature',
      typeLine: 'Creature — Elf', rulesText: 'You gain 5 life.', power: 1, toughness: 1 };
    expect(compiledSpellEffects(card)).toEqual([]);
  });
});

// Opening the spell rung exposed a latent trap in the `wipe` template, which
// accepted any trailing text and passed it through as a DESTROY_ALL "type".
// The filter then matched nothing — while the rung still reported the spell as
// resolved. Ruinous Ultimatum was a confident no-op. Audited against the two
// real playtest decks: it was the ONLY card in either that the new rung would
// have resolved wrongly.
describe('the wipe template refuses filters DESTROY_ALL cannot express', () => {
  const sorcery = (name, rulesText) => ({
    instanceId: 'player_w1', owner: 'player', name, typeLine: 'Sorcery', rulesText
  });
  const wipeOf = (card) =>
    compileAbilities(card)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: card }))
      .find(m => m.type === 'DESTROY_ALL');

  it('reads a bare type', () => {
    expect(wipeOf(sorcery('Wrath of God', 'Destroy all creatures.')).filter)
      .toMatchObject({ types: ['creature'], side: 'both' });
  });

  it('reads a controller qualifier', () => {
    expect(wipeOf(sorcery('One-Sided', 'Destroy all creatures your opponents control.')).filter)
      .toMatchObject({ types: ['creature'], side: 'ai' });
    expect(wipeOf(sorcery('Self Wipe', 'Destroy all artifacts you control.')).filter)
      .toMatchObject({ types: ['artifact'], side: 'player' });
  });

  it('Ruinous Ultimatum EXPRESSES its filter now (0.6.0 E4: notTypes exists)', () => {
    // The 0.3.2 pin asserted refusal, which was right only while DESTROY_ALL
    // had no exclusion vocabulary. E4 added notTypes, so the governing
    // principle's poster card finally compiles — with the RIGHT filter.
    const card = sorcery('Ruinous Ultimatum', 'Destroy all nonland permanents your opponents control.');
    expect(wipeOf(card).filter).toMatchObject({
      types: ['permanent'], notTypes: ['land'], side: 'ai'
    });
  });

  it('refuses adjectives and subtypes it cannot filter on', () => {
    for (const text of [
      // ('Destroy all non-Human creatures.' is a creature subtype exclusion since deck D — see deckd-liliana-urborg.)
      // ('Destroy all tapped creatures.' and 'Destroy all Dragon creatures.' are read
      // since EDHREC cluster 130 — see edhrec-modal-130, Split Up and Crux of Fate.)
      'Destroy all creatures with flying.',
      // ('Destroy all Zombies.' is a creature subtype: Zombie Apocalypse's Humans.)
      'Destroy all attacking creatures.'
    ]) {
      expect(wipeOf(sorcery('Unreadable', text))).toBeUndefined();
    }
  });
});

// A shipped bug, found because T3's control reversion was itself being
// reverted. progressPhase's combat-reset and untap branches read `state` —
// the untouched input — and assigned over `updatedState`, discarding whatever
// the end-of-turn cleanup block had just done to the same array. The visible
// symptom had nothing to do with control: until-end-of-turn buffs granted to
// a player's own creatures during their OPPONENT's turn never wore off.
describe('progressPhase cleanup is not clobbered by the untap branch', () => {
  it('clears tempPower on the incoming active player\'s creatures', () => {
    const buffed = {
      instanceId: 'ai_c9', owner: 'ai', name: 'Pumped', typeLine: 'Creature — Bear',
      power: 2, toughness: 2, tempPower: 3, tempToughness: 3, counters: {}
    };
    // Player's turn ends; the AI becomes active, so aiBattlefield is the array
    // the untap branch rewrites.
    const next = progressPhase(baseState({ aiBattlefield: [buffed], currentPhase: 'end', activePlayer: 'player' }));

    expect(next.activePlayer).toBe('ai');
    expect(next.aiBattlefield[0].tempPower).toBeUndefined();
    expect(next.aiBattlefield[0].tempToughness).toBeUndefined();
  });

  it('clears granted hexproof/indestructible on that same field', () => {
    const warded = {
      instanceId: 'ai_c8', owner: 'ai', name: 'Warded', typeLine: 'Creature — Bear',
      power: 2, toughness: 2, hexproof: true, indestructible: true, counters: {}
    };
    const next = progressPhase(baseState({ aiBattlefield: [warded], currentPhase: 'end', activePlayer: 'player' }));

    expect(next.aiBattlefield[0].hexproof).toBeUndefined();
    expect(next.aiBattlefield[0].indestructible).toBeUndefined();
  });

  it('still untaps the incoming active player\'s permanents', () => {
    const tapped = {
      instanceId: 'ai_c7', owner: 'ai', name: 'Tapped', typeLine: 'Creature — Bear',
      power: 2, toughness: 2, tapped: true, summoningSickness: true, counters: {}
    };
    const next = progressPhase(baseState({ aiBattlefield: [tapped], currentPhase: 'end', activePlayer: 'player' }));

    expect(next.aiBattlefield[0].tapped).toBe(false);
    expect(next.aiBattlefield[0].summoningSickness).toBe(false);
  });
});

describe('the enactor may request control changes, within bounds', () => {
  const state = baseState({ aiBattlefield: [aiCreature()] });

  it('accepts a well-formed GAIN_CONTROL', () => {
    const { accepted, rejected } = validateEnactorMutations(state, [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', untap: true }
    ]);
    expect(rejected).toHaveLength(0);
    expect(accepted[0]).toMatchObject({ type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', untap: true });
  });

  it('rejects a card that is not on any battlefield', () => {
    const { accepted, rejected } = validateEnactorMutations(state, [
      { type: 'GAIN_CONTROL', cardId: 'nope', controller: 'player' }
    ]);
    expect(accepted).toHaveLength(0);
    expect(rejected[0].reason).toMatch(/not on any battlefield/);
  });

  it('rejects a bogus controller', () => {
    const { rejected } = validateEnactorMutations(state, [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'everyone' }
    ]);
    expect(rejected[0].reason).toMatch(/valid controller/);
  });

  it('strips a hallucinated duration rather than stranding the permanent', () => {
    const { accepted } = validateEnactorMutations(state, [
      { type: 'GAIN_CONTROL', cardId: 'ai_c1', controller: 'player', duration: 'forever-ish' }
    ]);
    expect(accepted[0].duration).toBeUndefined();
  });
});
