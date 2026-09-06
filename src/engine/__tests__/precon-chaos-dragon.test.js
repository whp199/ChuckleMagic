import { afterEach, describe, it, expect, vi } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { beginPhaseTriggers, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { attackOptionsFor, declareAttackers } from '../attackers';
import { apnapOrder } from '../seats';
import { viewFor, fromView } from '../mirror';
import * as gameEngine from '../../services/gameEngine';

afterEach(() => vi.restoreAllMocks());
const setup = (side = 'ai2') => {
  const s = podState(); s.activePlayer = side; s.currentPhase = 'beginCombat';
  s[`${side}Battlefield`] = [card('Chaos Dragon', side)];
  return s;
};
const rollFor = (s, values) => {
  const spy = vi.spyOn(gameEngine, 'rollDice');
  for (const side of apnapOrder(s)) spy.mockReturnValueOnce(Array.isArray(values[side]) ? values[side] : [values[side]]);
  return spy;
};
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};

describe('Chaos Dragon multiplayer combat rolls', () => {
  it.each(seats)('%s rolls with all three opponents and cannot attack opponents tied for highest', side => {
    const s = setup(side); const others = seats.filter(id => id !== side);
    const values = Object.fromEntries(seats.map(id => [id, 15])); values[others[2]] = 5;
    const spy = rollFor(s, values);
    const pending = beginPhaseTriggers(s);
    expect(pending.stack).toHaveLength(1);
    expect(spy).not.toHaveBeenCalled();
    const done = resolve(pending);
    expect(spy).toHaveBeenCalledTimes(4);
    expect(done[`${side}Battlefield`][0].cantAttackSeats).toEqual(expect.arrayContaining(others.slice(0, 2)));
    for (const other of others) done[`${other}Battlefield`] = [{ instanceId: `${other}_walker`, owner: other,
      name: 'Walker', typeLine: 'Planeswalker', loyalty: '5' }];
    const options = attackOptionsFor(done, side, done[`${side}Battlefield`][0]);
    expect(options.map(o => o.defender)).toEqual([others[2], others[2]]);
    expect(options[1].walkerId).toBe(`${others[2]}_walker`);
    const mirrored = viewFor(done, side);
    expect(fromView(mirrored, side)).toEqual(done);
    const main = gameEngine.progressPhase({ ...done, currentPhase: 'endCombat' });
    expect(main[`${side}Battlefield`][0].cantAttackSeats).toBeUndefined();
  });

  it('has no restriction when its controller rolls strictly highest', () => {
    const s = setup(); rollFor(s, { ai2: 20, ai3: 10, player: 15, ai: 19 });
    const done = resolve(beginPhaseTriggers(s));
    expect(attackOptionsFor(done, 'ai2', done.ai2Battlefield[0])).toHaveLength(3);
  });

  it('stays home when every opponent ties for highest, despite its must-attack ability', () => {
    const s = setup(); rollFor(s, { ai2: 1, ai3: 20, player: 20, ai: 20 });
    const done = resolve(beginPhaseTriggers(s)); done.currentPhase = 'declareAttackers';
    const declared = declareAttackers(done, 'ai2', []);
    expect(declared.state.ai2Battlefield[0].attacking).not.toBe(true);
    expect(attackOptionsFor(done, 'ai2', done.ai2Battlefield[0])).toEqual([]);
  });

  it('applies each roller’s replacement and stacks the roll triggers after the restriction is set', () => {
    const s = setup();
    for (const side of seats) s[`${side}Battlefield`].push(card('Vrondiss, Rage of Ancients', side));
    s.playerBattlefield.push(card('Barbarian Class', 'player'));
    const spy = rollFor(s, { ai2: 15, ai3: 2, player: [1, 20], ai: 3 });
    const done = resolve(beginPhaseTriggers(s));
    expect(spy.mock.calls.map(c => c[0])).toEqual([1, 1, 2, 1]);
    expect(done.ai2Battlefield[0].cantAttackSeats).toEqual(['player']);
    expect(done.stack.map(i => i.controller)).toEqual(apnapOrder(s));
    expect(done.stack.every(i => i.card.originalCard.name === 'Vrondiss, Rage of Ancients')).toBe(true);
  });

  it('keeps restrictions from separate resolutions cumulative for this combat', () => {
    const s = setup(); rollFor(s, { ai2: 1, ai3: 20, player: 2, ai: 3 });
    const pending = beginPhaseTriggers(s); const copy = { ...pending.stack[0], instanceId: 'copy' };
    let done = resolve(pending);
    rollFor(s, { ai2: 1, ai3: 2, player: 20, ai: 3 });
    done = resolve({ ...done, stack: [copy] });
    expect(done.ai2Battlefield[0].cantAttackSeats).toEqual(['ai3', 'player']);
  });

  it('rolls even if the Dragon leaves in response, but a new battlefield object keeps no old restriction', () => {
    const s = setup(); rollFor(s, { ai2: 1, ai3: 20, player: 2, ai: 3 });
    const pending = beginPhaseTriggers(s);
    const gone = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: s.ai2Battlefield[0].instanceId, to: 'graveyard' }], 'ai2');
    const done = resolve(gone);
    expect(done.ai2Battlefield).toEqual([]);
    expect(done.logHistory.filter(l => l.startsWith('[Dice]'))).toHaveLength(4);
    done.ai2Graveyard[0].cantAttackSeats = ['ai3'];
    const returned = applyMutations(done, [{ type: 'MOVE_CARD', cardId: s.ai2Battlefield[0].instanceId, to: 'battlefield' }], 'ai2');
    expect(returned.ai2Battlefield[0].cantAttackSeats).toBeUndefined();
  });

  it('does not roll on an opponent’s turn or for a countered trigger', () => {
    const s = setup(); const spy = rollFor(s, { ai2: 1, ai3: 2, player: 3, ai: 4 });
    expect(beginPhaseTriggers({ ...s, activePlayer: 'ai3' }).stack).toEqual([]);
    const pending = beginPhaseTriggers(s); pending.stack[0].countered = true;
    expect(resolve(pending).ai2Battlefield[0].cantAttackSeats).toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
  });
});
