// EDHREC cluster 145 — discover and granted cascade. Discover N exiles from
// the top of the library until a nonland card with mana value N or less; its
// controller may cast it free, and a card not cast goes to the hand; the rest
// go to the bottom in a random order (cascade's window, the limit inclusive).
// Imoti and Zhulodok grant cascade to the spells their controller casts.
// Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-discover-145.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, decisionServedActivated, solePayGateShape, soleMayGateShape } from '../abilities';
import { fireUpkeepEndTriggers, applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { finishResolutionCast, cascadeGrantOf } from '../resolutionCast';
import { discoverAtomOf } from '../discover';
import { resumeRequest } from '../requests';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const ctx = () => ({ tokensData: [] });
const names = cards => (cards || []).map(c => c.name);
const top = (s) => resolveScriptedItem(s, s.stack.at(-1), ctx());
const endStep = (s, side) => fireUpkeepEndTriggers({ ...s, activePlayer: side, priorityPlayer: side, currentPhase: 'end' }, 'endStep', side, ctx()).state;
const deck = (...list) => list.map(n => card(n));

describe('145: discover is read', () => {
  it('reads a number, an X off the event, the may, the once a turn and Hit the Mother Lode\'s Treasures', () => {
    expect(discoverAtomOf('discover 5')).toEqual({ kind: 'discover', amount: 5 });
    expect(discoverAtomOf("discover X, where X is that spell's mana value")).toMatchObject({ amount: 'X', xFrom: 'subjectManaValue' });
    const pantlaza = compileAbilities({ ...card('Pantlaza, Sun-Favored'), instanceId: 'x' }).find(a => a.kind === 'triggered');
    // "Do this only once each turn" limits the discover, not the trigger.
    expect(pantlaza.oncePerTurn).toBeFalsy();
    expect(pantlaza.effects).toEqual([expect.objectContaining({ kind: 'discover', xFrom: 'subjectToughness', optional: true, onceEachTurn: true })]);
    const lode = compileAbilities({ ...card('Hit the Mother Lode'), instanceId: 'x' }).find(a => a.kind === 'spell');
    expect(lode.effects).toEqual([expect.objectContaining({ kind: 'discover', amount: 10, rider: { kind: 'treasureDifference' } })]);
    for (const n of ['Chimil, the Inner Sun', 'Trumpeting Carnosaur', 'Monstrous Vortex', 'Pantlaza, Sun-Favored'])
      expect(compileAbilities({ ...card(n), instanceId: 'x' }).filter(a => a.kind === 'triggered').some(a => decisionServedTrigger(a)), n).toBe(true);
    expect(cascadeGrantOf('Spells you cast with mana value 6 or greater have cascade.')).toEqual({ minManaValue: 6, count: 1 });
    expect(cascadeGrantOf('Colorless spells you cast from your hand with mana value 7 or greater have "Cascade, cascade."'))
      .toEqual({ minManaValue: 7, colorless: true, fromHand: true, count: 2 });
  });
});

describe('145: discovering', () => {
  it('Chimil discovers 5 at its controller\'s end step: the practice seat casts the card free, the rest go to the bottom', () => {
    const s = endStep(fourSeatState({ ai2Battlefield: [card('Chimil, the Inner Sun')], ai2Library: deck('Forest', 'Colossal Dreadmaw', 'Opt', 'Island') }), 'ai2');
    const r = top(s);
    expect(r.handled).toBe(true);
    expect(r.state.stack.map(i => i.card.name)).toEqual(['Opt']);
    expect(names(r.state.ai2Library).slice(0, 1)).toEqual(['Island']);
    expect(names(r.state.ai2Library).slice(1).sort()).toEqual(['Colossal Dreadmaw', 'Forest']);
    expect(r.state.logHistory.some(l => /\[Discover\].*casts "Opt"/.test(l))).toBe(true);
  });
  it('a card the practice seat cannot cast goes to its hand', () => {
    const s = endStep(fourSeatState({ ai2Battlefield: [card('Chimil, the Inner Sun')], ai2Library: deck('Forest', 'Murder', 'Island') }), 'ai2');
    const r = top(s);
    expect(names(r.state.ai2Hand)).toEqual(['Murder']);
    expect(names(r.state.ai2Library)).toEqual(['Island', 'Forest']);
  });
  it('the human chooses: cast it, or put it into the hand', () => {
    const s = human(endStep(fourSeatState({ playerBattlefield: [card('Chimil, the Inner Sun', 'player')], playerLibrary: deck('Forest', 'Opt', 'Island').map(c => ({ ...c, owner: 'player', instanceId: c.instanceId.replace(/^ai2/, 'player') })) }), 'player'), 'player');
    const r = top(s);
    expect(r.state.pendingResolutionCast).toMatchObject({ controller: 'player', discover: { amount: 5, candidateName: 'Opt' } });
    const declined = finishResolutionCast(r.state, null);
    expect(names(declined.playerHand)).toEqual(['Opt']);
    expect(names(declined.playerLibrary)).toEqual(['Island', 'Forest']);
    expect(declined.stack).toEqual([]);
  });
  it('with no nonland card low enough, everything goes to the bottom', () => {
    const s = endStep(fourSeatState({ ai2Battlefield: [card('Chimil, the Inner Sun')], ai2Library: deck('Forest', 'Colossal Dreadmaw') }), 'ai2');
    const r = top(s);
    expect(r.handled).toBe(true);
    expect(r.state.pendingResolutionCast).toBeFalsy();
    expect(names(r.state.ai2Library).sort()).toEqual(['Colossal Dreadmaw', 'Forest']);
    expect(r.state.stack).toEqual([]);
  });
  it('Monstrous Vortex discovers the mana value of the big creature spell', () => {
    const vortex = pushSpellToStack(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [card('Monstrous Vortex')], ai2Library: deck('Serra Angel', 'Island') }),
      { instanceId: 'stack_maw', card: card('Colossal Dreadmaw'), controller: 'ai2', castFrom: 'hand' }, ctx()).state;
    expect(vortex.stack.at(-1).card.name).toMatch(/Monstrous Vortex/);
    const v = top(vortex);
    expect(v.state.logHistory.some(l => /discovers 6/.test(l))).toBe(true);
    // The free Serra Angel is a 4/4: no second Vortex trigger.
    expect(v.state.stack.filter(i => /Monstrous Vortex/.test(i.card.name))).toHaveLength(0);
  });
  it('Pantlaza: every Dinosaur triggers, one discover a turn, the larger one waited for; the human is asked', () => {
    const pantlaza = card('Pantlaza, Sun-Favored'), dino = card('Regisaur Alpha');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [pantlaza], ai2Hand: [dino], ai2Library: deck('Opt', 'Island', 'Opt', 'Island') });
    const entered = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: dino.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    const pantlazaItem = entered.stack.find(i => /Pantlaza/.test(i.card.name));
    expect(pantlazaItem).toBeTruthy();
    // A +1/+1 counter lands on the Dinosaur before the trigger resolves.
    const grown = { ...entered, ai2Battlefield: entered.ai2Battlefield.map(c => c.instanceId === dino.instanceId ? { ...c, counters: { '+1/+1': 1 } } : c) };
    const onTop = { ...grown, stack: [...grown.stack.filter(i => i !== pantlazaItem), pantlazaItem] };
    const p = top(onTop);
    // Its X reads the entering Dinosaur as it is: 4 printed toughness, +1 counter.
    expect(p.state.logHistory.some(l => /discovers 5/.test(l))).toBe(true);
    // A second Dinosaur triggers, and its discover is spent for the turn.
    const second = card('Regisaur Alpha');
    const again = applyMutations({ ...p.state, stack: [], pendingResolutionCast: null, ai2Hand: [second] },
      [{ type: 'MOVE_CARD', cardId: second.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    const secondItem = again.stack.find(i => /Pantlaza/.test(i.card.name));
    expect(secondItem).toBeTruthy();
    const spent = top({ ...again, stack: [...again.stack.filter(i => i !== secondItem), secondItem] });
    expect(spent.state.logHistory.at(-2) + spent.state.logHistory.at(-1)).toMatch(/already discovered this turn/);
    // The practice seat waits for the larger of two pending discovers.
    const small = { ...pantlazaItem, instanceId: 'stack_small', triggerContext: { ...pantlazaItem.triggerContext, subject: { ...pantlazaItem.triggerContext.subject, instanceId: 'gone_1', toughness: '3' } } };
    const waits = top({ ...entered, stack: [pantlazaItem, small] });
    expect(waits.state.logHistory.at(-2) + waits.state.logHistory.at(-1)).toMatch(/a larger discover waits/);
    // The human is asked; declining keeps the turn's discover.
    const hp = card('Pantlaza, Sun-Favored', 'player'), hdino = card('Regisaur Alpha', 'player');
    const h0 = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', playerBattlefield: [hp], playerHand: [hdino],
      playerLibrary: deck('Opt', 'Island').map(c => ({ ...c, owner: 'player', instanceId: c.instanceId.replace(/^ai2/, 'player') })) }), 'player');
    const hEntered = applyMutations(h0, [{ type: 'MOVE_CARD', cardId: hdino.instanceId, to: 'battlefield', controller: 'player' }], 'player', { ...ctx(), forceStackTriggers: true });
    const hItem = hEntered.stack.find(i => /Pantlaza/.test(i.card.name));
    const asked = top({ ...hEntered, stack: [...hEntered.stack.filter(i => i !== hItem), hItem] });
    const q = asked.state.pendingResolutionChoice;
    expect(q.labels).toEqual(['Discover 4', 'Decline']);
    const declined = resumeRequest(asked.state, JSON.parse(JSON.stringify(q)), 1, ctx()).state;
    expect(declined.stack.some(i => i.instanceId === hItem.instanceId)).toBe(false);
    expect(declined.playerBattlefield.find(c => c.instanceId === hp.instanceId).discoveredTurn).toBeUndefined();
    const taken = resumeRequest(asked.state, JSON.parse(JSON.stringify(q)), 0, ctx()).state;
    expect(taken.pendingResolutionCast).toMatchObject({ controller: 'player', discover: { amount: 4, candidateName: 'Opt' } });
  });
  it('Hit the Mother Lode discovers 10 and makes a tapped Treasure for each mana value below 10', () => {
    const lode = card('Hit the Mother Lode');
    const s = pushSpellToStack(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Library: deck('Forest', 'Opt', 'Island') }),
      { instanceId: 'stack_lode', card: lode, controller: 'ai2', castFrom: 'hand' }, ctx()).state;
    const r = top(s);
    const treasures = r.state.ai2Battlefield.filter(c => /Treasure/.test(c.typeLine || ''));
    expect(treasures).toHaveLength(9);
    expect(treasures.every(t => t.tapped)).toBe(true);
    expect(names(r.state.ai2Graveyard)).toContain('Hit the Mother Lode');
  });
});

