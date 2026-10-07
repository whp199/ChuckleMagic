import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-toughness-360.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield } from '../mutations';
import { computeStatics, staticClauseServed } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveCombatDamageStep } from '../combatDamage';
import { toughnessDamageOf } from '../toughnessDamage';
import { canDeclareAttacker, hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tough_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
// `who` attacks `foe` with `attackers`; `blocks` pairs an attacker with a blocker of the foe's.
const combat = (who, foe, attackers, extra = [], foeField = [], over = {}) => board(who, { currentPhase: 'combatDamage', attackersDeclared: true,
  blocksDeclaredBy: Object.fromEntries(SEATS.map(s => [s, true])), ...over,
  [who + 'Battlefield']: [...extra, ...attackers.map(a => ({ ...a, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: a.blockedBy || [] }))],
  [foe + 'Battlefield']: foeField });
const lost = (s, seat) => 40 - s[seat + 'Life'];

describe('the reads (EDHREC cluster 360)', () => {
  it('reads combat damage by toughness and attacking despite defender', () => {
    expect(toughnessDamageOf('Each creature you control assigns combat damage equal to its toughness rather than its power.')).toEqual({ scope: 'own', when: 'always' });
    expect(toughnessDamageOf('Each creature you control with toughness greater than its power assigns combat damage equal to its toughness rather than its power.')).toEqual({ scope: 'own', when: 'greater' });
    expect(toughnessDamageOf('each creature assigns combat damage equal to its toughness rather than its power')).toEqual({ scope: 'all', when: 'always' });
    for (const [name, line] of [['Assault Formation', 0], ['Bedrock Tortoise', 1], ['Felothar the Steadfast', 0], ['Felothar the Steadfast', 1], ['Baldin, Century Herdmaster', 0]]) {
      const c = card(name, 'ai');
      expect(staticClauseServed(c, c.rulesText.split('\n')[line]), `${name} ${line}`).toBe(true);
    }
    expect(compileAbilities(card('Walking Bulwark', 'ai')).find(a => a.kind === 'activated').effects).toMatchObject([{ kind: 'targetGrant', keywords: ['haste', 'attacksDespiteDefender', 'assignsByToughness'] }]);
    expect(compileAbilities(card('Towering Titan', 'ai')).find(a => a.kind === 'activated').effects).toMatchObject([{ kind: 'massGrant', keywords: ['trample'], audience: 'all' }]);
  });
});

describe('combat damage by toughness (EDHREC cluster 360)', () => {
  it.each(ENGINE)("%s: Assault Formation's Wall of Omens deals 4; Bedrock Tortoise's only where toughness is greater", who => {
    const foe = foeOf(who);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Wall of Omens', who)], [card('Assault Formation', who)])), foe)).toBe(4);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Craw Wurm', who)], [card('Assault Formation', who)])), foe)).toBe(4);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Wall of Omens', who)], [card('Bedrock Tortoise', who)])), foe)).toBe(4);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Craw Wurm', who)], [card('Bedrock Tortoise', who)])), foe)).toBe(6);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Wall of Omens', who)])), foe)).toBe(0);
  });

  it.each(ENGINE)("%s: Felothar lets a Wall attack and deal its toughness; a blocking opponent's creature still deals its power", who => {
    const foe = foeOf(who), wall = card('Wall of Omens', who), felothar = card('Felothar the Steadfast', who);
    const map = computeStatics(board(who, { [who + 'Battlefield']: [felothar, wall] }));
    expect(canDeclareAttacker(wall, map).ok).toBe(true);
    expect(canDeclareAttacker(wall, computeStatics(board(who, { [who + 'Battlefield']: [wall] }))).ok).toBe(false);
    const giant = card('Hill Giant', foe, { blocking: 'x' });
    const blocked = resolveCombatDamageStep(combat(who, foe, [{ ...card('Wall of Omens', who), blockedBy: [giant.instanceId] }], [felothar], [{ ...giant, blocking: undefined }]));
    expect(blocked[foe + 'Graveyard'].some(c => c.name === 'Hill Giant')).toBe(true);
    expect(blocked[who + 'Battlefield'].some(c => c.name === 'Wall of Omens')).toBe(true);
  });

  it.each(ENGINE)("%s: Baldin makes every creature deal its toughness during its controller's turn only", who => {
    const foe = foeOf(who);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [card('Wall of Omens', who)], [card('Baldin, Century Herdmaster', who)])), foe)).toBe(4);
    const theirTurn = combat(foe, who, [card('Craw Wurm', foe)], [], [card('Baldin, Century Herdmaster', who)]);
    expect(lost(resolveCombatDamageStep(theirTurn), who)).toBe(6);
    const mineVsTheirs = combat(foe, who, [card('Craw Wurm', foe)], [], [card('Baldin, Century Herdmaster', who)], { activePlayer: who });
    expect(lost(resolveCombatDamageStep(mineVsTheirs), who)).toBe(4);
  });

  it.each(ENGINE)("%s: Walking Bulwark lets a Wall attack with haste and deal its toughness this turn; Towering Titan grows by its team's toughness and gives all creatures trample", who => {
    const foe = foeOf(who), bulwark = card('Walking Bulwark', who), wall = card('Wall of Omens', who, { summoningSickness: true });
    const s = board(who, { [who + 'Battlefield']: [bulwark, wall], [who + 'ManaPool']: pool({ C: 2 }) });
    const ability = activatableAbilities(bulwark, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'targetGrant');
    const action = { type: 'ACTIVATE_ABILITY', cardId: bulwark.instanceId, abilityId: ability.id, targetCardId: wall.instanceId };
    const done = drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
    const live = done[who + 'Battlefield'].find(c => c.instanceId === wall.instanceId);
    expect(canDeclareAttacker(live, computeStatics(done)).ok).toBe(true);
    expect(lost(resolveCombatDamageStep(combat(who, foe, [live])), foe)).toBe(4);
    const titan = card('Towering Titan', who);
    const t = enterBattlefield(board(who, { [who + 'Battlefield']: [card('Wall of Omens', who), card('Grizzly Bears', who)] }), titan, who);
    const grown = t[who + 'Battlefield'].find(c => c.name === 'Towering Titan');
    expect(grown.counters['+1/+1']).toBe(6);
    const sac = activatableAbilities(grown, computeStatics(t)).find(a => a.effects?.[0]?.kind === 'massGrant');
    const after = drain(fromView(applyAiAction(viewFor({ ...t, [foe + 'Battlefield']: [card('Hill Giant', foe)] }, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: grown.instanceId, abilityId: sac.id }, who, 'ai')).state, who));
    expect(after[who + 'Graveyard'].some(c => c.name === 'Wall of Omens')).toBe(true);
    const map = computeStatics(after);
    expect(hasKeywordWithStatics(after[foe + 'Battlefield'][0], 'trample', map)).toBe(true);
    expect(hasKeywordWithStatics(after[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears'), 'trample', map)).toBe(true);
  });
});
