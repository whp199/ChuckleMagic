import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, creature, seats } from './precon-helpers';
import { compileAbilities, additionalCastCosts, additionalCastCostOptions, validateAdditionalCastPayment,
  castDiscardSelection, castDiscardCandidates } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { commanderReturnChoices, returnAiCommanders } from '../commanderReturn';

const name = 'Dusk Mangler';
const setup = (side = 'ai2') => {
  const state = podState();
  state.activePlayer = side; state.priorityPlayer = side;
  state[side + 'Hand'] = [card(name, side), card('Island', side)];
  state[side + 'Battlefield'] = [creature(side + '_victim', { owner: side })];
  state[side + 'Library'] = [card('Forest', side), card('Swamp', side)];
  state[side + 'ManaPool'] = { C: 5, B: 2 };
  return state;
};
const cast = (state, selection, side = 'ai2', ctx = {}) => fromView(applyAiAction(viewFor(state, side),
  swapAction({ type: 'CAST_SPELL', cardId: side + '_' + name, ...selection }, side, 'ai'), ctx).state, side);
const selection = (choice, side = 'ai2') => ({ additionalCostChoices: [choice],
  ...(choice === 0 ? { sacrificeIds: [side + '_victim'] } : choice === 1 ? { discardIds: [side + '_Island'] } : {}) });
const validate = (state, action, side = 'ai2') => validateAdditionalCastPayment(state[side + 'Hand'][0], state, side, action);

