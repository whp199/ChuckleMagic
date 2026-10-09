// EDHREC cluster 460 — Mauhúr, Uruk-hai Captain: "If one or more +1/+1
// counters would be put on an Army, Goblin, or Orc you control, that many
// plus one +1/+1 counters are put on it instead." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mauhur-460.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { applyMutations } from '../mutations';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mh_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const plus = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId).counters['+1/+1'] || 0;

describe('Mauhúr, Uruk-hai Captain (EDHREC cluster 460)', () => {
  it.each(ENGINE)('%s: one more +1/+1 counter on its controller\'s Goblin and on itself (an Orc); none more on a Bear or an opponent\'s Goblin', who => {
    const foe = foeOf(who), mauhur = card('Mauhúr, Uruk-hai Captain', who), goblin = card('Goblin Guide', who), bears = card('Grizzly Bears', who), theirs = card('Goblin Guide', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [mauhur, goblin, bears], [foe + 'Battlefield']: [theirs] };
    const put = (st, c) => applyMutations(st, [{ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: '+1/+1', amount: 2 }], who, {});
    let n = put(s, goblin); n = put(n, bears); n = put(n, mauhur); n = put(n, theirs);
    expect([plus(n, who, goblin), plus(n, who, bears), plus(n, who, mauhur), plus(n, foe, theirs)]).toEqual([3, 2, 3, 2]);
  });
});
