import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prototype-244.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { cardColors } from '../colors';
import { prototypeOf, prototypeCard, restorePrototype } from '../prototype';
import { restoreModalFront } from '../modalFaces';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 5 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);

describe('prototype (EDHREC cluster 244)', () => {
  it('reads the prototype and swaps the characteristics both ways', () => {
    const seraph = card('Steel Seraph', 'ai');
    expect(prototypeOf(seraph)).toEqual({ cost: '{1}{W}{W}', power: '3', toughness: '3' });
    expect(compileAbilities(seraph).find(a => a.property === 'prototype')).toMatchObject({ kind: 'property' });
    const proto = prototypeCard(seraph);
    expect(proto).toMatchObject({ prototyped: true, manaCost: '{1}{W}{W}', cmc: 3, power: '3', toughness: '3', colors: ['W'] });
    expect([...cardColors(proto)]).toEqual(['white']);
    expect(restorePrototype(proto)).toMatchObject({ manaCost: '{6}', cmc: 6, power: '5', toughness: '4', colors: [] });
    expect(restorePrototype(proto)).not.toHaveProperty('prototyped');
    expect(restoreModalFront(proto).manaCost).toBe('{6}');
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Steel Seraph cast prototyped is a white 3/3 for {1}{W}{W}; it is the printed card in the graveyard', who => {
    const seraph = card('Steel Seraph', who);
    const s = board(who, { [who + 'Hand']: [seraph], [who + 'ManaPool']: pool({ W: 2, C: 1 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: seraph.instanceId, prototyped: true }));
    const onField = live(done, who, seraph.instanceId);
    expect(onField).toMatchObject({ prototyped: true, power: '3', toughness: '3', manaCost: '{1}{W}{W}' });
    expect([...cardColors(onField)]).toEqual(['white']);
    const dead = applyMutations(done, [{ type: 'MOVE_CARD', cardId: seraph.instanceId, to: 'graveyard' }], who);
    expect(dead[who + 'Graveyard'].find(c => c.instanceId === seraph.instanceId)).toMatchObject({ manaCost: '{6}', power: '5' });
    expect(dead[who + 'Graveyard'].find(c => c.instanceId === seraph.instanceId)).not.toHaveProperty('prototypeOriginal');
  });

  it('Boulderbranch Golem prototyped gains life equal to its prototype power; cast in full, its full power', () => {
    const golem = card('Boulderbranch Golem', 'ai2');
    const s = board('ai2', { ai2Hand: [golem], ai2ManaPool: pool({ G: 1, C: 6 }) });
    const small = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: golem.instanceId, prototyped: true }));
    expect(small.ai2Life).toBe(43);
    const big = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: golem.instanceId }));
    expect(big.ai2Life).toBe(46);
  });

  it('a prototyped spell that is countered goes to the graveyard as the printed card', () => {
    const thresher = card('Combat Thresher', 'ai3');
    const cast = act(board('ai3', { ai3Hand: [thresher], ai3ManaPool: pool({ W: 1, C: 2 }) }), 'ai3', { type: 'CAST_SPELL', cardId: thresher.instanceId, prototyped: true });
    expect(cast.stack.at(-1).card).toMatchObject({ prototyped: true, manaCost: '{2}{W}' });
    const countered = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: thresher.instanceId, to: 'graveyard' }], 'ai3');
    expect(countered.ai3Graveyard.find(c => c.instanceId === thresher.instanceId)).toMatchObject({ manaCost: '{7}', power: '3', toughness: '3' });
    expect(countered.ai3Graveyard.find(c => c.instanceId === thresher.instanceId).prototyped).toBeUndefined();
  });

  it('the practice AI casts it prototyped when it cannot pay the full cost, and in full when it can', () => {
    const seraph = card('Steel Seraph', 'ai');
    const lands = [card('Plains', 'ai'), card('Plains', 'ai'), card('Wastes', 'ai')];
    const short = board('ai', { aiHand: [seraph], aiBattlefield: lands });
    expect(generateDummyActions(short).actions).toContainEqual(expect.objectContaining({ type: 'CAST_SPELL', cardId: seraph.instanceId, prototyped: true }));
    const rich = board('ai', { aiHand: [seraph], aiBattlefield: [...lands, card('Wastes', 'ai'), card('Wastes', 'ai'), card('Wastes', 'ai')] });
    const full = generateDummyActions(rich).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === seraph.instanceId);
    expect(full).toBeTruthy();
    expect(full.prototyped).toBeUndefined();
  });
});
