// The look for forgotten seat names itself (vitest.seat-names.js): the engine
// is loaded with it, it sees a field that is not in mirror.js's lists, and it
// keeps quiet about words that only look like a seat.
import { describe, it, expect } from 'vitest';
import { strayed } from '../../../vitest.seat-names.js';
import { SIDE_VALUE_KEYS, viewFor, swapAction } from '../mirror';
import { computeStatics } from '../statics';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { table, card, walker, activate } from './r3-seats.fixture';

const WAYS_IN = {
  'a table seen from another seat': s => viewFor(s, 'ai2'),
  'an action taken on that view': s => swapAction({ type: 'PASS', newField: s.newField }, 'ai2', 'ai'),
  'the statics of a board': s => computeStatics(s),
  'a table that instructions change': s => applyMutations(s, [], 'ai', {}),
  'the instructions': s => applyMutations(table(), [{ type: 'LOG_MESSAGE', message: '', newField: s.newField }], 'ai', {}),
  'state-based actions': s => runStateBasedActions(s),
};

describe('a field that names a seat and is not registered', () => {
  for (const [what, run] of Object.entries(WAYS_IN)) it(`is noticed in ${what}`, () => {
    run(table());
    expect(strayed()).toBe(null);
    run({ ...table(), newField: 'ai3' });
    expect(strayed()).toMatch(/^"newField" names the seat "ai3"/);
  });

  it('is noticed however deep it lies, with where it was found', () => {
    computeStatics({ ...table(), pending: [{ answers: [{ whose: ['ai2'] }] }] });
    expect(strayed()).toBe('"whose" names the seat "ai2" (pending.answers.whose)');
  });

  it('is noticed as a map from seats to something, unless the map is registered', () => {
    computeStatics({ ...table(), lifeLostThisTurn: { ai2: 3 }, waiting: { ai2: 3 } });
    expect(strayed()).toBe('"waiting" is a map with the key "ai2" (waiting)');
    computeStatics({ ...table(), stack: [], turn: { lifeLostThisTurn: { ai2: 3 } } });
    expect(strayed()).toMatch(/^"lifeLostThisTurn" is a map with the key "ai2"/);
  });

  it('is not looked for in the stand-in of a reader that is watched, which would then depend on every field', () => {
    let listed = 0;
    computeStatics(new Proxy({ ...table(), newField: 'ai3' }, { ownKeys: s => { listed++; return Reflect.ownKeys(s); } }));
    expect([strayed(), listed]).toEqual([null, 0]);
  });

  it('does not take a word for a seat, nor a seat for the word', () => {
    computeStatics({ ...table(), hit: { targetKind: 'player' }, named: { name: 'ai22ab', text: 'player one', logHistory: ['ai2'], profile: { title: 'ai3' } }, target: { player: true } });
    expect(strayed()).toBe(null);
    computeStatics({ ...table(), hit: { targetKind: 'ai2' } });
    expect(strayed()).toMatch(/^"targetKind" names the seat "ai2"/);
  });
});

describe('a field taken out of the list again', () => {
  // Whose end step brings the card back (The Eternal Wanderer).
  it('is noticed as soon as a card uses it', () => {
    const wander = () => activate(table({ ai2: { bf: [walker('The Eternal Wanderer', 'ai2', 5)] }, ai3: { bf: [card('Grizzly Bears', 'ai3')] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' }),
      'The Eternal Wanderer', /Exile up to one/, { targets: ['Grizzly Bears'], seat: 'ai2' });
    wander();
    expect(strayed()).toBe(null);
    SIDE_VALUE_KEYS.delete('endOf');
    try { wander(); } finally { SIDE_VALUE_KEYS.add('endOf'); }
    expect(strayed()).toMatch(/^"endOf" names the seat "ai3"/);
  });
});
