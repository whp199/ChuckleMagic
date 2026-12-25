// CR 601.2c: the target is chosen as the spell is cast, and asked for once. CR 608.2h: the number is counted as it resolves.
import { describe, it, expect } from 'vitest';
import { cast, human, table } from './r5-deaths-table.fixture';
import { resolveScriptedItem } from '../resolution';

const zones = spell => ({ bf: ['Grizzly Bears', 'Hill Giant', 'Mountain'], hand: [spell] });
const airDamage = s => s.ai3Battlefield[0].damageMarked || 0;

describe.each([['Massive Raid', 2], ['Spire Barrage', 1]])('%s', (spell, n) => {
  it('hits the player or the creature a computer seat named', () => {
    const at = target => cast(table({ ai: zones(spell), ai3: { bf: ['Air Elemental'] } }), spell, { targets: [target] });
    const start = table().ai3Life, face = at('ai3'), body = at('Air Elemental');
    expect([face.ai3Life, face.ai2Life, airDamage(face), body.ai3Life, airDamage(body)]).toEqual([start - n, start, 0, start, n]);
  });
  it('does not ask the person a second time', () => {
    const s = human(table({ player: zones(spell), ai3: { bf: ['Air Elemental'] } }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const item = target => ({ instanceId: 'stack_1', controller: 'player', targetCardId: target, countered: false, card: s.playerHand[0] });
    const resolve = target => resolveScriptedItem({ ...s, playerHand: [], stack: [item(target)] }, item(target), { tokensData: {} });
    const r = resolve('ai3');
    expect([r.requests, r.state?.ai3Life]).toEqual([undefined, s.ai3Life - n]);
    // Without a target on the stack (an older saved game) the question is still asked as it resolves.
    expect(resolve(null).requests?.[0].type).toBe('chooseOne');
  });
});
