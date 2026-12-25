// Each instruction of a trigger: done once, by whom and to what the card says.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { compileAbilities, toMutations, triggerTargetSpec } from '../abilities';
import { legalTargetsForSpec } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { resumeRequest } from '../requests';
import { chooseZoneTriggerTarget, announcedItemSpec, zoneTargetCandidates } from '../zoneTargets';
import { card, table, fire, resolveTop, settle, human, names, find } from './trigger-effects.fixture';

const moves = (permanent, to, zones = {}, prepare = s => s) => applyMutations(prepare(table(zones)), [{ type: 'MOVE_CARD', cardId: permanent.instanceId, to }], 'player', {});
const enters = (permanent, zones = {}, prepare) => moves(permanent, 'battlefield', { ...zones, playerHand: [permanent] }, prepare);
const dies = (permanent, zones = {}, prepare) => moves(permanent, 'graveyard', { ...zones, playerBattlefield: [permanent, ...(zones.playerBattlefield || [])] }, prepare);
const lands = n => Array.from({ length: n }, (_, i) => card('Forest', 'player', { n: i + 1 }));
const attacker = (name, over = {}) => card(name, 'player', { attacking: true, attackingPlayer: 'ai', ...over });
const attacks = (state, subject) => fire(state, { type: 'attack', controller: 'player', subject, defender: 'ai', payload: { defender: 'ai', attackers: [subject.instanceId] } });
const life = state => [state.playerLife - table().playerLife, state.aiLife - table().aiLife];

describe('one item on the stack is one ability (CR 603.3)', () => {
  it('Phlage deals 3 damage once, and is sacrificed because it did not escape', () => {
    const s = settle(enters(card("Phlage, Titan of Fire's Fury"), { playerLibrary: lands(2) }));
    expect(life(s)).toEqual([3, -3]);
    expect([names(s.playerBattlefield), names(s.playerGraveyard)]).toEqual([[], ["Phlage, Titan of Fire's Fury"]]);
  });
});

describe('"a number of … tokens … equal to …"', () => {
  it('one for each opponent, with the keyword it names (Silverwing Squadron)', () => {
    const squadron = attacker('Silverwing Squadron');
    const made = settle(attacks(table({ playerBattlefield: [squadron] }), squadron)).playerBattlefield.slice(1);
    expect(made).toHaveLength(3);
    expect(made.every(c => /Knight/.test(c.typeLine) && /with vigilance/.test(c.rulesText))).toBe(true);
  });
  it('a number nobody can count is not a single token (Militant Angel, Sorin, Grim Nemesis)', () => {
    for (const name of ['Militant Angel', 'Sorin, Grim Nemesis'])
      expect(compileAbilities(card(name)).some(a => a.effects?.some(e => e.kind === 'unparsed'))).toBe(true);
  });
});

