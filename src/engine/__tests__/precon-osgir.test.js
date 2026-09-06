import { describe, expect, it } from 'vitest';
import corpus from './fixtures/included-precons.json';
import { compileAbilities } from '../abilities';
import { candidatesFor, costNeeds, exileCostX, payNonManaCosts, validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeyword } from '../../services/rules';

const seats = ['player', 'ai', 'ai2', 'ai3'];
const card = (name, owner = 'ai') => ({ ...corpus.cards.find(c => c.name === name), instanceId: `${owner}_${name}`, owner });
const setup = (seat = 'ai', mana = 4, copyName = 'Solemn Simulacrum') => {
  const source = card('Osgir, the Reconstructor', seat);
  const copy = card(copyName, seat);
  const state = { turnOrder: seats, seats: Object.fromEntries(seats.map(s => [s, { kind: 'ai' }])),
    currentPhase: 'main1', activePlayer: seat, priorityPlayer: seat, stack: [], logHistory: [], turnNumber: 3 };
  for (const s of seats) {
    for (const zone of ['Battlefield', 'Graveyard', 'Exile', 'Library', 'Hand']) state[`${s}${zone}`] = [];
    state[`${s}Life`] = 40; state[`${s}ManaPool`] = { C: s === seat ? mana : 0 };
  }
  state[`${seat}Battlefield`] = [source]; state[`${seat}Graveyard`] = [copy, card('Mountain', seat)];
  const ability = compileAbilities(source).find(a => /copies of the exiled card/.test(a.raw));
  return { state, source, copy, ability, action: { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, costChoices: { 0: [copy.instanceId] } } };
};

describe('Osgir artifact reconstruction', () => {
  it.each(seats)('exiles and pays four mana, then creates two copies for %s', seat => {
    const { state, source, copy, action } = setup(seat);
    const local = viewFor(state, seat);
    const acted = applyAiAction(local, swapAction(action, seat, 'ai'), {}).state;
    const world = fromView(acted, seat);
    expect(world[`${seat}ManaPool`].C).toBe(0);
    expect(world[`${seat}Battlefield`][0].tapped).toBe(true);
    expect(world[`${seat}Exile`].map(c => c.instanceId)).toContain(copy.instanceId);
    expect(world[`${seat}Graveyard`].map(c => c.name)).toEqual(['Mountain']);
    expect(world.stack.at(-1).costPaid.exiled[0].name).toBe(copy.name);
    const result = resolveScriptedItem(world, world.stack.at(-1), {});
    expect(result.handled).toBe(true);
    const copies = result.state[`${seat}Battlefield`].filter(c => c.isToken && c.name === copy.name);
    expect(copies).toHaveLength(2);
    expect(copies.every(c => c.cmc === 4 && c.manaCost === '{4}' && c.owner === seat)).toBe(true);
    expect(new Set(copies.map(c => c.instanceId)).size).toBe(2);
    expect(result.state[`${seat}Battlefield`].find(c => c.instanceId === source.instanceId)).toBeTruthy();
  });

  it('cannot activate without paying the mana value of its cost card', () => {
    const { state, action } = setup('ai', 3);
    const done = applyAiAction(state, action, {}).state;
    expect(done.aiManaPool.C).toBe(3);
    expect(done.aiBattlefield[0].tapped).not.toBe(true);
    expect(done.aiExile).toHaveLength(0);
    expect(done.stack).toHaveLength(0);
  });

  it('can reconstruct a zero-mana artifact without spending mana', () => {
    const { state, action } = setup('ai', 0);
    state.aiGraveyard[0] = { ...state.aiGraveyard[0], name: 'Zero Artifact', manaCost: '{0}', cmc: 0 };
    const done = applyAiAction(state, action, {}).state;
    expect(done.stack.at(-1).xValue).toBe(0);
    expect(done.aiExile).toHaveLength(1);
    expect(resolveScriptedItem(done, done.stack.at(-1), {}).state.aiBattlefield.filter(c => c.isToken)).toHaveLength(2);
  });

  it('the human cost picker offers artifacts from only its own graveyard and binds X to the choice', () => {
    const { state, ability, source, copy } = setup('player');
    state.aiGraveyard = [card('Sol Ring', 'ai')];
    const [need] = costNeeds(ability, source);
    expect(need.atom.kind).toBe('exile');
    expect(candidatesFor(state, 'player', need.atom, source).map(c => c.name)).toEqual(['Solemn Simulacrum']);
    expect(exileCostX(state, ability, source, 'player', { 0: [copy.instanceId] })).toBe(4);
    expect(exileCostX(state, ability, source, 'player', { 0: ['ai_Sol Ring'] })).toBeNull();
    expect(payNonManaCosts(state, ability, source, 'player', { 0: ['gone'] }).state).toBe(state);
    state.playerGraveyard = [];
    expect(validateCosts(ability, source, state, 'player').ok).toBe(false);
  });

  it('a countered activation leaves the paid artifact in exile and makes no copies', () => {
    const { state, action } = setup();
    const paid = applyAiAction(state, action, {}).state;
    paid.stack.at(-1).countered = true;
    const done = resolveScriptedItem(paid, paid.stack.at(-1), {}).state;
    expect(done.aiExile).toHaveLength(1);
    expect(done.aiBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });

  it('the AI obeys the sorcery timing restriction', () => {
    const { state, action } = setup();
    expect(validateAiAction(state, action).ok).toBe(true);
    expect(validateAiAction({ ...state, activePlayer: 'ai3' }, action).ok).toBe(false);
    expect(validateAiAction({ ...state, stack: [{ instanceId: 'spell' }] }, action).ok).toBe(false);
  });

  it('copies printed keywords without treating keywords granted by its text as its own', () => {
    const { state, action } = setup('ai', 6, 'Steel Hellkite');
    const paid = applyAiAction(state, action, {}).state;
    const done = resolveScriptedItem(paid, paid.stack.at(-1), {}).state;
    const token = done.aiBattlefield.find(c => c.isToken);
    expect(hasKeyword(token, 'flying')).toBe(true);
    expect(token.manaCost).toBe('{6}');
    expect(token.cmc).toBe(6);
  });
});
