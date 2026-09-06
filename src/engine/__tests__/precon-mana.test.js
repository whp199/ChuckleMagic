import { describe, expect, it } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { compileAbilities, manaAbilityChoices, manuallyActivatedAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';

describe('manual mana abilities in the included decks', () => {
  it('Component Pouch offers exactly ten pairs of different colors', () => {
    const pouch = card('Component Pouch');
    const ability = compileAbilities(pouch).find(a => a.kind === 'mana');
    expect(ability).toBeTruthy();
    const choices = manaAbilityChoices(ability);
    expect(choices).toHaveLength(10);
    expect(new Set(choices.map(c => c.key)).size).toBe(10);
    expect(choices.every(c => Object.keys(c.mana).length === 2 && Object.values(c.mana).every(n => n === 1))).toBe(true);
  });

  it.each(seats)('%s removes a component counter and makes two chosen colors immediately', seat => {
    const s = podState(); const pouch = card('Component Pouch', seat, { counters: { component: 1 } });
    s[`${seat}Battlefield`] = [pouch]; s.activePlayer = seat; s.priorityPlayer = seat;
    const ability = manuallyActivatedAbilities(pouch).find(a => a.kind === 'mana');
    const action = { type: 'ACTIVATE_ABILITY', cardId: pouch.instanceId, abilityId: ability.id, manaColors: ['R', 'G'] };
    const local = viewFor(s, seat); const localAction = swapAction(action, seat, 'ai');
    expect(validateAiAction(local, localAction).ok).toBe(true);
    const done = fromView(applyAiAction(local, localAction, {}).state, seat);
    expect(done[`${seat}ManaPool`]).toMatchObject({ R: 1, G: 1 });
    expect(done[`${seat}Battlefield`][0]).toMatchObject({ tapped: true, counters: { component: 0 } });
    expect(done.stack).toHaveLength(0);
  });

  it.each([['RR', 1], ['C', 1], ['RG', 0]])('rejects illegal colors or missing costs: %s, counters %s', (manaColors, component) => {
    const s = podState(); const pouch = card('Component Pouch', 'ai', { counters: { component } });
    s.aiBattlefield = [pouch]; s.activePlayer = 'ai'; s.priorityPlayer = 'ai';
    const ability = manuallyActivatedAbilities(pouch).find(a => a.kind === 'mana');
    const done = applyAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: pouch.instanceId, abilityId: ability.id, manaColors }, {}).state;
    expect(done.aiManaPool).toEqual({});
    expect(done.aiBattlefield[0].tapped).not.toBe(true);
    expect(done.aiBattlefield[0].counters.component).toBe(component);
  });

  it('manual color selection preserves the amount and restricted alternatives', () => {
    const ability = text => compileAbilities({ name: 'Mana fixture', rulesText: `{T}, Sacrifice this artifact: ${text}`, typeLine: 'Artifact' })[0];
    expect(manaAbilityChoices(ability('Add two mana of any color.')).find(c => c.key === 'G').mana).toEqual({ G: 2 });
    expect(manaAbilityChoices(ability('Add {G} or {U}.')).map(c => c.key).sort()).toEqual(['G', 'U']);
  });
});
