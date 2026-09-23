// EDHREC cluster 131 — "the Ring tempts you" (CR 701.54): the Ring emblem and
// its level, the Ring-bearer (chosen by the human, by policy for an engine
// seat), the four Ring abilities (legendary and the power block restriction;
// the attack loot; the blocker sacrificed at end of combat; the drain), the
// "Whenever the Ring tempts you" and "choose a Ring-bearer" triggers, and the
// correctness fixes the tempt atom exposed (Boromir's self-sacrifice, Samwise's
// scope, Frodo and the Saurons' subject gates, Ringsight's refused search).
// Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ring-131.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, stackedEffectRequired } from '../abilities';
import { matchTriggeredAbilities, triggerScopeOf } from '../abilityTriggers';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { blockPairError } from '../../services/combat';
import { ringLevel, ringTempted, ringBearerOf, isRingBearer } from '../theRing';
import { answerResolutionChoice } from '../resolutionChoices';
import { loadScenario, toScenario } from '../../services/scenario';
import { revertControlWhere } from '../ownership';

const ctx = { tokensData: [] };
let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const tempt = (state, seat) => applyMutations(state, [{ type: 'RING_TEMPTS', controller: seat, sourceName: 'Test' }], seat, ctx);
const ring = (seat, tempted) => ({ id: `emblem_${seat}_${tempted}`, controller: seat, kind: 'theRing', name: 'The Ring', tempted });
const effectKinds = c => compiledSpellEffects(c).flatMap(a => a.effects.map(e => e.kind));

describe('the texts', () => {
  it('the tempt atom in spells, entries and upkeeps', () => {
    expect(effectKinds(card('Birthday Escape'))).toEqual(['draw', 'ringTempts']);
    expect(effectKinds(card('Claim the Precious'))).toEqual(['destroy', 'ringTempts']);
    const inscription = compileAbilities(card('Fiery Inscription')).find(a => a.kind === 'triggered' && /enters/i.test(a.trigger));
    expect(inscription.effects.map(e => e.kind)).toEqual(['ringTempts']);
    expect(stackedEffectRequired(inscription)).toBe(true);
    const upkeep = compileAbilities(card('Call of the Ring')).find(a => /upkeep/i.test(a.trigger || ''));
    expect(upkeep.effects.map(e => e.kind)).toEqual(['ringTempts']);
  });
  it('the Ring triggers are the listener\'s own seat', () => {
    expect(triggerScopeOf('Whenever the Ring tempts you', card('Nazgûl'))).toBe('ownSide');
    const gandalf = compileAbilities(card('Gandalf, Friend of the Shire')).find(a => a.kind === 'triggered');
    expect(gandalf.interveningIf).toEqual({ kind: 'ringBearerOther' });
    expect(gandalf.effects.map(e => e.kind)).toEqual(['draw']);
  });
  it("Boromir's 'Sacrifice Boromir' is itself; Ringsight's colour-restricted search is refused", () => {
    const sac = compileAbilities(card('Boromir, Warden of the Tower')).find(a => a.kind === 'activated');
    expect(sac.costs).toEqual([{ kind: 'sacrifice', self: true, count: 1, filter: null }]);
    expect(sac.effects.map(e => e.kind)).toEqual(['massGrant', 'ringTempts']);
    expect(compiledSpellEffects(card('Ringsight'))).toEqual([]);
  });
  it('the subject gates: Samwise, Frodo Baggins, the two Saurons', () => {
    const bears = card('Grizzly Bears'), legend = { ...card('Serra Angel'), typeLine: 'Legendary Creature — Angel' };
    const s = fourSeatState({ playerBattlefield: [bears, legend] });
    const sam = card('Samwise the Stouthearted');
    expect(matchTriggeredAbilities(sam, 'etb', { controller: 'player', subjectController: 'player', subject: bears, state: s })).toEqual([]);
    expect(matchTriggeredAbilities(sam, 'etb', { controller: 'player', subjectController: 'player', subject: sam, state: s })).toHaveLength(1);
    const frodo = card('Frodo Baggins');
    expect(matchTriggeredAbilities(frodo, 'etb', { controller: 'player', subjectController: 'player', subject: bears, state: s })).toEqual([]);
    expect(matchTriggeredAbilities(frodo, 'etb', { controller: 'player', subjectController: 'player', subject: legend, state: s })).toHaveLength(1);
    const sauron = card('Sauron, the Dark Lord');
    expect(matchTriggeredAbilities(sauron, 'combatDamageToPlayer', { controller: 'player', subjectController: 'player', subject: bears, state: s })).toEqual([]);
    const lord = card('Sauron, Lord of the Rings'), theirs = card('Grizzly Bears', 'ai');
    expect(matchTriggeredAbilities(lord, 'dies', { controller: 'player', subjectController: 'ai', subject: theirs, state: s })).toEqual([]);
    expect(matchTriggeredAbilities(lord, 'dies', { controller: 'player', subjectController: 'ai', subject: { ...theirs, isCommander: true }, state: s })).toHaveLength(1);
  });
});

