import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hosers-316.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { applyMutations } from '../mutations';
import { searchHoserLine, searchLimitOf, searchableCards } from '../searchHosers';
import { ownsStaticGrant } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ho_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || 'player';
const has = (zone, c) => (zone || []).some(x => x.instanceId === c.instanceId);
const islands = (who, n) => Array.from({ length: n }, () => card('Island', who));
const tutor = (s, who) => { const t = card('Diabolic Tutor', who);
  return drain(act({ ...s, [who + 'Hand']: [t, ...(s[who + 'Hand'] || [])], [who + 'ManaPool']: pool({ B: 2, C: 2 }) }, who, { type: 'CAST_SPELL', cardId: t.instanceId })); };

describe('the reads (EDHREC cluster 316)', () => {
  it('reads the hosers as statics and Ob Nixilis as an edict with a life loss', () => {
    expect(searchHoserLine('If an opponent would search a library, that player searches the top four cards of that library instead.')).toBe(true);
    expect(searchHoserLine("Spells and abilities your opponents control can't cause their controller to search their library.")).toBe(true);
    expect(ownsStaticGrant(card('Aven Mindcensor', 'ai'))).toBe(true);
    expect(compileAbilities(card('Ob Nixilis, Unshackled', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', lifeLoss: 10 }]);
  });

  it("limits only an opponent's search, and Ashiok only a player's own", () => {
    const s = board('ai', { ai2Battlefield: [card('Aven Mindcensor', 'ai2')], ai3Battlefield: [card('Ashiok, Dream Render', 'ai3')] });
    expect(searchLimitOf(s, 'ai2')).toMatchObject({ none: true });
    expect(searchLimitOf(s, 'ai3')).toMatchObject({ top: 4, by: 'Aven Mindcensor' });
    expect(searchLimitOf(s, 'ai', 'ai', 'ai3')).toMatchObject({ top: 4 });
    expect(searchableCards(s, 'ai3')).toHaveLength(4);
    expect(searchableCards({ ...s, ai2Battlefield: [] }, 'ai3')).toHaveLength(6);
  });
});

describe('search hosers (EDHREC cluster 316)', () => {
  it.each(ENGINE)("%s: under an opponent's Aven Mindcensor, Diabolic Tutor sees only the top four", who => {
    const foe = foeOf(who), dragon = card('Shivan Dragon', who);
    const s = tutor(board(who, { [foe + 'Battlefield']: [card('Aven Mindcensor', foe)], [who + 'Library']: [...islands(who, 4), dragon] }), who);
    expect(has(s[who + 'Library'], dragon)).toBe(true);
    expect(s[who + 'Hand'].map(c => c.name)).toEqual(['Island']);
    expect(s.logHistory.some(l => /top 4 cards.*Aven Mindcensor/.test(l))).toBe(true);
    const near = card('Shivan Dragon', who);
    const t = tutor(board(who, { [foe + 'Battlefield']: [card('Aven Mindcensor', foe)], [who + 'Library']: [...islands(who, 3), near, ...islands(who, 2)] }), who);
    expect(has(t[who + 'Hand'], near)).toBe(true);
    const own = card('Shivan Dragon', who);
    const u = tutor(board(who, { [who + 'Battlefield']: [card('Aven Mindcensor', who)], [who + 'Library']: [...islands(who, 4), own] }), who);
    expect(has(u[who + 'Hand'], own)).toBe(true);
  });

  it.each(ENGINE)("%s: under an opponent's Ashiok, its own tutor and fetch find nothing; the opponent's Path to Exile still lets it search", who => {
    const foe = foeOf(who), ashiok = card('Ashiok, Dream Render', foe, { counters: { loyalty: 5 } }), dragon = card('Shivan Dragon', who);
    const s = tutor(board(who, { [foe + 'Battlefield']: [ashiok], [who + 'Library']: [dragon, ...islands(who, 3)] }), who);
    expect(has(s[who + 'Library'], dragon)).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(0);
    const wilds = card('Evolving Wilds', who), forest = card('Forest', who);
    const ability = compileAbilities(wilds).find(a => a.kind === 'activated');
    const t = drain(act(board(who, { [foe + 'Battlefield']: [ashiok], [who + 'Battlefield']: [wilds], [who + 'Library']: [forest, ...islands(who, 2)] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: wilds.instanceId, abilityId: ability.id }));
    expect(has(t[who + 'Battlefield'], forest)).toBe(false);
    const bears = card('Grizzly Bears', who), path = card('Path to Exile', foe), plains = card('Plains', who);
    const cast = act(board(foe, { [foe + 'Battlefield']: [ashiok], [foe + 'Hand']: [path], [foe + 'ManaPool']: pool({ W: 1 }), [who + 'Battlefield']: [bears], [who + 'Library']: [plains, ...islands(who, 2)] }), foe,
      { type: 'CAST_SPELL', cardId: path.instanceId, targetCardId: bears.instanceId });
    const u = drain(cast);
    expect(has(u[who + 'Battlefield'], plains)).toBe(true);
  });

  it.each(ENGINE)("%s: under an opponent's Mindcensor, Rampant Growth and Flare of Cultivation find only among the top four", who => {
    const foe = foeOf(who), forest = card('Forest', who), growth = card('Rampant Growth', who);
    const s = drain(act(board(who, { [foe + 'Battlefield']: [card('Aven Mindcensor', foe)], [who + 'Hand']: [growth], [who + 'ManaPool']: pool({ G: 1, C: 1 }),
      [who + 'Library']: [card('Shivan Dragon', who), card('Hill Giant', who), card('Shivan Dragon', who), card('Hill Giant', who), forest] }), who, { type: 'CAST_SPELL', cardId: growth.instanceId }));
    expect(has(s[who + 'Battlefield'], forest)).toBe(false);
    const flare = card('Flare of Cultivation', who), deep = card('Plains', who);
    const t = drain(act(board(who, { [foe + 'Battlefield']: [card('Aven Mindcensor', foe)], [who + 'Hand']: [flare], [who + 'ManaPool']: pool({ G: 2, C: 1 }),
      [who + 'Library']: [card('Forest', who), card('Hill Giant', who), card('Hill Giant', who), card('Hill Giant', who), deep] }), who, { type: 'CAST_SPELL', cardId: flare.instanceId }));
    expect(has(t[who + 'Battlefield'], deep) || has(t[who + 'Hand'], deep)).toBe(false);
    expect(t[who + 'Battlefield'].some(c => c.name === 'Forest') || t[who + 'Hand'].some(c => c.name === 'Forest')).toBe(true);
  });

  it.each(ENGINE)("%s: an opponent's Ob Nixilis, Unshackled makes its searcher sacrifice a creature and lose 10 life", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who);
    const s0 = board(who, { [foe + 'Battlefield']: [card('Ob Nixilis, Unshackled', foe)], [who + 'Battlefield']: [bears] });
    const s = tutor(s0, who);
    expect(has(s[who + 'Battlefield'], bears)).toBe(false);
    expect(s[who + 'Life']).toBe(s0[who + 'Life'] - 10);
  });
});

describe('the human decides (EDHREC cluster 316)', () => {
  it("is asked which creature an opponent's Ob Nixilis, Unshackled takes, and loses 10 life with it", () => {
    const bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'player');
    const s0 = human(board('player', { aiBattlefield: [card('Ob Nixilis, Unshackled', 'ai')], playerBattlefield: [bears, giant] }), 'player');
    const searched = applyMutations(s0, [{ type: 'LIBRARY_SEARCHED', controller: 'player' }], 'player', { forceStackTriggers: true });
    const r = resolveScriptedItem(searched, searched.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'keepSacrifice', sacrifice: 1, lifeLoss: 10 });
    const done = completeTwoSeatKeepSacrifice({ ...searched, stack: [] }, { ...r.requests[0] }, [bears.instanceId]);
    expect(done.playerBattlefield.some(c => c.instanceId === bears.instanceId)).toBe(false);
    expect(done.playerBattlefield.some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(done.playerLife).toBe(s0.playerLife - 10);
  });
});
