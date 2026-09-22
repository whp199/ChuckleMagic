// EDHREC cluster 125 — the one-sided bite and the fight gaps.
//
// "Target creature you control deals damage equal to its power to target
// creature [or planeswalker] you don't control" (Rabid Bite, Stump Stomp, Bite
// Down), Ram Through's trample excess, Infectious Bite's trailing poison; the
// fight TRIGGER "it fights up to one target creature you don't control"
// (Kogla, Apex Altisaur's entry and enrage); the two-target fight on an ability
// (Domri, Anarch of Bolas's −2, Ulvenwald Tracker's "another target
// creature"); damage equal to a creature's power to players (Gleeful
// Arsonist, Giggling Skitterspike's attack/block/spell-target compound); and
// Ezuri's Predation. Every oracle string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bite-fight.json';
import { fourSeatState, twoSeatState, perm, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, fightSpellShape, sequencedSpellTargetSpecs, sequencedTargetSpecs, soleFight, soleFightPumpAbility, predationShape, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { aiFightSpellTargets } from '../fight';
import { aiSequencedTargets, killsAndSurvives } from '../sequencedTargets';
import { triggerMatches, triggerEventsOf } from '../abilityTriggers';
import { computeStatics } from '../statics';
import { playerCountersOf } from '../playerCounters';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner = 'ai', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const beast = (owner, p, t, over = {}) => perm(owner, `b${++seq}`, `Beast ${p}/${t}`, 'Creature — Beast', { power: String(p), toughness: String(t), enteredAt: seq, ...over });
const resolve = (s, item) => { const r = resolveScriptedItem(s, item); expect(r.handled).toBe(true); return r.state; };
const spellItem = (spell, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, card: spell, ...over });
const abilityItem = (source, ability, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, isAbility: true,
  card: { name: `${source.name} Ability`, isAbility: true, originalCard: source, ability, instanceId: `${source.instanceId}_ab` }, ...over });
const triggerItem = (source, ability, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, isTrigger: true,
  card: { name: `${source.name} Trigger`, isTrigger: true, originalCard: source, ability, instanceId: `${source.instanceId}_tr` },
  triggerContext: { eventType: 'etb', subjectController: controller, subject: source }, ...over });
const onField = (s, id) => Object.keys(s).filter(k => k.endsWith('Battlefield')).flatMap(k => s[k]).find(c => c.instanceId === id);

describe('the compiler', () => {
  it('reads the bite, its planeswalker target, Ram Through’s trample excess and Infectious Bite’s poison', () => {
    const shapeOf = name => fightSpellShape(compiledSpellEffects(card(name)));
    expect(shapeOf('Rabid Bite')).toMatchObject({ oneSided: true, targets: ['creature you control', "creature you don't control"] });
    expect(shapeOf('Bite Down')).toMatchObject({ oneSided: true, targets: ['creature you control', "creature or planeswalker you don't control"] });
    expect(shapeOf('Ram Through')).toMatchObject({ oneSided: true, trampleExcess: true });
    expect(shapeOf('Infectious Bite')).toMatchObject({ oneSided: true, after: [{ kind: 'poison', scope: 'each' }] });
    expect(sequencedSpellTargetSpecs(card('Stump Stomp // Burnwillow Clearing'))).toHaveLength(2);
  });
  it('reads the fight trigger, the two-target fight abilities, the power-sized damage and Ezuri’s Predation', () => {
    const kogla = compileAbilities(card('Kogla, the Titan Ape')).find(a => a.kind === 'triggered' && soleFight(a));
    expect(soleFight(kogla)).toMatchObject({ kind: 'fight', optional: true, target: "creature you don't control" });
    expect(compileAbilities(card('Apex Altisaur')).filter(a => soleFight(a))).toHaveLength(2);
    const domri = compileAbilities(card('Domri, Anarch of Bolas')).find(a => a.costs?.some(c => c.amount === -2));
    expect(soleFightPumpAbility(domri)).toMatchObject({ targets: ['creature you control', "creature you don't control"] });
    const tracker = compileAbilities(card('Ulvenwald Tracker')).find(a => a.kind === 'activated');
    expect(soleFightPumpAbility(tracker)).toMatchObject({ targets: ['creature you control', 'creature'] });
    expect(compileAbilities(card('Gleeful Arsonist')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'damage', amount: 'sourcePower', target: 'that player' }]);
    const spike = compileAbilities(card('Giggling Skitterspike')).find(a => a.kind === 'triggered');
    expect(spike).toMatchObject({ attackBlockOrSpellTargeted: true, effects: [{ kind: 'damage', amount: 'sourcePower', target: 'each opponent' }] });
    expect(triggerEventsOf(spike.trigger)).toEqual(['attack', 'block', 'becameTarget']);
    expect(predationShape(compiledSpellEffects(card("Ezuri's Predation")))).toMatchObject({ token: { power: 4, toughness: 4, subtype: 'Phyrexian Beast' } });
  });
});

