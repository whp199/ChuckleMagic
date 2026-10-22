// EDHREC cluster 504 — Mandate of Abaddon: "Choose target creature you
// control. Destroy all creatures with power less than that creature's
// power." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mandate-504.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ma_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, target) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, targetCardId: target }, who, 'ai')).state, who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

describe('Mandate of Abaddon (EDHREC cluster 504)', () => {
  it('reads the target and the destruction under its power', () => {
    expect(compileAbilities(card('Mandate of Abaddon', 'ai'))[0].effects).toMatchObject([{ kind: 'destroyPowerBelowTarget', target: 'creature you control' }]);
  });

  it.each([...SEATS])('%s: aimed at its own Hill Giant, every creature with power under 3 dies, the Giant and a Craw Wurm stay', who => {
    const foe = SEATS.find(s => s !== who);
    const giant = card('Hill Giant', who), mandate = card('Mandate of Abaddon', who);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
      [who + 'Battlefield']: [giant, card('Llanowar Elves', who)], [who + 'Hand']: [mandate], [who + 'ManaPool']: pool({ B: 2, C: 3 }),
      [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Craw Wurm', foe)] };
    const done = drain(cast(who === 'player' ? human(s, 'player') : s, who, mandate, giant.instanceId));
    expect([done[who + 'Battlefield'].map(c => c.name), done[foe + 'Battlefield'].map(c => c.name)]).toEqual([['Hill Giant'], ['Craw Wurm']]);
  });
});
