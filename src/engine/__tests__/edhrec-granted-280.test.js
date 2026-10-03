import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-granted-280.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { stripUntilEndOfTurn } from '../temporary';
import { findPermanent, isEliminated } from '../seats';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 30 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id);
// An unblocked attack by `attackerId` on `foe`, its combat damage step resolved.
const swing = (s, who, foe, attackerId) => drain(resolveCombatDamageStep(finishBlockDeclarations({ ...s, activePlayer: who, currentPhase: 'declareBlockers', blocksDeclared: true,
  [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === attackerId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) })));

describe('the reads (EDHREC cluster 280)', () => {
  it('reads the quoted grants until end of turn, and the Role on the death return', () => {
    const heirloom = compileAbilities(card('Herd Heirloom', 'ai')).find(a => a.kind === 'activated');
    expect(heirloom.effects[0]).toMatchObject({ kind: 'grantTextUntilEOT', subject: 'target', target: 'creature you control with power 4 or greater', keywords: ['trample'],
      text: 'Whenever this creature deals combat damage to a player, draw a card.' });
    expect(compileAbilities(card('Vorpal Sword', 'ai')).find(a => a.kind === 'activated' && a.effects[0].kind === 'grantTextUntilEOT').effects[0]).toMatchObject({ subject: 'self' });
    expect(compiledSpellEffects(card("Hunter's Insight", 'ai'))[0].effects[0]).toMatchObject({ kind: 'grantTextUntilEOT', subject: 'target',
      text: 'Whenever this creature deals combat damage to a player or planeswalker, draw that many cards.' });
    expect(compiledSpellEffects(card('Not Dead After All', 'ai'))[0].effects[0]).toMatchObject({ kind: 'targetDeathReturn', role: 'wicked' });
  });
});

describe('Herd Heirloom (EDHREC cluster 280)', () => {
  it.each(ENGINE)('%s: a 4-power creature gains trample and a draw on combat damage until end of turn; the text goes at cleanup', who => {
    const foe = foeOf(who), heirloom = card('Herd Heirloom', who), angel = card('Serra Angel', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [heirloom, angel, bears] });
    const ability = compileAbilities(heirloom).find(a => a.kind === 'activated');
    // A 2-power creature is not a legal target.
    const refused = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: heirloom.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    expect(on(refused, bears.instanceId).card.rulesText).toBe(bears.rulesText);
    const granted = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: heirloom.instanceId, abilityId: ability.id, targetCardId: angel.instanceId }));
    const live = on(granted, angel.instanceId).card;
    expect(live.tempGrants).toContain('trample');
    expect(live.rulesText.split('\n').at(-1)).toBe('Whenever this creature deals combat damage to a player, draw a card.');
    const hand = granted[who + 'Hand'].length;
    const hit = swing(granted, who, foe, angel.instanceId);
    expect(hit[foe + 'Life']).toBe(36);
    expect(hit[who + 'Hand']).toHaveLength(hand + 1);
    const cleaned = stripUntilEndOfTurn(on(hit, angel.instanceId).card);
    expect(cleaned.rulesText).toBe(angel.rulesText);
    expect(cleaned.tempGrants || []).not.toContain('trample');
  });
});

describe('Vorpal Sword and Hunter\'s Insight (EDHREC cluster 280)', () => {
  it.each(ENGINE)("%s: the Sword's activated grant makes combat damage lose the game; Hunter's Insight draws that many", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), sword = card('Vorpal Sword', who, { attachedTo: bears.instanceId });
    const s = board(who, { [who + 'Battlefield']: [bears, sword], [who + 'ManaPool']: pool({ B: 3, C: 5 }) });
    const ability = compileAbilities(sword).find(a => a.kind === 'activated' && a.effects[0].kind === 'grantTextUntilEOT');
    const armed = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: sword.instanceId, abilityId: ability.id }));
    expect(on(armed, sword.instanceId).card.rulesText.split('\n').at(-1)).toBe('Whenever equipped creature deals combat damage to a player, that player loses the game.');
    const hit = swing(armed, who, foe, bears.instanceId);
    expect(isEliminated(hit, foe)).toBe(true);
    const insight = card("Hunter's Insight", who), wurm = card('Craw Wurm', who);
    const t = board(who, { [who + 'Hand']: [insight], [who + 'ManaPool']: pool({ G: 1, C: 2 }), [who + 'Battlefield']: [wurm] });
    const cast = drain(act(t, who, { type: 'CAST_SPELL', cardId: insight.instanceId, targetCardId: wurm.instanceId }));
    const hand = cast[who + 'Hand'].length;
    const drew = swing(cast, who, foe, wurm.instanceId);
    expect(drew[foe + 'Life']).toBe(34);
    expect(drew[who + 'Hand']).toHaveLength(hand + 6);
  });
});

describe('Not Dead After All (EDHREC cluster 280)', () => {
  it.each(ENGINE)('%s: the creature dies and returns tapped with a Wicked Role attached', who => {
    const foe = foeOf(who), nd = card('Not Dead After All', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [nd], [who + 'ManaPool']: pool({ B: 1 }), [who + 'Battlefield']: [bears] });
    const granted = drain(act(s, who, { type: 'CAST_SPELL', cardId: nd.instanceId, targetCardId: bears.instanceId }));
    const killed = drain(applyMutations({ ...granted, activePlayer: foe, priorityPlayer: foe }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], foe, { forceStackTriggers: true }));
    const back = on(killed, bears.instanceId);
    expect(back?.seat).toBe(who);
    expect(back.card.tapped).toBe(true);
    const role = killed[who + 'Battlefield'].find(c => c.isToken && /Wicked Role/.test(c.name));
    expect(role?.attachedTo).toBe(bears.instanceId);
  });
});