describe('the bite resolves', () => {
  it('Rabid Bite: only the first creature deals damage', () => {
    const mine = beast('ai', 3, 3), theirs = beast('ai2', 2, 5, { power: '6' });
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [mine], ai2Battlefield: [theirs] });
    const done = resolve(s, spellItem(card('Rabid Bite', 'ai'), 'ai', { targetCardIds: [mine.instanceId, theirs.instanceId] }));
    expect(onField(done, theirs.instanceId).damageMarked).toBe(3);
    expect(onField(done, mine.instanceId).damageMarked || 0).toBe(0);
  });
  it('Bite Down at a planeswalker takes loyalty', () => {
    const mine = beast('ai', 4, 4), walker = card('Jace, the Mind Sculptor', 'ai2', { counters: { loyalty: 5 } });
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [mine], ai2Battlefield: [walker] });
    const done = resolve(s, spellItem(card('Bite Down', 'ai'), 'ai', { targetCardIds: [mine.instanceId, walker.instanceId] }));
    expect(onField(done, walker.instanceId).counters.loyalty).toBe(1);
  });
  it('Ram Through: with trample, lethal to the creature and the rest to its controller', () => {
    const wurm = beast('ai', 6, 6, { rulesText: 'Trample', keywords: ['Trample'] }), bear = beast('ai2', 2, 2);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [wurm], ai2Battlefield: [bear] });
    const done = resolve(s, spellItem(card('Ram Through', 'ai'), 'ai', { targetCardIds: [wurm.instanceId, bear.instanceId] }));
    expect(onField(done, bear.instanceId)).toBeUndefined();
    expect(done.ai2Life).toBe(36);
    const plain = beast('ai', 6, 6);
    const noTrample = resolve({ ...s, aiBattlefield: [plain] }, spellItem(card('Ram Through', 'ai'), 'ai', { targetCardIds: [plain.instanceId, bear.instanceId] }));
    expect(noTrample.ai2Life).toBe(40);
  });
  it('Infectious Bite: the bite and each opponent’s poison counter', () => {
    const mine = beast('ai', 3, 3), theirs = beast('ai2', 2, 2);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [mine], ai2Battlefield: [theirs] });
    const done = resolve(s, spellItem(card('Infectious Bite', 'ai'), 'ai', { targetCardIds: [mine.instanceId, theirs.instanceId] }));
    expect(onField(done, theirs.instanceId)).toBeUndefined();
    expect(['player', 'ai2', 'ai3'].map(x => playerCountersOf(done, x).poison || 0)).toEqual([1, 1, 1]);
  });
  it('the engine seat bites the most valuable creature or planeswalker it kills', () => {
    const mine = beast('ai', 4, 4), small = beast('ai2', 3, 3), walker = card('Jace, the Mind Sculptor', 'ai2', { counters: { loyalty: 3 } });
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [mine], ai2Battlefield: [small, walker] });
    expect(aiFightSpellTargets(s, 'ai', card('Bite Down', 'ai'))).toEqual([mine.instanceId, walker.instanceId]);
    const tough = beast('ai2', 3, 9);
    expect(aiFightSpellTargets({ ...s, ai2Battlefield: [tough] }, 'ai', card('Bite Down', 'ai'))).toBeNull();
  });
});