describe('the Ring tempts a seat', () => {
  it('an engine seat takes the best creature; the level counts up to four', () => {
    const giant = card('Hill Giant', 'ai'), elves = card('Llanowar Elves', 'ai');
    let s = fourSeatState({ aiBattlefield: [elves, giant] });
    s = tempt(s, 'ai');
    expect(ringTempted(s, 'ai')).toBe(1);
    expect(ringBearerOf(s, 'ai').name).toBe('Hill Giant');
    for (let i = 0; i < 4; i++) s = tempt(s, 'ai');
    expect(ringTempted(s, 'ai')).toBe(5);
    expect(ringLevel(s, 'ai')).toBe(4);
    expect(s.emblems.filter(e => e.kind === 'theRing')).toHaveLength(1);
  });
  it('with no creature the Ring still tempts, and a tempt trigger still hears it', () => {
    const nazgul = { ...card('Nazgûl', 'ai'), typeLine: 'Enchantment' }; // a listener that is not a creature
    const s = tempt(fourSeatState({ aiBattlefield: [nazgul] }), 'ai');
    expect(ringTempted(s, 'ai')).toBe(1);
    expect(ringBearerOf(s, 'ai')).toBeNull();
    expect(s.stack.some(i => /Nazgûl/.test(i.card?.name || ''))).toBe(true);
  });
  it('a human with two creatures is asked; the answer makes the bearer', () => {
    const bears = card('Grizzly Bears'), giant = card('Hill Giant');
    const s = tempt(human(fourSeatState({ playerBattlefield: [bears, giant] }), 'player'), 'player');
    expect(s.pendingResolutionChoice).toMatchObject({ resumeKey: 'ringBearer', kind: 'cards', min: 1, max: 1 });
    expect(ringTempted(s, 'player')).toBe(0);
    const answered = answerResolutionChoice(s, [bears.instanceId], ctx);
    expect(ringTempted(answered, 'player')).toBe(1);
    expect(ringBearerOf(answered, 'player').name).toBe('Grizzly Bears');
    expect(answered.pendingResolutionChoice).toBeFalsy();
  });
  it('a second tempt moves the stamp; another player gaining control ends it', () => {
    const giant = card('Hill Giant', 'ai'), elves = card('Llanowar Elves', 'ai');
    let s = tempt(fourSeatState({ aiBattlefield: [giant, elves] }), 'ai');
    s = applyMutations(s, [{ type: 'RING_TEMPTS', controller: 'ai', bearerId: elves.instanceId }], 'ai', ctx);
    expect(s.aiBattlefield.filter(c => c.ringBearer).map(c => c.name)).toEqual(['Llanowar Elves']);
    const stolen = applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: elves.instanceId, controller: 'player' }], 'player', ctx);
    const moved = stolen.playerBattlefield.find(c => c.instanceId === elves.instanceId);
    expect(moved).toBeTruthy();
    expect(moved.ringBearer).toBeUndefined();
    expect(ringBearerOf(stolen, 'ai')).toBeNull();
  });
});

