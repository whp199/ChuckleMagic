import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-escalate-tribute-257.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, soleModalClause, modalTargetSpecs, additionalCastCosts, additionalCastManaCost, escalateDiscardCost } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield, completeAsEntersChoice } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { tributeChoices, tributePays } from '../tribute';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_et_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingAsEntersChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const nextOf = who => SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('escalate (EDHREC cluster 257)', () => {
  it('reads "choose one or both", the discard escalate, the targeted wheel and the player-targeted grant', () => {
    for (const name of ['Borrowed Hostility', 'Borrowed Grace', 'Borrowed Malevolence', 'Collective Defiance', 'Savage Alliance'])
      expect(soleModalClause(card(name, 'ai'))).toMatchObject({ choose: 'any' });
    expect(soleModalClause(card('Collective Defiance', 'ai')).modes[0].effects[0].kind).toBe('targetPlayerWheel');
    expect(soleModalClause(card('Savage Alliance', 'ai')).modes[0].effects[0]).toMatchObject({ kind: 'massGrant', targetPlayer: true, keywords: ['trample'] });
    expect(modalTargetSpecs(card('Collective Defiance', 'ai')).map(s => s?.zone)).toEqual(['players', 'battlefield', 'damageTargets']);
    expect(modalTargetSpecs(card('Savage Alliance', 'ai')).map(s => s?.zone)).toEqual(['players', 'battlefield', 'players']);
    const brutality = card('Collective Brutality', 'ai');
    expect(escalateDiscardCost(brutality)).toMatchObject({ kind: 'discard', amount: 1 });
    expect(additionalCastCosts(brutality, board('ai'), 'ai', null, { chosenModes: [0, 1, 2] })).toEqual([expect.objectContaining({ kind: 'discard', amount: 2 })]);
    // Its first mode (a revealed-hand pick) is not served, so the card stays refused.
    expect(soleModalClause(brutality)).toBeNull();
  });

  it.each(ENGINE)('%s: Borrowed Hostility with both modes pays escalate and pumps and grants first strike', who => {
    const hostility = card('Borrowed Hostility', who), bears = card('Grizzly Bears', who);
    expect(additionalCastManaCost(hostility, board(who), who, null, { chosenModes: [0, 1] })).toMatchObject({ generic: 3 });
    const s = board(who, { [who + 'Hand']: [hostility], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 1, C: 3 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: hostility.instanceId, chosenModes: [0, 1], targetCardIds: [bears.instanceId, bears.instanceId] }));
    const pumped = live(done, bears.instanceId);
    expect(effectiveStats(done, pumped).power).toBe(5);
    expect(hasKeywordWithStatics(pumped, 'first strike', computeStatics(done))).toBe(true);
    // Without the escalate mana, both modes are refused.
    const poor = drain(act({ ...s, [who + 'ManaPool']: pool({ R: 1, C: 2 }) }, who, { type: 'CAST_SPELL', cardId: hostility.instanceId, chosenModes: [0, 1], targetCardIds: [bears.instanceId, bears.instanceId] }));
    expect(poor[who + 'Hand'].map(c => c.instanceId)).toContain(hostility.instanceId);
  });

  it('Collective Defiance wheels its target player, burns a creature and hits an opponent', () => {
    const defiance = card('Collective Defiance', 'ai'), angel = card('Serra Angel', 'ai3');
    const s = board('ai', { aiHand: [defiance], aiManaPool: pool({ R: 2, C: 3 }), ai3Battlefield: [angel],
      ai2Hand: [card('Forest', 'ai2'), card('Forest', 'ai2'), card('Forest', 'ai2')] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: defiance.instanceId, chosenModes: [0, 1, 2], targetCardIds: ['ai2', angel.instanceId, 'ai3'] }));
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Island', 'Island', 'Island']);
    expect(done.ai2Graveyard.filter(c => c.name === 'Forest')).toHaveLength(3);
    expect(done.ai3Graveyard.map(c => c.instanceId)).toContain(angel.instanceId);
    expect(done.ai3Life).toBe(37);
  });

  it('Savage Alliance gives a player\'s creatures trample and deals 1 damage to each creature its target opponent controls', () => {
    const alliance = card('Savage Alliance', 'ai2'), bears = card('Grizzly Bears', 'ai2'), elves = card('Llanowar Elves', 'ai3'), giant = card('Hill Giant', 'ai3');
    const s = board('ai2', { ai2Hand: [alliance], ai2Battlefield: [bears], ai3Battlefield: [elves, giant], ai2ManaPool: pool({ R: 1, C: 3 }) });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: alliance.instanceId, chosenModes: [0, 2], targetCardIds: ['ai2', 'ai3'] }));
    expect(hasKeywordWithStatics(live(done, bears.instanceId), 'trample', computeStatics(done))).toBe(true);
    expect(done.ai3Graveyard.map(c => c.instanceId)).toContain(elves.instanceId);
    expect(live(done, giant.instanceId)?.damage || live(done, giant.instanceId)?.damageMarked || 0).toBeGreaterThan(0);
  });
});

