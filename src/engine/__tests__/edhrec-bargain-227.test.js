import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bargain-227.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, additionalCastCostOptions, additionalCastManaCost, compiledSpellEffects, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { castBargained } from '../bargain';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bg_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const treasure = owner => ({ instanceId: `${owner}_treasure_${++seq}`, owner, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true,
  rulesText: '{T}, Sacrifice this token: Add one mana of any color.', keywords: [], enteredAt: 1 });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });

describe('bargain', () => {
  it('compiles to an optional sacrifice; a "costs less if bargained" line rides the bargain branch', () => {
    const torch = card('Torch the Tower', 'ai');
    expect(compileAbilities(torch).find(a => a.keyword === 'bargain')).toMatchObject({ kind: 'additionalCost',
      costs: [{ kind: 'choice', bargain: true, declined: 1, options: [[{ kind: 'sacrifice', filter: 'artifact or enchantment or token' }], []] }] });
    const stopgap = card("Johann's Stopgap", 'ai');
    expect(compileAbilities(stopgap).some(a => a.property === 'bargainReduction')).toBe(true);
    expect(additionalCastManaCost(stopgap, fourSeatState(), 'ai', [0])).toMatchObject({ generic: -2 });
    expect(additionalCastManaCost(stopgap, fourSeatState(), 'ai', [1])).toBeNull();
    const s = fourSeatState({});
    s.aiBattlefield = [treasure('ai')];
    const [group] = additionalCastCostOptions(stopgap, s, 'ai');
    expect(group.options.map(o => o.label)).toEqual(['Bargain — sacrifice an artifact, enchantment, or token (costs {2} less)', "Don't bargain"]);
    expect(group.options[0].candidates.map(c => c.name)).toEqual(['Treasure']);
    expect(castBargained(stopgap, s, 'ai', [0])).toBe(true);
    expect(castBargained(stopgap, s, 'ai', undefined)).toBe(false);
  });

  it.each(SEATS)('%s bargains Candy Grapple away a Treasure: -5/-5 kills the 4/4 the unbargained -3/-3 would not', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const grapple = card('Candy Grapple', who);
    const t = treasure(who);
    const bears = card('Grizzly Bears', other(who), { counters: { '+1/+1': 2 } });
    s[who + 'Hand'] = [grapple]; s[who + 'Battlefield'] = [t]; s[other(who) + 'Battlefield'] = [bears];
    s[who + 'ManaPool'] = pool({ B: 1, C: 1 });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: grapple.instanceId, targetCardId: bears.instanceId,
      additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(done[who + 'Battlefield'].some(c => c.instanceId === t.instanceId)).toBe(false);
    expect(done[other(who) + 'Battlefield'].some(c => c.instanceId === bears.instanceId)).toBe(false);
    const spent = done[who + 'Graveyard'].find(c => c.instanceId === grapple.instanceId);
    expect(spent).toBeTruthy();
    expect(spent.bargained).toBeUndefined();
  });

  it('a seat that names no choice declines: the Treasure stays and the 4/4 survives', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const grapple = card('Candy Grapple', 'ai3');
    const t = treasure('ai3');
    const bears = card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } });
    s.ai3Hand = [grapple]; s.ai3Battlefield = [t]; s.aiBattlefield = [bears]; s.ai3ManaPool = pool({ B: 1, C: 1 });
    const done = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: grapple.instanceId, targetCardId: bears.instanceId }));
    expect(done.ai3Battlefield.some(c => c.instanceId === t.instanceId)).toBe(true);
    expect(done.aiBattlefield.some(c => c.instanceId === bears.instanceId)).toBe(true);
  });

  it("the discount: a bargained Johann's Stopgap costs {1}{U}", () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const stopgap = card("Johann's Stopgap", 'ai2');
    const t = treasure('ai2');
    const ring = card('Sol Ring', 'ai');
    s.ai2Hand = [stopgap]; s.ai2Battlefield = [t]; s.aiBattlefield = [ring]; s.ai2Library = [card('Island', 'ai2')];
    s.ai2ManaPool = pool({ U: 1, C: 1 });
    const unbargained = act(s, 'ai2', { type: 'CAST_SPELL', cardId: stopgap.instanceId, targetCardId: ring.instanceId, additionalCostChoices: [1] });
    expect(unbargained.stack.length).toBe(0);
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: stopgap.instanceId, targetCardId: ring.instanceId,
      additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(done.aiHand.some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(done.ai2Hand.some(c => c.name === 'Island')).toBe(true);
  });

  it('Stonesplitter Bolt bargained deals twice X; Archon\'s Glory adds flying and lifelink', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const bolt = card('Stonesplitter Bolt', 'ai');
    const t = treasure('ai');
    const bears = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 1 } });
    s.aiHand = [bolt]; s.aiBattlefield = [t]; s.ai2Battlefield = [bears]; s.aiManaPool = pool({ R: 1, C: 2 });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId, xValue: 2,
      additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(done.ai2Battlefield.some(c => c.instanceId === bears.instanceId)).toBe(false);

    const g = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const glory = card("Archon's Glory", 'ai');
    const mine = card('Grizzly Bears', 'ai');
    const t2 = treasure('ai');
    g.aiHand = [glory]; g.aiBattlefield = [mine, t2]; g.aiManaPool = pool({ W: 1 });
    const pumped = drain(act(g, 'ai', { type: 'CAST_SPELL', cardId: glory.instanceId, targetCardId: mine.instanceId,
      additionalCostChoices: [0], sacrificeIds: [t2.instanceId] }));
    const b = pumped.aiBattlefield.find(c => c.instanceId === mine.instanceId);
    const st = computeStatics(pumped);
    expect(hasKeywordWithStatics(b, 'flying', st) && hasKeywordWithStatics(b, 'lifelink', st)).toBe(true);
  });

  it.each(SEATS)('%s: High Fae Negotiator drains only when bargained', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const fae = card('High Fae Negotiator', who);
    const t = treasure(who);
    s[who + 'Hand'] = [fae]; s[who + 'Battlefield'] = [t]; s[who + 'ManaPool'] = pool({ B: 2, C: 3 });
    const life = s[who + 'Life'];
    const opp = SEATS.filter(x => x !== who);
    const bargained = drain(act(s, who, { type: 'CAST_SPELL', cardId: fae.instanceId, additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(bargained[who + 'Life']).toBe(life + 3);
    opp.forEach(o => expect(bargained[o + 'Life']).toBe(s[o + 'Life'] - 3));
    expect(bargained[who + 'Battlefield'].find(c => c.instanceId === fae.instanceId).bargained).toBe(true);
    const plain = drain(act(s, who, { type: 'CAST_SPELL', cardId: fae.instanceId, additionalCostChoices: [1] }));
    expect(plain[who + 'Life']).toBe(life);
    opp.forEach(o => expect(plain[o + 'Life']).toBe(s[o + 'Life']));
    expect(plain[who + 'Battlefield'].find(c => c.instanceId === fae.instanceId).bargained).toBeUndefined();
  });

  it('Troublemaker Ouphe bargained exiles an opponent\'s artifact; unbargained, no trigger', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const ouphe = card('Troublemaker Ouphe', 'ai2');
    const t = treasure('ai2');
    const ring = card('Sol Ring', 'ai3');
    s.ai2Hand = [ouphe]; s.ai2Battlefield = [t]; s.ai3Battlefield = [ring]; s.ai2ManaPool = pool({ G: 1, C: 1 });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: ouphe.instanceId, additionalCostChoices: [0], sacrificeIds: [t.instanceId] }));
    expect(done.ai3Battlefield.some(c => c.instanceId === ring.instanceId)).toBe(false);
    expect(done.ai3Exile.some(c => c.instanceId === ring.instanceId)).toBe(true);
    const plain = act(s, 'ai2', { type: 'CAST_SPELL', cardId: ouphe.instanceId, additionalCostChoices: [1] });
    const settled = drain(plain);
    expect(settled.ai3Battlefield.some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(settled.stack).toHaveLength(0);
  });

  it('Farsight Ritual looks at eight when bargained, four when not', () => {
    const ritual = card('Farsight Ritual', 'ai');
    const dig = bargained => toMutations(compiledSpellEffects(ritual)[0], { state: fourSeatState(), controller: 'ai', sourceCard: { ...ritual, ...(bargained ? { bargained: true } : {}) } })
      .find(m => m.type === 'LIBRARY_DIG')?.spec.amount;
    expect(dig(true)).toBe(8);
    expect(dig(false)).toBe(4);
  });

  it('the practice AI bargains a Treasure it has no other use for', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const grapple = card('Candy Grapple', 'ai');
    const t = treasure('ai');
    const bears = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 2 } });
    s.aiHand = [grapple]; s.aiBattlefield = [t, card('Swamp', 'ai'), card('Mountain', 'ai')]; s.ai2Battlefield = [bears];
    const cast = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === grapple.instanceId);
    expect(cast).toBeTruthy();
    expect(cast.additionalCostChoices).toEqual([0]);
    expect(cast.sacrificeIds).toEqual([t.instanceId]);
    const done = drain(act(s, 'ai', cast));
    expect(done.ai2Battlefield.some(c => c.instanceId === bears.instanceId)).toBe(false);
  });
});
