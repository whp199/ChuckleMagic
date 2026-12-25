// CR 800.4k: when a player leaves the game, an effect that lasts until that player's next turn, or until a point in
// that turn, lasts until that turn would have begun. It neither ends at once nor stays for the rest of the game.
import { describe, it, expect } from 'vitest';
import { progressPhase } from '../../services/gameEngine';
import { runCleanupStep } from '../cleanupStep';
import { eliminateSeat } from '../elimination';
import { castForbiddenBySource, costAdjustmentFor } from '../statics';
import { combatPreventionReplacements } from '../combatPrevention';
import { isDetained } from '../detain';
import { activate, card, cast, table } from './r4-rests-table.fixture';

const SIX = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
// The order of turns is player, ai, ai2, ai3. `ai` makes the effect in its own turn.
const setup = zones => table(Object.fromEntries(['player', 'ai', 'ai2', 'ai3'].map(s => [s, { lib: SIX, ...(zones[s] || {}) }])));
const nextTurn = state => {
  let s = runCleanupStep({ ...state, currentPhase: 'end' });
  for (let i = 0; i < 4 && s.activePlayer === state.activePlayer; i++) s = progressPhase(s);
  return { ...s, currentPhase: 'main1' };
};
/** For each of the next turns: whose turn it is, and whether the effect is still there. */
const during = (state, holds, turns = 5) => {
  const out = [];
  let s = state;
  for (let i = 0; i < turns; i++) { s = nextTurn(s); out.push(`${s.activePlayer} ${holds(s) ? 'yes' : 'no'}`); }
  return out;
};
const forbidden = (s, name, seat, from = 'hand') => !!castForbiddenBySource(s, seat, card(name, seat), from);
const dearer = (s, name, seat) => costAdjustmentFor(card(name, seat), s, seat);

const CASES = {
  'Reflector Mage: the returned creature cannot be cast again': [
    () => cast(setup({ ai: { hand: ['Reflector Mage'] }, player: { bf: ['Hill Giant'] } }), 'Reflector Mage'),
    s => forbidden(s, 'Hill Giant', 'player')],
  'Avatar\'s Wrath: the others cast from their hands only': [
    () => cast(setup({ ai: { hand: ['Avatar\'s Wrath'] } }), 'Avatar\'s Wrath'),
    s => forbidden(s, 'Hill Giant', 'player', 'graveyard')],
  'Tax Collector: spells cost {1} more': [
    () => cast(setup({ ai: { hand: ['Tax Collector'] } }), 'Tax Collector'),
    s => dearer(s, 'Hill Giant', 'player') === 1],
  'Kiora, the Crashing Wave: the damage of a permanent is prevented': [
    () => activate(setup({ ai: { bf: [card('Kiora, the Crashing Wave', 'ai', { loyalty: 2, counters: { loyalty: 2 } })] }, player: { bf: ['Hill Giant'] } }),
      'Kiora, the Crashing Wave', /^\+1/, { targets: ['Hill Giant'] }),
    s => combatPreventionReplacements(s).length > 0],
};

describe('"until your next turn" of a player who left the game', () => {
  for (const [name, [make, holds]] of Object.entries(CASES)) {
    it(`${name}, until that turn would have begun`, () => {
      const made = make();
      expect(holds(made)).toBe(true);
      expect(during(eliminateSeat(made, 'ai', 'life'), holds)).toEqual(['ai2 yes', 'ai3 yes', 'player yes', 'ai2 no', 'ai3 no']);
      expect(during(made, holds, 4)).toEqual(['ai2 yes', 'ai3 yes', 'player yes', 'ai no']);
    });
  }
  it('Single Combat: "until the end of your next turn" ends at the same point', () => {
    const s = cast(setup({ ai: { hand: ['Single Combat'] } }), 'Single Combat');
    const holds = x => forbidden(x, 'Hill Giant', 'player');
    expect(during(eliminateSeat(s, 'ai', 'life'), holds, 4)).toEqual(['ai2 yes', 'ai3 yes', 'player yes', 'ai2 no']);
    expect(during(s, holds, 5)).toEqual(['ai2 yes', 'ai3 yes', 'player yes', 'ai yes', 'ai2 no']);
  });
  it('a creature that was detained stays detained until then', () => {
    const s = cast(setup({ ai: { hand: ['Lyev Skyknight'] }, player: { bf: ['Hill Giant'] } }), 'Lyev Skyknight');
    const holds = x => isDetained(x, x.playerBattlefield.find(c => c.name === 'Hill Giant'));
    expect(holds(s)).toBe(true);
    expect(during(eliminateSeat(s, 'ai', 'life'), holds, 4)).toEqual(['ai2 yes', 'ai3 yes', 'player yes', 'ai2 no']);
  });
  it('an extra turn of somebody else does not end it early', () => {
    const [make, holds] = CASES['Reflector Mage: the returned creature cannot be cast again'];
    const s = { ...eliminateSeat(make(), 'ai', 'life'), extraTurns: [{ id: 'x1', seat: 'ai3', source: 'Time Warp' }] };
    expect(during(s, holds, 5)).toEqual(['ai3 yes', 'ai2 yes', 'ai3 yes', 'player yes', 'ai2 no']);
  });
});