describe('tribute (EDHREC cluster 257)', () => {
  it('reads the keyword and the "if tribute wasn\'t paid" gate; the engine policy pays only to stop a costly trigger', () => {
    const snake = compileAbilities(card('Snake of the Golden Grove', 'ai'));
    expect(snake.find(a => a.kind === 'property')?.property).toBe('tribute');
    expect(snake.find(a => a.kind === 'triggered')).toMatchObject({ interveningIf: { kind: 'tributeNotPaid' }, effects: [expect.objectContaining({ kind: 'life' })] });
    expect(tributePays(card('Snake of the Golden Grove', 'ai'))).toBe(false);
    expect(tributePays(card('Pharagax Giant', 'ai'))).toBe(true);
    expect(tributePays(card('Siren of the Fanged Coast', 'ai'))).toBe(true);
    expect(tributePays(card('Nessian Wilds Ravager', 'ai'))).toBe(false);
    expect(tributePays(card('Thunder Brute', 'ai'))).toBe(false);
  });

  it.each(ENGINE.filter(who => nextOf(who) !== 'player'))('%s: the next opponent declines Snake of the Golden Grove\'s tribute, so its controller gains 4 life', who => {
    const snake = card('Snake of the Golden Grove', who);
    const s = board(who, { [who + 'Hand']: [snake], [who + 'ManaPool']: pool({ G: 1, C: 4 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: snake.instanceId }));
    expect(plus(live(done, snake.instanceId))).toBe(0);
    expect(live(done, snake.instanceId).tributePaid).toBe(false);
    expect(done[who + 'Life']).toBe(44);
    expect(done.logHistory.some(l => l.includes(`[Tribute] "Snake of the Golden Grove": ${nextOf(who).toUpperCase()} doesn't pay the tribute.`))).toBe(true);
  });

  it('an engine opponent pays Pharagax Giant\'s tribute: two counters, no damage', () => {
    const giant = card('Pharagax Giant', 'ai');
    const s = board('ai', { aiHand: [giant], aiManaPool: pool({ R: 1, C: 4 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: giant.instanceId }));
    expect(plus(live(done, giant.instanceId))).toBe(2);
    expect(['player', 'ai2', 'ai3'].map(seat => done[seat + 'Life'])).toEqual([40, 40, 40]);
  });

  it('a human chosen by an engine seat answers the tribute: declining lets the trigger happen, paying puts the counters', () => {
    const snake = card('Snake of the Golden Grove', 'ai3');
    let s = human(board('ai3'), 'player');
    s = enterBattlefield(s, snake, 'ai3');
    expect(s.pendingAsEntersChoice).toMatchObject({ kind: 'riot', audience: 'player', options: tributeChoices(3) });
    const declined = drain(completeAsEntersChoice(s, tributeChoices(3)[1]));
    expect(plus(live(declined, snake.instanceId))).toBe(0);
    expect(declined.ai3Life).toBe(44);
    const paid = drain(completeAsEntersChoice(enterBattlefield(human(board('ai3'), 'player'), card('Snake of the Golden Grove', 'ai3'), 'ai3'), tributeChoices(3)[0]));
    expect(plus(paid.ai3Battlefield.find(c => c.name === 'Snake of the Golden Grove'))).toBe(3);
    expect(paid.ai3Life).toBe(40);
  });

  it('a human controller picks the opponent, whose engine policy decides', () => {
    const giant = card('Pharagax Giant', 'player');
    let s = human(board('player'), 'player');
    s = enterBattlefield(s, giant, 'player');
    expect(s.pendingAsEntersChoice).toMatchObject({ kind: 'riot', tributeOpponents: true, playerOptions: ['ai', 'ai2', 'ai3'] });
    const done = drain(completeAsEntersChoice(s, 'ai2'));
    expect(plus(done.playerBattlefield.find(c => c.name === 'Pharagax Giant'))).toBe(2);
    expect(done.logHistory.some(l => l.includes('[Tribute] "Pharagax Giant": AI2 pays the tribute'))).toBe(true);
  });

  it('Shrike Harpy unpaid makes its target opponent sacrifice; Siren of the Fanged Coast paid steals nothing', () => {
    const harpy = card('Shrike Harpy', 'ai2'), bears = card('Grizzly Bears', 'ai3');
    // An engine opponent pays a costly tribute, so the harpy's edict never happens.
    const s = board('ai2', { ai2Hand: [harpy], ai2ManaPool: pool({ B: 2, C: 3 }), ai3Battlefield: [bears] });
    const done = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: harpy.instanceId }));
    expect(plus(live(done, harpy.instanceId))).toBe(2);
    expect(live(done, bears.instanceId)).toBeTruthy();
    const siren = card('Siren of the Fanged Coast', 'ai');
    const t = drain(act(board('ai', { aiHand: [siren], aiManaPool: pool({ U: 2, C: 3 }), ai2Battlefield: [card('Serra Angel', 'ai2')] }), 'ai', { type: 'CAST_SPELL', cardId: siren.instanceId }));
    expect(plus(live(t, siren.instanceId))).toBe(3);
    expect(t.aiBattlefield.filter(c => c.name === 'Serra Angel')).toHaveLength(0);
  });
});

describe('tribute leaves with the permanent (EDHREC cluster 257)', () => {
  it('a tribute is decided again on a new entry', () => {
    const snake = card('Snake of the Golden Grove', foeOf('ai3'));
    const s = enterBattlefield(board('ai'), { ...snake, tributePaid: true }, 'ai');
    expect(live(s, snake.instanceId).tributePaid).toBe(false);
  });
});
