import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { compileAbilities } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { computeStatics, staticClauseServed } from '../statics';
import { canDeclareAttacker, solveManaPayment, parseManaCost } from '../../services/rules';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { viewFor, fromView, swapAction } from '../mirror';

describe('Thousand-Year Elixir grants activation permission without attack haste', () => {
  it.each(seats)('%s can activate a newly entered Osgir and then untap it', side => {
    const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
    const source = card('Osgir, the Reconstructor', side, { summoningSickness: true });
    const elixir = card('Thousand-Year Elixir', side), ring = card('Sol Ring', side);
    s[`${side}Battlefield`] = [source, elixir]; s[`${side}Graveyard`] = [ring]; s[`${side}ManaPool`] = { C: 2 };
    const ability = compileAbilities(source).find(a => /copies of the exiled card/.test(a.raw));
    expect(validateCosts(ability, source, s, side).ok).toBe(true);
    expect(canDeclareAttacker(source, computeStatics(s)).ok).toBe(false);
    const action = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, costChoices: { 0: [ring.instanceId] } };
    let next = fromView(applyAiAction(viewFor(s, side), swapAction(action, side, 'ai'), {}).state, side);
    expect(next[`${side}Battlefield`][0].tapped).toBe(true);
    next = resolveScriptedItem(next, next.stack.at(-1), {}).state;
    expect(next[`${side}Battlefield`].filter(c => c.isToken && c.name === 'Sol Ring')).toHaveLength(2);
    const untap = compileAbilities(elixir).find(a => a.kind === 'activated');
    const untapAction = { type: 'ACTIVATE_ABILITY', cardId: elixir.instanceId, abilityId: untap.id, targetCardId: source.instanceId };
    next = fromView(applyAiAction(viewFor(next, side), swapAction(untapAction, side, 'ai'), {}).state, side);
    const done = resolveScriptedItem(next, next.stack.at(-1), {}).state;
    expect(done[`${side}Battlefield`].find(c => c.instanceId === source.instanceId).tapped).toBe(false);
    expect(done[`${side}Battlefield`].find(c => c.instanceId === elixir.instanceId).tapped).toBe(true);
  });
  it('does not grant the permission to opponents or while phased out or silenced', () => {
    const source = card('Osgir, the Reconstructor', 'ai2', { summoningSickness: true });
    const ability = compileAbilities(source).find(a => a.costs.some(c => c.kind === 'tap'));
    for (const mode of ['opponent', 'phased', 'silenced', 'missing']) {
      const s = podState(), elixir = card('Thousand-Year Elixir', 'ai2', { phasedOut: mode === 'phased' });
      s.ai2Battlefield = [source];
      if (mode !== 'missing') s[mode === 'opponent' ? 'ai3Battlefield' : 'ai2Battlefield'].push(elixir);
      if (mode === 'silenced') s.ai2Battlefield.push({ instanceId: 'moon', name: 'Song of the Dryads',
        typeLine: 'Enchantment — Aura', attachedTo: elixir.instanceId,
        rulesText: 'Enchant permanent\nEnchanted permanent is a colorless Forest land.' });
      expect(validateCosts(ability, source, s, 'ai2').ok, mode).toBe(false);
    }
  });
  it('the mana solver accepts a sick creature’s mana ability, and the untap-symbol cost obeys the same permission', () => {
    const s = podState(), elixir = card('Thousand-Year Elixir');
    const dork = creature('dork', { rulesText: '{T}: Add {G}.', summoningSickness: true });
    s.ai2Battlefield = [dork, elixir];
    const cost = parseManaCost('{G}'), ctx = { battlefield: s.ai2Battlefield, staticsMap: computeStatics(s) };
    expect(solveManaPayment(cost, {}, [dork], 0, ctx).ok).toBe(true);
    const q = { costs: [{ kind: 'untap' }] }, tapped = { ...dork, tapped: true };
    expect(validateCosts(q, tapped, s, 'ai2').ok).toBe(true);
    const absent = { ...s, ai2Battlefield: [dork] };
    expect(solveManaPayment(cost, {}, [dork], 0, { ...ctx, staticsMap: computeStatics(absent) }).ok).toBe(false);
    expect(validateCosts(q, tapped, absent, 'ai2').ok).toBe(false);
    expect(staticClauseServed(elixir, elixir.rulesText.split('\n')[0])).toBe(true);
  });
});
