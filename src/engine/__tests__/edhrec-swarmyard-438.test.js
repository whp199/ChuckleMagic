// EDHREC cluster 438 — Swarmyard Massacre: "Create two 1/1 green Squirrel
// creature tokens. Then each creature that isn't an Insect, Rat, Spider, or
// Squirrel gets -1/-1 until end of turn for each creature you control that's
// an Insect, Rat, Spider, or Squirrel." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-swarmyard-438.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { effectiveStats } from '../statics';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_sm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));

describe('Swarmyard Massacre (EDHREC cluster 438)', () => {
  it.each(ENGINE)('%s: with a Giant Spider and the two new Squirrels, every other creature gets -3/-3', who => {
    const [foe] = SEATS.filter(s => s !== who);
    const massacre = card('Swarmyard Massacre', who), spider = card('Giant Spider', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', foe);
    const s = table(who, { [who + 'Hand']: [massacre], [who + 'ManaPool']: pool({ B: 2, C: 3 }), [who + 'Battlefield']: [spider, bears], [foe + 'Battlefield']: [giant] });
    const done = act(s, who, { type: 'CAST_SPELL', cardId: massacre.instanceId });
    const mine = done[who + 'Battlefield'];
    expect(mine.filter(c => c.isToken && /Squirrel/.test(c.typeLine)).map(c => effectiveStats(done, c).power)).toEqual([1, 1]);
    expect(effectiveStats(done, mine.find(c => c.instanceId === spider.instanceId)).toughness).toBe(4);
    expect([mine.some(c => c.instanceId === bears.instanceId), done[foe + 'Battlefield'].some(c => c.instanceId === giant.instanceId)]).toEqual([false, false]);
    expect(done[who + 'Graveyard'].map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Swarmyard Massacre']);
  });
});
