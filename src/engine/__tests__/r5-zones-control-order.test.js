// Control effects in the order they began (CR 613.7): the last one that still applies decides, and when it
// ends the permanent goes to whoever the one before it gives it to (CR 611.2, 613.1b), its owner at the last.
import { describe, it, expect } from 'vitest';
import { actAs, announce, card, idOf, settle, table, SEATS } from './r5-zones.fixture';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { settleLinkedControl } from '../linkedControl';
import { turnOrdinal } from '../phases';
import { progressPhase } from '../../services/gameEngine';

const GIANT = 'Hill Giant';
const holder = (s, name = GIANT) => SEATS.filter(seat => s[`${seat}Battlefield`].some(c => c.name === name)).join();
const giant = s => SEATS.flatMap(seat => s[`${seat}Battlefield`]).find(c => c.name === GIANT);
/** `seat` casts `name` at the Giant (or at `at`), and it resolves. */
const cast = (s, seat, name, at = GIANT) => {
  const targetCardId = SEATS.flatMap(x => s[`${x}Battlefield`]).find(c => c.name === at).instanceId;
  return settle(announce(s, seat, name, { targetCardId, targetCardIds: [targetCardId] }));
};
/** The end of `seat`'s turn. */
const endTurn = (s, seat = s.activePlayer) => {
  let next = { ...s, activePlayer: seat, priorityPlayer: seat, currentPhase: 'end', stack: [] };
  for (let i = 0; i < 6 && next.activePlayer === seat; i++) next = progressPhase(next);
  return runStateBasedActions(next);
};
const leaves = (s, name, to = 'graveyard') => runStateBasedActions(applyMutations(s, [{ type: 'MOVE_CARD', cardId: idOf(s, name), to }], 'ai'));
const board = (hands, bf = {}) => table(Object.fromEntries(SEATS.map(seat => [seat, { hand: hands[seat] || [], bf: bf[seat] || [], lib: ['Forest', 'Forest'] }])));

describe('Control Magic and a later effect', () => {
  const held = more => cast(board({ ai: ['Control Magic'], ai2: ['Act of Treason'], ...more }, { ai3: [GIANT] }), 'ai', 'Control Magic');

  it('Act of Treason takes the creature for the turn, untapped and with haste; then Control Magic has it again', () => {
    const s = cast(held(), 'ai2', 'Act of Treason');
    expect([holder(s), giant(s).haste, giant(s).summoningSickness, giant(s).tapped]).toEqual(['ai2', true, false, false]);
    expect(holder(runStateBasedActions(s))).toBe('ai2');
    const after = endTurn(s);
    expect([holder(after), giant(after).summoningSickness, !!giant(after).haste]).toEqual(['ai', true, false]);
    expect(after.logHistory.join('\n')).toMatch(/"Hill Giant" returns to AI as a control effect ends/);
  });

  it('Control Magic gone in between: it goes to its owner at the end of the turn', () => {
    const s = leaves(cast(held(), 'ai2', 'Act of Treason'), 'Control Magic');
    expect([holder(s), holder(endTurn(s))]).toEqual(['ai2', 'ai3']);
  });

  it('Homeward Path gives it back to its owner for good, and a new Control Magic takes it again', () => {
    const s = held({ ai: ['Control Magic', 'Mind Control'] });
    const path = card('Homeward Path', 'ai3'), there = { ...s, ai3Battlefield: [path], activePlayer: 'ai3', priorityPlayer: 'ai3' };
    const back = settle(actAs(there, { type: 'ACTIVATE_ABILITY', cardId: path.instanceId, abilityIndex: 1 }, 'ai3'));
    expect([holder(back), holder(endTurn(back)), holder(leaves(back, 'Control Magic'))]).toEqual(['ai3', 'ai3', 'ai3']);
    expect(holder(cast(back, 'ai', 'Mind Control'))).toBe('ai');
  });

  it('an Aura put on during a turn theft is the later one and wins', () => {
    const s = cast(board({ ai: ['Act of Treason'], ai2: ['Control Magic'] }, { ai3: [GIANT] }), 'ai', 'Act of Treason');
    const taken = cast(s, 'ai2', 'Control Magic');
    expect([holder(taken), holder(endTurn(taken, 'ai')), holder(leaves(taken, 'Control Magic'))]).toEqual(['ai2', 'ai2', 'ai']);
  });

  it("an Aura on a creature its controller already has lets a later theft win", () => {
    const s = cast(board({ ai3: ['Control Magic'], ai2: ['Act of Treason'] }, { ai3: [GIANT] }), 'ai3', 'Control Magic');
    const stolen = cast(s, 'ai2', 'Act of Treason');
    expect([holder(s), holder(stolen), holder(endTurn(stolen))]).toEqual(['ai3', 'ai2', 'ai3']);
  });
});

