import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-converge-ingest-255.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('converge (EDHREC cluster 255)', () => {
  it('reads the converge forms: the entry seed, X counts, and a refused colors-bounded target', () => {
    const effects = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []);
    expect(compileAbilities(card('Tajuru Stalwart', 'ai')).find(a => a.property === 'converge')).toBeTruthy();
    expect(effects('Painful Truths')).toEqual([expect.objectContaining({ kind: 'draw', xFrom: { kind: 'colorsSpent' } }), expect.objectContaining({ kind: 'life', sign: -1, xFrom: { kind: 'colorsSpent' } })]);
    expect(effects('Unified Front')[0]).toMatchObject({ kind: 'token', xFrom: { kind: 'colorsSpent' } });
    expect(effects('Prismatic Ending')).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
    expect(effects('Exert Influence')).toEqual([expect.objectContaining({ kind: 'unparsed' })]);
  });

  it.each(ENGINE)('%s: Painful Truths draws and drains one per color spent', who => {
    const truths = card('Painful Truths', who);
    const s = board(who, { [who + 'Hand']: [truths], [who + 'ManaPool']: pool({ W: 1, U: 1, B: 1 }) });
    const hand = s[who + 'Hand'].length - 1;
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: truths.instanceId }));
    expect(done[who + 'Hand'].length).toBe(hand + 3);
    expect(done[who + 'Life']).toBe(37);
    const two = drain(act(board(who, { [who + 'Hand']: [truths], [who + 'ManaPool']: pool({ B: 1, C: 2 }) }), who, { type: 'CAST_SPELL', cardId: truths.instanceId }));
    expect(two[who + 'Life']).toBe(39);
  });

  it('Tajuru Stalwart enters with a counter per color; Unified Front makes a token per color; Arcane Omens makes its target discard', () => {
    const stalwart = card('Tajuru Stalwart', 'ai2');
    const s = board('ai2', { ai2Hand: [stalwart], ai2ManaPool: pool({ G: 1, W: 1, B: 1 }) });
    const entered = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: stalwart.instanceId }));
    expect(plus(live(entered, stalwart.instanceId))).toBe(3);

    const front = card('Unified Front', 'ai3');
    const t = board('ai3', { ai3Hand: [front], ai3ManaPool: pool({ W: 1, U: 1, R: 1, G: 1 }) });
    const made = drain(act(t, 'ai3', { type: 'CAST_SPELL', cardId: front.instanceId }));
    expect(made.ai3Battlefield.filter(c => /Kor Ally/.test(c.typeLine || '') || /Kor/.test(c.name || ''))).toHaveLength(4);

    const omens = card('Arcane Omens', 'ai');
    const u = board('ai', { aiHand: [omens], aiManaPool: pool({ B: 1, U: 1, C: 3 }), ai2Hand: Array.from({ length: 4 }, () => card('Island', 'ai2')) });
    const hit = drain(act(u, 'ai', { type: 'CAST_SPELL', cardId: omens.instanceId, targetCardId: 'ai2' }));
    expect(hit.ai2Hand.length).toBe(2);
  });

  it('Radiant Epicure drains by the colors its cast spent, as it enters', () => {
    const epicure = card('Radiant Epicure', 'ai');
    const s = board('ai', { aiHand: [epicure], aiManaPool: pool({ B: 1, R: 1, G: 1, C: 2 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: epicure.instanceId }));
    expect(['player', 'ai2', 'ai3'].map(seat => done[seat + 'Life'])).toEqual([37, 37, 37]);
    expect(done.aiLife).toBe(43);
    expect(live(done, epicure.instanceId).convergeColors).toBe(3);
  });
});

describe('ingest (EDHREC cluster 255)', () => {
  it.each(ENGINE)('%s: the damaged player exiles the top card of their library', who => {
    const foe = foeOf(who), intruder = card('Mist Intruder', who);
    const s = { ...board(who, { currentPhase: 'declareBlockers' }), blocksDeclared: true,
      [who + 'Battlefield']: [{ ...intruder, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] }] };
    const top = s[foe + 'Library'][0];
    const done = drain(resolveCombatDamageStep(finishBlockDeclarations(s)));
    expect(done[foe + 'Life']).toBe(39);
    expect(done[foe + 'Exile'].map(c => c.instanceId)).toContain(top.instanceId);
    expect(done[foe + 'Library']).toHaveLength(7);
  });
});

describe('converge entry seeds (EDHREC cluster 255)', () => {
  it('Glinting Creeper enters with two counters per color, not a flat two', () => {
    const creeper = card('Glinting Creeper', 'ai3');
    const s = board('ai3', { ai3Hand: [creeper], ai3ManaPool: pool({ G: 1, W: 1, U: 1, C: 2 }) });
    const done = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: creeper.instanceId }));
    expect(plus(live(done, creeper.instanceId))).toBe(6);
  });
});
