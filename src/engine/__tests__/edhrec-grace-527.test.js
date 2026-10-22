// EDHREC cluster 527 — Angel's Grace: "Split second … You can't lose the game
// this turn and your opponents can't win the game this turn. Until end of
// turn, damage that would reduce your life total to less than 1 reduces it to
// 1 instead." Two records for the turn (CR 514.2 ends both): the lock, under
// which no loss check (CR 704.5a–c, 903.10a) and no "loses the game" ends the
// game for its controller and no "wins the game" works for the others; and
// the damage floor, which changes only the result of damage (lifelink and the
// damage tallies see all of it; life LOSS is not damage). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grace-527.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { isEliminated } from '../seats';
import { viewFor, fromView, swapAction } from '../mirror';
import { clearCleanupEffects } from '../../services/gameEngine';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_grace_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const respond = (s, who) => swapAction(generateDummyResponse(viewFor(s, who)).actions[0], who, 'ai');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
// `who` holds Angel's Grace with {W} floating at `life`; `foe` is the active player.
const table = (who, life, extra = {}) => {
  const foe = SEATS.find(s => s !== who), grace = card("Angel's Grace", who);
  return { foe, grace, s: { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }),
    ...Object.fromEntries(SEATS.map(side => [side + 'Library', [card('Plains', side), card('Plains', side)]])),
    [who + 'Hand']: [grace], [who + 'ManaPool']: pool({ W: 1 }), [who + 'Life']: life, ...extra } };
};
const bolted = (who, foe, life) => {
  const { s, grace } = table(who, life);
  const bolt = card('Lightning Bolt', foe);
  return { grace, s: { ...s, stack: [spellItem(bolt, foe, { targetCardId: who })] } };
};
const graced = (s, who) => applyMutations(s, [{ type: 'LOCK_GAME_RESULT_THIS_TURN', controller: who, sourceName: "Angel's Grace" },
  { type: 'FLOOR_DAMAGE_LIFE_THIS_TURN', controller: who, sourceName: "Angel's Grace" }], who);