describe('alternative additional casting costs', () => {
  it('parses one choice containing the three complete printed costs, with no spell effect', () => {
    const ability = compileAbilities(card(name))[0];
    expect(ability).toMatchObject({ kind: 'additionalCost', effects: [], costs: [{ kind: 'choice', options: [
      [{ kind: 'sacrifice', count: 1, filter: 'creature' }], [{ kind: 'discard', amount: 1 }], [{ kind: 'life', amount: 4 }]
    ] }] });
    expect(additionalCastCosts(card(name), {}, 'ai2', [2])).toEqual([{ kind: 'life', amount: 4 }]);
  });
  it('uses printed shape for arbitrary names and keeps type-filter or separate', () => {
    const renamed = { ...card(name), name: 'Different Name' };
    expect(additionalCastCostOptions(renamed, setup(), 'ai2')[0].options).toHaveLength(3);
    expect(additionalCastCosts({ ...renamed, rulesText: 'As an additional cost to cast this spell, sacrifice an artifact or creature.' }))
      .toEqual([{ kind: 'sacrifice', self: false, count: 1, filter: 'artifact or creature' }]);
  });
  it('refuses an unreadable branch instead of granting a cheaper spell', () => {
    const c = { ...card(name), rulesText: 'As an additional cost to cast this spell, discard a card or reveal a creature card.' };
    expect(compileAbilities(c)[0].confidence).toBe('unparsed');
  });
  it.each([
    'discard your hand or pay 4 life',
    'sacrifice X creatures or pay 4 life',
    'sacrifice a creature and discard a card, or pay 4 life',
    'sacrifice a creature or reveal a card',
    'sacrifice a creature or exile a card from your graveyard'
  ])('leaves unsupported alternative payment %s unparsed in full', text => {
    const c = { ...card(name), rulesText: `As an additional cost to cast this spell, ${text}.` };
    expect(compileAbilities(c)[0]).toMatchObject({ confidence: 'unparsed', costs: [] });
    expect(additionalCastCostOptions(c, setup(), 'ai2')).toEqual([]);
  });
  it('still supports complete fixed-count alternatives', () => {
    const c = { ...card(name), rulesText: 'As an additional cost to cast this spell, sacrifice two creatures or discard two cards.' };
    expect(compileAbilities(c)[0]).toMatchObject({ kind: 'additionalCost', costs: [{ kind: 'choice', options: [
      [{ kind: 'sacrifice', count: 2 }], [{ kind: 'discard', amount: 2 }]
    ] }] });
  });
  it.each([undefined, [], [3], [-1], ['2'], [1, 2], '2', null])('refuses a missing or malformed choice %j', choices => {
    const s = setup();
    expect(validate(s, { additionalCostChoices: choices }).ok).toBe(false);
    const done = cast(s, { additionalCostChoices: choices });
    expect(done.stack).toEqual([]); expect(done.ai2ManaPool).toEqual(s.ai2ManaPool); expect(done.ai2Hand).toEqual(s.ai2Hand);
  });
  it.each(seats)('%s can pay each printed option through the same casting path', side => {
    for (const option of [0, 1, 2]) {
      const s = setup(side), done = cast(s, selection(option, side), side);
      expect(done.stack[0].card.name).toBe(name);
      expect(done[side + 'ManaPool'].C).toBe(0); expect(done[side + 'ManaPool'].B).toBe(0);
      expect(done[side + 'Life']).toBe(option === 2 ? 36 : 40);
      expect(done[side + 'Battlefield']).toHaveLength(option === 0 ? 0 : 1);
      expect(done[side + 'Hand']).toHaveLength(option === 1 ? 0 : 1);
      expect(done[side + 'Graveyard'].map(c => c.instanceId)).toEqual(option === 2 ? [] :
        [side + (option === 0 ? '_victim' : '_Island')]);
    }
  });
  it.each([0, 1, 2])('countering the creature spell never refunds option %s', option => {
    let done = cast(setup(), selection(option));
    done.stack[0].countered = true;
    done = resolveScriptedItem(done, done.stack[0], {}).state;
    expect(done.stack).toEqual([]); expect(done.ai2Life).toBe(option === 2 ? 36 : 40);
    expect(done.ai2Graveyard.some(c => c.name === name)).toBe(true);
    expect(done.ai2Battlefield).toHaveLength(option === 0 ? 0 : 1);
    expect(done.ai2Hand).toHaveLength(option === 1 ? 0 : 1);
  });
  it('offers live creature types, including animated lands and excluding phased creatures', () => {
    let s = setup(); s.ai2Battlefield = [creature('phased', { phasedOut: true }), card('Island', 'ai2')];
    s = applyMutations(s, [{ type: 'ANIMATE_PERMANENT', cardIds: ['ai2_Island'], power: 3, toughness: 3 }], 'ai2');
    const options = additionalCastCostOptions(s.ai2Hand[0], s, 'ai2')[0].options;
    expect(options[0].candidates.map(c => c.instanceId)).toEqual(['ai2_Island']);
  });
  it.each(['opponent', 'phased', 'noncreature', 'missing', 'duplicate'])('rejects %s sacrifice before spending anything', kind => {
    const s = setup(); s.ai3Battlefield = [creature('other', { owner: 'ai3' })];
    s.ai2Battlefield.push(card('Sol Ring', 'ai2'));
    if (kind === 'phased') s.ai2Battlefield[0].phasedOut = true;
    const ids = { opponent: ['other'], phased: ['ai2_victim'], noncreature: ['ai2_Sol Ring'], missing: ['gone'], duplicate: ['ai2_victim', 'ai2_victim'] }[kind];
    const action = { additionalCostChoices: [0], sacrificeIds: ids };
    const done = cast(s, action);
    expect(validate(s, action).ok).toBe(false); expect(done.stack).toEqual([]);
    expect(done.ai2ManaPool).toEqual(s.ai2ManaPool); expect(done.ai2Battlefield).toEqual(s.ai2Battlefield);
  });
  it('never discards the spell to pay its own cost and rejects irrelevant extra payment IDs', () => {
    const s = setup(); s.ai2Hand = [s.ai2Hand[0]];
    expect(validate(s, { additionalCostChoices: [1], discardIds: ['ai2_' + name] }).ok).toBe(false);
    expect(validate(s, { additionalCostChoices: [2], discardIds: ['ai2_' + name] }).ok).toBe(false);
    expect(castDiscardCandidates(s.ai2Hand[0], s, 'ai2', [1])).toEqual([]);
    expect(castDiscardSelection(s.ai2Hand[0], s, 'ai2', [], [1]).ok).toBe(false);
  });
  it('permits paying all remaining life, refuses insufficient or locked life', () => {
    const s = setup(); s.ai2Life = 4;
    expect(validate(s, selection(2))).toMatchObject({ ok: true, lifeCost: 4, remainingLife: 0 });
    s.ai2Life = 3; expect(validate(s, selection(2)).ok).toBe(false);
    s.ai2Life = 40; s.playerProtection = { ai2: { lifeLocked: true } };
    expect(validate(s, selection(2)).ok).toBe(false);
    expect(additionalCastCostOptions(s.ai2Hand[0], s, 'ai2')[0].options.map(o => o.available)).toEqual([true, true, false]);
  });
  it('paying the last four life completes casting before state actions eliminate the caster', () => {
    const s = setup(); s.ai2Life = 4;
    const done = cast(s, selection(2));
    expect(done.ai2Life).toBe(0); expect(done.seats.ai2.eliminated).toMatchObject({ reason: 'life' });
    expect(done.stack).toEqual([]);
    expect(done.spellsCastThisTurn.ai2.all).toBe(1);
  });
  it('an unaffordable mana payment leaves all three additional-cost resources untouched', () => {
    for (const option of [0, 1, 2]) {
      const s = setup(); s.ai2ManaPool = {};
      const done = cast(s, selection(option));
      expect(done.stack).toEqual([]); expect(done.ai2Life).toBe(40);
      expect(done.ai2Hand).toEqual(s.ai2Hand); expect(done.ai2Battlefield).toEqual(s.ai2Battlefield);
      expect(done.ai2Graveyard).toEqual([]);
    }
  });
  it('validator rejects unavailable choice resources in sandbox mode', () => {
    const s = setup(); s.ai2Life = 3;
    const action = swapAction({ type: 'CAST_SPELL', cardId: 'ai2_' + name, ...selection(2) }, 'ai2', 'ai');
    expect(validateAiAction(viewFor(s, 'ai2'), action).ok).toBe(false);
    expect(cast(s, selection(2), 'ai2', { sandboxMode: true }).stack).toEqual([]);
  });
  it.each(['exile', 'graveyard', 'command'])('retains the chosen additional cost when casting from %s', origin => {
    const s = setup(); const spell = s.ai2Hand.shift();
    if (origin === 'command') s.ai2CommandZone = { commander: spell, inZone: true, taxCount: 0 };
    else s['ai2' + (origin === 'exile' ? 'Exile' : 'Graveyard')] = [{ ...spell,
      castPermission: { by: 'ai2', free: false, zone: origin } }];
    const done = cast(s, selection(1));
    expect(done.stack[0]?.card.name).toBe(name); expect(done.ai2Hand).toEqual([]);
    expect(done.ai2Graveyard.some(c => c.name === 'Island')).toBe(true);
  });
  it('free casting from exile still pays one additional cost without spending mana', () => {
    const s = setup(); const spell = s.ai2Hand.shift(); s.ai2ManaPool = {};
    s.ai2Exile = [{ ...spell, castPermission: { by: 'ai2', free: true } }];
    const done = cast(s, selection(2));
    expect(done.stack[0]?.card.name).toBe(name); expect(done.ai2Life).toBe(36); expect(done.ai2Exile).toEqual([]);
  });
  it('keeps selected costs unchanged through JSON and seat views', () => {
    const s = JSON.parse(JSON.stringify(setup('player')));
    const done = cast(s, JSON.parse(JSON.stringify(selection(1, 'player'))), 'player');
    expect(fromView(viewFor(done, 'ai3'), 'ai3')).toEqual(done);
    expect(done.playerGraveyard[0].name).toBe('Island');
  });
});

