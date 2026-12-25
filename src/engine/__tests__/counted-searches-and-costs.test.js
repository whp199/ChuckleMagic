// 0.102 — numbers the card prints: how many cards a search finds, how many
// cards or permanents a cost takes.
import { describe, it, expect } from 'vitest';
import { card, cards, table, cast, activate, drain, live, mutate, names, where, human } from './zone-changes.fixture';
import { compileAbilities } from '../abilities';
import { costNeeds, validateCosts } from '../abilityCosts';
import { resolveScriptedItem } from '../resolution';

const library = () => [...cards(6, 'Forest'), ...cards(3, 'Grizzly Bears'), ...cards(6, 'Island')];
const landsAfter = (name, over, extra = {}) => { const s = drain(cast(table({ aiLibrary: library(), ...over }), 'ai', card(name), extra));
  return [s.aiBattlefield.filter(c => /land/i.test(c.typeLine) && c.tapped).length, s.aiLibrary.length]; };

describe('"up to X" cards from a library', () => {
  it('Harvest Season: one for each tapped creature you control, none for the untapped', () => {
    const bears = (tapped, untapped) => [...cards(tapped, 'Grizzly Bears').map(c => ({ ...c, tapped: true })), ...cards(untapped, 'Grizzly Bears')];
    expect(landsAfter('Harvest Season', { aiBattlefield: bears(3, 2) })).toEqual([3, 12]);
    expect(landsAfter('Harvest Season', { aiBattlefield: bears(0, 2) })).toEqual([0, 15]);
  });
  it('Boundless Realms counts the lands as it resolves; Reshape the Earth finds up to ten', () => {
    expect(landsAfter('Boundless Realms', { aiBattlefield: cards(4, 'Forest') })).toEqual([4, 11]);
    expect(landsAfter('Reshape the Earth', {})).toEqual([10, 5]);
  });
  it('Diabolic Revelation: the X paid, and no card for X = 0', () => {
    const found = x => { const s = drain(cast(table({ aiLibrary: library() }), 'ai', card('Diabolic Revelation'), { xValue: x })); return [s.aiHand.length, s.aiLibrary.length]; };
    expect([found(2), found(0)]).toEqual([[2, 13], [0, 15]]);
  });
  it('Rampant Rejuvenator: the power it had as it left the battlefield (CR 608.2h)', () => {
    const plant = card('Rampant Rejuvenator', 'ai', { counters: { '+1/+1': 3 } });
    const s = drain(mutate(table({ aiBattlefield: [plant], aiLibrary: library() }), [{ type: 'MOVE_CARD', cardId: plant.instanceId, to: 'graveyard', destroy: true }]));
    expect(s.aiBattlefield).toHaveLength(3);
  });
  it('a person is asked for up to that many', () => {
    const s = cast(human(table({ activePlayer: 'player', playerLibrary: library(), playerBattlefield: cards(4, 'Forest', 'player') })), 'player', card('Boundless Realms', 'player'));
    const r = resolveScriptedItem(s, s.stack.at(-1), {});
    expect(r.requests).toMatchObject([{ type: 'search', slotConfig: [{ count: 4, tapped: true }] }]);
  });
});

describe('a cost that names a number takes that number (CR 118.3)', () => {
  const pays = (name, over, atHome = true) => { const c = card(name), s = table({ ...(atHome ? { aiBattlefield: [c, ...(over.field || [])] } : { aiBattlefield: over.field || [] }),
    aiGraveyard: atHome ? over.grave || [] : [c, ...(over.grave || [])] });
    const index = compileAbilities(c).filter(a => a.kind === 'activated').findIndex(a => a.costs.some(x => x.count > 1));
    const ability = compileAbilities(c).filter(a => a.kind === 'activated')[index];
    return { c, ability, s, before: validateCosts(ability, c, s, 'ai', { manaSolvable: true }).ok, after: activate(s, 'ai', c, index) }; };
  it('Mines of Moria exiles three cards, not one', () => {
    const { after } = pays('Mines of Moria', { grave: cards(4, 'Shock') });
    expect([after.aiGraveyard.length, after.aiExile.length, after.stack.length]).toEqual([1, 3, 1]);
    const short = pays('Mines of Moria', { grave: cards(2, 'Shock') });
    expect([short.before, short.after.aiExile.length, short.after.stack.length]).toEqual([false, 0, 0]);
  });
  it('Bone Dragon exiles seven OTHER cards', () => {
    expect(pays('Bone Dragon', { grave: cards(6, 'Shock') }, false).before).toBe(false);
    const { c, after } = pays('Bone Dragon', { grave: cards(7, 'Shock') }, false);
    expect(after.aiExile).toHaveLength(7);
    expect(where(drain(after), c)).toEqual(['aiBattlefield']);
  });
  it('Pearl Lake Ancient returns three lands, Multani two', () => {
    const { c, after } = pays('Pearl Lake Ancient', { field: cards(4, 'Island') }), done = drain(after);
    expect([names(done.aiHand), names(done.aiBattlefield)]).toEqual([['Island', 'Island', 'Island', 'Pearl Lake Ancient'], ['Island']]);
    expect(where(done, c)).toEqual(['aiHand']);
    expect(pays('Pearl Lake Ancient', { field: cards(2, 'Island') }).before).toBe(false);
    expect(names(pays("Multani, Yavimaya's Avatar", { field: cards(3, 'Forest') }, false).after.aiBattlefield)).toEqual(['Forest']);
  });
  it('a person chooses which: the picker asks for the printed number', () => {
    const c = card('Pearl Lake Ancient', 'player'), ability = compileAbilities(c).find(a => a.kind === 'activated' && a.costs.some(x => x.count));
    expect(costNeeds(ability, c)).toMatchObject([{ count: 3 }]);
  });
});

