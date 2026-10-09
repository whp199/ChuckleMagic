// EDHREC cluster 479 — Gargos, Vicious Watcher: "Whenever a creature you
// control becomes the target of a spell, Gargos fights up to one target
// creature you don't control." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-gargos-479.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Gargos, Vicious Watcher (EDHREC cluster 479)', () => {
  it.each(ENGINE)("%s: an opponent's Lightning Bolt aimed at its Grizzly Bears sends Gargos to fight that opponent's Hill Giant", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', gargos = card('Gargos, Vicious Watcher', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe), bolt = card('Lightning Bolt', foe);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: foe, currentPhase: 'main1' }), [who + 'Battlefield']: [gargos, bears],
      [foe + 'Battlefield']: [giant], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) };
    const done = act(s, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    expect(done[foe + 'Graveyard'].map(c => c.name).sort()).toEqual(['Hill Giant', 'Lightning Bolt']);
    expect(done[who + 'Battlefield'].some(c => c.instanceId === gargos.instanceId)).toBe(true);
  });
});
