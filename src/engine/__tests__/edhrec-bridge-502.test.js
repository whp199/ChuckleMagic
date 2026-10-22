// EDHREC cluster 502 — Ensnaring Bridge: "Creatures with power greater than
// the number of cards in your hand can't attack." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bridge-502.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { computeStatics } from '../statics';
import { canDeclareAttacker } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_eb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const islands = (who, n) => Array.from({ length: n }, () => card('Island', who));
const BRIDGE = 'ai2';

describe('Ensnaring Bridge (EDHREC cluster 502)', () => {
  it.each(SEATS)("%s: with two cards in the Bridge's controller's hand, Grizzly Bears may attack and Hill Giant may not", who => {
    const bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = fourSeatState({ activePlayer: who, [BRIDGE + 'Battlefield']: [card('Ensnaring Bridge', BRIDGE)], [BRIDGE + 'Hand']: islands(BRIDGE, 2),
      [who + 'Battlefield']: [...(who === BRIDGE ? [card('Ensnaring Bridge', BRIDGE)] : []), bears, giant] });
    const st = computeStatics(s);
    expect([canDeclareAttacker(bears, st).ok, canDeclareAttacker(giant, st)]).toEqual([true, { ok: false, reason: '"Hill Giant" can\'t attack ("Ensnaring Bridge").' }]);
  });

  it('three cards in that hand let Hill Giant attack; a pump past it stops it again', () => {
    const giant = card('Hill Giant', 'ai');
    const three = fourSeatState({ ai2Battlefield: [card('Ensnaring Bridge', 'ai2')], ai2Hand: islands('ai2', 3), aiBattlefield: [giant] });
    expect(canDeclareAttacker(giant, computeStatics(three)).ok).toBe(true);
    const pumped = { ...three, aiBattlefield: [{ ...giant, tempPower: 1 }] };
    expect(canDeclareAttacker(pumped.aiBattlefield[0], computeStatics(pumped)).ok).toBe(false);
  });
});
