import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-awaken-258.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { awakenOf } from '../awaken';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_aw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const awakenedLand = (s, id) => {
  const land = live(s, id), statics = computeStatics(s);
  return land && { types: land.typeLine, counters: plus(land), power: effectiveStats(s, land).power, haste: hasKeywordWithStatics(land, 'haste', statics) };
};

describe('awaken (EDHREC cluster 258)', () => {
  it('reads the awaken line as a way to cast; the spells\' own text is read', () => {
    expect(awakenOf(card('Coastal Discovery', 'ai'))).toEqual({ count: 4, cost: '{5}{U}' });
    for (const name of ['Coastal Discovery', 'Ruinous Path', 'Planar Outburst', 'Rising Miasma', 'Encircling Fissure', 'Mire\'s Malice']) {
      const abilities = compileAbilities(card(name, 'ai'));
      expect(abilities.find(a => a.kind === 'property')?.property).toBe('awaken');
      expect(abilities.flatMap(a => a.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
    }
  });

  it.each(ENGINE)('%s: Coastal Discovery awakened draws two and makes its land a 4/4 Elemental with haste', who => {
    const discovery = card('Coastal Discovery', who), forest = card('Forest', who);
    const s = board(who, { [who + 'Hand']: [discovery], [who + 'Battlefield']: [forest], [who + 'ManaPool']: pool({ U: 1, C: 5 }) });
    const hand = s[who + 'Hand'].length - 1;
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: discovery.instanceId, awakened: true, awakenTargetId: forest.instanceId }));
    expect(done[who + 'Hand'].length).toBe(hand + 2);
    expect(awakenedLand(done, forest.instanceId)).toMatchObject({ counters: 4, power: 4, haste: true });
    expect(awakenedLand(done, forest.instanceId).types).toMatch(/Land Creature — Forest Elemental/);
    expect(done.logHistory.some(l => /\[Awaken\] "Forest" becomes a 0\/0 Elemental creature with haste that's still a land and gets 4 \+1\/\+1 counters\./.test(l))).toBe(true);
    // Without the awaken mana (the Forest makes the sixth), the awakened cast is refused.
    const poor = act({ ...s, [who + 'ManaPool']: pool({ U: 1, C: 3 }) }, who, { type: 'CAST_SPELL', cardId: discovery.instanceId, awakened: true, awakenTargetId: forest.instanceId });
    expect(poor[who + 'Hand'].map(c => c.instanceId)).toContain(discovery.instanceId);
  });

  it('an engine seat that names no land awakens an untapped basic; the validator names the lands', () => {
    const miasma = card('Rising Miasma', 'ai'), tower = card('Command Tower', 'ai'), swamp = card('Swamp', 'ai'), tapped = card('Swamp', 'ai', { tapped: true });
    const bears = card('Grizzly Bears', 'ai2');
    const s = board('ai', { aiHand: [miasma], aiBattlefield: [tower, tapped, swamp], ai2Battlefield: [bears], aiManaPool: pool({ B: 2, C: 5 }) });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: miasma.instanceId, awakened: true, awakenTargetId: bears.instanceId }).ok).toBe(false);
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: miasma.instanceId, awakened: true }));
    // The -2/-2 came first: the Swamp became a creature after it, a 3/3.
    expect(awakenedLand(done, swamp.instanceId)).toMatchObject({ counters: 3, power: 3 });
    expect(done.ai2Graveyard.map(c => c.instanceId)).toContain(bears.instanceId);
    expect(live(done, tower.instanceId).typeLine).not.toMatch(/Creature/);
  });

  it('Ruinous Path whose creature is gone still awakens its land; Coastal Discovery whose land is gone is countered', () => {
    const path = card('Ruinous Path', 'ai2'), plains = card('Swamp', 'ai2'), angel = card('Serra Angel', 'ai3');
    const s = board('ai2', { ai2Hand: [path], ai2Battlefield: [plains], ai3Battlefield: [angel], ai2ManaPool: pool({ B: 2, C: 5 }) });
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: path.instanceId, targetCardId: angel.instanceId, awakened: true, awakenTargetId: plains.instanceId });
    const gone = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: angel.instanceId, to: 'hand' }], 'ai3');
    const done = drain(gone);
    expect(awakenedLand(done, plains.instanceId)).toMatchObject({ counters: 4 });
    expect(done.logHistory.some(l => /its other targets are gone — it still awakens its land/.test(l))).toBe(true);

    const discovery = card('Coastal Discovery', 'ai3'), island = card('Island', 'ai3');
    const t = board('ai3', { ai3Hand: [discovery], ai3Battlefield: [island], ai3ManaPool: pool({ U: 1, C: 5 }) });
    const hand = t.ai3Hand.length - 1;
    const onStack = act(t, 'ai3', { type: 'CAST_SPELL', cardId: discovery.instanceId, awakened: true, awakenTargetId: island.instanceId });
    const destroyed = drain(applyMutations(onStack, [{ type: 'DESTROY_ALL', filter: { cardIds: [island.instanceId] } }], 'ai'));
    expect(destroyed.ai3Hand.length).toBe(hand);
    expect(destroyed.logHistory.some(l => /\[Fizzle\] "Coastal Discovery"/.test(l))).toBe(true);
  });

  it('an awakened land that dies stays in the graveyard (no earthbend return); Doubling Season doubles the counters', () => {
    const discovery = card('Coastal Discovery', 'ai'), forest = card('Forest', 'ai'), season = card('Doubling Season', 'ai');
    const s = board('ai', { aiHand: [discovery], aiBattlefield: [forest, season], aiManaPool: pool({ U: 1, C: 5 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: discovery.instanceId, awakened: true, awakenTargetId: forest.instanceId }));
    expect(plus(live(done, forest.instanceId))).toBe(8);
    const killed = drain(applyMutations(done, [{ type: 'DESTROY_ALL', filter: { cardIds: [forest.instanceId] } }], 'ai2'));
    expect(killed.aiGraveyard.map(c => c.instanceId)).toContain(forest.instanceId);
    expect(live(killed, forest.instanceId)).toBeUndefined();
    const filed = killed.aiGraveyard.find(c => c.instanceId === forest.instanceId);
    expect(filed.typeLine).not.toMatch(/Creature|Elemental/);
  });

  it('Encircling Fissure prevents the combat damage of its target opponent\'s creatures this turn', () => {
    const fissure = card('Encircling Fissure', 'ai'), bears = card('Grizzly Bears', 'ai2');
    const s = board('ai', { aiHand: [fissure], aiManaPool: pool({ W: 1, C: 2 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: fissure.instanceId, targetCardId: 'ai2', targetPlayer: 'ai2' }));
    expect(done.combatPreventionEffects).toEqual([expect.objectContaining({ sourceScope: 'fromTargetPlayerCreatures', targetSeat: 'ai2' })]);
    const combat = { ...done, activePlayer: 'ai2', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai2Battlefield: [{ ...bears, attacking: true, tapped: true, attackingPlayer: 'ai', blockedBy: [] }] };
    const hit = resolveCombatDamageStep(finishBlockDeclarations(combat));
    expect(hit.aiLife).toBe(40);
    const other = resolveCombatDamageStep(finishBlockDeclarations({ ...combat, activePlayer: 'ai3', ai2Battlefield: [], ai3Battlefield: [{ ...card('Grizzly Bears', 'ai3'), attacking: true, tapped: true, attackingPlayer: 'ai', blockedBy: [] }] }));
    expect(other.aiLife).toBe(38);
  });

  it('the payment spares the awakened land when the other lands can pay', () => {
    const discovery = card('Coastal Discovery', 'ai2'), forest = card('Forest', 'ai2');
    const islands = Array.from({ length: 6 }, () => card('Island', 'ai2'));
    const s = board('ai2', { ai2Hand: [discovery], ai2Battlefield: [forest, ...islands] });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: discovery.instanceId, awakened: true, awakenTargetId: forest.instanceId }));
    expect(!!live(done, forest.instanceId).tapped).toBe(false);
    expect(islands.every(i => live(done, i.instanceId).tapped)).toBe(true);
    expect(plus(live(done, forest.instanceId))).toBe(4);
  });

  it('the practice seat awakens when it can pay for it, and casts the spell plainly when it cannot', () => {
    const discovery = card('Coastal Discovery', 'ai'), island = card('Island', 'ai');
    const rich = board('ai', { aiHand: [discovery], aiBattlefield: [island], aiManaPool: pool({ U: 1, C: 5 }) });
    const plan = (generateDummyActions(rich).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === discovery.instanceId);
    expect(plan).toMatchObject({ awakened: true });
    const done = drain(applyAiAction(rich, plan).state);
    expect(plus(live(done, island.instanceId))).toBe(4);
    const poor = board('ai', { aiHand: [discovery], aiBattlefield: [island], aiManaPool: pool({ U: 1, C: 3 }) });
    const plain = (generateDummyActions(poor).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === discovery.instanceId);
    expect(plain).toBeTruthy();
    expect(plain.awakened).toBeUndefined();
  });
});
