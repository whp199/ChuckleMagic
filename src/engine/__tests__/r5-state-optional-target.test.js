// "Up to one target" and "any number of targets" are chosen as the spell is
// cast (CR 601.2c), and none may be the choice. Loading a match must not make
// another one for a spell that waits on the stack with none.
import { describe, it, expect } from 'vitest';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { matchReadAgain } from '../savedAbilities';
import { act, settle, table } from './r3-freeze-table.fixture';
import { perm } from './deckd.fixture';

const spell = (name, typeLine, manaCost, cmc, rulesText) => perm('ai', name, name, typeLine, { manaCost, cmc, rulesText });
const HEIGHTS = spell('Scale the Heights', 'Sorcery', '{2}{G}', 3, 'Put a +1/+1 counter on up to one target creature. You gain 2 life. You may play an additional land this turn.\nDraw a card.');
const ERUPTION = spell('Violent Eruption', 'Instant', '{1}{R}{R}{R}', 4, 'Violent Eruption deals 4 damage divided as you choose among any number of targets.\nMadness {1}{R}{R} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)');
const MURDER = spell('Murder', 'Instant', '{1}{B}{B}', 3, 'Destroy target creature.');
const board = (hand = []) => table({ ai: { bf: ['Grizzly Bears', 'Forest', 'Forest', 'Forest'], hand, lib: ['Forest', 'Forest'] }, ai2: { bf: ['Serra Angel'] } });
const loaded = s => matchReadAgain(JSON.parse(JSON.stringify(s)), { playable: canRestorePendingRequests });
const waiting = card => ({ ...board(), stack: [{ instanceId: 'stack_1', controller: 'ai', card, targetCardId: null }] });

describe('a spell that was cast with no target on purpose', () => {
  it('Scale the Heights does the same after saving and loading as without', () => {
    const cast = act(board([HEIGHTS]), 'ai', { type: 'CAST_SPELL', cardId: HEIGHTS.instanceId });
    expect(cast.stack).toHaveLength(1);
    const [on, back] = [settle(cast), settle(loaded(cast))];
    expect(back.logHistory).toEqual(on.logHistory);
    expect([back.aiLife, back.aiHand.length, back.aiBattlefield.every(c => !c.counters['+1/+1'])]).toEqual([42, 1, true]);
  });
  it.each([['up to one', HEIGHTS], ['any number of targets', ERUPTION]])('"%s": the spell on the stack is left as it was', (_, card) => {
    expect(loaded(waiting(card)).stack).toEqual(waiting(card).stack);
  });
  it('one that needs its target is still given it', () => {
    const s = waiting(MURDER);
    expect(loaded(s).stack[0].targetCardId).toBe(s.ai2Battlefield[0].instanceId);
  });
});
