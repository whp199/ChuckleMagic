// EDHREC cluster 443 — expend. Wandertale Mentor: "Whenever you expend 4,
// put a +1/+1 counter on this creature." Trailtracker Scout: "Whenever you
// expend 8, return up to one target permanent card from your graveyard to
// your hand." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-expend-443.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ex_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, c) => act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId });
const counter = (s, seat, id) => (s[seat + 'Battlefield'] || []).find(c => c.instanceId === id)?.counters?.['+1/+1'] || 0;

describe('Expend (EDHREC cluster 443)', () => {
  it.each(ENGINE)('%s: Wandertale Mentor grows once, on the cast that spends the fourth mana this turn', who => {
    const mentor = card('Wandertale Mentor', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), ring = card('Sol Ring', who);
    let s = table(who, { [who + 'Battlefield']: [mentor], [who + 'Hand']: [bears, giant, ring], [who + 'ManaPool']: pool({ G: 2, R: 4, C: 1 }) });
    s = cast(s, who, bears);
    expect([s.spellsCastThisTurn[who].mana, counter(s, who, mentor.instanceId)]).toEqual([2, 0]);
    s = cast(s, who, giant);
    expect([s.spellsCastThisTurn[who].mana, counter(s, who, mentor.instanceId)]).toEqual([6, 1]);
    s = cast(s, who, ring);
    expect([s.spellsCastThisTurn[who].mana, counter(s, who, mentor.instanceId)]).toEqual([7, 1]);
  });

  it.each(ENGINE)('%s: Trailtracker Scout returns a permanent card on the cast that spends the eighth mana', who => {
    const scout = card('Trailtracker Scout', who), giant = card('Hill Giant', who), angel = card('Serra Angel', who), dead = card('Grizzly Bears', who);
    let s = table(who, { [who + 'Battlefield']: [scout], [who + 'Hand']: [giant, angel], [who + 'Graveyard']: [dead], [who + 'ManaPool']: pool({ R: 4, W: 5 }) });
    s = cast(s, who, giant);
    expect(s[who + 'Hand'].map(c => c.name)).toEqual(['Serra Angel']);
    s = cast(s, who, angel);
    expect([s.spellsCastThisTurn[who].mana, s[who + 'Hand'].map(c => c.name), s[who + 'Graveyard'].length]).toEqual([9, ['Grizzly Bears'], 0]);
  });

  it('an opponent\'s spending does not count', () => {
    const mentor = card('Wandertale Mentor', 'ai'), giant = card('Hill Giant', 'ai2');
    const s = cast(table('ai2', { aiBattlefield: [mentor], ai2Hand: [giant], ai2ManaPool: pool({ R: 4 }) }), 'ai2', giant);
    expect([s.spellsCastThisTurn.ai2.mana, counter(s, 'ai', mentor.instanceId)]).toEqual([4, 0]);
  });
});
