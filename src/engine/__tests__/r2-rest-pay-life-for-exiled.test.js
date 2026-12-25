// "If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost" prices the cards a spell exiles; it is no way to cast that spell itself (CR 118.9).
import { it, expect } from 'vitest';
import { table, card, cast, act, settle, names, life } from './r2-rest.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor } from '../mirror';
import { compileAbilities } from '../abilities';

const LIB = ['Forest', 'Hill Giant', 'Shock', 'Divination'];
const may = (s, c) => validateAiAction(viewFor(s, 'ai'), { type: /Land/.test(c.typeLine) ? 'PLAY_LAND' : 'CAST_SPELL', cardId: c.instanceId }).ok;

it("Inside Information exiles X cards of the opponent it targets, and their spells cost life", () => {
  const s = cast(table({ ai: { hand: ['Inside Information'] }, ai2: { lib: LIB } }), 'Inside Information', { xValue: 2, targetCardId: 'ai2' });
  expect([names(s, 'ai2', 'Exile'), names(s, 'ai2', 'Library')]).toEqual([['Forest', 'Hill Giant'], ['Shock', 'Divination']]);
  expect(s.ai2Exile.map(c => may(s, c))).toEqual([true, true]);
  const paid = act(s, { type: 'CAST_SPELL', cardId: s.ai2Exile[1].instanceId });
  expect([life(s, 'ai') - life(paid, 'ai'), names(settle(paid), 'ai', 'Battlefield')]).toEqual([4, ['Hill Giant']]);
});

it('Inside Information takes an opponent only', () => {
  const s = table({ ai: { hand: ['Inside Information'] } });
  const legal = targetCardId => validateAiAction(viewFor(s, 'ai'), { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, xValue: 2, targetCardId }).ok;
  expect([legal('ai2'), legal('ai')]).toEqual([true, false]);
});

it("Xander's Pact exiles each opponent's top card and lets its caster cast spells, not play lands", () => {
  const s = cast(table({ ai: { hand: ["Xander's Pact"], lib: ['Swamp'] }, ai2: { lib: ['Forest'] }, ai3: { lib: ['Hill Giant'] } }), "Xander's Pact");
  expect([names(s, 'ai2', 'Exile'), names(s, 'ai3', 'Exile'), names(s, 'ai', 'Exile')]).toEqual([['Forest'], ['Hill Giant'], []]);
  expect([may(s, s.ai2Exile[0]), may(s, s.ai3Exile[0])]).toEqual([false, true]);
});

it('a line that is a way to cast the card itself is still one', () => {
  expect(compileAbilities(card('Force of Will'))[0].kind).toBe('altCast');
});
