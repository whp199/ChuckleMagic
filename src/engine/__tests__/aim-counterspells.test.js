import { describe, expect, it } from 'vitest';
import { accepted, card, check, drain, names, onStack, play, refused, table } from './aim-helpers';
import { generateDummyResponse } from '../../services/dummyAi';
import { viewFor } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { respondableOptions } from '../priority';
import { spellAimCandidates } from '../spellAim';

const resolveTop = state => resolveScriptedItem(state, state.stack.at(-1)).state;
const cast = (spell, target = null) => ({ type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target.instanceId } : {}) });
const facing = (spell, stack, who = 'ai', more = {}) => table(who, { [`${who}Hand`]: [spell], stack, ...more });

describe('a spell that targets a spell', () => {
  // CR 601.2c — no target, no cast.
  it.each(['Counterspell', 'Arcane Denial', 'Negate', 'Swan Song', 'Reverberate'])('%s is not cast with nothing on the stack', name => {
    const spell = card(name), s = facing(spell, []);
    expect(refused(s, 'ai', cast(spell))).toBe(true);
    expect(spellAimCandidates(s, spell, 'ai')).toEqual([]);
  });

  it('is held to what its text names', () => {
    const bears = onStack(card('Grizzly Bears', 'ai2'), 'ai2'), divination = onStack(card('Divination', 'ai2'), 'ai2');
    for (const [name, mayBears, mayDivination] of [['Counterspell', true, true], ['Negate', false, true], ['Essence Scatter', true, false],
      ['Swan Song', false, true], ['Dispel', false, false], ['Reverberate', false, true]]) {
      const spell = card(name), s = facing(spell, [bears, divination]);
      expect([name, accepted(s, 'ai', cast(spell, bears)), accepted(s, 'ai', cast(spell, divination))]).toEqual([name, mayBears, mayDivination]);
      expect(spellAimCandidates(s, spell, 'player').map(c => c.name)).toEqual([...(mayBears ? ['Grizzly Bears'] : []), ...(mayDivination ? ['Divination'] : [])]);
    }
  });

  it('names no ability, and no spell outside its limit', () => {
    const trigger = { instanceId: 'trigger', controller: 'ai2', isTrigger: true, card: { instanceId: 'trigger_card', name: 'A trigger', typeLine: 'Triggered Ability', isTrigger: true } };
    const counterspell = card('Counterspell'), dovin = card("Disdainful Stroke");
    expect(refused(facing(counterspell, [trigger]), 'ai', cast(counterspell, trigger))).toBe(true);
    const small = onStack(card('Divination', 'ai2'), 'ai2'), large = onStack(card('Colossal Dreadmaw', 'ai2'), 'ai2');
    expect(accepted(facing(dovin, [small, large]), 'ai', cast(dovin, large))).toBe(true);
    expect(refused(facing(dovin, [small, large]), 'ai', cast(dovin, small))).toBe(true);
  });

  it('takes the topmost spell it may have when a computer seat names none', () => {
    const negate = card('Negate'), divination = onStack(card('Divination', 'ai2'), 'ai2'), bears = onStack(card('Grizzly Bears', 'ai3'), 'ai3');
    const s = play(facing(negate, [divination, bears]), 'ai', cast(negate));
    expect(s.stack.at(-1)).toMatchObject({ targetCardId: divination.instanceId });
    const done = drain(s);
    expect(names(done.ai2Graveyard)).toContain('Divination');
    expect(names(done.ai3Battlefield)).toContain('Grizzly Bears');
  });

  it('counters the spell it was aimed at, whatever else its text does', () => {
    for (const name of ['Absorb', 'Dissolve', 'Dissipate', 'Memory Lapse']) {
      const spell = card(name), below = onStack(card('Divination', 'ai2'), 'ai2'), above = onStack(card('Murder', 'ai3'), 'ai3');
      const s = facing(spell, [below, above], 'ai', { ai3Battlefield: [], aiLibrary: ['Island', 'Island', 'Island', 'Island', 'Island'].map(n => card(n)) });
      expect([name, refused(facing(spell, []), 'ai', cast(spell))]).toEqual([name, true]);
      const cs = play(s, 'ai', cast(spell, below)), done = resolveTop(cs);
      expect([name, done.stack.some(i => i.instanceId === below.instanceId), done.stack.some(i => i.instanceId === above.instanceId)]).toEqual([name, false, true]);
    }
  });

  it('looks at what the other spell targets', () => {
    const rebuff = card('Rebuff the Wicked'), mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'ai2');
    const at = target => facing(rebuff, [onStack(card('Murder', 'ai2'), 'ai2', { targetCardId: target.instanceId })], 'ai', { aiBattlefield: [mine], ai2Battlefield: [theirs] });
    const aimedAtMine = at(mine);
    expect(accepted(aimedAtMine, 'ai', cast(rebuff, aimedAtMine.stack[0]))).toBe(true);
    expect(check(at(theirs), 'ai', cast(rebuff)).ok).toBe(false);
  });

  it('is not wasted by the practice seat on a spell it cannot counter', () => {
    const negate = card('Negate'), actions = spell => generateDummyResponse(viewFor(facing(negate, [onStack(spell, 'ai2')], 'ai', { aiManaPool: { U: 3 } }), 'ai')).actions.filter(a => a.cardId === negate.instanceId);
    expect(actions(card('Colossal Dreadmaw', 'ai2'))).toEqual([]);
    expect(actions(card('Divination', 'ai2'))).toHaveLength(1);
  });

  it('is an ability as well as a spell', () => {
    const siren = card('Siren Stormtamer'), mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'ai2');
    const use = { type: 'ACTIVATE_ABILITY', cardId: siren.instanceId, abilityId: null };
    const s = stack => ({ ...table('ai', { aiBattlefield: [siren, mine], ai2Battlefield: [theirs], stack }) });
    const legal = target => respondableOptions(s([onStack(card('Murder', 'ai2'), 'ai2', { targetCardId: target.instanceId })]), 'ai').abilities.map(a => a.card.name);
    expect(use.cardId).toBe(siren.instanceId);
    expect(legal(mine)).toEqual(['Siren Stormtamer']);
    expect(legal(theirs)).toEqual([]);
  });
});
