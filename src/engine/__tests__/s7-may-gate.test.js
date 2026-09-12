// 0.7.3 S7 — the may-gate: "you may <effect>" is a DECISION, not an
// auto-take. The parser tagged these atoms `optional` since 0.3.3 U4 and no
// emitter ever read the flag, so every may that compiled took itself — 22
// abilities measured, two of them rules violations nobody could refuse:
// Frilled Mystic auto-countered (including its controller's own wanted
// spell), and Vrondiss auto-damaged his own creature on every roll.
//
// The build mirrors the payGate rung end to end: the funnel refuses optional
// atoms inline (the same reasoning as chooseOne — this rung cannot ask), the
// trigger stacks, the resolution rung hands the player a request and answers
// for the AI by judging the ACTUAL emitted board change.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleMayGateShape, solePayGateShape, decisionServedTrigger } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `s7_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, power: over.power ?? 2, toughness: over.toughness ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

const MYSTIC = card('Frilled Mystic', 'Creature — Elf Lizard Wizard',
  'Flash\nWhen this creature enters, you may counter target spell.');
const AESI = () => card('Aesi, Tyrant of Gyre Strait', 'Legendary Creature — Serpent',
  'Landfall — Whenever a land you control enters, you may draw a card.\nYou may play an additional land on each of your turns.');
const ANCIENT = () => card('Forgotten Ancient', 'Creature — Elemental',
  'Whenever a player casts a spell, you may put a +1/+1 counter on this creature.\nAt the beginning of your upkeep, you may move any number of +1/+1 counters from this creature onto other creatures.');

describe('S7 — the shape', () => {
  it('a bare "you may draw a card" trigger is the may shape', () => {
    const landfall = compileAbilities(AESI()).find(a => /draw a card/i.test(a.raw || ''));
    expect(landfall).toBeTruthy();
    const shape = soleMayGateShape(landfall);
    expect(shape).toBeTruthy();
    expect(shape.may.every(e => e.optional)).toBe(true);
  });

  it('a payGate ("you may pay {2}. If you do…") is NOT double-claimed', () => {
    const mirrorworks = card('Mirrorworks', 'Artifact',
      'Whenever another nontoken artifact you control enters, you may pay {2}. If you do, create a token that\'s a copy of that artifact.');
    const gate = compileAbilities(mirrorworks).find(a => solePayGateShape(a));
    expect(gate).toBeTruthy();
    expect(soleMayGateShape(gate)).toBeNull();
  });

  it('a TARGETED optional stays with the E7 Esc-decline seam', () => {
    const sage = card('Reclamation Sage', 'Creature — Elf Shaman',
      'When this creature enters, you may destroy target artifact or enchantment.');
    const etb = compileAbilities(sage).find(a => a.kind === 'triggered');
    expect(etb).toBeTruthy();
    expect(soleMayGateShape(etb)).toBeNull();
  });

  it('decisionServedTrigger claims the shape — the report cannot starve', () => {
    const landfall = compileAbilities(AESI()).find(a => /draw a card/i.test(a.raw || ''));
    expect(decisionServedTrigger(landfall)).toBe(true);
  });
});

describe('S7 — the funnel refuses inline, the trigger stacks', () => {
  it('Ogre Slumlord no longer auto-mints: the may goes to the stack', () => {
    // (Aesi would be the flagship, but a REGISTRY entry serves his landfall
    // and the registry predates the optional flag — noted in the record.)
    const slumlord = card('Ogre Slumlord', 'Creature — Ogre Rogue',
      'Whenever another nontoken creature dies, you may create a 1/1 black Rat creature token.\nRats you control have deathtouch.');
    const victim = card('Grizzly Bears', 'Creature — Bear', '');
    const state = baseState({ playerBattlefield: [slumlord] });
    expect(compiledTriggerMutations(slumlord, 'dies', { controller: 'player', state, subject: victim, subjectController: 'player' })).toHaveLength(0);
    const res = emitEvent(state, { type: 'dies', controller: 'player', subject: victim }, {});
    expect((res.state.playerBattlefield || []).filter(c => c.isToken)).toHaveLength(0);
    expect(res.state.stack.some(i => (i.card?.name || '').includes('Ogre Slumlord'))).toBe(true);
  });
});

