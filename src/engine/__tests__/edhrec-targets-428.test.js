// EDHREC cluster 428 — targets controlled by different players: Run Away
// Together's two creatures, returned to their owners' hands, each chosen from
// a different player's battlefield. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-targets-428.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { fixedTargetSelection } from '../fixedTargets';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_tg_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('targets controlled by different players (EDHREC cluster 428)', () => {
  it.each(ENGINE)('%s: Run Away Together returns two creatures of different players, and refuses two of one player', who => {
    const [foe, other] = SEATS.filter(s => s !== who);
    const run = card('Run Away Together', who), giant = card('Hill Giant', foe), angel = card('Serra Angel', foe), bears = card('Grizzly Bears', other);
    const s = table(who, { [who + 'Hand']: [run], [who + 'ManaPool']: pool({ U: 1, C: 1 }), [foe + 'Battlefield']: [giant, angel], [other + 'Battlefield']: [bears] });
    expect(fixedTargetSelection(s, run, who, [giant.instanceId, bears.instanceId])).toBe(true);
    expect(fixedTargetSelection(s, run, who, [giant.instanceId, angel.instanceId])).toBe(false);
    const done = act(s, who, { type: 'CAST_SPELL', cardId: run.instanceId, targetCardIds: [angel.instanceId, bears.instanceId] });
    expect([done[foe + 'Hand'].map(c => c.name), done[other + 'Hand'].map(c => c.name), done[foe + 'Battlefield'].map(c => c.name)])
      .toEqual([['Serra Angel'], ['Grizzly Bears'], ['Hill Giant']]);
    // Two of one player's creatures are refused at the cast.
    const refused = act(s, who, { type: 'CAST_SPELL', cardId: run.instanceId, targetCardIds: [giant.instanceId, angel.instanceId] });
    expect(refused[who + 'Hand'].map(c => c.name)).toEqual(['Run Away Together']);
  });

  it('an engine seat aims Run Away Together at the biggest creature of each of two opponents', () => {
    const run = card('Run Away Together', 'ai'), giant = card('Hill Giant', 'ai2'), angel = card('Serra Angel', 'ai2'), bears = card('Grizzly Bears', 'ai3');
    const s = table('ai', { aiHand: [run], aiManaPool: pool({ U: 1, C: 1 }), ai2Battlefield: [giant, angel], ai3Battlefield: [bears] });
    const cast = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === run.instanceId);
    expect([...(cast?.targetCardIds || [])].sort()).toEqual([angel.instanceId, bears.instanceId].sort());
  });
});
