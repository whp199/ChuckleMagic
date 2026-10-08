// EDHREC cluster 429 — All Will Be One: whenever its controller puts one or
// more counters on a permanent or a player, it deals that much damage to an
// opponent, a creature an opponent controls or a planeswalker an opponent
// controls. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counters-429.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_aw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const foesOf = who => SEATS.filter(s => s !== who);
const lost = (s, who) => foesOf(who).reduce((n, seat) => n + 40 - s[seat + 'Life'], 0);
const damaged = (s, who) => foesOf(who).flatMap(seat => s[seat + 'Battlefield'] || []).reduce((n, c) => n + (Number(c.damageMarked) || 0), 0);

describe('All Will Be One (EDHREC cluster 429)', () => {
  it.each(ENGINE)('%s: two +1/+1 counters on its own Grizzly Bears deal 2 damage to the opposition, none to itself', who => {
    const awbo = card('All Will Be One', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [awbo, bears], [foesOf(who)[0] + 'Battlefield']: [card('Hill Giant', foesOf(who)[0])] });
    const done = drain(applyMutations(s, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 2 }], who, { forceStackTriggers: true }));
    expect(lost(done, who) + damaged(done, who)).toBe(2);
    expect([done[who + 'Life'], bears.damageMarked ?? 0]).toEqual([40, 0]);
  });

  it.each(ENGINE)('%s: three energy counters on its controller deal 3; counters an opponent puts deal nothing', who => {
    const awbo = card('All Will Be One', who);
    const s = table(who, { [who + 'Battlefield']: [awbo] });
    const energy = drain(applyMutations(s, [{ type: 'ADD_PLAYER_COUNTER', target: who, counterType: 'energy', amount: 3 }], who, { forceStackTriggers: true }));
    expect(lost(energy, who)).toBe(3);
    const [foe] = foesOf(who), bears = card('Grizzly Bears', foe);
    const theirs = drain(applyMutations({ ...s, [foe + 'Battlefield']: [bears] }, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 2 }], foe, { forceStackTriggers: true }));
    expect([lost(theirs, who), theirs.stack.length]).toEqual([0, 0]);
  });

  it('the human is offered only the opposition: their faces and their creatures', () => {
    const awbo = card('All Will Be One', 'player'), bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'ai');
    const s = { ...table('player', { playerBattlefield: [awbo, bears], aiBattlefield: [giant] }), seats: { ...fourSeatState().seats, player: { kind: 'human' } } };
    const placed = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '+1/+1', amount: 1 }], 'player', { forceStackTriggers: true });
    const asked = resolveScriptedItem(placed, placed.stack.at(-1), {});
    const request = asked.requests?.[0];
    expect(request.labels.some(l => /Grizzly Bears|yourself/.test(l))).toBe(false);
    const giantIndex = request.labels.findIndex(l => /Hill Giant/.test(l));
    expect(giantIndex).toBeGreaterThanOrEqual(0);
    // The table applies the chosen option's mutations as it pops the trigger.
    const done = applyMutations({ ...placed, stack: placed.stack.slice(0, -1) }, request.optionMutations[giantIndex], 'player');
    expect(done.aiBattlefield.find(c => c.instanceId === giant.instanceId)?.damageMarked).toBe(1);
  });
});
