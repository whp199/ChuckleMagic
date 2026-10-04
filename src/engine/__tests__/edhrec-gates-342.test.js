import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-gates-342.json';
import { fourSeatState, SEATS, human, spellItem, abilityItem, triggerItem } from './deckd.fixture';
import { compileAbilities, solePayGateShape, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gq_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const foeOf = who => SEATS.find(s => s !== who);
const activated = c => compileAbilities(c).find(a => a.kind === 'activated');
const triggered = (c, re) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const has = (s, c, kw) => hasKeywordWithStatics(c, kw, computeStatics(s));

describe('the reads (EDHREC cluster 342)', () => {
  it('reads each gate', () => {
    expect(activated(card('Temur Sabertooth', 'ai')).effects).toMatchObject([{ kind: 'sacrificeGate', verb: 'return', filter: 'creature', another: true,
      then: [{ kind: 'grantKeywordsSelf', keywords: ['indestructible'] }] }]);
    const vandal = triggered(card('Masked Vandal', 'ai'), /enters/);
    expect(vandal.effects).toMatchObject([{ kind: 'sacrificeGate', verb: 'exileGraveyard', filter: 'creature', targeted: true, then: [{ kind: 'exileTarget' }] }]);
    expect(triggerTargetSpec(vandal)).toBeTruthy();
    expect(solePayGateShape(triggered(card('Conspiracy Theorist', 'ai'), /attacks/)).gate).toMatchObject({ manaCost: '{1}', discard: 1 });
  });
});

describe('gates that pick (EDHREC cluster 342)', () => {
  it.each(ENGINE)("%s: Temur Sabertooth returns Elvish Visionary to become indestructible, and keeps a vanilla Bear", who => {
    const cat = card('Temur Sabertooth', who), elf = card('Elvish Visionary', who);
    const s = drain(act(board(who, { [who + 'Battlefield']: [cat, elf, card('Forest', who), card('Forest', who)] }), who, { type: 'ACTIVATE_ABILITY', cardId: cat.instanceId, abilityId: activated(cat).id }));
    expect(s[who + 'Hand'].some(c => c.instanceId === elf.instanceId)).toBe(true);
    expect(has(s, on(s, who, cat), 'indestructible')).toBe(true);
    const cat2 = card('Temur Sabertooth', who), bears = card('Grizzly Bears', who);
    const t = drain(act(board(who, { [who + 'Battlefield']: [cat2, bears, card('Forest', who), card('Forest', who)] }), who, { type: 'ACTIVATE_ABILITY', cardId: cat2.instanceId, abilityId: activated(cat2).id }));
    expect(on(t, who, bears)).toBeDefined();
    expect(has(t, on(t, who, cat2), 'indestructible')).toBe(false);
  });

  it.each(ENGINE)("%s: Masked Vandal exiles a creature card from its graveyard to exile an opponent's Sol Ring", who => {
    const foe = foeOf(who), ring = card('Sol Ring', foe), bears = card('Grizzly Bears', who);
    const s = drain(pushSpellToStack(board(who, { [who + 'Graveyard']: [bears], [foe + 'Battlefield']: [ring] }), spellItem(card('Masked Vandal', who), who)).state);
    expect(on(s, foe, ring)).toBeUndefined();
    expect(s[foe + 'Exile'].some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(s[who + 'Exile'].some(c => c.instanceId === bears.instanceId)).toBe(true);
    const ring2 = card('Sol Ring', foe);
    const t = drain(pushSpellToStack(board(who, { [foe + 'Battlefield']: [ring2] }), spellItem(card('Masked Vandal', who), who)).state);
    expect(on(t, foe, ring2)).toBeDefined();
  });

  it.each(ENGINE)('%s: Conspiracy Theorist pays {1} and discards to draw as it attacks', who => {
    const foe = foeOf(who), theorist = card('Conspiracy Theorist', who, { attacking: true, attackingPlayer: foe, tapped: true }), mountain = card('Mountain', who), island = card('Island', who);
    const s = drain(emitEvent(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [theorist, mountain], [who + 'Hand']: [island] }),
      { type: 'attack', controller: who, subject: theorist, payload: { defender: foe, firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    expect(s[who + 'Graveyard'].some(c => c.instanceId === island.instanceId)).toBe(true);
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(on(s, who, mountain).tapped).toBe(true);
  });

  it.each(ENGINE)('%s: Animation Module makes a Servo when +1/+1 counters land on its Mind Stone', who => {
    const stone = card('Mind Stone', who, { counters: { '+1/+1': 1 } });
    const s = drain(emitEvent(board(who, { [who + 'Battlefield']: [card('Animation Module', who), stone, card('Forest', who)] }),
      { type: 'countersPlaced', controller: who, subject: stone, payload: { counterType: '+1/+1', amount: 1, by: who } }, { forceStackTriggers: true }).state);
    expect(s[who + 'Battlefield'].filter(c => c.isToken && /Servo/.test(c.name))).toHaveLength(1);
  });
});

describe('the human decides (EDHREC cluster 342)', () => {
  it("chooses Temur Sabertooth's creature to return, or none", () => {
    const cat = card('Temur Sabertooth', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerBattlefield: [cat, bears] }), 'player');
    const item = abilityItem(cat, activated(cat), 'player');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'sacrificeGate', min: 0, max: 1 });
    expect(asked.pendingResolutionChoice.prompt).toMatch(/return another creature you control to its owner's hand/);
    const done = answerResolutionChoice(asked, [bears.instanceId]);
    expect(done.playerHand.some(c => c.instanceId === bears.instanceId)).toBe(true);
    expect(has(done, on(done, 'player', cat), 'indestructible')).toBe(true);
    const kept = answerResolutionChoice(asked, []);
    expect(on(kept, 'player', bears)).toBeDefined();
  });

  it("chooses Masked Vandal's graveyard card, and its announced target is exiled", () => {
    const vandal = card('Masked Vandal', 'player'), bears = card('Grizzly Bears', 'player'), ring = card('Sol Ring', 'ai');
    const s = human(board('player', { playerBattlefield: [vandal], playerGraveyard: [bears], aiBattlefield: [ring] }), 'player');
    const item = triggerItem(vandal, triggered(vandal, /enters/), 'player', 'etb', { targetCardId: ring.instanceId });
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice.cards.map(c => c.instanceId)).toEqual([bears.instanceId]);
    const done = answerResolutionChoice(asked, [bears.instanceId]);
    expect(on(done, 'ai', ring)).toBeUndefined();
    expect(done.playerExile.some(c => c.instanceId === bears.instanceId)).toBe(true);
  });
});
