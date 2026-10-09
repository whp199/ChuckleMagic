// EDHREC cluster 448 — Hydra Broodmaster: "{X}{X}{G}: Monstrosity X." and
// "When this creature becomes monstrous, create X X/X green Hydra creature
// tokens." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-broodmaster-448.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_hb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Hydra Broodmaster (EDHREC cluster 448)', () => {
  it.each(ENGINE)('%s: monstrosity 3 makes three 3/3 green Hydras, and a second activation nothing', who => {
    const brood = card('Hydra Broodmaster', who), ability = compileAbilities(brood).find(a => a.effects?.[0]?.kind === 'monstrosity');
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [brood], [who + 'ManaPool']: pool({ G: 2, C: 8 }) };
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: brood.instanceId, abilityId: ability.id, xValue: 3 });
    const hydras = done[who + 'Battlefield'].filter(c => c.isToken && /Hydra/.test(c.name));
    expect(hydras.map(c => [Number(c.power), Number(c.toughness)])).toEqual([[3, 3], [3, 3], [3, 3]]);
    expect(done[who + 'Battlefield'].find(c => c.instanceId === brood.instanceId).counters['+1/+1']).toBe(3);
    const again = act(done, who, { type: 'ACTIVATE_ABILITY', cardId: brood.instanceId, abilityId: ability.id, xValue: 1 });
    expect(again[who + 'Battlefield'].filter(c => c.isToken && /Hydra/.test(c.name))).toHaveLength(3);
  });
});
