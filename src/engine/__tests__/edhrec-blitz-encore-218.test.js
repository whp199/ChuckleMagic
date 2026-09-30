import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blitz-encore-218.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, blitzCostOf, graveyardActivatableAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { declareAttackers } from '../attackers';
import { emitEvent } from '../events';
import { computeStatics } from '../statics';
import { canDeclareAttacker } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_be_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length; i++) n = resolveTop(n); return n; };
const endStep = s => drain(emitEvent({ ...s, currentPhase: 'end' }, { type: 'endStep', controller: s.activePlayer }).state);
const lib = (who, n) => Array.from({ length: n }, () => card('Island', who));
const encore = c => compileAbilities(c).find(a => a.keyword === 'encore');

describe('blitz', () => {
  it('reads a mana blitz cost as an alternative cast; a non-mana blitz is not offered', () => {
    expect(blitzCostOf(card('Riveteers Requisitioner', 'ai'))).toMatchObject({ generic: 2, pips: expect.objectContaining({ R: 1 }) });
    expect(blitzCostOf(card('Tenacious Underdog', 'ai'))).toBeNull();
  });

  it.each(SEATS)('%s blitzes Riveteers Requisitioner: haste, then sacrificed at the end step, drawing a card and making a Treasure', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const rr = card('Riveteers Requisitioner', who);
    s[who + 'Hand'] = [rr]; s[who + 'Library'] = lib(who, 3);
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 2 };
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: rr.instanceId, blitzed: true });
    expect(cast[who + 'ManaPool'].C).toBe(0);
    let n = drain(cast);
    const entered = n[who + 'Battlefield'].find(c => c.name === 'Riveteers Requisitioner');
    expect(entered).toMatchObject({ blitzHaste: true, blitzDraw: true, summoningSickness: true });
    expect(canDeclareAttacker(entered, computeStatics(n)).ok).toBe(true);
    expect(n.delayedDepartures).toEqual([expect.objectContaining({ action: 'sacrifice', blitzId: entered.blitzId })]);
    n = endStep(n);
    expect(n[who + 'Graveyard'].map(c => c.name)).toEqual(['Riveteers Requisitioner']);
    expect(n[who + 'Hand'].map(c => c.name)).toEqual(['Island']);
    expect(n[who + 'Battlefield'].map(c => c.name)).toEqual(['Treasure Token']);
    expect(n[who + 'Graveyard'][0].blitzDraw).toBeUndefined();
  });

  it('cast normally it stays; a blinked blitzed creature is a new object that is neither sacrificed nor draws', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const rr = card('Riveteers Requisitioner', 'ai2');
    s.ai2Hand = [rr]; s.ai2Library = lib('ai2', 3); s.ai2ManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 2 };
    const plain = endStep(drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: rr.instanceId })));
    expect(plain.ai2Battlefield.map(c => c.name)).toEqual(['Riveteers Requisitioner']);
    const blitzed = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: rr.instanceId, blitzed: true }));
    const blinked = applyMutations(blitzed, [{ type: 'MOVE_CARD', cardId: rr.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: rr.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(blinked.ai2Battlefield[0].blitzHaste).toBeUndefined();
    const after = endStep(blinked);
    expect(after.ai2Battlefield.map(c => c.name)).toEqual(['Riveteers Requisitioner']);
    expect(after.ai2Hand).toHaveLength(0);
  });

  it('the validator refuses blitz on a card without it and with dash; the practice AI blitzes when it cannot pay in full', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const bears = card('Grizzly Bears', 'ai');
    const jaxis = card('Jaxis, the Troublemaker', 'ai');
    s.aiHand = [bears, jaxis]; s.aiManaPool = { W: 0, U: 0, B: 0, R: 1, G: 1, C: 1 };
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: bears.instanceId, blitzed: true }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: jaxis.instanceId, blitzed: true, dashed: true }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: jaxis.instanceId, blitzed: true }).ok).toBe(true);
    const t = { ...s, aiHand: [jaxis], aiManaPool: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 1 } };
    const plan = generateDummyActions(t).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === jaxis.instanceId);
    expect(plan).toMatchObject({ blitzed: true });
  });
});