describe('S7 — the rung: the player is asked', () => {
  const stackedTrigger = (original, eventType, subject = null) => ({
    instanceId: 's7_item',
    card: {
      name: `${original.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
      rulesText: original.rulesText, instanceId: `${original.instanceId}_t`,
      isTrigger: true, originalCard: original
    },
    controller: 'player', targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType, subjectName: subject?.name || original.name, subject }
  });

  it('a legacy optional-counter trigger opens the saved counter choice', () => {
    const ancient = ANCIENT();
    const item = stackedTrigger(ancient, 'cast', { name: 'Some Spell' });
    const state = baseState({ playerBattlefield: [ancient], stack: [item] });
    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.pendingResolutionChoice.resumeKey).toBe('counterChange');
    expect(rr.state.pendingResolutionChoice.sourceCardName).toBe('Forgotten Ancient');
    expect(rr.state.pendingResolutionChoice.choiceNote).toContain('+1/+1');
  });
});

describe('S7 — the rung: the AI judges the emitted board change', () => {
  const aiTrigger = (original, eventType, subject = null) => ({
    instanceId: 's7_ai_item',
    card: {
      name: `${original.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
      rulesText: original.rulesText, instanceId: `${original.instanceId}_t`,
      isTrigger: true, originalCard: original
    },
    controller: 'ai', targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType, subjectName: subject?.name || original.name, subject }
  });

  it('takes a beneficial may (draws the card)', () => {
    const aesi = AESI(); aesi.owner = 'ai';
    const item = aiTrigger(aesi, 'landfall', { name: 'Island' });
    const state = baseState({ aiBattlefield: [aesi], aiLibrary: [card('Top', 'Sorcery', '')], stack: [item] });
    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.aiHand).toHaveLength(1);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI takes it/);
  });

  it('declines Frilled Mystic when the spell below is its OWN', () => {
    const mystic = { ...MYSTIC, owner: 'ai' };
    const ownSpell = {
      instanceId: 's7_own_spell', controller: 'ai', countered: false,
      card: card('Divination', 'Sorcery', 'Draw two cards.', { owner: 'ai' })
    };
    const item = aiTrigger(mystic, 'etb', mystic);
    const state = baseState({ aiBattlefield: [mystic], stack: [ownSpell, item] });
    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI declines/);
    expect(rr.state.stack.find(i => i.instanceId === 's7_own_spell')?.countered).not.toBe(true);
  });

  it("counters the PLAYER's spell below — the card's whole point", () => {
    const mystic = { ...MYSTIC, owner: 'ai' };
    const yourSpell = {
      instanceId: 's7_your_spell', controller: 'player', countered: false,
      card: card('Overrun', 'Sorcery', 'Creatures you control get +3/+3 and gain trample until end of turn.')
    };
    const item = aiTrigger(mystic, 'etb', mystic);
    const state = baseState({ aiBattlefield: [mystic], stack: [yourSpell, item] });
    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI takes it/);
  });

  it('TAKES Vrondiss’s self-damage — the damaged creature pays for it (enrage)', () => {
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Barbarian',
      'Enrage — Whenever Vrondiss is dealt damage, you may create a 5/4 red and green Dragon Spirit creature token with "When this token deals damage, sacrifice it."\nWhenever you roll one or more dice, you may have Vrondiss deal 1 damage to itself.',
      { owner: 'ai', power: 5, toughness: 5, instanceId: 's7_vron' });
    const item = aiTrigger(vrondiss, 'diceRolled', null);
    const state = baseState({ aiBattlefield: [vrondiss], stack: [item] });
    const rr = resolveScriptedItem(state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.logHistory.join('\n')).toMatch(/AI takes it/);
  });
});