describe('145: granted cascade', () => {
  it('Imoti gives a spell of mana value 6 or more cascade; Zhulodok gives a colourless one from the hand two', () => {
    const lib = deck('Island', 'Island', 'Island', 'Island', 'Island', 'Island');
    const cast = (permanent, spell, from = 'hand') => pushSpellToStack(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [card(permanent)], ai2Library: lib }),
      { instanceId: 'stack_x', card: card(spell), controller: 'ai2', castFrom: from }, ctx()).state.stack.filter(i => /Cascade$/.test(i.card.name)).length;
    expect(cast('Imoti, Celebrant of Bounty', 'Craterhoof Behemoth')).toBe(1);
    expect(cast('Imoti, Celebrant of Bounty', 'Serra Angel')).toBe(0);
    expect(cast('Zhulodok, Void Gorger', 'Kozilek, Butcher of Truth')).toBe(2);
    expect(cast('Zhulodok, Void Gorger', 'Kozilek, Butcher of Truth', 'graveyard')).toBe(0);
    expect(cast('Zhulodok, Void Gorger', 'Craterhoof Behemoth')).toBe(0);
  });
});

describe('145: the review', () => {
  // EDHREC cluster 541 reads the qualifier on the permanent it names: the
  // cast trigger, heard only for a cast that spent mana Tecutlan produced.
  it('Tecutlan\'s "using mana produced by Tecutlan" is read on Tecutlan itself, and stays the enactor\'s on a permanent it does not name', () => {
    const tecutlan = { instanceId: 'x', name: 'Tecutlan, the Searing Rift', typeLine: 'Legendary Land — Cave', keywords: [],
      rulesText: '{T}: Add {R}.\nWhenever you cast a permanent spell using mana produced by Tecutlan, discover X, where X is that spell\'s mana value.' };
    const trigger = compileAbilities(tecutlan).find(a => a.kind === 'triggered');
    expect([trigger.trigger, trigger.manaProducedBySelf, trigger.effects.map(e => e.kind)]).toEqual(['Whenever you cast a permanent spell', true, ['discover']]);
    const other = compileAbilities({ ...tecutlan, name: 'Some Other Land' }).find(a => a.kind === 'triggered');
    expect([other.manaProducedBySelf, other.effects.map(e => e.kind)]).toEqual([undefined, ['unparsed']]);
  });
  it('a copy of Hit the Mother Lode discovers too, and is not filed', () => {
    const copy = { ...card('Hit the Mother Lode'), isCopy: true };
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Library: deck('Forest', 'Opt', 'Island'),
      stack: [{ instanceId: 'stack_copy', card: copy, controller: 'ai2' }] });
    const r = top(s);
    expect(r.handled).toBe(true);
    expect(r.state.ai2Battlefield.filter(c => /Treasure/.test(c.typeLine || ''))).toHaveLength(9);
    expect(names(r.state.ai2Graveyard)).not.toContain('Hit the Mother Lode');
    expect(r.state.stack.some(i => i.instanceId === 'stack_copy')).toBe(false);
  });
  // A cast by `who` of `spell` with `permanent` out: the triggers it stacks.
  const castWith = (permanent, spell, who = 'ai2') => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [card(permanent)], ai2Library: deck('Island', 'Island', 'Island', 'Island') });
    return pushSpellToStack(s, { instanceId: 'stack_cast', card: card(spell, who), controller: who, castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
  };
  const triggersOf = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
  it('Up the Beanstalk: its entry and each spell of mana value 5 or more its controller casts, once each', () => {
    const beanstalk = card('Up the Beanstalk');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Hand: [beanstalk], ai2Library: deck('Island', 'Island') });
    const entered = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: beanstalk.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    expect(triggersOf(entered, 'Up the Beanstalk')).toHaveLength(1);
    const drew = top({ ...entered, stack: triggersOf(entered, 'Up the Beanstalk') });
    expect(drew.state.ai2Hand).toHaveLength(1);
    expect(triggersOf(castWith('Up the Beanstalk', 'Craterhoof Behemoth'), 'Up the Beanstalk')).toHaveLength(1);
    expect(triggersOf(castWith('Up the Beanstalk', 'Grizzly Bears'), 'Up the Beanstalk')).toHaveLength(0);
    expect(triggersOf(castWith('Up the Beanstalk', 'Craterhoof Behemoth', 'ai3'), 'Up the Beanstalk')).toHaveLength(0);
  });
  it('the Unsealings read "4, 5, or 6" as three numbers and "7 or greater" as a range', () => {
    const kozilek = compileAbilities({ ...card("Kozilek's Unsealing"), instanceId: 'x' }).filter(a => a.kind === 'triggered');
    expect(kozilek.map(a => a.trigger)).toEqual(['Whenever you cast a creature spell with mana value 4, 5, or 6', 'Whenever you cast a creature spell with mana value 7 or greater']);
    expect(kozilek.map(a => a.effects.map(e => e.kind))).toEqual([['token'], ['draw']]);
    const k = spell => triggersOf(castWith("Kozilek's Unsealing", spell), "Kozilek's Unsealing").map(i => i.card.ability.trigger);
    expect(k('Grizzly Bears')).toEqual([]);
    expect(k('Serra Angel')).toEqual(['Whenever you cast a creature spell with mana value 4, 5, or 6']);
    expect(k('Craterhoof Behemoth')).toEqual(['Whenever you cast a creature spell with mana value 7 or greater']);
    const spawned = top(castWith("Kozilek's Unsealing", 'Serra Angel'));
    expect(spawned.state.ai2Battlefield.filter(c => c.isToken && /Eldrazi Spawn/.test(c.name))).toHaveLength(2);
    const sarkhan = spell => triggersOf(castWith("Sarkhan's Unsealing", spell), "Sarkhan's Unsealing").map(i => i.card.ability.trigger);
    expect(sarkhan('Grizzly Bears')).toEqual([]);
    expect(sarkhan('Serra Angel')).toEqual(['Whenever you cast a creature spell with power 4, 5, or 6']);
    expect(sarkhan('Colossal Dreadmaw')).toEqual(['Whenever you cast a creature spell with power 4, 5, or 6']);
  });
  it('Digsite Conservator\'s "you may pay {4}. If you do, discover 4." is no pay gate: nothing is paid into nothing', () => {
    const trigger = compileAbilities({ ...card('Digsite Conservator'), instanceId: 'x' }).find(a => a.kind === 'triggered');
    expect(solePayGateShape(trigger)).toBeNull();
    expect(soleMayGateShape(trigger)).toBeNull();
    expect(decisionServedTrigger(trigger)).toBe(false);
  });
  it('an activated discover: Quintorius Kand\'s −3 and Buried Treasure from the graveyard', () => {
    const activated = (name, test) => compileAbilities({ ...card(name), instanceId: 'x' }).find(a => ['activated', 'loyalty'].includes(a.kind) && test(a));
    const minus = activated('Quintorius Kand', a => (a.effects || []).some(e => e.kind === 'discover'));
    expect(minus.effects).toEqual([expect.objectContaining({ kind: 'discover', amount: 4 })]);
    expect(decisionServedActivated(minus)).toBe(true);
    const quintorius = card('Quintorius Kand');
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [quintorius], ai2Library: deck('Craterhoof Behemoth', 'Island', 'Opt', 'Island'),
      stack: [{ instanceId: 'st_q', controller: 'ai2', card: { ...quintorius, isAbility: true, ability: minus, originalCard: quintorius, sourceId: quintorius.instanceId } }] });
    const r = top(s);
    expect(r.state.logHistory.some(l => /Quintorius Kand.*discovers 4 — exiles "Craterhoof Behemoth", "Island", "Opt"/.test(l))).toBe(true);
    // Opt is cast from exile, which is Quintorius's own cast trigger — read
    // since cluster 158 ("… deals 2 damage to each opponent and you gain 2
    // life"), so it resolves as the spell is cast.
    expect(r.state.stack.map(i => i.card.name)).toEqual(['Opt']);
    expect([r.state.playerLife, r.state.aiLife, r.state.ai2Life, r.state.ai3Life]).toEqual([38, 38, 42, 38]);
    expect(r.state.ai2Battlefield.map(c => c.name)).toContain('Quintorius Kand');
    const buried = card('Buried Treasure');
    const fromGrave = activated('Buried Treasure', a => (a.effects || []).some(e => e.kind === 'discover'));
    expect(fromGrave.effects).toEqual([expect.objectContaining({ kind: 'discover', amount: 5 })]);
    const g = top(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Library: deck('Island', 'Murder'),
      stack: [{ instanceId: 'st_b', controller: 'ai2', card: { ...buried, isAbility: true, ability: fromGrave, originalCard: buried, sourceId: buried.instanceId } }] }));
    expect(names(g.state.ai2Hand)).toEqual(['Murder']);
  });
  it('Pantlaza\'s once stays spent for its waiting trigger after Pantlaza leaves', () => {
    const pantlaza = card('Pantlaza, Sun-Favored'), a = card('Regisaur Alpha'), b = card('Regisaur Alpha');
    const s0 = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [pantlaza], ai2Hand: [a, b], ai2Library: deck('Opt', 'Island', 'Opt', 'Island') });
    const entered = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: a.instanceId, to: 'battlefield', controller: 'ai2' },
      { type: 'MOVE_CARD', cardId: b.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2', { ...ctx(), forceStackTriggers: true });
    const mine = entered.stack.filter(i => /Pantlaza/.test(i.card.name));
    expect(mine).toHaveLength(2);
    // Pantlaza is bounced; its two triggers wait.
    const bounced = { ...entered, stack: mine, ai2Battlefield: entered.ai2Battlefield.filter(c => c.instanceId !== pantlaza.instanceId), ai2Hand: [pantlaza] };
    const first = top(bounced);
    expect(first.state.logHistory.some(l => /discovers 4/.test(l))).toBe(true);
    const rest = { ...first.state, stack: first.state.stack.filter(i => /Pantlaza/.test(i.card.name)), pendingResolutionCast: null };
    expect(rest.stack).toHaveLength(1);
    const second = top(rest);
    expect(second.state.logHistory.slice(rest.logHistory.length).some(l => /already discovered this turn/.test(l))).toBe(true);
    expect(second.state.pendingResolutionCast).toBeFalsy();
  });
});