describe('encore', () => {
  it('is a sorcery-speed graveyard ability that exiles the card as its cost', () => {
    const a = encore(card('Impulsive Pilferer', 'ai'));
    expect(a).toMatchObject({ kind: 'activated', activationZone: 'graveyard', timing: 'sorcery' });
    expect(a.costs.map(c => c.kind)).toEqual(['mana', 'exileSelf']);
  });

  it.each(SEATS)('%s encores Impulsive Pilferer: a hasty copy attacks each opponent, and all are sacrificed at the end step', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const pilferer = card('Impulsive Pilferer', who);
    s[who + 'Graveyard'] = [pilferer];
    s[who + 'ManaPool'] = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 3 };
    let n = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: pilferer.instanceId, abilityId: encore(pilferer).id }));
    expect(n[who + 'Exile'].map(c => c.name)).toEqual(['Impulsive Pilferer']);
    const tokens = n[who + 'Battlefield'].filter(c => c.isToken);
    const opponents = SEATS.filter(p => p !== who);
    expect(tokens.map(t => t.mustAttackSeat).sort()).toEqual([...opponents].sort());
    expect(tokens.every(t => t.permanentKeywords?.includes('haste'))).toBe(true);
    const declared = declareAttackers({ ...n, currentPhase: 'declareAttackers' }, who, []);
    const attacking = declared.state[who + 'Battlefield'].filter(c => c.attacking);
    expect(attacking).toHaveLength(3);
    expect(attacking.every(c => c.attackingPlayer === c.mustAttackSeat)).toBe(true);
    n = endStep({ ...declared.state, stack: [] });
    expect(n[who + 'Battlefield'].filter(c => c.name === 'Impulsive Pilferer')).toHaveLength(0);
    expect(n[who + 'Battlefield'].filter(c => c.name === 'Treasure Token')).toHaveLength(3);
  });

  it('a declared encore token aimed elsewhere attacks its own opponent; a defeated opponent frees it', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const pilferer = card('Impulsive Pilferer', 'ai3');
    s.ai3Graveyard = [pilferer]; s.ai3ManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 3 };
    const n = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: pilferer.instanceId, abilityId: encore(pilferer).id }));
    const toAi = n.ai3Battlefield.find(c => c.mustAttackSeat === 'ai');
    const declared = declareAttackers({ ...n, currentPhase: 'declareAttackers' }, 'ai3', [{ cardId: toAi.instanceId, defender: 'player' }]);
    expect(declared.state.ai3Battlefield.find(c => c.instanceId === toAi.instanceId).attackingPlayer).toBe('ai');
  });

  it('only at sorcery speed; the practice AI encores before combat and not after; capture keeps the binding', async () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const pilferer = card('Impulsive Pilferer', 'ai');
    s.aiGraveyard = [pilferer]; s.aiManaPool = { W: 0, U: 0, B: 0, R: 1, G: 0, C: 3 };
    expect(graveyardActivatableAbilities(pilferer).some(a => a.keyword === 'encore')).toBe(true);
    const plan = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === pilferer.instanceId);
    expect(plan).toBeTruthy();
    const late = generateDummyActions({ ...s, currentPhase: 'main2' }).actions.find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === pilferer.instanceId);
    expect(late).toBeUndefined();
    const theirs = act({ ...s, activePlayer: 'ai2' }, 'ai', { type: 'ACTIVATE_ABILITY', cardId: pilferer.instanceId, abilityId: encore(pilferer).id });
    expect(theirs.aiGraveyard).toHaveLength(1);
    const n = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: pilferer.instanceId, abilityId: encore(pilferer).id }));
    const named = await loadScenario(JSON.parse(JSON.stringify(toScenario(n))));
    expect(named.state.aiBattlefield.filter(c => c.mustAttackSeat).map(c => c.mustAttackSeat).sort()).toEqual(['ai2', 'ai3', 'player']);
  });
});
