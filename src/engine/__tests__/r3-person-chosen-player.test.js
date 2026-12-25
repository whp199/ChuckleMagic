// A player the person still has to choose: the effect waits in the question.
// Caldera Pyremaw's "deals damage equal to its power to target opponent" dealt
// 1 for every power, and what happens "when this creature transforms into …"
// was never aimed at anybody.
import { describe, it, expect } from 'vitest';
import { card, table, fires, resolve } from './r3-person.fixture';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';

const ctx = { tokensData: {} };

describe('damage counted after the counter, for the opponent a person chooses', () => {
  const cast = (counters) => {
    const s = table({ player: { bf: [card('Caldera Pyremaw', 'player', { counters })] } }, { currentPhase: 'main1' });
    return fires(s, 'Caldera Pyremaw', { type: 'cast', subject: card('Shock') });
  };
  it.each([[{}, 4], [{ '+1/+1': 2 }, 6], [{ '-1/-1': 4 }, 0]])('Caldera Pyremaw with %j deals %i', (counters, damage) => {
    const asked = resolve(cast(counters)).state;
    if (!damage) { expect(asked.pendingPlayerChoice).toBeFalsy(); return; }
    expect(asked.pendingPlayerChoice).toMatchObject({ among: ['ai', 'ai2', 'ai3'] });
    const done = resumeRequest({ ...asked, pendingPlayerChoice: null }, asked.pendingPlayerChoice, 'ai2', ctx).state;
    expect([done.aiLife, done.ai2Life, done.ai3Life]).toEqual([40, 40 - damage, 40]);
  });
});

describe('a trigger of a transformation', () => {
  const NAME = 'Voldaren Pariah // Abolisher of Bloodlines';
  const turn = (seat) => {
    const s = table({ [seat]: { bf: [NAME] }, ai2: { bf: ['Hill Giant'] } }, { activePlayer: seat, priorityPlayer: seat });
    const pariah = s[`${seat}Battlefield`][0];
    return applyMutations(s, [{ type: 'TRANSFORM', cardId: pariah.instanceId, enteredAt: pariah.enteredAt, count: 0 }], seat, ctx);
  };
  it('asks the person for its "target opponent" as it goes on the stack (CR 603.3d)', () => {
    const s = turn('player');
    expect(s.stack).toHaveLength(1);
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', stackItemId: s.stack[0].instanceId });
  });
  it('a computer seat is asked nothing', () => {
    const s = turn('ai');
    expect(s.stack).toHaveLength(1);
    expect(s.pendingZoneTarget).toBeFalsy();
  });
});
