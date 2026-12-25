import { describe, expect, it } from 'vitest';
import corpus from './fixtures/included-precons.json';
import { compileAbilities, compiledSpellEffects, toMutations, triggerTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';
import { stripUntilEndOfTurn } from '../temporary';
import { blockPairError } from '../../services/combat';
import { hasKeyword } from '../../services/rules';
import { tokenCopySpec } from '../tokens';

const seats = ['player', 'ai', 'ai2', 'ai3'];
const card = (name, owner = 'ai2', extra = {}) => ({
  ...corpus.cards.find(c => c.name === name), instanceId: `${owner}_${name}`, owner, ...extra
});
const body = (id, extra = {}) => ({ instanceId: id, name: id, typeLine: 'Creature — Bear', power: '3', toughness: '3', ...extra });
const board = () => {
  const s = { turnOrder: seats, seats: Object.fromEntries(seats.map(id => [id, { kind: 'ai' }])),
    activePlayer: 'ai2', currentPhase: 'main1', turnNumber: 4, stack: [], logHistory: [] };
  for (const seat of seats) {
    for (const zone of ['Battlefield', 'Hand', 'Library', 'Graveyard', 'Exile']) s[`${seat}${zone}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  }
  return s;
};
const abilityOf = (c, pattern) => compileAbilities(c).find(a => pattern.test(a.raw));
const resolveAbility = (s, c, ability, targetCardId) => {
  const item = { instanceId: 'ability_stack', controller: c.owner, targetCardId,
    card: { name: `${c.name} Ability`, typeLine: 'Activated Ability', isAbility: true, originalCard: c, ability,
      rulesText: ability.effectText, instanceId: 'ability_card' } };
  const result = resolveScriptedItem({ ...s, stack: [item] }, item, {});
  expect(result.handled).toBe(true);
  return result.state;
};
const fire = (s, c, type = 'attack', subject = c) => emitEvent(s, { type, controller: c.owner, subject }, { applyMutations }).state;
const resolved = s => s.stack.length ? resolved(resolveScriptedItem(s, s.stack.at(-1)).state) : s;

describe('shared mechanics in the included Commander decks', () => {
  it('Greyfax taps an opponent creature and creates a usable Clue for her controller', () => {
    const s = board(); const greyfax = card('Inquisitor Greyfax');
    s.ai2Battlefield = [greyfax]; s.ai3Battlefield = [body('victim')];
    const a = abilityOf(greyfax, /Hunt for Heresy/);
    expect(triggerTargetSpec(a)).toBeTruthy();
    const done = resolveAbility(s, greyfax, a, 'victim');
    expect(done.ai3Battlefield[0].tapped).toBe(true);
    const clue = done.ai2Battlefield.find(c => /Clue/.test(c.typeLine));
    expect(clue).toBeTruthy();
    const activation = compileAbilities(clue).find(a => a.kind === 'activated');
    expect(activation.costs).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'sacrifice', self: true })]));
    expect(activation.effects).toEqual([expect.objectContaining({ kind: 'draw', amount: 1 })]);
    expect(done.playerBattlefield).toEqual([]);
  });

  it.each([
    ['Osgir, the Reconstructor', /Target creature you control gets/, 2, 0],
    ['Pia Nalaar', /Target artifact creature gets/, 1, 0],
    ['Chittering Witch', /Target creature gets/, -2, -2]
  ])('%s changes only the selected creature and wears off', (name, pattern, power, toughness) => {
    const s = board(); const source = card(name);
    s.ai2Battlefield = [source, body('target', { typeLine: 'Artifact Creature — Golem' }), body('bystander')];
    const a = abilityOf(source, pattern);
    const done = resolveAbility(s, source, a, 'target');
    const changed = done.ai2Battlefield.find(c => c.instanceId === 'target');
    expect(effectiveStats(done, changed)).toMatchObject({ power: 3 + power, toughness: 3 + toughness });
    expect(effectiveStats(done, done.ai2Battlefield.find(c => c.instanceId === 'bystander')).power).toBe(3);
    expect(stripUntilEndOfTurn(changed).tempPower).toBeUndefined();
  });

  it.each(['Chittering Witch', 'Company Commander'])('%s counts live opponents from every seat', name => {
    for (const seat of seats) {
      const s = board(); const source = card(name, seat);
      s[`${seat}Battlefield`] = [source];
      const done = fire(s, source, 'etb');
      expect(done[`${seat}Battlefield`].filter(c => c.isToken)).toHaveLength(3);
      const a = abilityOf(source, /enters/);
      s.seats[seats.find(id => id !== seat)].eliminated = true;
      expect(toMutations(a, { state: s, controller: seat, sourceCard: source })[0].amount).toBe(2);
    }
  });

  it('Company Commander grants deathtouch on its attack', () => {
    const s = board(); const source = card('Company Commander');
    s.ai2Battlefield = [source, body('ally')]; s.ai3Battlefield = [body('enemy')];
    const pending = fire(s, source);
    expect(pending.stack).toHaveLength(1);
    const done = resolveScriptedItem(pending,pending.stack.at(-1)).state;
    expect(done.ai2Battlefield.every(c => hasKeyword(c, 'deathtouch'))).toBe(true);
    expect(hasKeyword(done.ai3Battlefield[0], 'deathtouch')).toBe(false);
  });

  it('Atarka grants double strike to the attacking Dragon, including a different Dragon', () => {
    const s = board(); const atarka = card('Atarka, World Render');
    const dragon = body('dragon', { typeLine: 'Creature — Dragon', owner: 'ai2', attacking: true });
    s.ai2Battlefield = [atarka, dragon, body('bear')];
    const done = fire(s, atarka, 'attack', dragon);
    expect(hasKeyword(done.ai2Battlefield.find(c => c.instanceId === 'dragon'), 'double strike')).toBe(true);
    expect(hasKeyword(done.ai2Battlefield[0], 'double strike')).toBe(false);
    const bearAttack = fire(s, atarka, 'attack', s.ai2Battlefield[2]);
    expect(hasKeyword(bearAttack.ai2Battlefield[2], 'double strike')).toBe(false);
    const ownAttack = fire(s, atarka);
    expect(hasKeyword(ownAttack.ai2Battlefield[0], 'double strike')).toBe(true);
  });

  it('Primaris Chaplain grants itself indestructible on its own attack', () => {
    const s = board(); const source = card('Primaris Chaplain'); s.ai2Battlefield = [source];
    // Its battle cry triggers as well: both are on the stack.
    const both = fire(s, source);
    expect(both.stack).toHaveLength(2);
    const done = [...both.stack].reverse().reduce((next, item) => resolveScriptedItem(next, item).state, both);
    expect(hasKeyword(done.ai2Battlefield[0], 'indestructible')).toBe(true);
  });

  it('Thunderhawk grants flying only to the creatures currently attacking', () => {
    const s = board(); const source = card('Thunderhawk Gunship', 'ai2', { attacking: true });
    s.ai2Battlefield = [source, body('attacker', { attacking: true }), body('staying')];
    s.ai3Battlefield = [body('opponent', { attacking: true })];
    const pending = fire(s, source);
    expect(pending.stack).toHaveLength(1);
    const done = resolveScriptedItem(pending,pending.stack.at(-1)).state;
    expect(hasKeyword(done.ai2Battlefield[1], 'flying')).toBe(true);
    expect(hasKeyword(done.ai2Battlefield[2], 'flying')).toBe(false);
    expect(hasKeyword(done.ai3Battlefield[0], 'flying')).toBe(false);
  });

  it('Pia prevents the selected creature from blocking until cleanup', () => {
    const s = board(); const source = card('Pia Nalaar'); s.ai3Battlefield = [body('blocker')];
    const done = resolveAbility(s, source, abilityOf(source, /can't block/), 'blocker');
    expect(blockPairError(body('attacker'), done.ai3Battlefield[0])).toContain("can't block");
    expect(blockPairError(body('attacker'), stripUntilEndOfTurn(done.ai3Battlefield[0]))).toBeNull();
  });

  it('For the Emperor! grants power, toughness, vigilance and lifelink to the controller army', () => {
    const s = board(); const source = card('For the Emperor!'); s.ai2Battlefield = [body('ally')];
    s.ai3Battlefield = [body('enemy')];
    const abilities = compiledSpellEffects(source);
    expect(abilities.length).toBeGreaterThan(0);
    const done = applyMutations(s, abilities.flatMap(a => toMutations(a, { state: s, controller: 'ai2', sourceCard: source })), 'ai2', {});
    expect(effectiveStats(done, done.ai2Battlefield[0])).toMatchObject({ power: 5, toughness: 5 });
    for (const keyword of ['vigilance', 'lifelink']) expect(hasKeyword(done.ai2Battlefield[0], keyword)).toBe(true);
    expect(effectiveStats(done, done.ai3Battlefield[0]).power).toBe(3);
  });

  it('Shamanic Revelation counts creatures and uses effective power for life gain', () => {
    const s = board(); const source = card('Shamanic Revelation');
    s.ai2Battlefield = [body('small'), body('large', { power: '4' }), body('boosted', { tempPower: 1 })];
    s.ai3Battlefield = [body('other', { power: '9' })];
    s.ai2Library = Array.from({ length: 5 }, (_, i) => body(`library_${i}`));
    const effects = compiledSpellEffects(source);
    expect(effects).toHaveLength(2);
    const done = applyMutations(s, effects.flatMap(a => toMutations(a, { state: s, controller: 'ai2', sourceCard: source })), 'ai2', {});
    expect(done.ai2Hand).toHaveLength(3);
    expect(done.ai2Life).toBe(48);
  });

  it('Chain Reaction snapshots the creature count across all four players', () => {
    const s = board(); const source = card('Chain Reaction');
    for (const seat of seats) s[`${seat}Battlefield`] = [body(`${seat}_creature`, { owner: seat, toughness: seat === 'ai3' ? '8' : '3' })];
    const effects = compiledSpellEffects(source).flatMap(a => toMutations(a, { state: s, controller: 'ai2', sourceCard: source }));
    expect(effects).toHaveLength(4);
    const done = applyMutations(s, effects, 'ai2', {});
    for (const seat of ['player', 'ai', 'ai2']) expect(done[`${seat}Graveyard`]).toHaveLength(1);
    expect(done.ai3Battlefield[0].damageMarked).toBe(4);
    expect(seats.every(seat => done[`${seat}Life`] === 40)).toBe(true);
  });

  it('Magmaquake damages ground creatures and planeswalkers but respects granted flying', () => {
    const s = board(); const source = card('Magmaquake', 'ai2', { xValue: 3 });
    s.ai2Battlefield = [body('ground', { toughness: '5' })];
    s.ai3Battlefield = [body('flyer', { flying: true }), body('walker', { typeLine: 'Planeswalker — Jace', loyalty: '5', counters: { loyalty: 5 } })];
    const effects = compiledSpellEffects(source).flatMap(a => toMutations(a, { state: s, controller: 'ai2', sourceCard: source }));
    const done = applyMutations(s, effects, 'ai2', {});
    expect(done.ai2Battlefield[0].damageMarked).toBe(3);
    expect(done.ai3Battlefield[0].damageMarked).toBeUndefined();
    expect(done.ai3Battlefield[1].counters.loyalty).toBe(2);
    const zero = { ...source, xValue: 0 };
    expect(compiledSpellEffects(zero).flatMap(a => toMutations(a, { state: s, controller: 'ai2', sourceCard: zero })))
      .toEqual([expect.objectContaining({ type: 'LOG_MESSAGE' })]);
  });

  it.each([['Colossal Majesty', 'upkeep'], ["Garruk's Uprising", 'etb']])('%s requires a creature with current power four', (name, event) => {
    const s = board(); const source = card(name); s.ai2Battlefield = [source, body('bear')];
    s.ai2Library = [body('draw')];
    expect(fire(s, source, event).stack).toHaveLength(0);
    s.ai2Battlefield[1].tempPower = 1;
    expect(resolved(fire(s, source, event)).ai2Hand).toHaveLength(1);
  });

  it('Loyal Apprentice creates a flying Thopter with temporary haste only while a commander is controlled', () => {
    const s = board(); const source = card('Loyal Apprentice'); s.ai2Battlefield = [source];
    expect(fire(s, source, 'beginCombat').ai2Battlefield.filter(c => c.isToken)).toHaveLength(0);
    s.ai2Battlefield.push(body('commander', { isCommander: true }));
    const done = resolved(fire(s, source, 'beginCombat')); // it waits on the stack (CR 603.3)
    const token = done.ai2Battlefield.find(c => c.isToken);
    expect(token).toBeTruthy();
    expect(hasKeyword(token, 'flying')).toBe(true);
    expect(hasKeyword(token, 'haste')).toBe(true);
    expect(hasKeyword(stripUntilEndOfTurn(token), 'haste')).toBe(false);
    const copied = applyMutations(done, [tokenCopySpec(token, { controller: 'ai2' })], 'ai2', {});
    expect(hasKeyword(copied.ai2Battlefield.at(-1), 'haste')).toBe(false);
  });
});
