// A line counts as carried out only when all of it is read. Of a choice of modes
// (CR 700.2) every mode has to be, or the whole ability is left to nobody.
import { describe, it, expect } from 'vitest';
import { servedLines, card, table, named } from './r5-blind.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { isUnreadItem, __forTests as practice } from '../unreadEffects';
import { resolveScriptedItem } from '../resolution';

const trigger = (name, over = {}) => compileAbilities(card(name, 'ai', over)).find(a => a.kind === 'triggered');

describe('a triggered choice of modes', () => {
  it('is not carried out when one of the modes is unread (Vision: "Vision phases out")', () => {
    expect(decisionServedTrigger(trigger('Vision, Synthezoid Avenger'))).toBe(false);
    expect(servedLines('Vision, Synthezoid Avenger')).toEqual([true, false]);
  });
  it('is when each of them is read, or the ability has its own way through them', () => {
    expect(servedLines('Tectonic Giant')).toEqual([true]);
    expect(servedLines('Retreat to Coralhelm')).toEqual([true]);
  });
});

describe('a trigger that copies the spell and does more', () => {
  const stacked = name => { const ability = trigger(name), originalCard = card(name, 'ai');
    return { instanceId: 'trig', controller: 'ai', isTrigger: true, countered: false, targetCardId: null, triggerContext: { eventType: 'cast', payload: { stackInstanceId: 'spell' } },
      card: { name: `${name} Trigger`, typeLine: 'Triggered Ability', isTrigger: true, rulesText: ability.raw, originalCard, ability } }; };
  // CR 608.2c — every instruction is followed in order; here nobody makes the copy.
  it('is not carried out, and the table is told (Fin Fang Foom)', () => {
    expect(servedLines('Fin Fang Foom')).toEqual([true, false]);
    expect(isUnreadItem({ stack: [] }, stacked('Fin Fang Foom'))).toBe(true);
  });
  it('is when the copy is all it does, new targets and the permanent rider with it', () => {
    ['Reflections of Littjara', 'Nalfeshnee'].forEach(name => expect(servedLines(name)).toEqual([true, true]));
    expect(servedLines('Swarm Intelligence')).toEqual([true]);
    expect(isUnreadItem({ stack: [] }, stacked('Swarm Intelligence'))).toBe(false);
  });
});

describe('a trigger with an unread part on the stack', () => {
  const resolve = (name, event, subject, over = {}, caster = 'ai') => { practice.practiceAnswers.clear(); const s = table({ ai: { bf: [name] }, ai2: { bf: ['Hill Giant'] } }, over);
    const item = { instanceId: 'trig', controller: 'ai', isTrigger: true, countered: false, targetCardId: null,
      triggerContext: { eventType: event, subject: subject || named(s, 'ai', name)[0], subjectController: caster, payload: {} },
      card: { name: `${name} Trigger`, typeLine: 'Triggered Ability', isTrigger: true, rulesText: trigger(name).raw, originalCard: named(s, 'ai', name)[0], ability: trigger(name) } };
    const on = { ...s, stack: [item] };
    return { handled: resolveScriptedItem(on, item, { skipTargeting: true, tokensData: { availableTokens: [] } }).handled, unread: isUnreadItem(on, item) }; };
  // CR 700.2, 603.4 — cast on an opponent's turn, so the condition holds; nobody reads "Vision phases out".
  it('is not taken for a trigger with nothing to do, whoever cast the spell (Vision)', () => {
    const cast = (caster, activePlayer) => resolve('Vision, Synthezoid Avenger', 'cast', card('Shock', caster), { activePlayer }, caster);
    expect(cast('ai', 'player')).toEqual({ handled: false, unread: true });
    expect(cast('player', 'ai2')).toEqual({ handled: false, unread: true });
  });
  it('one that is read whole is (Kalonian Hydra, no creature with a counter)', () =>
    expect(resolve('Kalonian Hydra', 'attacks')).toEqual({ handled: true, unread: false }));
});
