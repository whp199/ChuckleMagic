import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-agent-319.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { completeLibraryEntry } from '../libraryEntry';
import { searchAgentOf, searchHoserLine } from '../searchHosers';
import { ownsStaticGrant } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ag_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => ENGINE.find(s => s !== who);
const exiledFor = (s, who, c) => (s[who + 'Exile'] || []).find(x => x.instanceId === c.instanceId);

describe('the reads (EDHREC cluster 319)', () => {
  it("reads Opposition Agent's lines as statics, and finds the Agent for an opponent's own search only", () => {
    const agent = card('Opposition Agent', 'ai2');
    expect(String(agent.rulesText).split('\n').filter(searchHoserLine)).toHaveLength(2);
    expect(ownsStaticGrant(agent)).toBe(true);
    const s = board('ai', { ai2Battlefield: [agent] });
    expect(searchAgentOf(s, 'ai')).toMatchObject({ seat: 'ai2', chooser: 'ai2', name: 'Opposition Agent' });
    expect(searchAgentOf(s, 'ai2')).toBeNull();
    expect(searchAgentOf(s, 'ai', 'ai3')).toBeNull();
  });
});

describe("Opposition Agent (EDHREC cluster 319)", () => {
  it.each(ENGINE)("%s: under an opponent's Agent, Diabolic Tutor's find is exiled for the Agent's controller, who casts it with any mana", who => {
    const foe = foeOf(who), dragon = card('Shivan Dragon', who), tutor = card('Diabolic Tutor', who);
    const s0 = board(who, { [foe + 'Battlefield']: [card('Opposition Agent', foe)], [who + 'Hand']: [tutor], [who + 'ManaPool']: pool({ B: 2, C: 2 }),
      [who + 'Library']: [card('Island', who), dragon, card('Island', who)] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: tutor.instanceId }));
    expect(exiledFor(s, who, dragon)).toMatchObject({ castPermission: { by: foe, anyColor: true, includeLands: true } });
    expect(s[who + 'Hand'].some(c => c.instanceId === dragon.instanceId)).toBe(false);
    const cast = drain(act({ ...s, activePlayer: foe, priorityPlayer: foe, [foe + 'ManaPool']: pool({ U: 6 }) }, foe, { type: 'CAST_SPELL', cardId: dragon.instanceId }));
    expect(cast[foe + 'Battlefield'].find(c => c.instanceId === dragon.instanceId)?.owner).toBe(who);
  });

  it.each(ENGINE)("%s: Evolving Wilds, Cultivate and Flare of Cultivation lose their lands to an opponent's Agent", who => {
    const foe = foeOf(who), agent = card('Opposition Agent', foe);
    const wilds = card('Evolving Wilds', who), forest = card('Forest', who);
    const ability = compileAbilities(wilds).find(a => a.kind === 'activated');
    const s = drain(act(board(who, { [foe + 'Battlefield']: [agent], [who + 'Battlefield']: [wilds], [who + 'Library']: [forest, card('Island', who)] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: wilds.instanceId, abilityId: ability.id }));
    expect(exiledFor(s, who, forest)?.castPermission?.by).toBe(foe);
    for (const name of ['Cultivate', 'Flare of Cultivation']) {
      const spell = card(name, who), lands = [card('Forest', who), card('Plains', who)];
      const t = drain(act(board(who, { [foe + 'Battlefield']: [agent], [who + 'Hand']: [spell], [who + 'ManaPool']: pool({ G: 2, C: 2 }), [who + 'Library']: [...lands, card('Grizzly Bears', who)] }), who,
        { type: 'CAST_SPELL', cardId: spell.instanceId }));
      expect(lands.filter(c => exiledFor(t, who, c)?.castPermission?.by === foe)).toHaveLength(2);
      expect(t[who + 'Battlefield'].some(c => lands.some(l => l.instanceId === c.instanceId))).toBe(false);
    }
  });

  it.each(ENGINE)("%s: a \"may search\" under an opponent's Agent is declined — Path to Exile's land stays put", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', foe), path = card('Path to Exile', who), plains = card('Plains', foe);
    const s0 = board(who, { [who + 'Battlefield']: [card('Opposition Agent', who)], [who + 'Hand']: [path], [who + 'ManaPool']: pool({ W: 1 }),
      [foe + 'Battlefield']: [bears], [foe + 'Library']: [plains, card('Island', foe)] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: path.instanceId, targetCardId: bears.instanceId }));
    expect(s[foe + 'Exile'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(s[foe + 'Library'].map(c => c.instanceId)).toEqual(s0[foe + 'Library'].map(c => c.instanceId));
    expect(s[foe + 'Exile'].some(c => c.castPermission)).toBe(false);
    expect(s.logHistory.some(l => /declines to search under .*"Opposition Agent"/.test(l))).toBe(true);
  });

  it.each(ENGINE)("%s: its Fertilid aimed at an opponent takes a basic land through its own Agent, and plays it", who => {
    const foe = foeOf(who), fertilid = card('Fertilid', who, { counters: { '+1/+1': 2 } }), mountain = card('Mountain', foe);
    const ability = compileAbilities(fertilid).find(a => a.kind === 'activated');
    const s = drain(act(board(who, { [who + 'Battlefield']: [card('Opposition Agent', who), fertilid], [who + 'ManaPool']: pool({ G: 1, C: 1 }),
      [foe + 'Library']: [card('Grizzly Bears', foe), mountain] }), who, { type: 'ACTIVATE_ABILITY', cardId: fertilid.instanceId, abilityId: ability.id, targetCardId: foe }));
    expect(exiledFor(s, foe, mountain)).toMatchObject({ castPermission: { by: who, includeLands: true } });
    expect(s[foe + 'Battlefield'].some(c => c.instanceId === mountain.instanceId)).toBe(false);
    const played = act(s, who, { type: 'PLAY_LAND', cardId: mountain.instanceId });
    expect(played[who + 'Battlefield'].find(c => c.instanceId === mountain.instanceId)?.owner).toBe(foe);
  });

  it.each(ENGINE)("%s: its own Agent does not touch its own searches", who => {
    const dragon = card('Shivan Dragon', who), tutor = card('Diabolic Tutor', who);
    const s = drain(act(board(who, { [who + 'Battlefield']: [card('Opposition Agent', who)], [who + 'Hand']: [tutor], [who + 'ManaPool']: pool({ B: 2, C: 2 }),
      [who + 'Library']: [card('Island', who), dragon] }), who, { type: 'CAST_SPELL', cardId: tutor.instanceId }));
    expect(s[who + 'Hand'].some(c => c.instanceId === dragon.instanceId)).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 319)', () => {
  it("does not choose their own find under an engine seat's Agent", () => {
    const dragon = card('Shivan Dragon', 'player'), tutor = card('Diabolic Tutor', 'player');
    const s0 = human(board('player', { aiBattlefield: [card('Opposition Agent', 'ai')], playerHand: [tutor], playerManaPool: pool({ B: 2, C: 2 }),
      playerLibrary: [card('Island', 'player'), dragon] }), 'player');
    const cast = act(s0, 'player', { type: 'CAST_SPELL', cardId: tutor.instanceId });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    expect(r.requests).toBeUndefined();
    expect(exiledFor(r.state, 'player', dragon)?.castPermission?.by).toBe('ai');
  });

  it("declines Path to Exile's search under an engine seat's Agent, unasked", () => {
    const bears = card('Grizzly Bears', 'player'), path = card('Path to Exile', 'ai');
    const s0 = human(board('ai', { aiBattlefield: [card('Opposition Agent', 'ai')], aiHand: [path], aiManaPool: pool({ W: 1 }),
      playerBattlefield: [bears], playerLibrary: [card('Plains', 'player'), card('Island', 'player')] }), 'player');
    const cast = act(s0, 'ai', { type: 'CAST_SPELL', cardId: path.instanceId, targetCardId: bears.instanceId });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    expect(r.requests).toBeUndefined();
    expect(r.state.playerExile.map(c => c.instanceId)).toEqual([bears.instanceId]);
    expect(r.state.playerLibrary).toHaveLength(2);
  });

  it("chooses an engine seat's find with their own Agent, over that seat's library", () => {
    const dragon = card('Shivan Dragon', 'ai'), tutor = card('Diabolic Tutor', 'ai');
    const s0 = human(board('ai', { playerBattlefield: [card('Opposition Agent', 'player')], aiHand: [tutor], aiManaPool: pool({ B: 2, C: 2 }),
      aiLibrary: [card('Island', 'ai'), dragon] }), 'player');
    const cast = act(s0, 'ai', { type: 'CAST_SPELL', cardId: tutor.instanceId });
    const item = cast.stack.at(-1), request = resolveScriptedItem(cast, item).requests?.[0];
    expect(request).toMatchObject({ type: 'search', libraryOwner: 'ai', grantPermission: { by: 'player', anyColor: true }, searchedBy: 'ai', slotConfig: [{ id: 'exile' }] });
    const done = completeLibraryEntry(cast, { controller: 'player', assignments: { exile: [dragon] }, newLibrary: cast.aiLibrary.filter(c => c.instanceId !== dragon.instanceId),
      request: { card: item.card, newStack: cast.stack.filter(i => i.instanceId !== item.instanceId), libraryOwner: 'ai', searchedBy: 'ai',
        grantPermission: request.grantPermission, slotConfig: request.slotConfig, spellController: 'ai', sourceCardName: 'Diabolic Tutor' } });
    expect(exiledFor(done, 'ai', dragon)?.castPermission?.by).toBe('player');
  });
});