describe('the fight trigger', () => {
  it('Kogla’s entry: the engine seat fights a creature it kills and survives', () => {
    const kogla = card('Kogla, the Titan Ape', 'ai');
    const ability = compileAbilities(kogla).find(a => soleFight(a));
    const small = beast('ai2', 3, 3), huge = beast('ai3', 9, 9);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [kogla], ai2Battlefield: [small], ai3Battlefield: [huge] });
    const done = resolve(s, triggerItem(kogla, ability, 'ai'));
    expect(onField(done, small.instanceId)).toBeUndefined();
    expect(onField(done, huge.instanceId)).toBeTruthy();
    expect(onField(done, kogla.instanceId).damageMarked).toBe(3);
  });
  it('declined when nothing is worth fighting; the human is asked', () => {
    const kogla = card('Kogla, the Titan Ape', 'ai');
    const ability = compileAbilities(kogla).find(a => soleFight(a));
    const huge = beast('ai2', 9, 9);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [kogla], ai2Battlefield: [huge] });
    const done = resolve(s, triggerItem(kogla, ability, 'ai'));
    expect(done.logHistory.some(l => /no creature was chosen to fight/.test(l))).toBe(true);
    const mine = card('Kogla, the Titan Ape', 'player');
    const hs = human(fourSeatState({ activePlayer: 'player', playerBattlefield: [mine], ai2Battlefield: [huge] }), 'player');
    expect(resolveScriptedItem(hs, triggerItem(mine, ability, 'player')).handled).toBe(false);
  });
  it('Apex Altisaur’s enrage stops once its damage makes another fight fatal', () => {
    const apex = card('Apex Altisaur', 'ai', { damageMarked: 7 });
    const three = beast('ai2', 3, 3);
    const statics = computeStatics(fourSeatState({ aiBattlefield: [apex], ai2Battlefield: [three] }));
    expect(killsAndSurvives(fourSeatState(), statics, apex, three).survives).toBe(false);
    expect(killsAndSurvives(fourSeatState(), statics, { ...apex, damageMarked: 0 }, three).survives).toBe(true);
  });
});

describe('the two-target fight on an ability', () => {
  it('Domri’s −2: the policy picks a winning pair and the fight resolves', () => {
    const domri = card('Domri, Anarch of Bolas', 'ai', { counters: { loyalty: 3 } });
    const ability = compileAbilities(domri).find(a => a.costs?.some(c => c.amount === -2));
    const mine = beast('ai', 5, 5), theirs = beast('ai2', 3, 3), wall = beast('ai2', 1, 8);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [domri, mine], ai2Battlefield: [theirs, wall] });
    const ids = aiSequencedTargets(s, 'ai', ability, domri);
    expect(ids).toEqual([mine.instanceId, theirs.instanceId]);
    const done = resolve(s, abilityItem(domri, ability, 'ai', { targetCardIds: ids }));
    expect(onField(done, theirs.instanceId)).toBeUndefined();
    expect(onField(done, mine.instanceId).damageMarked).toBe(3);
  });
  it('Ulvenwald Tracker fights another creature, even its controller’s', () => {
    const tracker = card('Ulvenwald Tracker', 'ai');
    const ability = compileAbilities(tracker).find(a => a.kind === 'activated');
    expect(sequencedTargetSpecs(ability)).toHaveLength(2);
    const a = beast('ai', 4, 4), b = beast('ai', 1, 1);
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [tracker, a, b] });
    const done = resolve(s, abilityItem(tracker, ability, 'ai', { targetCardIds: [a.instanceId, b.instanceId] }));
    expect(onField(done, b.instanceId)).toBeUndefined();
    expect(onField(done, a.instanceId).damageMarked).toBe(1);
  });
});

