// "Sacrifice it unless you pay {E}{E}": energy counters, never mana (CR 107.14).
import { describe, it, expect } from 'vitest';
import { table, settle, names, human } from './r2-effects-table.fixture';
import { compileAbilities, soleSacrificeUnlessPay } from '../abilities';

const ransom = (name, energy, seat = 'ai') => {
  let s = table({ [seat]: { bf: [name] } }, { activePlayer: seat, priorityPlayer: seat });
  s.playerCounters = { ...(s.playerCounters || {}), [seat]: { energy } };
  if (seat === 'player') s = human(s, 'player');
  const source = s[`${seat}Battlefield`][0], ability = compileAbilities(source).find(a => soleSacrificeUnlessPay(a));
  s.stack = [{ instanceId: 'ransom', controller: seat, targetId: null,
    card: { instanceId: 'ransom', name: `${name} trigger`, isTrigger: true, originalCard: source, ability, rulesText: ability.raw, typeLine: 'Ability' } }];
  return settle(s);
};

describe('a ransom of energy', () => {
  it.each([['Static Prison', 1], ['Lathnu Hellion', 2], ['Liberty Prime, Recharged', 2]])('%s', (name, price) => {
    const kept = ransom(name, price + 1), lost = ransom(name, price - 1);
    expect([names(kept, 'ai', 'Battlefield'), kept.playerCounters.ai.energy]).toEqual([[name], 1]);
    expect([names(lost, 'ai', 'Battlefield'), names(lost, 'ai', 'Graveyard')]).toEqual([[], [name]]);
    expect(lost.playerCounters.ai.energy).toBe(price - 1);
  });
  it('a person is asked for the energy and loses the permanent by saying no', () => {
    const [request] = ransom('Lathnu Hellion', 2, 'player').requests;
    expect([request.type, request.manaCost, request.energy, request.costLabel]).toEqual(['payGate', null, 2, 'pay 2 {E}']);
    expect(request.declineMutations).toMatchObject([{ type: 'MOVE_CARD', to: 'graveyard', sacrifice: true }]);
  });
  it('a ransom of mana is still one of mana', () => {
    expect(soleSacrificeUnlessPay({ effects: [{ kind: 'sacrificeUnlessPay', nameRef: 'it', manaCost: '{R}' }] })).toMatchObject({ manaCost: '{R}' });
    expect(soleSacrificeUnlessPay({ effects: [{ kind: 'sacrificeUnlessPay', nameRef: 'it', manaCost: '{1}{E}' }] })).toBe(null);
  });
});
