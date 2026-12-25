// Two spells nobody could cast: the check found no target for them although
// there was one. "Target spell or creature" was looked for on the stack only,
// and "instant or sorcery spell with mana value 4 or less" was not read.
// CR 601.2c — any object the printed words describe may be the target.

import { describe, it, expect } from 'vitest';
import { twoSeatState, perm, basic } from './deckd.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';

const ctx = { forceStackTriggers: true };
const giant = () => perm('player', 'giant', 'Hill Giant', 'Creature — Giant', { power: '3', toughness: '3', manaCost: '{3}{R}', cmc: 4 });
const unsubstantiate = () => perm('ai', 'unsub', 'Unsubstantiate', 'Instant', { manaCost: '{1}{U}', cmc: 2, colors: ['U'], rulesText: "Return target spell or creature to its owner's hand." });
const expansion = () => perm('ai', 'exp', 'Expansion', 'Instant', { manaCost: '{U/R}{U/R}', cmc: 2, colors: ['U', 'R'], rulesText: 'Copy target instant or sorcery spell with mana value 4 or less. You may choose new targets for the copy.' });
const spell = (name, typeLine, cmc, rulesText) => ({ instanceId: 'stk', controller: 'player', targetCardId: null, countered: false, castFrom: 'hand', card: perm('player', 'theirs', name, typeLine, { cmc, manaCost: `{${cmc}}`, rulesText }) });
const divination = () => spell('Divination', 'Sorcery', 3, 'Draw two cards.');
const table = (hand, more = {}) => twoSeatState({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [hand], playerBattlefield: [giant(), basic('player', 'land', 'Forest', 'G')],
  aiBattlefield: ['Island', 'Island', 'Mountain'].map((n, i) => basic('ai', `l${i}`, n, n === 'Island' ? 'U' : 'R')), ...more });
const cast = (state, target) => validateAiAction(state, { type: 'CAST_SPELL', cardId: state.aiHand[0].instanceId, targetCardId: target });
const done = (state, target) => { const cast1 = applyAiAction(state, cast(state, target).action, ctx).state; return resolveScriptedItem(cast1, cast1.stack.at(-1), ctx).state; };

describe('Unsubstantiate', () => {
  it('returns a creature', () => {
    const s = table(unsubstantiate()), after = done(s, s.playerBattlefield[0].instanceId);
    expect(after.playerHand.map(c => c.name)).toEqual(['Hill Giant']);
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Forest']);
  });
  it('returns a spell, which then does nothing', () => {
    const after = done(table(unsubstantiate(), { stack: [divination()] }), 'stk');
    expect(after.stack).toEqual([]);
    expect(after.playerHand.map(c => c.name)).toEqual(['Divination']);
    expect(after.playerGraveyard).toEqual([]);
  });
  it('and nothing else: no land, and no cast while there is neither', () => {
    const s = table(unsubstantiate());
    expect(cast(s, s.playerBattlefield[1].instanceId).ok).toBe(false);
    expect(cast({ ...s, playerBattlefield: [s.playerBattlefield[1]] }, null)).toMatchObject({ ok: false, reason: expect.stringMatching(/no legal target for/) });
  });
  it('answers a spell of an opponent, and says where that spell goes', () => {
    const s = table(unsubstantiate(), { stack: [divination()] }), answer = generateDummyResponse(s);
    expect(answer.actions).toMatchObject([{ type: 'CAST_SPELL', targetCardIds: ['stk'] }]);
    expect(answer.thoughtProcess).toMatch(/into its owner's hand/);
    expect(validateAiAction(s, answer.actions[0]).ok).toBe(true);
  });
  it('is no longer planned in vain by a computer seat', () => {
    const own = table(unsubstantiate(), { activePlayer: 'ai' });
    for (const action of generateDummyActions(own).actions.filter(a => a.type === 'CAST_SPELL')) expect(validateAiAction(own, action).ok).toBe(true);
    const answer = generateDummyResponse(table(unsubstantiate(), { stack: [divination()] }));
    for (const action of (answer?.actions || []).filter(a => a.type === 'CAST_SPELL')) expect(validateAiAction(table(unsubstantiate(), { stack: [divination()] }), action).ok).toBe(true);
  });
});

describe('Expansion', () => {
  const answering = item => cast(table(expansion(), { stack: [item] }), 'stk').ok;
  it('copies an instant or sorcery with mana value 4 or less', () => {
    expect(answering(divination())).toBe(true);
    const after = done(table(expansion(), { stack: [divination()] }), 'stk');
    expect(after.stack).toHaveLength(2);
    expect(after.stack.at(-1)).toMatchObject({ controller: 'ai', card: { name: 'Divination' } });
  });
  it('and no larger one, and no creature spell', () => {
    expect(answering(spell('Opportunity', 'Instant', 6, 'Target player draws four cards.'))).toBe(false);
    expect(answering(spell('Grizzly Bears', 'Creature — Bear', 2, ''))).toBe(false);
  });
  it('the same words hold a counterspell to both halves', () => {
    const counter = compileAbilities({ name: 'X', typeLine: 'Instant', rulesText: 'Counter target creature spell with mana value 4 or greater.' })[0].effects[0];
    expect(counter).toMatchObject({ kind: 'counterSpell', filter: { include: ['creature'], mvMin: 4 } });
  });
});