describe('"another target" and "other than" the source', () => {
  it('Morcant\'s Loyalist returns another Elf, never itself', () => {
    const s = settle(dies(card("Morcant's Loyalist"), { playerGraveyard: [card('Elvish Warrior')] }));
    expect([names(s.playerHand), names(s.playerGraveyard)]).toEqual([['Elvish Warrior'], ["Morcant's Loyalist"]]);
    expect(names(settle(dies(card("Morcant's Loyalist"))).playerHand)).toEqual([]);
  });
  it('"any other target" is never the permanent that deals the damage (Invasion of Ulgrotha)', () => {
    const siege = card('Invasion of Ulgrotha');
    const s = fire(human(table({ playerBattlefield: [siege], aiBattlefield: [card('Goblin Piker', 'ai')] }), 'player'), { type: 'etb', controller: 'player', subject: siege, payload: {} });
    const offered = zoneTargetCandidates(s, announcedItemSpec(s.stack.at(-1)), 'player').map(c => c.name);
    expect(offered).toContain('Goblin Piker');
    expect(offered.some(name => /Ulgrotha/.test(name))).toBe(false);
  });
  it('"with lesser mana value" is lesser than that of the creature that entered (Clement, the Worrywort)', () => {
    const clement = card('Clement, the Worrywort');
    const s = enters(clement, { playerBattlefield: [card('Grizzly Bears'), card('Centaur Courser'), card('Colossal Dreadmaw')] }, s => human(s, 'player'));
    expect([clement.cmc, card('Centaur Courser').cmc]).toEqual([3, 3]);
    const { card: item } = s.stack.at(-1);
    expect(legalTargetsForSpec(s, triggerTargetSpec(item.ability, item.originalCard), item.originalCard, 'player').map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});

describe('who loses, who gets', () => {
  it('"that player" after the destroyed creature is its controller (Dalek Drone, Suspended Sentence)', () => {
    const s = settle(enters(card('Dalek Drone'), { aiBattlefield: [card('Goblin Piker', 'ai')] }));
    expect([names(s.aiBattlefield), life(s)]).toEqual([[], [0, -3]]);
    const sentence = card('Suspended Sentence'), piker = card('Goblin Piker', 'ai');
    const after = resolveTop(table({ aiBattlefield: [piker], stack: [{ instanceId: 'cast', controller: 'player', card: sentence, targetCardId: piker.instanceId }] })).state;
    expect([names(after.aiBattlefield), life(after)]).toEqual([[], [0, -3]]);
  });
  it('nobody gets the token when no target was chosen (Amphin Mutineer, CR 608.2c)', () => {
    expect(names(settle(enters(card('Amphin Mutineer'))).playerBattlefield)).toEqual(['Amphin Mutineer']);
    const s = settle(enters(card('Amphin Mutineer'), { aiBattlefield: [card('Goblin Piker', 'ai')] }));
    expect([names(s.aiExile), s.aiBattlefield.length, names(s.playerBattlefield)]).toEqual([['Goblin Piker'], 1, ['Amphin Mutineer']]);
  });
});

describe('"it" in an instruction', () => {
  it('is the equipped creature before the first target is named (Greatsword of Tyr)', () => {
    const courser = attacker('Centaur Courser'), sword = card('Greatsword of Tyr', 'player', { attachedTo: courser.instanceId });
    const s = settle(attacks(table({ playerBattlefield: [sword, courser], aiBattlefield: [card('Goblin Piker', 'ai')] }), courser));
    expect([find(s, courser.instanceId).counters['+1/+1'], find(s, 'ai_Goblin Piker').counters['+1/+1'], find(s, 'ai_Goblin Piker').tapped]).toEqual([1, undefined, true]);
  });
  it('is the creature with the new counter, which becomes a Mutant (Jenova)', () => {
    const s = settle(fire(table({ playerBattlefield: [card('Jenova, Ancient Calamity'), card('Goblin Piker')] }), { type: 'beginCombat', controller: 'player' }));
    const piker = find(s, 'player_Goblin Piker');
    expect(piker.counters['+1/+1']).toBeGreaterThan(0);
    expect(effectiveTypeLine(piker, computeStatics(s))).toMatch(/Goblin.*Mutant/);
    expect(effectiveTypeLine(find(s, 'player_Jenova, Ancient Calamity'), computeStatics(s))).toBe(card('Jenova, Ancient Calamity').typeLine);
  });
  it('also when a person aims it at an opponent\'s creature (Jenova)', () => {
    const jenova = card('Jenova, Ancient Calamity'), piker = card('Goblin Piker', 'ai');
    const s = table({ playerBattlefield: [jenova], aiBattlefield: [piker] });
    const ability = compileAbilities(jenova).find(a => a.kind === 'triggered' && /combat/.test(a.trigger));
    const after = applyMutations(s, toMutations(ability, { state: s, controller: 'player', sourceCard: jenova, targetId: piker.instanceId }), 'player', {});
    expect(effectiveTypeLine(after.aiBattlefield[0], computeStatics(after))).toMatch(/Goblin.*Mutant/);
  });
  it('is not among "each other creature you control" (Sigil of Valor)', () => {
    const courser = attacker('Centaur Courser'), sigil = card('Sigil of Valor', 'player', { attachedTo: courser.instanceId });
    const s = settle(attacks(table({ playerBattlefield: [sigil, courser, card('Grizzly Bears')] }), courser));
    expect(effectiveStats(s, find(s, courser.instanceId)).power).toBe(4);
  });
});

describe('a card exiled from a graveyard', () => {
  const upkeep = (theirs, prepare = s => s) => fire(prepare(table({ playerBattlefield: [card('Klothys, God of Destiny')], aiGraveyard: [card(theirs, 'ai')] })), { type: 'firstMain', controller: 'player', payload: {} });
  it('Klothys: mana for a land, two life and damage for any other card, and she stays', () => {
    const land = settle(upkeep('Forest')), other = settle(upkeep('Grizzly Bears'));
    expect([names(land.aiExile), land.playerManaPool.R + land.playerManaPool.G, life(land)]).toEqual([['Forest'], 1, [0, 0]]);
    expect([names(other.aiExile), life(other), names(other.playerBattlefield)]).toEqual([['Grizzly Bears'], [2, -2], ['Klothys, God of Destiny']]);
  });
  it('a person says which card', () => {
    const s = upkeep('Grizzly Bears', s => human(s, 'player'));
    expect(s.pendingZoneTarget?.controller).toBe('player');
    expect(names(resolveTop(chooseZoneTriggerTarget(s, 'ai_Grizzly Bears')).state.aiExile)).toEqual(['Grizzly Bears']);
  });
  it('the consequence is that of the card it was (Misfortune Teller, Carrion Locust)', () => {
    const told = name => { const s = settle(enters(card('Misfortune Teller'), { aiGraveyard: [card(name, 'ai')] })); return [names(s.aiExile), s.playerBattlefield.length, life(s)[0]]; };
    expect([told('Grizzly Bears'), told('Forest'), told('Shock')]).toEqual([[['Grizzly Bears'], 2, 0], [['Forest'], 2, 0], [['Shock'], 1, 3]]);
    const eaten = name => { const s = settle(enters(card('Carrion Locust'), { aiGraveyard: [card(name, 'ai')] })); return [names(s.aiExile), life(s)]; };
    expect([eaten('Grizzly Bears'), eaten('Shock')]).toEqual([[['Grizzly Bears'], [0, -1]], [['Shock'], [0, 0]]]);
  });
  it('comes after the Food and the life the card gives first (Restless Cottage)', () => {
    const cottage = attacker('Restless Cottage');
    const s = settle(attacks(table({ playerBattlefield: [cottage], aiGraveyard: [card('Shock', 'ai')] }), cottage));
    expect([names(s.aiExile), s.playerBattlefield.length]).toEqual([['Shock'], 2]);
  });
});

describe('"unless … has it deal damage to them"', () => {
  const golem = prepare => dies(card('Stone Golem'), { playerBattlefield: [card("Pia's Revolution")] }, prepare);
  it('an opponent takes the damage, or the card comes back (Pia\'s Revolution)', () => {
    const taken = settle(golem());
    expect([life(taken), names(taken.playerHand)]).toEqual([[0, -3], []]);
  });
  it('a person among the opponents is asked', () => {
    const asked = resolveTop(golem(s => human(s, 'ai'))).state, choice = asked.pendingResolutionChoice;
    expect([choice.who, choice.labels[0]]).toEqual(['ai', 'Take 3 damage']);
    const answers = [0, 1].map(i => resumeRequest(asked, choice, i, {}).state);
    expect(answers.map(s => [life(s), names(s.playerHand)])).toEqual([[[0, -3], []], [[0, 0], ['Stone Golem']]]);
  });
  it('a way out nobody would be offered is not left unsaid', () => {
    for (const name of ['Skullscorch', 'Lava Blister', 'Excise', 'Vectis Dominator'])
      expect(compileAbilities(card(name)).some(a => a.effects?.some(e => e.kind === 'unparsed'))).toBe(true);
  });
});

describe('done first, then the rest', () => {
  for (const name of ['Undead Butler', 'Greenwarden of Murasa']) it(`${name} is exiled for the card it returns`, () => {
    const s = settle(dies(card(name), { playerGraveyard: [card('Elvish Warrior')] }));
    expect([names(s.playerHand), names(s.playerExile), names(s.playerGraveyard)]).toEqual([['Elvish Warrior'], [name], []]);
    const asked = resolveTop(dies(card(name), { playerGraveyard: [card('Elvish Warrior')] }, s => human(s, 'player')));
    expect(asked.requests.map(r => r.type)).toEqual(['mayGate']);
  });
  it('no land is fetched for a Hawk that stays (Cartographer\'s Hawk)', () => {
    const hawk = attacker("Cartographer's Hawk");
    const r = resolveTop(fire(table({ playerBattlefield: [hawk], aiBattlefield: [card('Forest', 'ai')], playerLibrary: [card('Plains')] }),
      { type: 'combatDamageToPlayer', controller: 'player', subject: hawk, defender: 'ai', payload: { damage: 2, defender: 'ai' } }));
    expect(r.handled).toBe(false);
  });
  it('"can\'t be blocked" behind a condition is not read as if it stood alone (Evie Frye, Saprazzan Breaker)', () => {
    for (const name of ['Evie Frye', 'Saprazzan Breaker'])
      expect(compileAbilities(card(name)).find(a => a.kind === 'activated').effects.some(e => e.kind === 'unparsed')).toBe(true);
  });
  it('the damage as well as the counter (Flaming Tyrannosaurus)', () => {
    const rex = card('Flaming Tyrannosaurus');
    const s = settle(fire(table({ playerBattlefield: [rex], aiBattlefield: [card('Goblin Piker', 'ai')] }),
      { type: 'cast', controller: 'player', subject: { ...card('Shock'), castFrom: 'graveyard' }, payload: { castFrom: 'graveyard', fromZone: 'graveyard' } }));
    expect([names(s.aiBattlefield), find(s, rex.instanceId).counters['+1/+1']]).toEqual([[], 1]);
  });
  it('three instructions in the order written (Sauron, Lord of the Rings, CR 608.2c)', () => {
    const s = settle(fire(table({ playerLibrary: [card('Hill Giant'), ...lands(5)] }), { type: 'cast', controller: 'player', subject: card('Sauron, Lord of the Rings'), payload: {} }));
    expect([s.playerBattlefield.map(c => c.counters?.['+1/+1'] || 0), names(s.playerBattlefield).at(-1), s.playerGraveyard.length]).toEqual([[5, 0], 'Hill Giant', 4]);
  });
});
