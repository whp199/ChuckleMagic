import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-crimes-293.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { findPermanent } from '../seats';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const cast = (s, who, c, extra = {}) => drain(act({ ...s, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));

describe('the reads (EDHREC cluster 293)', () => {
  it('reads the crime triggers', () => {
    for (const name of ['Magda, the Hoardmaster', 'Gisa, the Hellraiser', 'Vadmir, New Blood', 'Patrolling Peacemaker', 'Forsaken Miner']) {
      const trigger = compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered' && /crime/.test(a.trigger || ''));
      expect(triggerEventsOf(trigger.trigger), name).toEqual(['crimeCommitted']);
    }
    expect(compileAbilities(card('Magda, the Hoardmaster', 'ai')).find(a => /crime/.test(a.trigger || '')).oncePerTurn).toBeTruthy();
  });
});

describe('crimes (EDHREC cluster 293)', () => {
  it.each(ENGINE)("%s: a Bolt at an opponent's creature is a crime — Magda's Treasure once a turn, Gisa's Zombies, Vadmir's counter", who => {
    const foe = foeOf(who), magda = card('Magda, the Hoardmaster', who), gisa = card('Gisa, the Hellraiser', who), vadmir = card('Vadmir, New Blood', who);
    const bolt = card('Lightning Bolt', who), bolt2 = card('Lightning Bolt', who), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const s0 = board(who, { [who + 'Battlefield']: [magda, gisa, vadmir], [who + 'Hand']: [bolt, bolt2], [who + 'ManaPool']: pool({ R: 2 }), [foe + 'Battlefield']: [bears, giant] });
    const s1 = cast(s0, who, bolt, { targetCardId: bears.instanceId });
    expect(s1.logHistory.some(l => /commits a crime/.test(l))).toBe(true);
    expect(tokens(s1, who, /Treasure/)).toHaveLength(1);
    expect(tokens(s1, who, /Treasure/)[0].tapped).toBe(true);
    expect(tokens(s1, who, /Zombie Rogue/)).toHaveLength(2);
    expect(on(s1, vadmir.instanceId).counters['+1/+1']).toBe(1);
    // A second crime the same turn: each of these triggers only once each turn.
    const s2 = cast(s1, who, bolt2, { targetCardId: giant.instanceId });
    expect(tokens(s2, who, /Treasure/)).toHaveLength(1);
    expect(tokens(s2, who, /Zombie Rogue/)).toHaveLength(2);
    expect(on(s2, vadmir.instanceId).counters['+1/+1']).toBe(1);
  });

  it.each(ENGINE)('%s: a Bolt at an opponent is a crime; a Giant Growth on its own creature, or a spell with no target, is not', who => {
    const foe = foeOf(who), magda = card('Magda, the Hoardmaster', who), mine = card('Grizzly Bears', who);
    const growth = card('Giant Growth', who), divination = card('Divination', who), bolt = card('Lightning Bolt', who);
    const s0 = board(who, { [who + 'Battlefield']: [magda, mine], [who + 'Hand']: [growth, divination, bolt], [who + 'ManaPool']: pool({ G: 1, U: 1, R: 1, C: 6 }) });
    const s1 = cast({ ...s0, [who + 'ManaPool']: pool({ G: 1 }) }, who, growth, { targetCardId: mine.instanceId });
    const s2 = cast({ ...s1, [who + 'ManaPool']: pool({ U: 1, C: 2 }) }, who, divination);
    expect(tokens(s2, who, /Treasure/)).toHaveLength(0);
    expect(s2.logHistory.some(l => /commits a crime/.test(l))).toBe(false);
    const s3 = cast({ ...s2, [who + 'ManaPool']: pool({ R: 1 }) }, who, bolt, { targetCardId: foe });
    expect(tokens(s3, who, /Treasure/)).toHaveLength(1);
  });

  it.each(ENGINE)('%s: Forsaken Miner returns from its graveyard on its controller\'s crime, for {B}', who => {
    const foe = foeOf(who), miner = card('Forsaken Miner', who), bolt = card('Lightning Bolt', who);
    const s = cast(board(who, { [who + 'Graveyard']: [miner], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ B: 1, R: 1 }) }), who, bolt, { targetCardId: foe });
    expect(on(s, miner.instanceId)).toBeTruthy();
    expect(s[who + 'Graveyard'].map(c => c.instanceId)).not.toContain(miner.instanceId);
    expect(s[who + 'ManaPool'].B).toBe(0);
  });

  it.each(ENGINE)("%s: Patrolling Peacemaker proliferates on an opponent's crime, not its controller's", who => {
    const foe = foeOf(who), peacemaker = card('Patrolling Peacemaker', who, { counters: { '+1/+1': 2 } }), bears = card('Grizzly Bears', who), bolt = card('Lightning Bolt', foe);
    const s0 = board(who, { [who + 'Battlefield']: [peacemaker, bears], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) });
    const s1 = cast(s0, foe, bolt, { targetCardId: bears.instanceId });
    expect(on(s1, peacemaker.instanceId).counters['+1/+1']).toBe(3);
    const mine = card('Lightning Bolt', who), giant = card('Hill Giant', foe);
    const t1 = cast(board(who, { [who + 'Battlefield']: [peacemaker], [who + 'Hand']: [mine], [who + 'ManaPool']: pool({ R: 1 }), [foe + 'Battlefield']: [giant] }), who, mine, { targetCardId: giant.instanceId });
    expect(on(t1, peacemaker.instanceId).counters['+1/+1']).toBe(2);
  });
});