describe('the four Ring abilities', () => {
  it('level 1: legendary, and unblockable by greater power as blocks are declared', () => {
    const bears = { ...card('Grizzly Bears', 'ai'), ringBearer: { controller: 'ai' } };
    const s = fourSeatState({ aiBattlefield: [bears], emblems: [ring('ai', 1)] });
    const statics = computeStatics(s);
    expect(effectiveTypeLine(bears, statics)).toBe('Legendary Creature — Bear');
    expect(blockPairError(bears, card('Hill Giant'), statics)).toMatch(/Ring-bearer/);
    expect(blockPairError(bears, card('Grizzly Bears'), statics)).toBeNull();
    expect(blockPairError(bears, card('Hill Giant'), statics, { atDamage: true })).toBeNull();
    expect(isRingBearer(bears, 'ai')).toBe(true);
  });
  it('level 2: the bearer attacking loots; level 1 does not', () => {
    const bears = { ...card('Grizzly Bears', 'ai'), ringBearer: { controller: 'ai' }, attacking: true };
    const lib = Array.from({ length: 4 }, () => card('Island', 'ai'));
    const at = t => emitEvent(fourSeatState({ aiBattlefield: [bears], aiLibrary: lib, emblems: [ring('ai', t)] }),
      { type: 'attack', controller: 'ai', subject: bears }, ctx).state;
    expect(at(1).stack.some(i => /Ring-bearer attacks/.test(i.card.name))).toBe(false);
    const s = at(2);
    const item = s.stack.find(i => /Ring-bearer attacks/.test(i.card.name));
    expect(item).toBeTruthy();
    const after = resolveScriptedItem(s, item, ctx).state;
    expect(after.aiLibrary).toHaveLength(3);
    expect(after.aiGraveyard).toHaveLength(1);
  });
  it('level 3: a blocker of the bearer is sacrificed at end of combat, by its controller', () => {
    const giant = card('Hill Giant');
    const bears = { ...card('Grizzly Bears', 'ai'), ringBearer: { controller: 'ai' }, attacking: true, blockedBy: [giant.instanceId] };
    let s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [bears], playerBattlefield: [{ ...giant, blocking: bears.instanceId }], emblems: [ring('ai', 3)] });
    s = emitEvent(s, { type: 'becomesBlocked', controller: 'ai', subject: bears }, ctx).state;
    const item = s.stack.find(i => i.card.ringBlockSacrifice);
    expect(item?.card.ringBlockSacrifice.cardId).toBe(giant.instanceId);
    s = resolveScriptedItem(s, item, ctx).state;
    expect(s.delayedDepartures.some(r => r.at === 'endCombat' && r.cardId === giant.instanceId)).toBe(true);
    // Not at the end step.
    const endStep = emitEvent({ ...s, currentPhase: 'end' }, { type: 'endStep', controller: 'ai' }, ctx).state;
    expect(endStep.stack.some(i => i.card.delayedDeparture?.at === 'endCombat')).toBe(false);
    s = emitEvent({ ...s, currentPhase: 'endCombat' }, { type: 'endCombat', controller: 'ai' }, ctx).state;
    const sac = s.stack.find(i => i.card.delayedDeparture?.at === 'endCombat');
    expect(sac).toBeTruthy();
    s = resolveScriptedItem(s, sac, ctx).state;
    expect(s.playerBattlefield.some(c => c.instanceId === giant.instanceId)).toBe(false);
    expect(s.playerGraveyard.some(c => c.instanceId === giant.instanceId)).toBe(true);
  });
  it('level 4: the bearer connecting drains each opponent 3', () => {
    const bears = { ...card('Grizzly Bears', 'ai'), ringBearer: { controller: 'ai' }, attacking: true };
    let s = emitEvent(fourSeatState({ aiBattlefield: [bears], emblems: [ring('ai', 4)] }),
      { type: 'combatDamageToPlayer', controller: 'ai', subject: bears, payload: { damage: 2, defender: 'player' } }, ctx).state;
    const item = s.stack.find(i => /deals combat damage/.test(i.card.name));
    expect(item).toBeTruthy();
    s = resolveScriptedItem(s, item, ctx).state;
    expect([s.playerLife, s.ai2Life, s.ai3Life]).toEqual([37, 37, 37]);
    expect(s.aiLife).toBe(40);
  });
});

