// "Affinity for <…>" (CR 702.41a) and "This spell costs {1} less to cast for each <…>": the count is made as the
// total cost is worked out (CR 601.2f), and of exactly what the words name.
import { describe, it, expect } from 'vitest';
import { table, card } from './r2-rest.fixture';
import { effectiveCost, selfCostReductionFor, selfCostClauseServed } from '../statics';
import { formatManaCost, parseManaCost } from '../../services/rules';

const less = (name, seats = {}, facts = {}) => { const s = { ...table({ ai: {}, ...seats }), ...facts }; return selfCostReductionFor(card(name), s, 'ai') + 0; };
const mine = bf => ({ ai: { bf }, ai2: { bf: ['Craw Wurm', 'Grim Hireling', 'Bonesplitter'] } });

describe('affinity', () => {
  it('for artifact creatures counts no other artifact', () => {
    expect(less('Urza, Chief Artificer', mine(['Sol Ring', 'Memnite', 'Hill Giant']))).toBe(-1);
  });
  it('for a type counts the permanents of that type you control', () => {
    expect(less('Polliwallop', mine(['Frogmite', 'Hill Giant', 'Changeling Outcast']))).toBe(-2);
    expect(less('Rebel Salvo', mine(['Bonesplitter', 'Sol Ring']))).toBe(-1);
    expect(less('Allies at Last', mine(['Oran-Rief Survivalist', 'Hill Giant']))).toBe(-1);
    expect(less('Icebreaker Kraken', mine(['Snow-Covered Island', 'Island']))).toBe(-1);
    expect(less('Hellspur Brute', mine(['Grim Hireling', 'Hill Giant']))).toBe(-1);
  });
  it('is read for no word that is no type', () => {
    for (const text of ['Affinity for heroes', 'Affinity for Wobbles']) expect(selfCostClauseServed(text), text).toBe(false);
  });
});

describe('a party (CR 700.8)', () => {
  it('has one place for each of its four types', () => {
    expect(less('Zagras, Thief of Heartbeats', mine(['Grim Hireling', 'Merfolk Looter', 'Hill Giant']))).toBe(-1);
    expect(less('Zagras, Thief of Heartbeats', mine(['Grim Hireling', 'Soul Warden', 'Merfolk Looter']))).toBe(-2);
    expect(less('Zagras, Thief of Heartbeats', mine(['Hill Giant']))).toBe(0);
  });
  it('gives a creature of every type the place nobody else can fill', () => {
    expect(less('Zagras, Thief of Heartbeats', mine(['Changeling Outcast', 'Grim Hireling', 'Soul Warden']))).toBe(-3);
  });
});

describe('for each', () => {
  it('creature with a counter or with enough power, not every creature', () => {
    expect(less('Hamza, Guardian of Arashin', mine([card('Hill Giant', 'ai', { counters: 1 }), 'Craw Wurm']))).toBe(-1);
    expect(less('Spectral Denial', mine(['Hill Giant', 'Craw Wurm']))).toBe(-1);
  });
  it('creature attacking you, or that attacked this turn', () => {
    const attacker = at => card('Craw Wurm', 'ai2', { instanceId: `on_${at}`, attacking: true, attackingPlayer: at });
    expect(less('Sentry Bot', { ai: { bf: ['Hill Giant'] }, ai2: { bf: [attacker('ai'), attacker('ai3')] } })).toBe(-1);
    expect(less('Rowdy Research', mine(['Hill Giant']))).toBe(0);
    expect(less('Rowdy Research', mine(['Hill Giant']), { attackedCreatureRefsThisTurn: [{}, {}] })).toBe(-2);
    expect(less('Search Party Captain', mine(['Hill Giant']), { attackedWithThisTurn: { ai: 3, ai2: 4 } })).toBe(-3);
  });
  it('card where the line says, a face-down one in exile aside (CR 406.3)', () => {
    const cards = { gy: ['Hill Giant', 'Shock', 'Sol Ring', 'Forest'], ex: ['Craw Wurm', card('Memnite', 'ai', { faceDown: true })] };
    expect(less('Huskburster Swarm', { ai: cards })).toBe(-2);
    expect(less('Chitin Gravestalker', { ai: cards })).toBe(-2);
  });
  it('type, and never more than the line allows', () => {
    expect(less('Valiant Changeling', mine(['Merfolk Looter']))).toBe(-2);
    expect(less('Valiant Changeling', mine(['Changeling Outcast']))).toBe(-5);
  });
});

it('what is left to pay keeps its colored part', () => {
  const cost = attackers => { const s = { ...table({ ai: { hand: ['Rowdy Research'] } }), attackedCreatureRefsThisTurn: Array(attackers).fill({}) }; return formatManaCost(effectiveCost(s.aiHand[0], parseManaCost('{6}{U}'), s, 'ai')); };
  expect([cost(2), cost(9)]).toEqual(['{4}{U}', '{U}']);
});
