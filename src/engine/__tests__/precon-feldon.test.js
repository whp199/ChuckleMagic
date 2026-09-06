import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { hasKeyword, canDeclareAttacker } from '../../services/rules';
import { tokenCopySpec } from '../tokens';
import { stripUntilEndOfTurn } from '../temporary';
import { eliminateSeat } from '../elimination';
import { effectiveTypeLine } from '../replacements';
import { computeStatics } from '../statics';

const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
const setup = (side = 'ai2') => {
  const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
  s[side + 'Battlefield'] = [card('Feldon of the Third Path', side)];
  s[side + 'Graveyard'] = [card('Bogardan Hellkite', side)]; s[side + 'ManaPool'] = { R: 3 };
  return s;
};
const activate = (s, side = 'ai2', targetCardId = side + '_Bogardan Hellkite') => {
  const source = s[side + 'Battlefield'].find(c => c.name === 'Feldon of the Third Path');
  const ability = compileAbilities(source).find(a => a.kind === 'activated');
  const a = swapAction({ type:'ACTIVATE_ABILITY', cardId:source.instanceId, abilityId:ability.id, targetCardId }, side, 'ai');
  return fromView(applyAiAction(viewFor(s, side), a).state, side);
};
const endStep = (s, side = s.activePlayer) => beginPhaseTriggers({ ...s, activePlayer: side, currentPhase: 'end' });