describe('a spell with more than one paragraph or sentence does all of them (CR 608.2c)', () => {
  it('Thought Scour mills two and draws; Ray of Erasure mills one and draws in the next upkeep', () => {
    const after = name => { const s = drain(cast(table(), 'ai', card(name), { targetCardId: 'ai2' })); return [s.ai2Graveyard.length, s.aiHand.length, (s.delayedDraws || []).length]; };
    expect([after('Thought Scour'), after('Ray of Erasure')]).toEqual([[2, 1, 0], [1, 0, 1]]);
  });
  it('a mode counts what the modes before it left', () => {
    const lead = card('Grizzly Bears', 'ai', { isCommander: true }), golem = card('Stone Golem', 'ai2');
    const mardu = modes => drain(cast(table({ aiBattlefield: [lead], ai2Battlefield: [golem, card('Forest', 'ai2')] }), 'ai', card('Will of the Mardu'), { chosenModes: modes, targetCardIds: modes.map(m => m ? golem.instanceId : 'ai2') }));
    expect([live(mardu([0, 1]), golem).damageMarked, live(mardu([1]), golem).damageMarked, mardu([0]).aiBattlefield.length]).toEqual([2, 1, 2]);
    const demon = drain(cast(table(), 'ai', card('Promise of Power'), { chosenModes: [0, 1] })).aiBattlefield[0];
    expect([demon.power, demon.toughness].map(Number)).toEqual([5, 5]);
    const bear = card('Grizzly Bears', 'ai', { counters: { '+1/+1': 3 } });
    const s = drain(cast(table({ aiBattlefield: [bear], ai2Battlefield: [golem] }), 'ai', card('Go Ninja Go'), { chosenModes: [0, 1], targetCardIds: [bear.instanceId, golem.instanceId] }));
    expect(live(s, golem).damageMarked).toBe(2);
  });
  it('Inspiration from Beyond never returns itself: it is still on the stack (CR 608.2n)', () => {
    const spell = card('Inspiration from Beyond');
    const s = drain(cast(table({ aiLibrary: [card('Shock'), ...cards(5, 'Forest')] }), 'ai', spell));
    expect([names(s.aiHand), where(s, spell)]).toEqual([['Shock'], ['aiGraveyard']]);
    const none = drain(cast(table(), 'ai', card('Inspiration from Beyond')));
    expect(none.aiHand).toEqual([]);
  });
  it('"Its controller discards a card" is not the caster', () => {
    const bear = card('Grizzly Bears', 'ai2'), mine = card('Divination');
    let s = cast(table({ activePlayer: 'ai2', aiHand: [mine], ai2Hand: cards(2, 'Forest', 'ai2') }), 'ai2', bear);
    s = drain(cast(s, 'ai', card('Dismal Failure'), { targetCardId: s.stack[0].instanceId }));
    expect([where(s, bear), s.ai2Hand.length, s.aiHand.length]).toEqual([['ai2Graveyard'], 1, 1]);
    const other = card('Grizzly Bears', 'ai2');
    s = drain(cast(table({ ai2Battlefield: [other], aiHand: [card('Divination')], ai2Hand: cards(2, 'Forest', 'ai2') }), 'ai', card("Assassin's Strike"), { targetCardId: other.instanceId }));
    expect([where(s, other), s.ai2Hand.length, s.aiHand.length]).toEqual([['ai2Graveyard'], 1, 1]);
  });
});
