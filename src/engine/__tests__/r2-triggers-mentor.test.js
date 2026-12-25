import { describe, it, expect } from 'vitest';
import { card, change, fire, human, offered, settle, size, table } from './r2-triggers.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';

const attacking = (name, seat, over = {}) => card(name, seat, { attacking: true, attackingPlayer: seat === 'ai' ? 'ai2' : 'ai', ...over });
const attack = (state, subject) => fire(state, { type: 'attack', controller: subject.owner, subject, payload: { defender: 'ai2' } });

describe('mentor: target attacking creature with lesser power (CR 702.134a)', () => {
  const board = seat => {
    const cards = [attacking('Wojek Bodyguard', seat), attacking('Savannah Lions', seat), attacking('Hill Giant', seat), card('Grizzly Bears', seat)];
    return { cards, state: table({ [seat]: { bf: cards } }, { activePlayer: seat, currentPhase: 'combat' }) };
  };
  it('a person is offered neither the mentor itself, nor equal power, nor a creature at home', () => {
    const { cards, state } = board('player');
    expect(offered(attack(human(state, 'player'), cards[0]))).toEqual(['Savannah Lions']);
  });
  it('every reader of the target says the same', () => {
    const { cards, state } = board('ai');
    const spec = triggerTargetSpec(compileAbilities(cards[0]).find(a => a.mentor), cards[0]);
    expect(cards.filter(c => spec.legal(c, undefined, state)).map(c => c.name)).toEqual(['Savannah Lions']);
  });
  it('the counter is put on the smaller attacker, not once it has grown (CR 608.2b)', () => {
    const { cards, state } = board('ai');
    const s = attack(state, cards[0]);
    expect(size(settle(s), 'Savannah Lions')).toBe('3/2');
    const grown = change(s, [{ type: 'ADD_COUNTER', cardId: cards[1].instanceId, counterType: '+1/+1', amount: 2 }]);
    expect(size(settle(grown), 'Savannah Lions')).toBe('4/3');
  });
});
