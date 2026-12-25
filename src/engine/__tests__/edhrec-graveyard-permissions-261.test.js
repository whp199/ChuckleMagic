import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-graveyard-permissions-261.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { graveyardPermissionsFor } from '../graveyardPermissions';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const permissionIds = (s, c, who) => graveyardCastOptions(c, s, who).filter(o => o.permission).map(o => o.id);

describe('graveyard cast permissions (EDHREC cluster 261)', () => {
  it('reads the four printed permissions as statics and Chainer\'s as the turn\'s permission', () => {
    for (const name of ['Muldrotha, the Gravetide', 'Lurrus of the Dream-Den', 'Rivaz of the Claw', 'Exploration Broodship']) {
      const statics = compileAbilities(card(name, 'ai')).filter(a => a.kind === 'static');
      expect(statics.length).toBeGreaterThan(0);
      expect(compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []).some(e => e.kind === 'unparsed' && /graveyard/i.test(e.raw || ''))).toBe(false);
    }
    expect(compileAbilities(card('Chainer, Nightmare Adept', 'ai')).find(a => a.kind === 'activated')?.effects).toEqual([expect.objectContaining({ kind: 'graveyardTurnPermission', creature: true })]);
  });

  it.each(ENGINE)('%s: Lurrus lets one permanent spell of mana value 2 or less come back each of its controller\'s turns', who => {
    const lurrus = card('Lurrus of the Dream-Den', who), bears = card('Grizzly Bears', who), inspector = card('Thraben Inspector', who), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Battlefield']: [lurrus], [who + 'Graveyard']: [bears, inspector, giant], [who + 'ManaPool']: pool({ G: 1, W: 1, C: 4 }) });
    expect(permissionIds(s, giant, who)).toEqual([]);
    expect(permissionIds({ ...s, activePlayer: who === 'ai' ? 'ai2' : 'ai' }, bears, who)).toEqual([]);
    const id = permissionIds(s, bears, who)[0];
    expect(id).toBe(lurrus.instanceId);
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: bears.instanceId, graveyardMode: id }));
    expect(live(done, bears.instanceId)).toBeTruthy();
    // Once a turn: the Inspector waits for the next turn.
    expect(permissionIds(done, done[who + 'Graveyard'].find(c => c.instanceId === inspector.instanceId), who)).toEqual([]);
    const refused = act(done, who, { type: 'CAST_SPELL', cardId: inspector.instanceId, graveyardMode: id });
    expect(refused[who + 'Graveyard'].map(c => c.instanceId)).toContain(inspector.instanceId);
  });

  it('Muldrotha casts one permanent of each type and plays one land from the graveyard each turn', () => {
    const muldrotha = card('Muldrotha, the Gravetide', 'ai2'), bears = card('Grizzly Bears', 'ai2'), elves = card('Llanowar Elves', 'ai2');
    const ring = card('Sol Ring', 'ai2'), anthem = card('Glorious Anthem', 'ai2'), forest = card('Forest', 'ai2'), swamp = card('Swamp', 'ai2');
    const s = board('ai2', { ai2Battlefield: [muldrotha], ai2Graveyard: [bears, elves, ring, anthem, forest, swamp], ai2ManaPool: pool({ G: 2, W: 6 }) });
    let n = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: bears.instanceId, graveyardMode: permissionIds(s, bears, 'ai2')[0] }));
    expect(live(n, bears.instanceId)).toBeTruthy();
    expect(permissionIds(n, elves, 'ai2')).toEqual([]);
    n = drain(act(n, 'ai2', { type: 'CAST_SPELL', cardId: ring.instanceId, graveyardMode: permissionIds(n, ring, 'ai2')[0] }));
    expect(live(n, ring.instanceId)).toBeTruthy();
    n = drain(act(n, 'ai2', { type: 'CAST_SPELL', cardId: anthem.instanceId, graveyardMode: permissionIds(n, anthem, 'ai2')[0] }));
    expect(live(n, anthem.instanceId)).toBeTruthy();
    n = act(n, 'ai2', { type: 'PLAY_LAND', cardId: forest.instanceId });
    expect(live(n, forest.instanceId)).toBeTruthy();
    // The land drop and Muldrotha's land are both spent: the Swamp stays.
    const again = act({ ...n, landsPlayedThisTurn: 0, hasPlayedLandThisTurn: false }, 'ai2', { type: 'PLAY_LAND', cardId: swamp.instanceId });
    expect(again.ai2Graveyard.map(c => c.instanceId)).toContain(swamp.instanceId);
  });

  it('Rivaz brings back a Dragon only; Exploration Broodship\'s cast sacrifices a land', () => {
    const rivaz = card('Rivaz of the Claw', 'ai3'), dragon = card('Shivan Dragon', 'ai3'), bears = card('Grizzly Bears', 'ai3');
    const s = board('ai3', { ai3Battlefield: [rivaz], ai3Graveyard: [dragon, bears], ai3ManaPool: pool({ R: 2, C: 4 }) });
    expect(permissionIds(s, bears, 'ai3')).toEqual([]);
    // (Rivaz's own cast trigger is not read yet, so the cast is checked on the stack.)
    const done = act(s, 'ai3', { type: 'CAST_SPELL', cardId: dragon.instanceId, graveyardMode: permissionIds(s, dragon, 'ai3')[0] });
    expect(done.stack.some(i => i.card.instanceId === dragon.instanceId)).toBe(true);
    expect(done.ai3Graveyard.map(c => c.instanceId)).not.toContain(dragon.instanceId);

    // Its cast is printed in the band from eight charge counters on (CR 702.184).
    const broodship = { ...card('Exploration Broodship', 'ai'), counters: { charge: 8 } }, plains = card('Plains', 'ai'), angel = card('Serra Angel', 'ai');
    const t = board('ai', { aiBattlefield: [broodship, plains], aiGraveyard: [angel], aiManaPool: pool({ W: 2, C: 3 }) });
    const id = permissionIds(t, angel, 'ai')[0];
    expect(graveyardCastOptions(angel, t, 'ai').find(o => o.id === id)?.additionalCosts).toEqual([expect.objectContaining({ kind: 'sacrifice', filter: 'land' })]);
    const cast = drain(act(t, 'ai', { type: 'CAST_SPELL', cardId: angel.instanceId, graveyardMode: id, sacrificeIds: [plains.instanceId] }));
    expect(live(cast, angel.instanceId)).toBeTruthy();
    expect(cast.aiGraveyard.map(c => c.instanceId)).toContain(plains.instanceId);
  });

  it('Chainer\'s activation lets one creature spell come back from the graveyard this turn', () => {
    const chainer = card('Chainer, Nightmare Adept', 'ai'), bears = card('Grizzly Bears', 'ai'), elves = card('Llanowar Elves', 'ai'), bolt = card('Lightning Bolt', 'ai');
    const s = board('ai', { aiBattlefield: [chainer], aiHand: [bolt], aiGraveyard: [bears, elves], aiManaPool: pool({ G: 3, C: 2 }) });
    expect(graveyardPermissionsFor(s, bears, 'ai')).toEqual([]);
    const ability = compileAbilities(chainer).find(a => a.kind === 'activated');
    const granted = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: chainer.instanceId, abilityId: ability.id, discardIds: [bolt.instanceId] }));
    const id = permissionIds(granted, bears, 'ai')[0];
    expect(id).toMatch(/^gy_permission/);
    const done = drain(act(granted, 'ai', { type: 'CAST_SPELL', cardId: bears.instanceId, graveyardMode: id }));
    expect(live(done, bears.instanceId)).toBeTruthy();
    expect(permissionIds(done, elves, 'ai')).toEqual([]);
  });
});
