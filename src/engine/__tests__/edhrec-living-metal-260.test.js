import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-living-metal-260.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { transformFace } from '../transform';
import { mtmteCostOf, convertedFaceOf } from '../convert';
import { generateDummyActions } from '../../services/dummyAi';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name.startsWith(name)), instanceId: `${owner}_tf_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const isCreature = (s, c) => /\bcreature\b/i.test(effectiveTypeLine(c, computeStatics(s)));

describe('More Than Meets the Eye, living metal and convert (EDHREC cluster 260)', () => {
  it('reads the three words: a way to cast, a turn-scoped type, and transform', () => {
    const starscream = card('Starscream', 'ai');
    expect(compileAbilities(starscream).find(a => a.kind === 'property')?.property).toBe('moreThanMeetsTheEye');
    expect(mtmteCostOf(starscream)).toBe('{2}{B}');
    expect(compileAbilities(starscream).filter(a => a.kind === 'triggered').at(-1).effects).toEqual([expect.objectContaining({ kind: 'transformSelf' })]);
    expect(compileAbilities(transformFace(starscream, 1)).find(a => a.kind === 'property')?.property).toBe('livingMetal');
    expect(compileAbilities(card('Optimus Prime', 'ai')).find(a => /dies/i.test(a.trigger || ''))?.effects).toEqual([expect.objectContaining({ kind: 'returnDepartedSelf', transformed: true })]);
    expect(compileAbilities(card('Flamewar', 'ai')).find(a => a.kind === 'activated')?.effects.map(e => e.kind)).toEqual(['counter', 'transformSelf']);
  });

  it.each(ENGINE)('%s: Starscream cast converted enters as its Vehicle, a creature on its controller\'s turn only', who => {
    const starscream = card('Starscream', who);
    const s = board(who, { [who + 'Hand']: [starscream], [who + 'ManaPool']: pool({ B: 1, C: 2 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: starscream.instanceId, castConverted: true }));
    const vehicle = live(done, starscream.instanceId);
    expect(vehicle.name).toBe('Starscream, Seeker Leader');
    expect(vehicle.typeLine).toMatch(/Vehicle/);
    expect(isCreature(done, vehicle)).toBe(true);
    const otherTurn = { ...done, activePlayer: who === 'ai' ? 'ai2' : 'ai' };
    expect(isCreature(otherTurn, vehicle)).toBe(false);
    expect(done.logHistory.some(l => /casts "Starscream, Seeker Leader" onto the Stack \[Converted\]/.test(l))).toBe(true);
    // The printed cost does not pay for it.
    const poor = act({ ...s, [who + 'ManaPool']: pool({ B: 1, C: 1 }) }, who, { type: 'CAST_SPELL', cardId: starscream.instanceId, castConverted: true });
    expect(poor[who + 'Hand'].map(c => c.instanceId)).toContain(starscream.instanceId);
  });

  it('Flamewar\'s activation counters and converts it; Optimus Prime that dies returns converted', () => {
    const flamewar = card('Flamewar', 'ai'), ornithopter = card('Memnite', 'ai');
    const s = board('ai', { aiBattlefield: [flamewar, ornithopter] });
    const ability = compileAbilities(flamewar).find(a => a.kind === 'activated');
    const done = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: flamewar.instanceId, abilityId: ability.id, sacrificeIds: [ornithopter.instanceId] }));
    const converted = live(done, flamewar.instanceId);
    expect(converted.name).toBe('Flamewar, Streetwise Operative');
    expect(plus(converted)).toBe(1);
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain(ornithopter.instanceId);

    const optimus = card('Optimus Prime', 'ai2');
    const t = board('ai2', { ai2Battlefield: [optimus] });
    const died = drain(applyMutations(t, [{ type: 'DESTROY_ALL', filter: { cardIds: [optimus.instanceId] } }], 'ai'));
    const back = died.ai2Battlefield.find(c => c.instanceId === optimus.instanceId || /Optimus/.test(c.name));
    expect(back?.name).toBe('Optimus Prime, Autobot Leader');
  });

  it('Megatron, Tyrant keeps its opponents from casting spells during combat, on any turn', () => {
    const megatron = card('Megatron', 'ai'), bolt = card('Lightning Bolt', 'ai2');
    const s = { ...board('ai2', { aiBattlefield: [megatron], ai2Hand: [bolt], ai2ManaPool: pool({ R: 1 }) }), currentPhase: 'declareAttackers' };
    const refused = act(s, 'ai2', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai3' });
    expect(refused.ai2Hand.map(c => c.instanceId)).toContain(bolt.instanceId);
    const main = act({ ...s, currentPhase: 'main1' }, 'ai2', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai3' });
    expect(main.ai2Hand.map(c => c.instanceId)).not.toContain(bolt.instanceId);
  });

  it('the practice seat casts a Transformer converted when that is what it can pay for', () => {
    const goldbug = card('Goldbug', 'ai');
    const s = board('ai', { aiHand: [goldbug], aiManaPool: pool({ W: 1, U: 1 }) });
    const plan = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === goldbug.instanceId);
    expect(plan).toMatchObject({ castConverted: true });
    const done = drain(applyAiAction(s, plan).state);
    expect(live(done, goldbug.instanceId)?.name).toBe('Goldbug, Scrappy Scout');
    expect(convertedFaceOf(goldbug).castConverted).toBe(true);
  });
});
