import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-thousand-264.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield } from '../mutations';
import { resumeRequest } from '../requests';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { effectiveStats } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingCardPick; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const attackWith = (s, who, attacker, foe) => ({ ...s, currentPhase: 'declareBlockers', blocksDeclared: true,
  [who + 'Battlefield']: (s[who + 'Battlefield'] || []).map(c => c.instanceId === attacker.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) });

describe('the top-1,000 holdouts (EDHREC cluster 264)', () => {
  it('reads Buster Sword, Saw in Half, Sword of Hearth and Home and Hydroelectric Specimen', () => {
    expect(compileAbilities(card('Buster Sword', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'draw' }, { kind: 'castFromHandFree', maxManaValue: 'eventAmount' }]);
    expect(compileAbilities(card('Saw in Half', 'ai'))[0].effects).toMatchObject([{ kind: 'destroy' }, { kind: 'halfCopiesIfDied', amount: 2 }]);
    const hearth = compileAbilities(card('Sword of Hearth and Home', 'ai')).find(a => a.kind === 'triggered');
    expect(hearth.effects).toMatchObject([{ kind: 'blinkOwned', targetMin: 0 }, { kind: 'search', destination: 'battlefield', tapped: false }]);
    // "creature you own" (CR 108.3), whoever controls it.
    expect(triggerTargetSpec(hearth)).toMatchObject({ min: 0, max: 1, hint: expect.stringMatching(/you own/) });
    const specimen = compileAbilities(card('Hydroelectric Specimen // Hydroelectric Laboratory', 'ai')).find(a => a.kind === 'triggered');
    expect(specimen.effects[0]).toMatchObject({ kind: 'changeTarget', toSelf: true, optional: true });
    expect(triggerTargetSpec(specimen)).toMatchObject({ zone: 'stack' });
  });
});

describe('Buster Sword (EDHREC cluster 264)', () => {
  it.each(ENGINE)('%s: the equipped creature connects for 5 — a card is drawn and a spell of mana value 5 or less is cast free', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), sword = card('Buster Sword', who, { attachedTo: bears.instanceId, attachedToName: 'Grizzly Bears' });
    const angel = card('Serra Angel', who), shivan = card('Shivan Dragon', who);
    const s = board(who, { activePlayer: who, [who + 'Battlefield']: [bears, sword], [who + 'Hand']: [shivan, angel] });
    expect(effectiveStats(s, live(s, bears.instanceId)).power).toBe(5);
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith(s, who, bears, foe))));
    expect(fought[foe + 'Life']).toBe(35);
    expect(live(fought, angel.instanceId)).toBeTruthy();
    expect(fought[who + 'Hand'].map(c => c.name).sort()).toEqual(['Island', 'Shivan Dragon']);
  });

  it('a human is offered only the spells whose mana value fits the damage', () => {
    const bears = card('Grizzly Bears', 'player'), sword = card('Buster Sword', 'player', { attachedTo: bears.instanceId, attachedToName: 'Grizzly Bears' });
    const angel = card('Serra Angel', 'player'), shivan = card('Shivan Dragon', 'player'), elves = card('Llanowar Elves', 'player');
    const s = human(board('player', { playerBattlefield: [bears, sword], playerHand: [shivan, angel, elves] }), 'player');
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith(s, 'player', bears, 'ai'))));
    expect(fought.aiLife).toBe(35);
    expect(fought.pendingResolutionCast?.cardIds?.sort()).toEqual([angel.instanceId, elves.instanceId].sort());
  });
});

describe('Saw in Half (EDHREC cluster 264)', () => {
  it.each(ENGINE)('%s: the creature dies and its controller gets two copies at half its last-known size, rounded up', who => {
    const foe = foeOf(who), saw = card('Saw in Half', who), giant = card('Hill Giant', foe), angel = card('Serra Angel', who, { counters: { '+1/+1': 1 } });
    const s = board(who, { [who + 'Hand']: [saw], [who + 'Battlefield']: [angel], [foe + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ B: 1, C: 2 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: saw.instanceId, targetCardId: giant.instanceId }));
    expect(done[foe + 'Graveyard'].map(c => c.instanceId)).toContain(giant.instanceId);
    const copies = done[foe + 'Battlefield'].filter(c => c.isToken && c.name === 'Hill Giant');
    expect(copies).toHaveLength(2);
    copies.forEach(c => expect(effectiveStats(done, c)).toMatchObject({ power: 2, toughness: 2 }));
    // Its own 5/5 (a counter on a 4/4) splits into two 3/3 fliers.
    const own = drain(act({ ...s, [who + 'Hand']: [{ ...saw, instanceId: saw.instanceId + 'b' }] }, who, { type: 'CAST_SPELL', cardId: saw.instanceId + 'b', targetCardId: angel.instanceId }));
    const angels = own[who + 'Battlefield'].filter(c => c.isToken && c.name === 'Serra Angel');
    expect(angels).toHaveLength(2);
    angels.forEach(c => expect(effectiveStats(own, c)).toMatchObject({ power: 3, toughness: 3 }));
  });

  it('a creature that does not die makes no copies, and an entry ability fires once per copy', () => {
    const saw = card('Saw in Half', 'ai'), giant = card('Hill Giant', 'ai2', { rulesText: 'Indestructible', keywords: ['Indestructible'] });
    const s = board('ai', { aiHand: [saw], ai2Battlefield: [giant], aiManaPool: pool({ B: 1, C: 2 }) });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: saw.instanceId, targetCardId: giant.instanceId }));
    expect(live(done, giant.instanceId)).toBeTruthy();
    expect(done.ai2Battlefield.filter(c => c.isToken)).toHaveLength(0);
    const drifter = card('Mulldrifter', 'ai3'), saw2 = card('Saw in Half', 'ai3');
    const t = board('ai3', { ai3Hand: [saw2], ai3Battlefield: [drifter], ai3ManaPool: pool({ B: 1, C: 2 }) });
    const handBefore = t.ai3Hand.length - 1;
    const split = drain(act(t, 'ai3', { type: 'CAST_SPELL', cardId: saw2.instanceId, targetCardId: drifter.instanceId }));
    expect(split.ai3Battlefield.filter(c => c.isToken && c.name === 'Mulldrifter')).toHaveLength(2);
    expect(split.ai3Hand.length).toBe(handBefore + 4);
  });
});

