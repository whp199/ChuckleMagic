import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-sunburst-247.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { colorsSpentBy } from '../sunburst';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const counters = (c, type) => normalizeCounters(c || {})[type] || 0;

describe('sunburst (EDHREC cluster 247)', () => {
  it('counts the colors a payment spent: the pool and each tapped source, less what floats on; colorless is no color', () => {
    expect(colorsSpentBy({ poolSpend: pool({ W: 1, U: 1, C: 2 }), tapPlan: [], leftover: pool() })).toBe(2);
    expect(colorsSpentBy({ poolSpend: pool(), tapPlan: [{ produces: { G: 1 } }, { produces: { G: 1 } }, { produces: { R: 1 } }], leftover: pool() })).toBe(2);
    expect(colorsSpentBy({ poolSpend: pool(), tapPlan: [{ produces: { G: 1 } }, { produces: { U: 1 } }], leftover: pool({ U: 1 }) })).toBe(1);
    expect(colorsSpentBy({ poolSpend: pool(), tapPlan: [{ produces: { W: 1 }, convoke: true }], leftover: pool() })).toBe(0);
    expect(colorsSpentBy(null)).toBe(0);
    expect(compileAbilities(card('Pentad Prism', 'ai')).find(a => a.property === 'sunburst')).toBeTruthy();
    expect(compileAbilities(card('Arcbound Wanderer', 'ai')).find(a => a.keyword === 'modular')).toBeTruthy();
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Etched Oracle paid with three colors and a colorless mana enters with three +1/+1 counters', who => {
    const oracle = card('Etched Oracle', who);
    const s = board(who, { [who + 'Hand']: [oracle], [who + 'ManaPool']: pool({ G: 1, U: 1, R: 1, C: 1 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: oracle.instanceId }));
    expect(counters(live(done, who, oracle.instanceId), '+1/+1')).toBe(3);
    expect(live(done, who, oracle.instanceId)).not.toHaveProperty('castColorsSpent');
  });

  it('tapped lands count their colors; a noncreature gets charge counters; colorless mana and a non-cast entry give none', () => {
    const prism = card('Pentad Prism', 'ai2');
    const lands = [card('Forest', 'ai2'), card('Plains', 'ai2')];
    const tapped = drain(act(board('ai2', { ai2Hand: [prism], ai2Battlefield: lands }), 'ai2', { type: 'CAST_SPELL', cardId: prism.instanceId }));
    expect(counters(live(tapped, 'ai2', prism.instanceId), 'charge')).toBe(2);
    const colorless = drain(act(board('ai2', { ai2Hand: [prism], ai2ManaPool: pool({ C: 2 }) }), 'ai2', { type: 'CAST_SPELL', cardId: prism.instanceId }));
    expect(counters(live(colorless, 'ai2', prism.instanceId), 'charge')).toBe(0);
    const myr = card('Suntouched Myr', 'ai2');
    const put = applyMutations(board('ai2', { ai2Hand: [myr] }), [{ type: 'MOVE_CARD', cardId: myr.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(counters(live(put, 'ai2', myr.instanceId), '+1/+1')).toBe(0);
  });

  it('Arcbound Wanderer\'s modular counters are sunburst\'s; Clearwater Goblet gains life for its charge counters each upkeep', () => {
    const wanderer = card('Arcbound Wanderer', 'ai3');
    const done = drain(act(board('ai3', { ai3Hand: [wanderer], ai3ManaPool: pool({ W: 1, B: 1, R: 1, C: 3 }) }), 'ai3', { type: 'CAST_SPELL', cardId: wanderer.instanceId }));
    expect(counters(live(done, 'ai3', wanderer.instanceId), '+1/+1')).toBe(3);
    const goblet = card('Clearwater Goblet', 'ai3', { counters: { charge: 4 } });
    const effects = compileAbilities(goblet).find(a => a.kind === 'triggered').effects;
    expect(effects[0]).toMatchObject({ kind: 'life', xFrom: { kind: 'selfCounters', counterType: 'charge' } });
  });

  it('Opaline Bracers gives its creature +X/+X for its charge counters; Suncrusher returns itself to hand; Heliophial deals damage for its counters', () => {
    const bracers = card('Opaline Bracers', 'ai', { counters: { charge: 3 } });
    const bears = card('Grizzly Bears', 'ai');
    const s = board('ai', { aiBattlefield: [bears, { ...bracers, attachedTo: bears.instanceId }] });
    expect(effectiveStats(s, bears)).toMatchObject({ power: 5, toughness: 5 });

    const crusher = card('Suncrusher', 'ai', { counters: { '+1/+1': 2 } });
    const t = board('ai', { aiBattlefield: [crusher], aiManaPool: pool({ C: 2 }) });
    const ability = compileAbilities(crusher).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'returnSelfToHand');
    const back = drain(act(t, 'ai', { type: 'ACTIVATE_ABILITY', cardId: crusher.instanceId, abilityId: ability.id }));
    expect(back.aiHand.map(c => c.instanceId)).toContain(crusher.instanceId);

    const phial = card('Heliophial', 'ai', { counters: { charge: 3 } });
    const angel = card('Serra Angel', 'ai2');
    const u = board('ai', { aiBattlefield: [phial], aiManaPool: pool({ C: 2 }), ai2Battlefield: [angel] });
    const hit = drain(act(u, 'ai', { type: 'ACTIVATE_ABILITY', cardId: phial.instanceId, abilityIndex: compileAbilities(phial).findIndex(a => a.kind === 'activated'), targetCardId: angel.instanceId }));
    expect(live(hit, 'ai2', angel.instanceId)?.damageMarked).toBe(3);
  });

  it('Lunar Avenger removes a counter and gains a keyword of its controller\'s choice', () => {
    const avenger = card('Lunar Avenger', 'ai3', { counters: { '+1/+1': 2 } });
    const s = board('ai3', { ai3Battlefield: [avenger] });
    const idx = compileAbilities(avenger).findIndex(a => a.kind === 'activated');
    const done = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: avenger.instanceId, abilityIndex: idx }));
    const after = live(done, 'ai3', avenger.instanceId);
    expect(counters(after, '+1/+1')).toBe(1);
    expect(hasKeywordWithStatics(after, 'flying', computeStatics(done))).toBe(true);
  });
});
