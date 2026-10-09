// EDHREC cluster 434 — Wedding Ring: "Whenever an opponent who controls an
// artifact named Wedding Ring draws a card during their turn, you draw a
// card. Whenever an opponent who controls an artifact named Wedding Ring
// gains life during their turn, you gain that much life." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-wedding-434.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_wr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const of = (name, who, n) => Array.from({ length: n }, () => card(name, who));
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || SEATS.find(s => s !== who);
const married = (who, active, foeRing = true) => {
  const foe = foeOf(who);
  return { ...fourSeatState({ activePlayer: active, priorityPlayer: active, currentPhase: 'main1' }),
    ...Object.fromEntries(SEATS.map(s => [s + 'Library', of('Plains', s, 5)])),
    [who + 'Battlefield']: [card('Wedding Ring', who)], ...(foeRing ? { [foe + 'Battlefield']: [card('Wedding Ring', foe, { isToken: true })] } : {}) };
};
const fire = (s, foe, muts) => drain(applyMutations(s, muts, foe, { forceStackTriggers: true }));

describe('Wedding Ring (EDHREC cluster 434)', () => {
  it.each(ENGINE)('%s: the married opponent draws on their turn, and its controller draws too', who => {
    const foe = foeOf(who);
    const done = fire(married(who, foe), foe, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }]);
    expect([done[foe + 'Hand'].length, done[who + 'Hand'].length]).toEqual([1, 1]);
    // Not on their turn; nor an opponent without a Ring.
    expect(fire(married(who, who), foe, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }])[who + 'Hand']).toHaveLength(0);
    expect(fire(married(who, foe, false), foe, [{ type: 'DRAW_CARDS', controller: foe, amount: 1 }])[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: the married opponent gains 3 life on their turn, and its controller gains 3', who => {
    const foe = foeOf(who);
    const done = fire(married(who, foe), foe, [{ type: 'CHANGE_LIFE', target: foe, amount: 3 }]);
    expect([done[foe + 'Life'], done[who + 'Life']]).toEqual([43, 43]);
    expect(fire(married(who, who), foe, [{ type: 'CHANGE_LIFE', target: foe, amount: 3 }])[who + 'Life']).toBe(40);
  });
});