describe('the Ring triggers', () => {
  it("Nazgûl's own tempt grows every Wraith; another seat's tempt does not trigger it", () => {
    const nazgul = card('Nazgûl'), other = card('Nazgûl');
    let s = human(fourSeatState({ playerBattlefield: [nazgul] }), 'player');
    s = tempt(s, 'player');
    expect(s.pendingResolutionChoice).toBeFalsy(); // one creature: no question
    const item = s.stack.find(i => /Nazgûl/.test(i.card?.name || '') && i.card.isTrigger);
    expect(item).toBeTruthy();
    s = resolveScriptedItem(s, item, ctx).state;
    expect(s.playerBattlefield.find(c => c.instanceId === nazgul.instanceId).counters['+1/+1']).toBe(1);
    const theirs = tempt(fourSeatState({ playerBattlefield: [other], aiBattlefield: [card('Hill Giant', 'ai')] }), 'ai');
    expect(theirs.stack.some(i => /Nazgûl/.test(i.card?.name || ''))).toBe(false);
  });
  it('Gandalf draws only when another creature becomes the Ring-bearer', () => {
    const gandalf = card('Gandalf, Friend of the Shire', 'ai'), giant = card('Hill Giant', 'ai');
    const lib = Array.from({ length: 4 }, () => card('Island', 'ai'));
    const s = tempt(fourSeatState({ aiBattlefield: [gandalf, giant], aiLibrary: lib }), 'ai');
    expect(ringBearerOf(s, 'ai').name).toBe('Hill Giant');
    const item = s.stack.find(i => /Gandalf/.test(i.card?.name || ''));
    expect(item).toBeTruthy();
    const after = resolveScriptedItem(s, item, ctx).state;
    expect(after.aiHand.length).toBe(1);
    const alone = tempt(fourSeatState({ aiBattlefield: [gandalf], aiLibrary: lib }), 'ai');
    expect(alone.stack.some(i => /Gandalf/.test(i.card?.name || ''))).toBe(false);
  });
  it("Call of the Ring: choosing a bearer offers 2 life for a card — paid by an engine seat with a cushion, asked of the human", () => {
    const chosen = compileAbilities(card('Call of the Ring')).find(a => /Ring-bearer/.test(a.trigger || ''));
    expect(chosen.effects.map(e => e.kind)).toEqual(['payGate', 'ifYouDo']);
    expect(chosen.effects[0]).toMatchObject({ kind: 'payGate', life: 2 });
    const lib = Array.from({ length: 4 }, () => card('Island', 'ai'));
    const run = (life) => {
      const s = tempt(fourSeatState({ aiBattlefield: [card('Call of the Ring', 'ai'), card('Hill Giant', 'ai')], aiLibrary: lib, aiLife: life }), 'ai');
      const item = s.stack.find(i => /Call of the Ring/.test(i.card?.name || ''));
      expect(item).toBeTruthy();
      return resolveScriptedItem(s, item, ctx).state;
    };
    const rich = run(40);
    expect(rich.aiLife).toBe(38);
    expect(rich.aiHand.length).toBe(1);
    const poor = run(11);
    expect(poor.aiLife).toBe(11);
    expect(poor.aiHand.length).toBe(0);
    let h = human(fourSeatState({ playerBattlefield: [card('Call of the Ring'), card('Grizzly Bears')], playerLibrary: [card('Island')] }), 'player');
    h = tempt(h, 'player');
    const item = h.stack.find(i => /Call of the Ring/.test(i.card?.name || ''));
    const out = resolveScriptedItem(h, item, ctx);
    expect(out.requests?.[0]).toMatchObject({ type: 'payGate', life: 2, costLabel: 'pay 2 life' });
  });
  it('Galadriel, Faramir and Ringwraiths hear the tempt; the engine seat keeps its payoff creatures off the Ring', () => {
    const galadriel = compileAbilities(card('Galadriel of Lothlórien')).find(a => /Ring tempts/.test(a.trigger || ''));
    expect(galadriel.interveningIf).toEqual({ kind: 'ringBearerOther' });
    expect(galadriel.effects.map(e => e.kind)).toEqual(['scry']);
    const lib = Array.from({ length: 5 }, () => card('Island', 'ai'));
    const s = tempt(fourSeatState({ aiBattlefield: [card('Faramir, Field Commander', 'ai'), card('Galadriel of Lothlórien', 'ai'), card('Hill Giant', 'ai')],
      aiGraveyard: [card('Ringwraiths', 'ai')], aiLibrary: lib }), 'ai');
    expect(ringBearerOf(s, 'ai').name).toBe('Hill Giant');
    expect(s.stack.map(i => i.card.name).sort()).toEqual(['Faramir, Field Commander Ring Trigger', 'Galadriel of Lothlórien Ring Trigger', 'Ringwraiths Ring Trigger']);
    let after = s;
    for (const name of ['Ringwraiths Ring Trigger', 'Faramir, Field Commander Ring Trigger']) {
      after = resolveScriptedItem(after, after.stack.find(i => i.card.name === name), ctx).state;
    }
    expect(after.aiHand.map(c => c.name)).toEqual(['Ringwraiths']);
    expect(after.aiBattlefield.some(c => c.isToken && /Human Soldier/.test(c.typeLine || c.name))).toBe(true);
  });
  it("Nazgûl's deck rule is a deckbuilding property, not an ability", () => {
    const rule = compileAbilities(card('Nazgûl')).find(a => /A deck can have/.test(a.raw || ''));
    expect(rule).toMatchObject({ kind: 'property', property: 'deckRule' });
  });
});