describe('Sword of Hearth and Home (EDHREC cluster 264)', () => {
  it.each(ENGINE)('%s: the creature connects — Mulldrifter is blinked and a basic land enters untapped', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), sword = card('Sword of Hearth and Home', who, { attachedTo: bears.instanceId, attachedToName: 'Grizzly Bears' });
    const drifter = card('Mulldrifter', who);
    const s = board(who, { activePlayer: who, [who + 'Battlefield']: [bears, sword, drifter], [who + 'Hand']: [] });
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith(s, who, bears, foe))));
    expect(fought[foe + 'Life']).toBe(36);
    const back = live(fought, drifter.instanceId);
    expect(back).toBeTruthy();
    expect(back.enteredAt).not.toBe(drifter.enteredAt);
    expect(fought[who + 'Hand']).toHaveLength(2);
    const lands = fought[who + 'Battlefield'].filter(c => c.name === 'Island');
    expect(lands).toHaveLength(1);
    expect(!!lands[0].tapped).toBe(false);
    expect(live(fought, sword.instanceId).attachedTo).toBe(bears.instanceId);
  });

  it('with no creature worth blinking the land still comes', () => {
    const bears = card('Grizzly Bears', 'ai'), sword = card('Sword of Hearth and Home', 'ai', { attachedTo: bears.instanceId, attachedToName: 'Grizzly Bears' });
    const s = board('ai', { aiBattlefield: [bears, sword] });
    const fought = drain(resolveCombatDamageStep(finishBlockDeclarations(attackWith(s, 'ai', bears, 'ai2'))));
    expect(fought.aiBattlefield.filter(c => c.name === 'Island')).toHaveLength(1);
    expect(live(fought, bears.instanceId).enteredAt).toBe(bears.enteredAt);
  });
});

describe('Hydroelectric Specimen (EDHREC cluster 264)', () => {
  const specimenName = 'Hydroelectric Specimen // Hydroelectric Laboratory';
  it.each(['ai2', 'ai3'])('%s: its entry pulls a Lightning Bolt off its own creature onto itself', who => {
    const bolt = card('Lightning Bolt', 'ai'), bears = card('Grizzly Bears', who), specimen = card(specimenName, who);
    const s = board('ai', { aiHand: [bolt], aiManaPool: pool({ R: 1 }), [who + 'Battlefield']: [bears] });
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    expect(cast.stack).toHaveLength(1);
    const entered = enterBattlefield(cast, specimen, who, { forceStackTriggers: true });
    expect(entered.stack).toHaveLength(2);
    const done = drain(entered);
    expect(live(done, bears.instanceId)).toBeTruthy();
    expect(live(done, specimen.instanceId)?.damageMarked).toBe(3);
    expect(done.logHistory.some(l => /\[Redirect\].*"Grizzly Bears" to "Hydroelectric Specimen/.test(l))).toBe(true);
  });

  it('an engine seat leaves its own Bolt aimed at an opponent\'s creature', () => {
    const bolt = card('Lightning Bolt', 'ai2'), bears = card('Grizzly Bears', 'ai'), specimen = card(specimenName, 'ai2');
    const s = board('ai2', { ai2Hand: [bolt], ai2ManaPool: pool({ R: 1 }), aiBattlefield: [bears] });
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    const done = drain(enterBattlefield(cast, specimen, 'ai2', { forceStackTriggers: true }));
    expect(live(done, bears.instanceId)).toBeFalsy();
    expect(live(done, specimen.instanceId)?.damageMarked || 0).toBe(0);
  });

  it('a human chooses to take the change or keep the targets', () => {
    const bolt = card('Lightning Bolt', 'ai'), bears = card('Grizzly Bears', 'player'), specimen = card(specimenName, 'player');
    const s = human(board('ai', { aiHand: [bolt], aiManaPool: pool({ R: 1 }), playerBattlefield: [bears] }), 'player');
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId });
    const entered = enterBattlefield(cast, specimen, 'player', { forceStackTriggers: true });
    const trigger = entered.stack.at(-1);
    const boltItem = entered.stack[0];
    const asked = resolveScriptedItem({ ...entered, stack: [boltItem, { ...trigger, targetCardId: boltItem.card.instanceId }] }, { ...trigger, targetCardId: boltItem.card.instanceId }).state;
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'changeTarget', kind: 'options' });
    expect(req.labels).toHaveLength(2);
    const taken = drain(resumeRequest(asked, req, [0]).state);
    expect(live(taken, bears.instanceId)).toBeTruthy();
    expect(live(taken, specimen.instanceId)?.damageMarked).toBe(3);
    const kept = drain(resumeRequest(asked, req, [1]).state);
    expect(live(kept, bears.instanceId)).toBeFalsy();
  });
});
