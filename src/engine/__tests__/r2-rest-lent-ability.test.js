// An ability an Equipment lends: its name in the quote means that Equipment (CR 201.5a), "this creature" the one that wears it (CR 201.5).
import { describe, it, expect } from 'vitest';
import { table, names, play, settle, has } from './r2-rest.fixture';
import { computeStatics } from '../statics';
import { manuallyActivatedAbilities } from '../abilities';
import { emitEvent } from '../events';

/** The first permanent of `ai` worn by the second. */
const worn = (state, over = {}) => ({ ...state, aiBattlefield: state.aiBattlefield.map((c, i) => (i ? { ...c, ...over } : { ...c, attachedTo: state.aiBattlefield[1].instanceId })) });

describe('Trusty Boomerang', () => {
  const thrown = () => {
    const s = worn(table({ ai: { bf: ['Trusty Boomerang', 'Hill Giant'] }, ai2: { bf: ['Craw Wurm'] } })), host = s.aiBattlefield[1];
    const lent = manuallyActivatedAbilities(host, 'battlefield', computeStatics(s))[0];
    return play(s, { type: 'ACTIVATE_ABILITY', cardId: host.instanceId, abilityId: lent.id, targetCardId: s.ai2Battlefield[0].instanceId });
  };
  it('taps the target and goes back to hand; the creature that threw it stays', () => {
    const s = thrown();
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Hand'), s.ai2Battlefield[0].tapped]).toEqual([['Hill Giant'], ['Trusty Boomerang'], true]);
  });
});

describe('Iconic Shield', () => {
  const attack = others => {
    const s = worn(table({ ai: { bf: ['Iconic Shield', 'Hill Giant', ...others] } }), { attacking: true });
    return settle(emitEvent(s, { type: 'attack', subject: s.aiBattlefield[1], controller: 'ai', payload: {} }, {}).state);
  };
  it('protects another attacker than the one that wears it (CR 115.1)', () => {
    const s = attack(['Craw Wurm']);
    expect([has(s, 'Craw Wurm', 'indestructible'), has(s, 'Hill Giant', 'indestructible')]).toEqual([true, false]);
  });
  it('protects nobody when that creature attacks alone', () => { expect(has(attack([]), 'Hill Giant', 'indestructible')).toBe(false); });
});