describe('found in review', () => {
  it('a tempt with no creature to choose keeps a phased-out bearer', () => {
    const bears = { ...card('Grizzly Bears'), ringBearer: { controller: 'player' }, phasedOut: true };
    const s = tempt(fourSeatState({ playerPhasedOut: [bears], emblems: [ring('player', 1)] }), 'player');
    expect(ringTempted(s, 'player')).toBe(2);
    expect(s.playerPhasedOut[0].ringBearer).toEqual({ controller: 'player' });
  });
  it('a named round trip keeps the end-of-combat sacrifice', async () => {
    const giant = card('Hill Giant');
    const bears = { ...card('Grizzly Bears', 'ai'), ringBearer: { controller: 'ai' }, attacking: true, blockedBy: [giant.instanceId] };
    let s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [bears], playerBattlefield: [{ ...giant, blocking: bears.instanceId }], emblems: [ring('ai', 3)] });
    s = emitEvent(s, { type: 'becomesBlocked', controller: 'ai', subject: bears }, ctx).state;
    s = resolveScriptedItem(s, s.stack.find(i => i.card.ringBlockSacrifice), ctx).state;
    const loaded = (await loadScenario(JSON.parse(JSON.stringify(toScenario(s))))).state;
    const record = loaded.delayedDepartures.find(r => r.at === 'endCombat');
    expect(record).toMatchObject({ turn: s.delayedDepartures.find(r => r.at === 'endCombat').turn });
    const after = emitEvent({ ...loaded, currentPhase: 'endCombat' }, { type: 'endCombat', controller: 'ai' }, ctx).state;
    expect(after.stack.some(i => i.card.delayedDeparture?.at === 'endCombat')).toBe(true);
  });
  it('the stamp comes off when the creature goes home or leaves the battlefield', () => {
    const giant = { ...card('Hill Giant', 'ai'), ringBearer: { controller: 'player' }, controlUntilEndOfTurn: true };
    const home = revertControlWhere(fourSeatState({ playerBattlefield: [giant] }), c => c.controlUntilEndOfTurn);
    const back = (home.state || home).aiBattlefield.find(c => c.instanceId === giant.instanceId);
    expect(back).toBeTruthy();
    expect(back.ringBearer).toBeUndefined();
    const bears = { ...card('Grizzly Bears'), ringBearer: { controller: 'player' } };
    const dead = applyMutations(fourSeatState({ playerBattlefield: [bears] }), [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], 'player', ctx);
    expect(dead.playerGraveyard[0].ringBearer).toBeUndefined();
  });
  it("Frodo Baggins' own entry tempts", () => {
    const frodo = card('Frodo Baggins');
    const s = fourSeatState({ playerBattlefield: [frodo] });
    expect(matchTriggeredAbilities(frodo, 'etb', { controller: 'player', subjectController: 'player', subject: frodo, state: s }).length).toBe(1);
    expect(matchTriggeredAbilities(frodo, 'etb', { controller: 'player', subjectController: 'player', subject: card('Grizzly Bears'), state: s }).length).toBe(0);
  });
  it('a Ringwraiths on the battlefield does not hear the tempt; one in the graveyard does', () => {
    const onField = tempt(fourSeatState({ aiBattlefield: [card('Ringwraiths', 'ai'), card('Hill Giant', 'ai')] }), 'ai');
    expect(onField.stack.some(i => /Ringwraiths/.test(i.card?.name || ''))).toBe(false);
    const inYard = tempt(fourSeatState({ aiGraveyard: [card('Ringwraiths', 'ai')], aiBattlefield: [card('Hill Giant', 'ai')] }), 'ai');
    expect(inYard.stack.some(i => /Ringwraiths/.test(i.card?.name || ''))).toBe(true);
  });
});
