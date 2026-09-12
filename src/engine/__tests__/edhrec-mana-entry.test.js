// EDHREC top-1000 — reflected mana, the entering subject's haste, a "you may"
// with its subject stripped, and the mandatory wheel. Reflecting Pool's "Add
// one mana of any type that a land you control could produce" is read by
// the mana reader off the controller's other lands' own production; Dragon
// Tempest's "it gains haste until end of turn" grants the trigger's subject
// when no control change precedes it; Soul's Attendant's "you may gain 1
// life" is re-read with the subject the may-handler stripped; Wheel of
// Fortune's "Each player discards their hand, then draws seven cards" is
// the hand-renewal rung's mandatory whole-table form, on a spell.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, decisionServedTrigger, soleHandRenewal, compiledSpellEffects } from '../abilities';
import { triggerMatches } from '../abilityTriggers';
import { enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { getManaProduction } from '../../services/rules';
import { twoSeatState, perm, bear, spellItem } from './deckd.fixture';

const POOL_TEXT = '{T}: Add one mana of any type that a land you control could produce.';
const TEMPEST_TEXT = 'Whenever a creature you control with flying enters, it gains haste until end of turn.\nWhenever a Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.';
const ATTENDANT_TEXT = 'Whenever another creature enters, you may gain 1 life.';
const WHEEL_TEXT = 'Each player discards their hand, then draws seven cards.';

const pool = (owner, id = 'pool') => perm(owner, id, 'Reflecting Pool', 'Land', { rulesText: POOL_TEXT });
const forest = (owner, id = 'forest') => perm(owner, id, 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)' });
const island = (owner, id = 'island') => perm(owner, id, 'Island', 'Basic Land — Island', { rulesText: '({T}: Add {U}.)' });
const tempest = (owner) => perm(owner, 'tempest', 'Dragon Tempest', 'Enchantment', { rulesText: TEMPEST_TEXT, manaCost: '{1}{R}', cmc: 2 });
const attendant = (owner) => perm(owner, 'attendant', "Soul's Attendant", 'Creature — Human Cleric', { rulesText: ATTENDANT_TEXT, manaCost: '{W}', cmc: 1, power: '1', toughness: '1' });
const wheel = (owner) => perm(owner, 'wheel', 'Wheel of Fortune', 'Sorcery', { rulesText: WHEEL_TEXT, manaCost: '{2}{R}', cmc: 3 });
const bird = (owner, id = 'bird') => perm(owner, id, 'Bird', 'Creature — Bird', { keywords: ['Flying'], power: '1', toughness: '1' });
const types = (prod) => (prod?.options || []).flatMap(o => Object.entries(o.bundle || o).filter(([, n]) => n > 0).map(([t]) => t)).sort();
const trigOf = (card) => compileAbilities(card).find(a => a.kind === 'triggered');

describe('Reflecting Pool', () => {
  it("adds one mana of any type the controller's other lands produce, nothing alone, and two Pools do not read each other", () => {
    expect(getManaProduction(pool('player'), {})).toBeNull();
    expect(getManaProduction(pool('player'), { battlefield: [pool('player')] })).toBeNull();
    expect(types(getManaProduction(pool('player'), { battlefield: [forest('player'), island('player'), pool('player')] }))).toEqual(['G', 'U']);
    expect(types(getManaProduction(pool('player'), { battlefield: [forest('player'), pool('player'), pool('player', 'pool2')] }))).toEqual(['G']);
    expect(types(getManaProduction(pool('player'), { battlefield: [bear('player', 'notaland'), pool('player')] }))).toEqual([]);
  });
  it("Incubation Druid's first sentence reads the same way, and a +1/+1 counter on it makes three of that type", () => {
    const DRUID = '{T}: Add one mana of any type that a land you control could produce. If this creature has a +1/+1 counter on it, add three mana of that type instead.\n{3}{G}{G}: Adapt 3.';
    const druid = (over = {}) => perm('player', 'druid', 'Incubation Druid', 'Creature — Elf Druid', { rulesText: DRUID, manaCost: '{1}{G}', cmc: 2, power: '0', toughness: '2', ...over });
    const amounts = (prod) => (prod?.options || []).map(o => Object.values(o.bundle || o).reduce((n, v) => n + (Number(v) || 0), 0));
    expect(types(getManaProduction(druid(), { battlefield: [forest('player'), druid()] }))).toEqual(['G']);
    expect(amounts(getManaProduction(druid(), { battlefield: [forest('player'), druid()] }))).toEqual([1]);
    expect(amounts(getManaProduction(druid({ counters: { '+1/+1': 1 } }), { battlefield: [forest('player'), druid()] }))).toEqual([3]);
  });
});

describe('Dragon Tempest', () => {
  it('the entering flier gains haste; a non-flier does not match the trigger', () => {
    const t = trigOf(tempest('player'));
    expect(t.effects).toEqual([expect.objectContaining({ kind: 'grantHasteIt' })]);
    expect(triggerMatches(t, tempest('player'), 'etb', { controller: 'player', subjectController: 'player', subject: bird('player') })).toBe(true);
    expect(triggerMatches(t, tempest('player'), 'etb', { controller: 'player', subjectController: 'player', subject: bear('player', 'walker') })).toBe(false);
    expect(toMutations(t, { controller: 'player', sourceCard: tempest('player'), state: twoSeatState(), subject: bird('player') }))
      .toEqual([{ type: 'GRANT_TEMP', cardIds: ['player_bird'], flags: ['haste'], protection: [] }]);
    const s = twoSeatState({ playerBattlefield: [tempest('player')], activePlayer: 'player', priorityPlayer: 'player' });
    const entered = enterBattlefield(s, bird('player'), 'player', { castEntry: true });
    const landed = entered.playerBattlefield.find(c => c.name === 'Bird');
    expect((landed.tempGrants || []).includes('haste') || entered.stack.some(i => /Dragon Tempest/.test(i.card.name))).toBe(true);
  });
});

describe("Soul's Attendant", () => {
  it('"you may gain 1 life" reads as an optional life gain on another creature entering, from any seat', () => {
    const t = trigOf(attendant('player'));
    expect(t.effects).toEqual([expect.objectContaining({ kind: 'life', amount: 1, optional: true })]);
    expect(decisionServedTrigger(t)).toBe(true);
    expect(triggerMatches(t, attendant('player'), 'etb', { controller: 'player', subjectController: 'ai', subject: bear('ai', 'theirs') })).toBe(true);
    expect(triggerMatches(t, attendant('player'), 'etb', { controller: 'player', subjectController: 'player', subject: attendant('player') })).toBe(false);
    const s = twoSeatState({ aiBattlefield: [attendant('ai')], activePlayer: 'player', priorityPlayer: 'player' });
    const entered = enterBattlefield(s, bear('player', 'mine'), 'player', { castEntry: true });
    expect(entered.aiLife === 41 || entered.stack.some(i => /Soul's Attendant/.test(i.card.name))).toBe(true);
  });
});

describe('Wheel of Fortune', () => {
  it('is the mandatory whole-table renewal: every seat discards its hand and draws seven, the spell is filed', () => {
    expect(compiledSpellEffects(wheel('ai')).flatMap(a => a.effects)).toEqual([expect.objectContaining({ kind: 'handRenewal', audience: 'all', draw: 7, mandatory: true })]);
    expect(soleHandRenewal(compiledSpellEffects(wheel('ai')))).toMatchObject({ mandatory: true });
    const lib = (owner, n) => Array.from({ length: n }, (_, i) => bear(owner, `lib${i}`));
    const s = twoSeatState({ aiHand: [bear('ai', 'h1'), bear('ai', 'h2')], playerHand: [bear('player', 'h3')], aiLibrary: lib('ai', 9), playerLibrary: lib('player', 9), activePlayer: 'ai', priorityPlayer: 'ai' });
    const item = spellItem(wheel('ai'), 'ai');
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(r.requests).toBeUndefined();
    expect(r.state.aiHand).toHaveLength(7);
    expect(r.state.playerHand).toHaveLength(7);
    expect(r.state.aiGraveyard.map(c => c.name)).toEqual(expect.arrayContaining(['Bear h1', 'Bear h2', 'Wheel of Fortune']));
    expect(r.state.playerGraveyard.map(c => c.name)).toEqual(['Bear h3']);
    expect(r.state.stack).toEqual([]);
    expect(r.state.logHistory.join('\n')).toMatch(/\[Choice\] AI discards their hand and draws 7 for "Wheel of Fortune"/);
  });
});