describe('cost payment and cast trigger ordering', () => {
  it.each(seats)('%s sacrifices a multi-creature alternative cost simultaneously before stacking its death triggers', side => {
    const s = setup(side);
    s[side + 'Hand'][0].rulesText = 'As an additional cost to cast this spell, sacrifice two creatures or pay 4 life.';
    s[side + 'Battlefield'] = ['first', 'second'].map(id => creature(id, { owner: side,
      rulesText: 'Whenever another creature you control dies, draw a card.' }));
    const done = cast(s, { additionalCostChoices: [0], sacrificeIds: ['first', 'second'] }, side);
    expect(done[side + 'Battlefield']).toEqual([]); expect(done[side + 'Library']).toHaveLength(2);
    expect(done.stack).toHaveLength(3); expect(done.stack[0].card.name).toBe(name);
    expect(done.stack.slice(1).map(i => [i.card.originalCard.instanceId, i.triggerContext.subject.instanceId]).sort())
      .toEqual([['first', 'second'], ['second', 'first']]);
  });
  it('batch sacrifice costs ignore indestructible and regeneration while preserving ownership', () => {
    const s = setup();
    s.ai2Hand[0].rulesText = 'As an additional cost to cast this spell, sacrifice two creatures or pay 4 life.';
    s.ai2Battlefield = [creature('stolen', { owner: 'ai3', indestructible: true, regenerationShields: 1 }),
      creature('own', { owner: 'ai2', indestructible: true, regenerationShields: 1 })];
    s.ai3Battlefield = [creature('untouched', { owner: 'ai3' })];
    const done = cast(s, { additionalCostChoices: [0], sacrificeIds: ['stolen', 'own'] });
    expect(done.ai2Battlefield).toEqual([]); expect(done.ai3Battlefield[0].instanceId).toBe('untouched');
    expect(done.ai2Graveyard.map(c => c.instanceId)).toEqual(['own']);
    expect(done.ai3Graveyard.map(c => c.instanceId)).toEqual(['stolen']);
    expect(done.stack.map(i => i.card.name)).toEqual([name]);
  });
  it('batch sacrifice costs preserve commander recovery and dissolve sacrificed tokens', () => {
    const s = setup();
    s.ai2Hand[0].rulesText = 'As an additional cost to cast this spell, sacrifice two creatures or pay 4 life.';
    const commander = creature('commander', { owner: 'ai3', isCommander: true });
    s.ai2Battlefield = [commander, creature('token', { owner: 'ai2', isToken: true })];
    s.ai3CommandZone = { commander, inZone: false, taxCount: 2 };
    const done = cast(s, { additionalCostChoices: [0], sacrificeIds: ['commander', 'token'] });
    expect(done.ai2Battlefield).toEqual([]); expect(done.ai2Graveyard).toEqual([]);
    expect(commanderReturnChoices(done)).toMatchObject([{ controller: 'ai3', fromZone: 'graveyard', card: { instanceId: 'commander' } }]);
    const returned = returnAiCommanders(done);
    expect(returned.ai3Graveyard).toEqual([]); expect(returned.ai3CommandZone).toMatchObject({ inZone: true, taxCount: 2 });
    expect(returned.stack.map(i => i.card.name)).toEqual([name]);
  });
  it('a sacrificed cast observer is gone before the cast is observed', () => {
    const s = setup(); s.ai2Battlefield[0].rulesText = 'Whenever you cast a creature spell, draw a card.';
    const done = cast(s, selection(0));
    expect(done.stack.map(i => i.card.name)).toEqual([name]);
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Island']);
  });
  it('death triggers from a cost are placed above the spell and do not resolve during payment', () => {
    const s = setup(); s.ai2Battlefield[0].rulesText = 'When this creature dies, draw a card.';
    const done = cast(s, selection(0));
    expect(done.stack[0].card.name).toBe(name); expect(done.stack).toHaveLength(2);
    expect(done.stack[1].isTrigger).toBe(true); expect(done.ai2Library).toHaveLength(2);
  });
  it('state-based deaths after paying a sacrifice cost keep their triggers above the spell', () => {
    const s = setup(); s.ai2Battlefield[0].rulesText = 'Other creatures you control get +1/+1.';
    s.ai2Battlefield.push(creature('zero', { owner: 'ai2', power: '0', toughness: '0',
      rulesText: 'When this creature dies, draw a card.' }));
    let done = cast(s, selection(0));
    expect(done.ai2Battlefield).toEqual([]); expect(done.ai2Library).toHaveLength(2);
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Island']);
    expect(done.stack).toHaveLength(2); expect(done.stack[0].card.name).toBe(name);
    expect(done.stack[1].card.originalCard.instanceId).toBe('zero');
    done = resolveScriptedItem(done, done.stack.at(-1), {}).state;
    expect(done.stack.map(i => i.card.name)).toEqual([name]);
    expect(done.ai2Hand).toHaveLength(2); expect(done.ai2Library).toHaveLength(1);
  });
  it('collects death and surviving cast triggers together above the spell', () => {
    const s = setup(); s.ai2Battlefield[0].rulesText = 'When this creature dies, draw a card.';
    s.ai2Battlefield.push(creature('listener', { owner: 'ai2', rulesText: 'Whenever you cast a creature spell, draw a card.' }));
    const done = cast(s, selection(0));
    expect(done.stack[0].card.name).toBe(name); expect(done.stack).toHaveLength(3);
    expect(done.stack.slice(1).every(i => i.isTrigger)).toBe(true);
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Island']);
    expect(done.ai2Library).toHaveLength(2);
  });
  it('reserves a selected mana creature for sacrifice while still allowing its tap ability', () => {
    const s = setup(); s.ai2ManaPool = { C: 4, B: 2 };
    s.ai2Battlefield[0].rulesText = '{T}: Add {C}.';
    const done = cast(s, selection(0));
    expect(done.stack[0]?.card.name).toBe(name); expect(done.ai2Battlefield).toEqual([]);
  });
  it('cannot sacrifice the same creature token for mana and the casting cost', () => {
    const s = setup(); s.ai2ManaPool = { C: 4, B: 2 };
    s.ai2Battlefield[0] = { ...s.ai2Battlefield[0], typeLine: 'Token Artifact Creature — Treasure', isToken: true,
      rulesText: '{T}, Sacrifice this token: Add one mana of any color.' };
    const done = cast(s, selection(0));
    expect(done.stack).toEqual([]); expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);
    expect(done.ai2Battlefield).toEqual(s.ai2Battlefield);
    const payment = { tapPlan: [{ instanceId: 'ai2_victim', sacrifice: true }] };
    expect(validateAdditionalCastPayment(s.ai2Hand[0], s, 'ai2', selection(0), { payment }).ok).toBe(false);
  });
  it('reserves life against Phyrexian payment and checks mana pain after prevention', () => {
    const s = setup(); s.ai2Life = 5;
    const spell = { ...s.ai2Hand[0], manaCost: '{B/P}' };
    const additional = validateAdditionalCastPayment(spell, s, 'ai2', selection(2));
    expect(solveManaPayment(parseManaCost(spell.manaCost), {}, [], 0, { life: s.ai2Life - additional.lifeCost }).ok).toBe(false);
    const payment = { lifePaid: 2, tapPlan: [] };
    expect(validateAdditionalCastPayment(spell, s, 'ai2', selection(2), { payment }).ok).toBe(false);
    const pain = { tapPlan: [{ instanceId: 'painland', name: 'Painland', pain: 2 }] };
    expect(validateAdditionalCastPayment(spell, s, 'ai2', selection(2), { payment: pain }).ok).toBe(false);
    s.playerProtection = { ai2: { everything: true } };
    expect(validateAdditionalCastPayment(spell, s, 'ai2', selection(2), { payment: pain })).toMatchObject({ ok: true, remainingLife: 1 });
  });
});