describe('damage equal to power, to players', () => {
  it('Gleeful Arsonist: an opponent’s noncreature spell costs them its power', () => {
    const arsonist = card('Gleeful Arsonist', 'ai');
    const t = compileAbilities(arsonist).find(a => a.kind === 'triggered');
    const s = fourSeatState({ aiBattlefield: [arsonist] });
    const muts = toMutations(t, { controller: 'ai', sourceCard: arsonist, state: s, subjectController: 'ai3' });
    expect(muts).toMatchObject([{ type: 'CHANGE_LIFE', target: 'ai3', amount: -Number(arsonist.power), isDamage: true }]);
  });
  it('Giggling Skitterspike: its attack, its block, and any spell targeting it', () => {
    const spike = card('Giggling Skitterspike', 'ai');
    const t = compileAbilities(spike).find(a => a.kind === 'triggered');
    expect(triggerMatches(t, spike, 'attack', { controller: 'ai', subjectController: 'ai', subject: spike })).toBe(true);
    expect(triggerMatches(t, spike, 'block', { controller: 'ai', subjectController: 'ai', subject: spike })).toBe(true);
    expect(triggerMatches(t, spike, 'becameTarget', { controller: 'ai', subjectController: 'ai', subject: spike, isSpell: true, sourceSide: 'ai' })).toBe(true);
    expect(triggerMatches(t, spike, 'becameTarget', { controller: 'ai', subjectController: 'ai', subject: spike, isSpell: false, sourceSide: 'ai2' })).toBe(false);
    const s = fourSeatState({ aiBattlefield: [spike] });
    const muts = toMutations(t, { controller: 'ai', sourceCard: spike, state: s });
    expect(muts.filter(m => m.type === 'CHANGE_LIFE').map(m => m.target).sort()).toEqual(['ai2', 'ai3', 'player']);
  });
});

describe('Ezuri’s Predation', () => {
  it('one Beast per opposing creature, each fighting a different one', () => {
    const a = beast('ai2', 2, 2), b = beast('ai3', 5, 5), c = beast('ai3', 4, 6);
    const s = fourSeatState({ activePlayer: 'ai', ai2Battlefield: [a], ai3Battlefield: [b, c] });
    const done = resolve(s, spellItem(card("Ezuri's Predation", 'ai'), 'ai'));
    const beasts = done.aiBattlefield.filter(x => /Phyrexian Beast/.test(x.name));
    expect(onField(done, a.instanceId)).toBeUndefined();
    expect(onField(done, b.instanceId)).toBeTruthy();
    expect(onField(done, b.instanceId).damageMarked).toBe(4);
    expect(beasts).toHaveLength(1);
    expect(done.logHistory.some(l => /each fights a different creature/.test(l))).toBe(true);
  });
  it('the practice seat casts the bite when it has a kill', () => {
    const mine = beast('ai', 3, 3), theirs = beast('player', 2, 2);
    const forest = perm('ai', 'f1', 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)' });
    const bite = card('Rabid Bite', 'ai');
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [bite], aiBattlefield: [mine, { ...forest }, { ...forest, instanceId: 'ai_f2' }], playerBattlefield: [theirs] });
    const res = generateDummyActions(s);
    expect(res.actions.find(x => x.type === 'CAST_SPELL')).toMatchObject({ cardId: bite.instanceId, targetCardIds: [mine.instanceId, theirs.instanceId] });
  });
});

describe('the block event', () => {
  it('blocks being declared fires the blocker’s own trigger', async () => {
    const { finishBlockDeclarations } = await import('../combatDeclarations');
    const spike = card('Giggling Skitterspike', 'ai2', { blocking: 'ai_att' });
    const attacker = beast('ai', 3, 3, { instanceId: 'ai_att', attacking: true, attackingPlayer: 'ai2', blockedBy: [spike.instanceId] });
    const s = fourSeatState({ activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, aiBattlefield: [attacker], ai2Battlefield: [spike] });
    const next = finishBlockDeclarations(s);
    const fired = (next.stack || []).some(i => /Giggling Skitterspike/.test(i.card?.name || '')) ||
      ['player', 'ai', 'ai3'].some(seat => next[`${seat}Life`] < 40);
    expect(fired).toBe(true);
    const applied = applyMutations(next, [], 'ai');
    expect(applied).toBeTruthy();
  });
});
