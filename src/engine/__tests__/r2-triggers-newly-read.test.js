import { describe, it, expect } from 'vitest';
import { activate, card, cast, fire, human, names, settle, table } from './r2-triggers.fixture';
import { resumeRequest } from '../requests';

const HAND = ['Shock', 'Hill Giant', 'Plains', 'Forest'];
const board = (mine, over = {}) => table({ ai: mine, ai2: { hand: HAND } }, { activePlayer: 'ai', currentPhase: 'main1', ...over });
const left = s => ['ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'hand').length);

describe('"discards X cards at random" uses the X that was paid (CR 107.3a)', () => {
  it('Mind Twist and Mind Shatter', () => {
    expect(left(cast(board({ hand: ['Mind Twist'] }), 'Mind Twist', { targets: ['ai2'], xValue: 3 }))).toEqual([0, 1, 0]);
    expect(left(cast(board({ hand: ['Mind Shatter'] }), 'Mind Shatter', { targets: ['ai2'], xValue: 0 }))).toEqual([0, 4, 0]);
    expect(left(cast(board({ hand: ['Hymn to Tourach'] }), 'Hymn to Tourach', { targets: ['ai2'] }))).toEqual([0, 2, 0]);
  });
  it('Greel, Mind Raker', () => {
    expect(left(activate(board({ bf: ['Greel, Mind Raker'], hand: ['Shock', 'Plains'] }), 'Greel, Mind Raker', /random/, { targets: ['ai2'], xValue: 2 }))).toEqual([0, 2, 0]);
  });
  it('with no player named yet, a person is asked and the computer picks an opponent', () => {
    const s = cast(human(board({ hand: ['Mind Twist', 'Plains'] }), 'ai'), 'Mind Twist', { xValue: 3 }), q = s.pendingPlayerChoice;
    expect([[...q.among].sort(), left(s)]).toEqual([['ai', 'ai2', 'ai3', 'player'], [1, 4, 0]]);
    const answered = seat => { const r = resumeRequest({ ...s, pendingPlayerChoice: null }, q, seat); return left(settle(r.state || r)); };
    expect([answered('ai2'), answered('ai')]).toEqual([[1, 1, 0], [0, 4, 0]]);
    expect(cast(human(board({ hand: ['Mind Knives'] }), 'ai'), 'Mind Knives').pendingPlayerChoice.among).not.toContain('ai');
    expect(left(cast(board({ hand: ['Hymn to Tourach'] }), 'Hymn to Tourach'))).toEqual([0, 2, 0]);
  });
});

describe('a condition in front no longer hides what follows it (CR 603.4)', () => {
  const contender = top => { const c = card('Acclaimed Contender');
    return names(settle(fire(board({ bf: [c, 'White Knight'], lib: [top, 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'] }), { type: 'etb', controller: 'ai', subject: c })), 'ai', 'hand'); };
  it('Acclaimed Contender takes any Knight, Aura or Equipment, but only a legendary artifact', () => {
    expect(['White Knight', 'Pacifism', 'Bonesplitter', 'Umezawa\'s Jitte', 'Sol Ring', 'Hill Giant'].map(contender)).toEqual([['White Knight'], ['Pacifism'], ['Bonesplitter'], ['Umezawa\'s Jitte'], [], []]);
  });
  it('Furious Rise: the card exiled before may no longer be played', () => {
    const end = s => settle(fire(s, { type: 'endStep', controller: 'ai' }));
    const once = end(board({ bf: ['Furious Rise', 'Colossal Dreadmaw'], lib: ['Shock', 'Plains', 'Forest'] })), twice = end(once);
    expect([once, twice].map(s => s.aiExile.map(c => [c.name, !!c.castPermission]))).toEqual([[['Shock', true]], [['Shock', false], ['Plains', true]]]);
    expect(names(end(board({ bf: ['Furious Rise', 'Hill Giant'], lib: ['Shock'] })), 'ai', 'ex')).toEqual([]);
  });
});
