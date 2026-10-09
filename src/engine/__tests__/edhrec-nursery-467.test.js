// EDHREC cluster 467 — Sapling Nursery: "{1}{G}, Exile this enchantment:
// Treefolk and Forests you control gain indestructible until end of turn."
// Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-nursery-467.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sn_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const indestructible = (s, c) => hasKeywordWithStatics(live(s, c), 'indestructible', computeStatics(s));

describe('Sapling Nursery (EDHREC cluster 467)', () => {
  it.each(ENGINE)("%s: exiled, it makes its controller's Treefolk and Forests indestructible until end of turn, nothing else", who => {
    const foe = who === 'ai' ? 'ai2' : 'ai', nursery = card('Sapling Nursery', who), harbinger = card('Treefolk Harbinger', who),
      forest = card('Forest', who), bears = card('Grizzly Bears', who), theirs = card('Forest', foe);
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [nursery, harbinger, forest, bears],
      [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ G: 1, C: 1 }) };
    const ability = compileAbilities(nursery).find(a => a.effects?.[0]?.kind === 'massGrant');
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: nursery.instanceId, abilityId: ability.id });
    expect([harbinger, forest, bears, theirs].map(c => indestructible(done, c))).toEqual([true, true, false, false]);
    expect(done[who + 'Exile'].map(c => c.name)).toEqual(['Sapling Nursery']);
    const nextTurn = progressPhase({ ...done, currentPhase: 'end' });
    expect([harbinger, forest].map(c => indestructible(nextTurn, c))).toEqual([false, false]);
  });
});
