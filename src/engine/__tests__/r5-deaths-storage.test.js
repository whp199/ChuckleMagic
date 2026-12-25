// CR 502.3, 503.1a, 603.4: the land kept tapped in the untap step is still tapped as the upkeep begins.
import { describe, it, expect } from 'vitest';
import { card, human, settle, table } from './r5-deaths-table.fixture';
import { progressPhase } from '../../services/gameEngine';
import { beginPhaseTriggers } from '../mutations';
import { resumeRequest } from '../requests';

const land = (name, seat, tapped) => card(name, seat, { tapped, counters: { storage: 2 } });
const FIVE = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
const turnOf = (name, seat, before, answer) => {
  const base = table({ [seat]: { bf: [land(name, seat, true)], lib: FIVE } }, { currentPhase: 'cleanup', activePlayer: before, priorityPlayer: null });
  let s = progressPhase(seat === 'player' ? human(base, 'player') : base);
  if (s.pendingResolutionChoice) { const r = resumeRequest({ ...s, pendingResolutionChoice: null }, s.pendingResolutionChoice, answer); s = r.state || r; }
  for (let i = 0; i < 3 && s.currentPhase !== 'upkeep'; i++) s = progressPhase(s);
  s = settle(beginPhaseTriggers(s, { tokensData: {} }));
  const c = s[`${seat}Battlefield`][0];
  return [s.currentPhase, c.tapped, c.counters.storage];
};

describe.each(['Hollow Trees', 'Sand Silos'])('%s', name => {
  it('kept tapped by the person gets a storage counter in the upkeep', () => { expect(turnOf(name, 'player', 'ai3', 0)).toEqual(['upkeep', true, 3]); });
  it('untapped it gets none', () => { expect(turnOf(name, 'player', 'ai3', 1)).toEqual(['upkeep', false, 2]); });
});
