import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prowl-246.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resolveCombatDamageStep } from '../combatDamage';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable, combatHitFacts } from '../prowl';
import { restoreCastFace } from '../castFaces';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const hit = (attacker, controller, defender = 'player', amount = 2) => ({ sourceId: attacker.instanceId, enteredAt: attacker.enteredAt, defender, amount, ...combatHitFacts(attacker, controller) });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);

describe('prowl and freerunning (EDHREC cluster 246)', () => {
  it('reads both costs; Escape Detection\'s returned-creature freerunning is read but not a mana cost', () => {
    expect(prowlCostOf(card('Notorious Throng', 'ai'))).toBe('{5}{U}');
    expect(freerunningCostOf(card('Eagle Vision', 'ai'))).toBe('{1}{U}');
    expect(freerunningCostOf(card('Escape Detection', 'ai'))).toBeNull();
    expect(compileAbilities(card('Escape Detection', 'ai')).find(a => a.property === 'freerunning')).toBeTruthy();
    expect(compileAbilities(card('Brotherhood Ambushers', 'ai')).map(a => a.property)).toEqual(['freerunning']);
  });

  it('combat damage to a player records who dealt it and what it was', () => {
    const rogue = card('Faerie Miscreant', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const ezio = card('Ezio Auditore da Firenze', 'ai', { attacking: true, attackingPlayer: 'ai3', tapped: true, isCommander: true });
    const done = resolveCombatDamageStep(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'combatDamage', attackersDeclared: true,
      blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, aiBattlefield: [rogue, ezio] }));
    expect(done.combatPlayerDamageThisTurn).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceId: rogue.instanceId, defender: 'ai2', controller: 'ai', types: ['Faerie', 'Rogue'] }),
      expect.objectContaining({ sourceId: ezio.instanceId, defender: 'ai3', controller: 'ai', commander: true })]));
    expect(prowlAvailable(card('Latchkey Faerie', 'ai'), done, 'ai')).toBe(true);
    expect(prowlAvailable(card('Latchkey Faerie', 'ai2'), done, 'ai2')).toBe(false);
    // Only Ezio's hit: an Assassin and a commander, but no Rogue.
    const ezioOnly = { ...done, combatPlayerDamageThisTurn: done.combatPlayerDamageThisTurn.filter(h => h.sourceId === ezio.instanceId) };
    expect(prowlAvailable(card('Latchkey Faerie', 'ai'), ezioOnly, 'ai')).toBe(false);
    expect(freerunningAvailable(card('Eagle Vision', 'ai'), ezioOnly, 'ai')).toBe(true);
    expect(freerunningAvailable(card('Eagle Vision', 'ai'), done, 'ai')).toBe(true);
  });

  it('a changeling is every creature type; an Assassin that is not a commander still counts for freerunning', () => {
    const outcast = card('Changeling Outcast', 'ai2');
    const s = board('ai2', { combatPlayerDamageThisTurn: [hit(outcast, 'ai2')] });
    expect(prowlAvailable(card('Earwig Squad', 'ai2'), s, 'ai2')).toBe(true);
    const harlequin = card('Merciless Harlequin', 'ai3');
    expect(freerunningAvailable(card('Eagle Vision', 'ai3'), board('ai3', { combatPlayerDamageThisTurn: [hit(harlequin, 'ai3')] }), 'ai3')).toBe(true);
    expect(freerunningAvailable(card('Eagle Vision', 'ai3'), board('ai3', { combatPlayerDamageThisTurn: [hit(card('Grizzly Bears', 'ai3'), 'ai3')] }), 'ai3')).toBe(false);
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Latchkey Faerie prowled for {2}{U} draws a card as it enters; cast normally, none', who => {
    const faerie = card('Latchkey Faerie', who);
    const rogue = card('Faerie Miscreant', who);
    const s = board(who, { [who + 'Hand']: [faerie], [who + 'Battlefield']: [rogue], [who + 'ManaPool']: pool({ U: 1, C: 2 }), combatPlayerDamageThisTurn: [hit(rogue, who)] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: faerie.instanceId, prowled: true }));
    expect(live(done, who, faerie.instanceId)).toMatchObject({ prowled: true });
    expect(done[who + 'Hand']).toHaveLength(1);
    const plain = drain(act({ ...s, [who + 'ManaPool']: pool({ U: 1, C: 3 }) }, who, { type: 'CAST_SPELL', cardId: faerie.instanceId }));
    expect(plain[who + 'Hand']).toHaveLength(0);
    expect(live(plain, who, faerie.instanceId)?.prowled).toBeUndefined();
  });

  it('prowl is refused without the combat damage; the stamps leave with the spell', () => {
    const faerie = card('Latchkey Faerie', 'ai');
    const s = board('ai', { aiHand: [faerie], aiManaPool: pool({ U: 1, C: 2 }) });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: faerie.instanceId, prowled: true }).reason).toMatch(/combat damage/);
    const tried = act(s, 'ai', { type: 'CAST_SPELL', cardId: faerie.instanceId, prowled: true });
    expect(tried.aiHand.map(c => c.instanceId)).toEqual([faerie.instanceId]);
    expect(restoreCastFace({ ...faerie, prowled: true, freerun: true })).not.toHaveProperty('prowled');
  });

  it('Notorious Throng prowled makes a Faerie Rogue per damage dealt to opponents this turn and takes an extra turn', () => {
    const throng = card('Notorious Throng', 'ai');
    const rogue = card('Faerie Miscreant', 'ai');
    const s = board('ai', { aiHand: [throng], aiBattlefield: [rogue], aiManaPool: pool({ U: 1, C: 5 }),
      combatPlayerDamageThisTurn: [hit(rogue, 'ai', 'ai2', 1)], damageToPlayersThisTurn: { player: 2, ai: 5, ai2: 1, ai3: 0 } });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: throng.instanceId, prowled: true }));
    expect(done.aiBattlefield.filter(c => /Faerie Rogue/.test(c.name))).toHaveLength(3);
    expect(done.extraTurns).toEqual([expect.objectContaining({ seat: 'ai', by: 'ai' })]);
  });

  it('Chain Assassination draws only when another creature already died this turn; Overpowering Attack untaps its attackers and adds a combat in a main phase', () => {
    const chain = card('Chain Assassination', 'ai2');
    const bears = card('Grizzly Bears', 'ai3');
    const quiet = drain(act(board('ai2', { ai2Hand: [chain], ai2ManaPool: pool({ B: 2, C: 2 }), ai3Battlefield: [bears] }), 'ai2', { type: 'CAST_SPELL', cardId: chain.instanceId, targetCardId: bears.instanceId }));
    expect(quiet.ai3Graveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(quiet.ai2Hand).toHaveLength(0);
    const bloody = drain(act(board('ai2', { ai2Hand: [chain], ai2ManaPool: pool({ B: 2, C: 2 }), ai3Battlefield: [bears], creaturesDiedThisTurn: 1 }), 'ai2', { type: 'CAST_SPELL', cardId: chain.instanceId, targetCardId: bears.instanceId }));
    expect(bloody.ai2Hand).toHaveLength(1);

    const attack = card('Overpowering Attack', 'ai3');
    const hill = card('Hill Giant', 'ai3', { tapped: true });
    const resting = card('Grizzly Bears', 'ai3', { tapped: true });
    const s = board('ai3', { ai3Hand: [attack], ai3Battlefield: [hill, resting], ai3ManaPool: pool({ R: 2, C: 3 }),
      attackedCreatureRefsThisTurn: [{ cardId: hill.instanceId, enteredAt: hill.enteredAt }] });
    const done = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: attack.instanceId }));
    expect(live(done, 'ai3', hill.instanceId).tapped).toBe(false);
    expect(live(done, 'ai3', resting.instanceId).tapped).toBe(true);
    expect(done.logHistory.some(l => /additional combat/i.test(l))).toBe(true);
  });

  it('Viewpoint Synchronization puts two basic lands onto the battlefield tapped and the third into the hand', () => {
    const sync = card('Viewpoint Synchronization', 'ai');
    const lands = [card('Forest', 'ai'), card('Island', 'ai'), card('Plains', 'ai')];
    const s = board('ai', { aiHand: [sync], aiManaPool: pool({ G: 1, C: 4 }), aiLibrary: [...lands, card('Grizzly Bears', 'ai')] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: sync.instanceId }));
    const entered = done.aiBattlefield.filter(c => lands.some(l => l.instanceId === c.instanceId));
    expect(entered).toHaveLength(2);
    expect(entered.every(c => c.tapped)).toBe(true);
    expect(done.aiHand.filter(c => lands.some(l => l.instanceId === c.instanceId))).toHaveLength(1);
  });

  it('Auntie\'s Snitch returns from the graveyard when a Goblin or Rogue its owner controls deals combat damage to a player', () => {
    const snitch = card("Auntie's Snitch", 'ai');
    const rogue = card('Faerie Miscreant', 'ai', { attacking: true, attackingPlayer: 'ai2', tapped: true });
    const done = resolveCombatDamageStep(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'combatDamage', attackersDeclared: true,
      blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, aiBattlefield: [rogue], aiGraveyard: [snitch] }));
    const settled = drain(done);
    expect(settled.aiHand.map(c => c.name)).toContain("Auntie's Snitch");
  });

  it('the practice AI takes freerunning when it is available and cheaper', () => {
    const vision = card('Eagle Vision', 'ai');
    const harlequin = card('Merciless Harlequin', 'ai');
    const islands = [card('Island', 'ai'), card('Island', 'ai')];
    const s = board('ai', { aiHand: [vision], aiBattlefield: [harlequin, ...islands], combatPlayerDamageThisTurn: [hit(harlequin, 'ai')] });
    expect(generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === vision.instanceId)).toMatchObject({ freerunning: true });
    const quiet = board('ai', { aiHand: [vision], aiBattlefield: [harlequin, ...islands] });
    expect(generateDummyActions(quiet).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === vision.instanceId)).toBeUndefined();
    expect(applyMutations(s, [], 'ai')).toBeTruthy();
  });
});
