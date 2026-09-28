// EDHREC cluster 185 — watchers and counters: Hydra's Growth doubling its
// host's +1/+1 counters, Aerith Gainsborough's death sweep over legendary
// creatures, The Council of Four's "second card / second spell during their
// turn", and Manabarbs on any land tapped for mana. Every oracle string is
// real Scryfall text (fixtures/edhrec-watchers-185.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-watchers-185.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { stackPendingTappedTriggers } from '../events';
import { resolveScriptedItem } from '../resolution';
import { tappedTriggerRecords, queueTappedTriggers } from '../tappedTriggers';
import { matchTriggeredAbilities } from '../abilityTriggers';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('counters', () => {
  it('Hydra\'s Growth doubles the +1/+1 counters on the creature it enchants', () => {
    const bears = card('Grizzly Bears', 'player', { counters: { '+1/+1': 3 } });
    const growth = card('Hydra\'s Growth', 'player', { attachedTo: bears.instanceId });
    const s = fourSeatState({ playerBattlefield: [bears, growth] });
    const done = applyMutations(s, toMutations(trig(growth, /upkeep/), { state: s, controller: 'player', sourceCard: growth }), 'player', ctx);
    expect(live(done, bears).counters['+1/+1']).toBe(6);
  });
  it('Aerith Gainsborough\'s death puts its counters on each legendary creature its controller has', () => {
    const aerith = card('Aerith Gainsborough', 'player', { counters: { '+1/+1': 3 } });
    const isamaru = card('Isamaru, Hound of Konda', 'player'), bears = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [aerith, isamaru, bears] });
    const dead = applyMutations(s, [{ type: 'MOVE_CARD', cardId: aerith.instanceId, to: 'graveyard', destroy: true }], 'player', ctx);
    const done = resolve(dead, stackedBy(dead, 'Aerith Gainsborough')[0]);
    expect(live(done, isamaru).counters['+1/+1']).toBe(3);
    expect(live(done, bears).counters['+1/+1'] || 0).toBe(0);
  });
});

describe('The Council of Four', () => {
  const council = () => card('The Council of Four', 'player');
  it('the second card a player draws during their own turn, not on someone else\'s', () => {
    const c = council();
    const on = (active, drawIndex) => matchTriggeredAbilities(c, 'draw', { controller: 'player', subjectController: 'ai', state: fourSeatState({ activePlayer: active }), drawIndex }).length;
    expect([on('ai', 2), on('ai', 1), on('ai2', 2)]).toEqual([1, 0, 0]);
  });
  it('the second spell a player casts during their own turn, not every spell', () => {
    const c = council();
    const on = (active, castOrdinal) => matchTriggeredAbilities(c, 'cast', { controller: 'player', subjectController: 'ai', subject: card('Lightning Bolt', 'ai'), state: fourSeatState({ activePlayer: active }), castOrdinal }).length;
    expect([on('ai', 2), on('ai', 1), on('ai', 3), on('ai2', 2)]).toEqual([1, 0, 0, 0]);
  });
});

describe('Manabarbs', () => {
  it('a land tapped for mana hurts its controller, whoever controls Manabarbs; a land tapped otherwise does not', () => {
    const barbs = card('Manabarbs', 'player'), forest = card('Forest', 'ai', { tapped: true });
    const s = fourSeatState({ playerBattlefield: [barbs], aiBattlefield: [forest] });
    expect(tappedTriggerRecords(s, [forest.instanceId])).toHaveLength(0);
    const stacked = stackPendingTappedTriggers(queueTappedTriggers(s, tappedTriggerRecords(s, [forest.instanceId], { forMana: true })), ctx);
    const item = stackedBy(stacked, 'Manabarbs')[0];
    expect(item.controller).toBe('player');
    const done = resolve(stacked, item);
    expect([done.aiLife, done.playerLife]).toEqual([s.aiLife - 1, s.playerLife]);
  });
});
