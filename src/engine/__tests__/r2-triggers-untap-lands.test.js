import { describe, it, expect } from 'vitest';
import { card, cast, change, fire, human, names, settle, table } from './r2-triggers.fixture';
import { resumeRequest } from '../requests';

const LANDS = ['Island', 'Forest', 'Island', 'Mountain', 'Plains'];
const board = (over = {}, lands = LANDS) => table({ ai: { bf: lands.map(n => ({ ...card(n), tapped: true })), lib: Array.from({ length: 4 }, () => card('Forest')), ...over },
  ai2: { bf: ['Hill Giant'] } }, { activePlayer: 'ai', currentPhase: 'main1' });
const tapped = s => s.aiBattlefield.filter(c => c.tapped).map(c => c.name);
const answer = (s, at) => { const q = s.pendingResolutionChoice; const r = resumeRequest({ ...s, pendingResolutionChoice: null }, q, at.map(i => q.cards[i].instanceId)); return settle(r.state || r); };
const enters = (s, name) => settle(fire({ ...s, aiBattlefield: [card(name), ...s.aiBattlefield] }, { type: 'etb', controller: 'ai', subject: card(name) }));

// CR 608.2d: what a card leaves open is chosen by its controller as it resolves.
describe('"untap up to two lands" with more tapped lands than that', () => {
  it('Cloud of Faeries asks a person which, and takes no more than two', () => {
    const s = enters(human(board(), 'ai'), 'Cloud of Faeries'), q = s.pendingResolutionChoice;
    expect([q.prompt, q.cards.length, q.min, q.max, tapped(s).length]).toEqual(['"Cloud of Faeries": choose up to 2 lands you control to untap.', 5, 0, 2, 5]);
    expect(tapped(answer(s, [2, 4]))).toEqual(['Island', 'Forest', 'Mountain']);
    expect(tapped(answer(s, []))).toEqual(LANDS);
    expect(answer(s, [0, 1, 2]).pendingResolutionChoice?.cards.length).toBe(5);
  });
  it('asks nothing when two or fewer are tapped, and the computer untaps different lands', () => {
    const few = enters(human(board({}, ['Island', 'Forest']), 'ai'), 'Cloud of Faeries');
    expect([tapped(few), few.pendingResolutionChoice]).toEqual([[], undefined]);
    expect(tapped(enters(board(), 'Cloud of Faeries'))).toEqual(['Island', 'Mountain', 'Plains']);
  });
  it('Snap asks and is put into the graveyard afterwards', () => {
    const s = cast(human(board({ hand: ['Snap'] }), 'ai'), 'Snap', { targets: ['Hill Giant'] });
    expect([names(s, 'ai2', 'hand'), s.pendingResolutionChoice.cards.length]).toEqual([['Hill Giant'], 5]);
    const done = answer(s, [1, 3]);
    expect([tapped(done), names(done, 'ai', 'gy')]).toEqual([['Island', 'Island', 'Plains'], ['Snap']]);
  });
  it('Frantic Search asks only once the discard is chosen', () => {
    const s = cast(human(board({ hand: ['Frantic Search', 'Shock', 'Plains'] }), 'ai'), 'Frantic Search'), then = s.pendingDiscardRequest.thenMutations;
    expect([s.pendingDiscardRequest.count, !!s.pendingResolutionChoice, tapped(s).length]).toEqual([2, false, 5]);
    const asked = change({ ...s, pendingDiscardRequest: null }, then);
    expect([asked.pendingResolutionChoice.sourceCardName, asked.pendingResolutionChoice.max]).toEqual(['Frantic Search', 3]);
    expect(tapped(answer(asked, [0, 1, 2]))).toEqual(['Mountain', 'Plains']);
  });
});