describe('Feldon of the Third Path', () => {
  it.each(seats)('%s pays and taps before creating an artifact copy with noncopiable haste', side => {
    let s = setup(side);
    // Anger has no entering choice or damage target, so its copy can be checked directly.
    s[side + 'Graveyard'] = [card('Anger', side, { counters: 4, tempPower: 8, tapped: true })];
    s = activate(s, side, side + '_Anger');
    expect(s[side + 'Battlefield'][0].tapped).toBe(true); expect(s[side + 'ManaPool'].R).toBe(0);
    expect(s[side + 'Battlefield']).toHaveLength(1); expect(s.stack[0].targetCardId).toBe(side + '_Anger');
    s = resolve(s); const token = s[side + 'Battlefield'].find(c => c.isToken);
    expect(token).toMatchObject({ name:'Anger', power:'2', toughness:'2', cmc:4, owner:side });
    expect(token.counters).toBe(0); expect(token.tempPower).toBeUndefined();
    expect(effectiveTypeLine(token, computeStatics(s))).toMatch(/Artifact Creature/);
    expect(hasKeyword(token, 'haste')).toBe(true); expect(canDeclareAttacker(token).ok).toBe(true);
    expect(hasKeyword(stripUntilEndOfTurn(token), 'haste')).toBe(true);
    expect(tokenCopySpec(token).permanentKeywords).toBeUndefined();
    expect(s[side + 'Graveyard']).toHaveLength(1);
    expect(s.delayedDepartures).toHaveLength(1); expect(s.delayedDepartures[0].controller).toBe(side);
    s = endStep(s);
    expect(s.stack.at(-1).card.delayedDeparture.cardId).toBe(token.instanceId);
    expect(s[side + 'Battlefield'].some(c => c.instanceId === token.instanceId)).toBe(true);
    s = resolve(s); expect(s[side + 'Battlefield'].some(c => c.isToken)).toBe(false);
    expect(s[side + 'Graveyard']).toHaveLength(1); // The token ceases; the copied card stays.
  });
  it.each(['opponent', 'noncreature', 'battlefield', 'missing'])('refuses a %s target before paying costs', kind => {
    const s = setup(); let id;
    if (kind === 'opponent') { s.ai3Graveyard = [card('Anger', 'ai3')]; id = 'ai3_Anger'; }
    if (kind === 'noncreature') { s.ai2Graveyard.push(card('Explore')); id = 'ai2_Explore'; }
    if (kind === 'battlefield') id = s.ai2Battlefield[0].instanceId;
    if (kind === 'missing') id = 'absent';
    const next = activate(s, 'ai2', id);
    expect(next.ai2ManaPool.R).toBe(3); expect(next.ai2Battlefield[0].tapped).not.toBe(true);
    expect(next.stack).toHaveLength(0);
  });
  it('rechecks its graveyard target and keeps the already-paid costs', () => {
    let s = activate(setup()); s = applyMutations(s, [{ type:'MOVE_CARD', cardId:'ai2_Bogardan Hellkite', to:'hand' }], 'ai2');
    s = resolve(s); expect(s.ai2Battlefield).toHaveLength(1); expect(s.ai2ManaPool.R).toBe(0);
    expect(s.delayedDepartures).toBeUndefined();
  });
  it('works after Feldon leaves and fires the copied creature’s entry ability', () => {
    let s = setup(); s.ai2Graveyard = [card('Phyrexian Rager')]; s.ai2Library = [card('Forest')];
    s = activate(s, 'ai2', 'ai2_Phyrexian Rager');
    s = applyMutations(s, [{ type:'MOVE_CARD', cardId:'ai2_Feldon of the Third Path', to:'graveyard' }], 'ai2');
    s = resolve(s);
    expect(s.ai2Battlefield[0]).toMatchObject({ name:'Phyrexian Rager', isToken:true });
    // This existing simple ETB family resolves through the event bus.
    expect(s.ai2Life).toBe(39); expect(s.ai2Hand[0].name).toBe('Forest');
  });
  it('a countered activation creates no token or delayed trigger', () => {
    const s = activate(setup()); s.stack[0].countered = true;
    const next = resolve(s); expect(next.ai2Battlefield).toHaveLength(1); expect(next.delayedDepartures).toBeUndefined();
  });
  it('countering the delayed sacrifice keeps the token, its haste, and no future sacrifice', () => {
    let s = setup(); s.ai2Graveyard = [card('Phyrexian Rager')]; s.ai2Library = [card('Forest')];
    s = endStep(resolve(activate(s, 'ai2', 'ai2_Phyrexian Rager')));
    s.stack.at(-1).countered = true; s = resolve(s);
    const token = s.ai2Battlefield.find(c => c.isToken); expect(token).toBeTruthy();
    expect(hasKeyword(stripUntilEndOfTurn(token), 'haste')).toBe(true);
    expect(hasKeyword(tokenCopySpec(token), 'haste')).toBe(false);
    s = endStep({ ...s, turnNumber: s.turnNumber + 1 }); expect(s.stack).toHaveLength(0);
  });
  it('waits for a later end step when activated during the current end step', () => {
    let s = setup(); s.currentPhase = 'end'; s.ai2Graveyard = [card('Anger')];
    s = resolve(activate(s, 'ai2', 'ai2_Anger'));
    s = endStep(s); expect(s.stack).toHaveLength(0); expect(s.delayedDepartures).toHaveLength(1);
    s = endStep({ ...s, phaseTriggersFiredFor: null }, 'ai3');
    expect(s.stack).toHaveLength(1); expect(s.stack[0].controller).toBe('ai2');
  });
  it('cannot sacrifice the token after another player gains control', () => {
    let s = setup(); s.ai2Graveyard = [card('Anger')]; s = resolve(activate(s, 'ai2', 'ai2_Anger'));
    const token = s.ai2Battlefield.find(c => c.isToken);
    s = applyMutations(s, [{ type:'GAIN_CONTROL', cardId:token.instanceId, controller:'ai3' }], 'ai3');
    s = endStep(s); expect(s.stack.at(-1).controller).toBe('ai2'); s = resolve(s);
    expect(s.ai3Battlefield.some(c => c.instanceId === token.instanceId)).toBe(true);
  });
  it('still triggers after the token leaves, then resolves without a zone target', () => {
    let s = setup(); s.ai2Graveyard = [card('Anger')]; s = resolve(activate(s, 'ai2', 'ai2_Anger'));
    const token = s.ai2Battlefield.find(c => c.isToken);
    s = applyMutations(s, [{ type:'MOVE_CARD', cardId:token.instanceId, to:'exile' }], 'ai2');
    s = endStep(s); expect(s.stack).toHaveLength(1); expect(resolve(s).stack).toHaveLength(0);
  });
  it('cannot sacrifice a phased-out token and does not repeat the delayed trigger', () => {
    let s = setup(); s.ai2Graveyard = [card('Anger')]; s = resolve(activate(s, 'ai2', 'ai2_Anger'));
    s.ai2Battlefield = s.ai2Battlefield.map(c => c.isToken ? { ...c, phasedOut:true } : c);
    s = resolve(endStep(s));
    expect(s.ai2Battlefield.some(c => c.isToken && c.phasedOut)).toBe(true);
    expect(s.delayedDepartures).toHaveLength(0);
  });
  it('removes pending delayed abilities when their controller leaves', () => {
    let s = setup(); s.ai2Graveyard = [card('Anger')]; s = resolve(activate(s, 'ai2', 'ai2_Anger'));
    s = eliminateSeat(s, 'ai2', 'concede'); expect(s.delayedDepartures).toHaveLength(0);
  });
});
