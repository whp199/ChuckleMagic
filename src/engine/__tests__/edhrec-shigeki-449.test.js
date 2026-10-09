// EDHREC cluster 449 — Shigeki, Jukai Visionary: "{1}{G}, {T}, Return Shigeki
// to its owner's hand: Reveal the top four cards of your library. You may put
// a land card from among them onto the battlefield tapped. Put the rest into
// your graveyard." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-shigeki-449.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_sh_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingLibraryDig; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const names = (s, seat, zone) => (s[seat + zone] || []).map(c => c.name).sort();

describe('Shigeki, Jukai Visionary (EDHREC cluster 449)', () => {
  it('reads "Return Shigeki to its owner\'s hand" as a cost the source pays itself', () => {
    const dig = compileAbilities(card('Shigeki, Jukai Visionary', 'ai')).find(a => a.effects?.[0]?.kind === 'libraryDig');
    expect(dig.costs.map(c => c.kind)).toEqual(['mana', 'tap', 'returnToHand']);
    expect(dig.costs[2]).toMatchObject({ self: true });
  });

  it.each(ENGINE)('%s: Shigeki returns to its owner\'s hand, a land from the top four enters tapped, and the rest go to the graveyard', who => {
    const shigeki = card('Shigeki, Jukai Visionary', who), dig = compileAbilities(shigeki).find(a => a.effects?.[0]?.kind === 'libraryDig');
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [shigeki], [who + 'ManaPool']: pool({ G: 2 }),
      [who + 'Library']: ['Hill Giant', 'Forest', 'Grizzly Bears', 'Plains', 'Island'].map(n => card(n, who)) };
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: shigeki.instanceId, abilityId: dig.id });
    expect(names(done, who, 'Hand')).toEqual(['Shigeki, Jukai Visionary']);
    const land = done[who + 'Battlefield'].filter(c => /Land/.test(c.typeLine));
    expect([land.length, land.every(c => c.tapped)]).toEqual([1, true]);
    expect(done[who + 'Graveyard']).toHaveLength(3);
    expect(names(done, who, 'Library')).toEqual(['Island']);
  });
});
