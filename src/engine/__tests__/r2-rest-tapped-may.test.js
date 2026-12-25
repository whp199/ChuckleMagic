// "Whenever a creature you control becomes tapped, you may …": the player decides as it resolves (CR 603.5).
import { it, expect } from 'vitest';
import { table, human, life, settle, idIn } from './r2-rest.fixture';
import { applyMutations } from '../mutations';
import { stackPendingTappedTriggers } from '../events';
import { resolveScriptedItem } from '../resolution';

const tapped = (s, seat, name) => stackPendingTappedTriggers(applyMutations(s, [{ type: 'TAP_UNTAP_CARD', tapped: true, cardId: idIn(s, seat, 'Battlefield', name) }], seat, {}), {});
const counters = (s, seat) => s[`${seat}Battlefield`][0].counters?.quest || 0;

it('Quest for Renewal gets its quest counter, for a computer seat and after a person has been asked', () => {
  const zones = { bf: ['Quest for Renewal', 'Hill Giant'] };
  expect(counters(settle(tapped(table({ ai2: zones }), 'ai2', 'Hill Giant')), 'ai2')).toBe(1);
  const s = tapped(human(table({ player: zones }), 'player'), 'player', 'Hill Giant'), asked = resolveScriptedItem(s, s.stack.at(-1), {}).state;
  expect([asked.pendingResolutionChoice?.controller, counters(asked, 'player')]).toEqual(['player', 0]);
});

it('Judge of Currents: a person is asked, a computer seat takes the life, a Giant is no Merfolk', () => {
  const zones = { bf: ['Judge of Currents', 'Hill Giant'] };
  const s = tapped(human(table({ player: zones }), 'player'), 'player', 'Judge of Currents'), asked = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(asked.requests?.map(r => [r.type, r.sourceCardName])).toEqual([['mayGate', 'Judge of Currents']]);
  expect(life(settle(tapped(table({ ai2: zones }), 'ai2', 'Judge of Currents')), 'ai2')).toBe(41);
  expect(tapped(table({ ai2: zones }), 'ai2', 'Hill Giant').stack).toEqual([]);
});

it('a trigger without "you may" goes on as before', () => {
  const s = tapped(table({ ai2: { bf: ['Magda, Brazen Outlaw'] } }), 'ai2', 'Magda, Brazen Outlaw');
  expect(settle(s).ai2Battlefield.length).toBe(2);
});
