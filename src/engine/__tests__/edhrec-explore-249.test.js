import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-explore-249.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ex_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const explore = (s, who, id, times = 1) => applyMutations(s, [...Array(times)].map(() => ({ type: 'EXPLORE', cardId: id, controller: who, sourceName: 'Test' })), who);

describe('explore (EDHREC cluster 249)', () => {
  it('reads every printed form of explore and the Map token', () => {
    const kinds = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []).filter(e => e.kind === 'explore');
    expect(kinds('Cenote Scout')).toEqual([expect.objectContaining({ who: 'it', times: 1 })]);
    expect(kinds('Jadelight Ranger')[0]).toMatchObject({ times: 2 });
    expect(kinds('Jadelight Spelunker')[0]).toMatchObject({ times: 'X' });
    expect(kinds('Enter the Unknown')[0]).toMatchObject({ target: 'creature you control' });
    expect(kinds('Hakbal of the Surging Soul')[0]).toMatchObject({ all: true, subtype: 'Merfolk' });
    expect(kinds('Seeker of Sunlight')[0]).toMatchObject({ who: 'self' });
    const map = compileAbilities(card('Spyglass Siren', 'ai')).find(a => a.kind === 'triggered').effects[0];
    expect(map).toMatchObject({ kind: 'token', subtype: 'Map' });
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: a land on top goes to the hand; a nonland gives a counter and is kept when castable soon, else milled', who => {
    const scout = card('Cenote Scout', who);
    const forest = card('Forest', who), bears = card('Grizzly Bears', who), dragon = card('Shivan Dragon', who);
    const lands = [card('Forest', who), card('Forest', who)];
    const s = board(who, { [who + 'Battlefield']: [scout, ...lands], [who + 'Library']: [forest, bears, dragon] });
    const one = explore(s, who, scout.instanceId);
    expect(one[who + 'Hand'].map(c => c.instanceId)).toEqual([forest.instanceId]);
    expect(plus(live(one, who, scout.instanceId))).toBe(0);
    const two = explore(one, who, scout.instanceId);
    expect(plus(live(two, who, scout.instanceId))).toBe(1);
    expect(two[who + 'Library'][0].instanceId).toBe(bears.instanceId);
    const milled = explore({ ...two, [who + 'Library']: [dragon] }, who, scout.instanceId);
    expect(milled[who + 'Graveyard'].map(c => c.instanceId)).toContain(dragon.instanceId);
    expect(plus(live(milled, who, scout.instanceId))).toBe(2);
  });

  it('Jadelight Ranger cast explores twice; Wildgrowth Walker grows and gains life each time; Topography Tracker doubles it', () => {
    const ranger = card('Jadelight Ranger', 'ai2');
    const walker = card('Wildgrowth Walker', 'ai2');
    const s = board('ai2', { ai2Hand: [ranger], ai2Battlefield: [walker], ai2ManaPool: pool({ G: 2, C: 1 }),
      ai2Library: [card('Forest', 'ai2'), card('Grizzly Bears', 'ai2'), card('Island', 'ai2')] });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: ranger.instanceId }));
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Forest']);
    expect(plus(live(done, 'ai2', ranger.instanceId))).toBe(1);
    expect(plus(live(done, 'ai2', walker.instanceId))).toBe(2);
    expect(done.ai2Life).toBe(46);
    const tracker = card('Topography Tracker', 'ai2');
    const doubled = toMutations(compileAbilities(ranger).find(a => a.kind === 'triggered'), { controller: 'ai2', sourceCard: ranger, subject: ranger,
      state: { ...s, ai2Battlefield: [tracker, ranger] } });
    expect(doubled.filter(m => m.type === 'EXPLORE')).toHaveLength(4);
  });

  it('a human is asked about the nonland card: nothing keeps it on top, the card puts it into the graveyard', () => {
    const scout = card('Cenote Scout', 'player');
    const bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerBattlefield: [scout], playerLibrary: [bears, card('Island', 'player')] }), 'player');
    const asked = explore(s, 'player', scout.instanceId);
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'lookOrder', min: 0, max: 1 });
    expect(req.prompt).toMatch(/^Explore: choose "Grizzly Bears"/);
    expect(plus(live(asked, 'player', scout.instanceId))).toBe(1);
    expect(resumeRequest(asked, req, []).state.playerLibrary[0].instanceId).toBe(bears.instanceId);
    expect(resumeRequest(asked, req, [bears.instanceId]).state.playerGraveyard.map(c => c.instanceId)).toContain(bears.instanceId);
  });

  it('a Map token makes a creature its controller controls explore; Hakbal has each Merfolk explore; Nicanzil counts the nonland ones', () => {
    const siren = card('Spyglass Siren', 'ai3');
    const s = board('ai3', { ai3Hand: [siren], ai3ManaPool: pool({ U: 1 }), ai3Library: [card('Grizzly Bears', 'ai3'), card('Forest', 'ai3')] });
    const made = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: siren.instanceId }));
    const map = made.ai3Battlefield.find(c => c.name === 'Map Token');
    expect(map).toBeTruthy();
    const ability = compileAbilities(map).find(a => a.kind === 'activated');
    const used = drain(act({ ...made, ai3ManaPool: pool({ C: 1 }) }, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: map.instanceId, abilityId: ability.id, targetCardId: siren.instanceId }));
    expect(live(used, 'ai3', map.instanceId)).toBeUndefined();
    expect(plus(live(used, 'ai3', siren.instanceId))).toBe(1);

    const hakbal = card('Hakbal of the Surging Soul', 'ai');
    const scout = card('Cenote Scout', 'ai'), bears = card('Grizzly Bears', 'ai');
    const nicanzil = card('Nicanzil, Current Conductor', 'ai');
    const t = board('ai', { aiBattlefield: [hakbal, scout, bears, nicanzil], aiLibrary: [card('Grizzly Bears', 'ai'), card('Grizzly Bears', 'ai'), card('Grizzly Bears', 'ai'), card('Grizzly Bears', 'ai')] });
    const effect = compileAbilities(hakbal).find(a => a.kind === 'triggered' && a.effects[0]?.kind === 'explore');
    const merfolk = toMutations(effect, { controller: 'ai', sourceCard: hakbal, state: t }).filter(m => m.type === 'EXPLORE').map(m => m.cardId).sort();
    expect(merfolk).toEqual([hakbal.instanceId, scout.instanceId, nicanzil.instanceId].sort());
    const after = drain(applyMutations(t, [{ type: 'EXPLORE', cardId: scout.instanceId, controller: 'ai', sourceName: 'Test' }], 'ai'));
    expect(plus(live(after, 'ai', nicanzil.instanceId))).toBe(1);
  });
});