describe('a creature taken for good, then borrowed', () => {
  const agent = () => {
    const s = settle(announce(board({ ai: ['Agent of Treachery'], ai2: ['Act of Treason'], ai3: ['Act of Treason'] }, { ai3: [GIANT] }), 'ai', 'Agent of Treachery'));
    return holder(s) === 'ai' ? s : applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: idOf(s, GIANT), controller: 'ai' }], 'ai');
  };

  it.each(['ai2', 'ai3'])('goes back to the player who had taken it, not to its owner (%s borrows)', seat => {
    const s = cast(agent(), seat, 'Act of Treason');
    expect([holder(s), holder(endTurn(s))]).toEqual([seat, 'ai']);
  });

  it('the same when the borrowing lasts as long as a permanent does', () => {
    const s = agent(), sower = card('Sower of Temptation', 'ai2');
    const taken = applyMutations({ ...s, ai2Battlefield: [sower] }, [{ type: 'GAIN_CONTROL', cardId: idOf(s, GIANT), controller: 'ai2', sourceId: sower.instanceId }], 'ai2');
    expect([holder(taken), holder(leaves(taken, 'Sower of Temptation'))]).toEqual(['ai2', 'ai']);
  });

  it('and when it lasts until the end of the borrower\'s next turn (Treasure Nabber)', () => {
    const s = agent(), until = turnOrdinal({ ...s, activePlayer: 'ai2' }) + SEATS.length;
    const taken = applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: idOf(s, GIANT), controller: 'ai2', duration: 'endOfYourNextTurn', untilOrdinal: until }], 'ai2');
    const first = endTurn(taken, 'ai2'), second = endTurn({ ...first, turnNumber: (Number(s.turnNumber) || 1) + 1 }, 'ai2');
    expect([holder(taken), holder(first), holder(second)]).toEqual(['ai2', 'ai2', 'ai']);
  });

  it("a card put onto the battlefield from another player's graveyard is that player's to get back", () => {
    const s = cast(board({ ai2: ['Act of Treason'] }, { ai: [card(GIANT, 'ai3')] }), 'ai2', 'Act of Treason');
    expect([holder(s), holder(endTurn(s))]).toEqual(['ai2', 'ai']);
  });

  it('a creature borrowed from its owner still goes home, and one borrowed and then taken for good stays', () => {
    const s = cast(board({ ai2: ['Act of Treason'] }, { ai3: [GIANT] }), 'ai2', 'Act of Treason');
    expect(holder(endTurn(s))).toBe('ai3');
    expect(holder(endTurn(applyMutations(s, [{ type: 'GAIN_CONTROL', cardId: idOf(s, GIANT), controller: 'ai2' }], 'ai2')))).toBe('ai2');
  });

  it('its taker gone from the game: the creature is its owner\'s again when the borrowing ends', () => {
    const s = cast(agent(), 'ai2', 'Act of Treason');
    const out = { ...s, seats: { ...s.seats, ai: { ...s.seats.ai, eliminated: { turn: 1 } } } };
    expect(holder(settleLinkedControl(out, { endOfTurn: true }))).toBe('ai3');
  });
});
