// "This creature fights target creature" may aim at itself: it then deals damage to itself equal to twice its power (CR 701.14c).
import { it, expect } from 'vitest';
import { card, table, names, play, idIn } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';

const FRONT = card('Daybreak Ranger // Nightfall Predator');
const night = (more = {}) => {
  const s = table({ ai: { bf: ['Hill Giant'] }, ai2: { bf: ['Craw Wurm'] } });
  const predator = { ...s.aiBattlefield[0], ...FRONT.cardFaces?.[1], name: 'Nightfall Predator', typeLine: 'Creature — Werewolf', power: '4', toughness: '4',
    rulesText: '{R}, {T}: This creature fights target creature. (Each deals damage equal to its power to the other.)', ...more };
  return { ...s, aiBattlefield: [predator] };
};
const fight = (s, targetCardId) => play(s, { type: 'ACTIVATE_ABILITY', cardId: s.aiBattlefield[0].instanceId, targetCardId,
  abilityId: compileAbilities(s.aiBattlefield[0]).find(a => a.kind === 'activated').id });

it('a creature that fights itself deals itself twice its power', () => {
  const s = night({ toughness: '9' });
  expect(fight(s, s.aiBattlefield[0].instanceId).aiBattlefield[0].damageMarked).toBe(8);
  const small = night(), after = fight(small, small.aiBattlefield[0].instanceId);
  expect([names(after, 'ai', 'Battlefield'), names(after, 'ai2', 'Battlefield')]).toEqual([[], ['Craw Wurm']]);
});

it('and another creature gets its power once', () => {
  const s = night({ toughness: '9' }), after = fight(s, idIn(s, 'ai2', 'Battlefield', 'Craw Wurm'));
  expect(after.aiBattlefield[0].damageMarked).toBe(6);
  expect(names(after, 'ai2', 'Battlefield')).toEqual([]);
});
