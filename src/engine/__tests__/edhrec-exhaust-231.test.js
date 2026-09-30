import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-exhaust-231.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, manaCostOf } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { validateCosts } from '../abilityCosts';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ex_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const exhaustOf = (c, i = 0) => compileAbilities(c).filter(a => a.exhaust)[i];
const spentKey = name => ({ [exhaustOf(card(name, 'ai')).id.split('#').at(-1)]: true });
const plus = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id)?.counters?.['+1/+1'] || 0;
const nextTurn = (s, who) => ({ ...s, turn: (s.turn || 1) + 4, turnNumber: (s.turnNumber || 1) + 4, activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });

describe('exhaust', () => {
  it('flags every exhaust line, and only those', () => {
    const guardian = card('Greenbelt Guardian', 'ai');
    expect(compileAbilities(guardian).filter(a => a.kind === 'activated').map(a => !!a.exhaust)).toEqual([false, true]);
    expect(compileAbilities(card('Loot, the Pathfinder', 'ai')).filter(a => a.exhaust).map(a => a.kind)).toEqual(['mana', 'activated', 'activated']);
  });

  it.each(SEATS)('%s: Greenbelt Guardian\'s exhaust puts three counters once; a later turn cannot activate it again', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const guardian = card('Greenbelt Guardian', who);
    s[who + 'Battlefield'] = [guardian]; s[who + 'ManaPool'] = pool({ G: 2, C: 6 });
    const ability = exhaustOf(guardian);
    const once = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: guardian.instanceId, abilityId: ability.id }));
    expect(plus(once, who, guardian.instanceId)).toBe(3);
    const later = nextTurn({ ...once, [who + 'ManaPool']: pool({ G: 2, C: 6 }) }, who);
    const spent = later[who + 'Battlefield'].find(c => c.instanceId === guardian.instanceId);
    expect(validateCosts(ability, spent, later, who).reason).toMatch(/only once/);
    const again = drain(act(later, who, { type: 'ACTIVATE_ABILITY', cardId: guardian.instanceId, abilityId: ability.id }));
    expect(plus(again, who, guardian.instanceId)).toBe(3);
  });

  it('a new object may exhaust again: the stamp is scrubbed as the card re-enters', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const guardian = card('Greenbelt Guardian', 'ai'), unsummon = card('Unsummon', 'ai');
    s.aiBattlefield = [guardian]; s.aiHand = [unsummon]; s.aiManaPool = pool({ G: 1, C: 3 });
    const ability = exhaustOf(guardian);
    const spent = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: guardian.instanceId, abilityId: ability.id }));
    expect(validateAiAction(spent, { type: 'ACTIVATE_ABILITY', cardId: guardian.instanceId, abilityId: ability.id }).ok).toBe(false);
    const bounced = drain(act({ ...spent, aiManaPool: pool({ U: 1 }) }, 'ai', { type: 'CAST_SPELL', cardId: unsummon.instanceId, targetCardId: guardian.instanceId }));
    const inHand = bounced.aiHand.find(c => c.name === 'Greenbelt Guardian');
    const recast = drain(act({ ...bounced, aiManaPool: pool({ G: 1, C: 1 }) }, 'ai', { type: 'CAST_SPELL', cardId: inHand.instanceId }));
    const back = recast.aiBattlefield.find(c => c.name === 'Greenbelt Guardian');
    expect(back.exhaustedAbilities).toBeUndefined();
    const twice = drain(act({ ...recast, aiManaPool: pool({ G: 1, C: 3 }) }, 'ai', { type: 'ACTIVATE_ABILITY', cardId: back.instanceId, abilityId: exhaustOf(back).id }));
    expect(plus(twice, 'ai', back.instanceId)).toBe(3);
  });

  it('Loot, the Pathfinder: its exhaust mana is never offered to the solver; its draw exhausts once', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' });
    const loot = card('Loot, the Pathfinder', 'ai2');
    s.ai2Battlefield = [loot]; s.ai2ManaPool = pool({ U: 2 }); s.ai2Library = Array.from({ length: 6 }, () => card('Island', 'ai2'));
    expect(getManaProduction(loot, { battlefield: [loot] })).toBeNull();
    const draw = exhaustOf(loot, 1);
    const drew = drain(act(s, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: loot.instanceId, abilityId: draw.id }));
    expect(drew.ai2Hand).toHaveLength(3);
    const untapped = { ...drew, ai2Battlefield: drew.ai2Battlefield.map(c => ({ ...c, tapped: false })) };
    expect(validateAiAction(untapped, { type: 'ACTIVATE_ABILITY', cardId: loot.instanceId, abilityId: draw.id }).ok).toBe(false);
  });

  it('Boom Scholar makes other permanents\' exhaust abilities cost {2} less, not its own', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' });
    const scholar = card('Boom Scholar', 'ai3'), guardian = card('Greenbelt Guardian', 'ai3');
    s.ai3Battlefield = [scholar, guardian];
    expect(manaCostOf(exhaustOf(guardian), s, 'ai3')).toMatchObject({ generic: 1, pips: { G: 1 } });
    expect(manaCostOf(exhaustOf(scholar), s, 'ai3')).toMatchObject({ generic: 4, pips: { R: 1, G: 1 } });
    const plain = compileAbilities(guardian).find(a => a.kind === 'activated' && !a.exhaust);
    expect(manaCostOf(plain, s, 'ai3')).toMatchObject({ generic: 0, pips: { G: 1 } });
  });

  it.each(SEATS)('%s: Elvish Refueler reuses one spent exhaust ability on its controller\'s turn, until one is activated', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const refueler = card('Elvish Refueler', who), guardian = card('Greenbelt Guardian', who, { exhaustedAbilities: spentKey('Greenbelt Guardian') });
    s[who + 'Battlefield'] = [refueler, guardian]; s[who + 'ManaPool'] = pool({ G: 3, C: 6 });
    const ability = exhaustOf(guardian);
    const reused = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: guardian.instanceId, abilityId: ability.id }));
    expect(plus(reused, who, guardian.instanceId)).toBe(3);
    const own = exhaustOf(refueler);
    const refuelSelf = reused[who + 'Battlefield'].find(c => c.instanceId === refueler.instanceId);
    expect(validateCosts(own, refuelSelf, reused, who).ok).toBe(true);
    const guard = reused[who + 'Battlefield'].find(c => c.instanceId === guardian.instanceId);
    expect(validateCosts(ability, guard, reused, who).reason).toMatch(/only once/);
    const offTurn = { ...s, activePlayer: SEATS.find(p => p !== who) };
    expect(validateCosts(ability, guardian, offTurn, who).reason).toMatch(/only once/);
  });

  it('the Practice seat does not reach for a spent exhaust ability', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const guardian = card('Greenbelt Guardian', 'ai', { exhaustedAbilities: spentKey('Greenbelt Guardian') });
    s.aiBattlefield = [guardian, ...Array.from({ length: 5 }, () => card('Forest', 'ai'))];
    const plan = generateDummyActions(s).actions;
    expect(plan.some(a => a.type === 'ACTIVATE_ABILITY' && a.abilityId === exhaustOf(guardian).id)).toBe(false);
  });
});