describe("Angel's Grace (EDHREC cluster 527)", () => {
  it('reads both sentences as records for the turn; Everybody Lives! and Worship stay refused', () => {
    expect(compileAbilities(card("Angel's Grace", 'ai')).find(a => a.kind === 'spell')).toMatchObject({ confidence: 'parsed',
      effects: [{ kind: 'gameResultLockThisTurn' }, { kind: 'damageLifeFloorThisTurn' }] });
    expect(compileAbilities(card('Everybody Lives!', 'ai'))[0].effects.at(-1)).toMatchObject({ kind: 'unparsed' });
    expect(compileAbilities(card('Worship', 'ai'))[0].effects).toMatchObject([{ kind: 'unparsed' }]);
  });

  it.each(ENGINE)('%s: at 3 life it answers a Lightning Bolt aimed at it with Angel\'s Grace; the Bolt leaves it at 1', who => {
    const foe = SEATS.find(s => s !== who);
    const { s, grace } = bolted(who, foe, 3);
    const action = respond(s, who);
    expect(action).toMatchObject({ type: 'CAST_SPELL', cardId: grace.instanceId });
    const cast = act(s, who, action);
    expect(cast.stack.map(i => i.card.name)).toEqual(['Lightning Bolt', "Angel's Grace"]);
    const done = runStateBasedActions(drain(cast));
    expect([done[who + 'Life'], isEliminated(done, who), done[who + 'ManaPool'].W, done[who + 'Graveyard'].map(c => c.name)]).toEqual([1, false, 0, ["Angel's Grace"]]);
    expect(done.gameResultLocksThisTurn).toEqual([{ seat: who, source: "Angel's Grace" }]);
    expect(done.logHistory.some(l => /\[Replacement\] "Angel's Grace": damage reduces .+'s life total to 1 instead of 0\./.test(l))).toBe(true);
    expect(done.damageToPlayersThisTurn[who]).toBe(3);
  });

  it.each(ENGINE)('%s: unblocked, a Craw Wurm and a Vampire Nighthawk would kill it at 5 — it casts Angel\'s Grace, stays at 1, and the Nighthawk\'s controller gains 2', who => {
    const foe = SEATS.find(s => s !== who);
    const attack = { attacking: true, attackingPlayer: who, tapped: true };
    const { s: base, grace } = table(who, 5, { currentPhase: 'declareBlockers', blocksDeclared: true, blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true } });
    const s = { ...base, [foe + 'Battlefield']: [card('Craw Wurm', foe, attack), card('Vampire Nighthawk', foe, attack)] };
    expect(respond(s, who)).toMatchObject({ type: 'CAST_SPELL', cardId: grace.instanceId });
    const done = drain(act(s, who, respond(s, who)));
    const fight = runStateBasedActions(resolveCombatDamageStep(done));
    expect([fight[who + 'Life'], isEliminated(fight, who), fight[foe + 'Life'], fight.damageToPlayersThisTurn?.[who]]).toEqual([1, false, 42, 8]);
  });

  it.each(ENGINE)('%s: holds it in its own main phase and against a Bolt it survives', who => {
    const foe = SEATS.find(s => s !== who);
    const { s: own } = table(who, 3, { activePlayer: who });
    expect((generateDummyActions(viewFor(own, who)).actions || []).some(a => a.type === 'CAST_SPELL')).toBe(false);
    const { s } = bolted(who, foe, 4);
    expect(generateDummyResponse(viewFor(s, who)).actions).toEqual([]);
  });

  it('the human casts it with no question asked; life loss, poison and "you lose the game" do not end their game this turn, and an opponent cannot win', () => {
    const { s: base, grace, foe } = table('player', 2);
    const s = human(base, 'player');
    const cast = fromView(applyAiAction(viewFor(s, 'player'), swapAction({ type: 'CAST_SPELL', cardId: grace.instanceId }, 'player', 'ai')).state, 'player');
    const done = drain(cast);
    expect([done.pendingResolutionChoice, done.lifeFloorsThisTurn]).toEqual([undefined, [{ seat: 'player', source: "Angel's Grace" }]]);
    const bolt = drain({ ...done, stack: [spellItem(card('Lightning Bolt', foe), foe, { targetCardId: 'player' })] });
    expect(bolt.playerLife).toBe(1);
    const after = runStateBasedActions(applyMutations({ ...bolt, playerCounters: { player: { poison: 10 } } },
      [{ type: 'CHANGE_LIFE', target: 'player', amount: -2, sourceName: 'Drain' }, { type: 'LOSE_GAME', loser: 'player', sourceName: 'Test' },
        { type: 'WIN_GAME', winner: foe, sourceName: 'Test' }], foe));
    expect([after.playerLife, isEliminated(after, 'player'), after.gameOver || null]).toEqual([-1, false, null]);
    expect(after.logHistory.some(l => /PLAYER can't lose the game — no effect/.test(l)) && after.logHistory.some(l => /can't win the game — no effect/.test(l))).toBe(true);
  });

  it('damage at 0 life or less leaves the total where it is; a second floor is not twice the effect', () => {
    const s = graced(graced({ ...fourSeatState({ activePlayer: 'ai', currentPhase: 'main1' }), playerLife: 0 }, 'player'), 'player');
    const hit = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'player', amount: -4, isDamage: true, sourceName: 'Lightning Bolt' }], 'ai');
    expect([hit.playerLife, isEliminated(runStateBasedActions(hit), 'player')]).toEqual([0, false]);
    const loss = applyMutations({ ...s, playerLife: 3 }, [{ type: 'CHANGE_LIFE', target: 'player', amount: -4, sourceName: 'Drain' }], 'ai');
    expect(loss.playerLife).toBe(-1);
  });

  it('both records end with the turn: at -1 life the player then loses, and only the caster was covered', () => {
    const s = graced({ ...fourSeatState({ activePlayer: 'ai', currentPhase: 'end' }), playerLife: -1, ai2Life: 0 }, 'player');
    const held = runStateBasedActions(s);
    expect([isEliminated(held, 'player'), isEliminated(held, 'ai2')]).toEqual([false, true]);
    const next = clearCleanupEffects(held);
    expect([next.gameResultLocksThisTurn, next.lifeFloorsThisTurn]).toEqual([undefined, undefined]);
    expect(isEliminated(runStateBasedActions(next), 'player')).toBe(true);
  });
});
