// EDHREC cluster 181 — spell sentences: Stubborn Denial's Ferocious "counter
// that spell instead", Dark Deal's "that many cards minus one", the
// shuffle-and-redraw wheels (Winds of Change, Echo of Eons, Timetwister),
// Debt to the Deathless's "two times X", Earthquake and Hurricane, and Step
// Through's two bounced targets and Wizardcycling. Every oracle string is real
// Scryfall text (fixtures/edhrec-spells-181.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spells-181.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const item = (spell, side, extra = {}) => ({ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, countered: false, ...extra });
const cast = (state, spell, side, extra = {}) => {
  const top = item(spell, side, extra);
  const r = resolveScriptedItem({ ...state, stack: [...(state.stack || []), top] }, top, { forceStackTriggers: true });
  expect(r.handled).toBe(true);
  return r.state;
};
const cards = (n, name, side) => Array.from({ length: n }, () => card(name, side));

describe('counters and wheels', () => {
  it('Stubborn Denial counters outright with a 4-power creature, and asks {1} without one', () => {
    const bolt = item(card('Lightning Bolt', 'ai'), 'ai', { targetCardId: 'player' });
    const base = { aiBattlefield: [card('Forest', 'ai')], stack: [bolt] };
    const ferocious = cast(fourSeatState({ ...base, playerBattlefield: [card('Consecrated Sphinx', 'player')] }), card('Stubborn Denial', 'player'), 'player', { targetCardId: bolt.instanceId });
    expect(ferocious.stack.some(i => i.instanceId === bolt.instanceId)).toBe(false);
    expect(ferocious.aiBattlefield[0].tapped).toBe(false);
    const taxed = cast(fourSeatState(base), card('Stubborn Denial', 'player'), 'player', { targetCardId: bolt.instanceId });
    expect(taxed.stack.some(i => i.instanceId === bolt.instanceId)).toBe(true);
    expect(taxed.aiBattlefield[0].tapped).toBe(true);
  });
  it('Dark Deal: every hand is discarded and each player draws that many minus one', () => {
    const s = fourSeatState({ playerHand: cards(3, 'Forest', 'player'), aiHand: cards(1, 'Forest', 'ai'),
      playerLibrary: cards(5, 'Island', 'player'), aiLibrary: cards(5, 'Island', 'ai'), ai2Library: cards(5, 'Island', 'ai2'), ai3Library: cards(5, 'Island', 'ai3') });
    const done = cast(s, card('Dark Deal', 'player'), 'player');
    expect([done.playerHand.length, done.aiHand.length, done.ai2Hand.length]).toEqual([2, 0, 0]);
    expect(done.playerHand.every(c => c.name === 'Island')).toBe(true);
    expect(done.playerGraveyard.filter(c => c.name === 'Forest')).toHaveLength(3);
  });
  it('Winds of Change shuffles each hand away and draws that many', () => {
    const s = fourSeatState({ playerHand: cards(2, 'Forest', 'player'), aiHand: cards(3, 'Forest', 'ai'), playerLibrary: cards(4, 'Island', 'player'), aiLibrary: cards(4, 'Island', 'ai') });
    const done = cast(s, card('Winds of Change', 'player'), 'player');
    expect([done.playerHand.length, done.aiHand.length]).toEqual([2, 3]);
    expect([done.playerLibrary.length, done.aiLibrary.length]).toEqual([4, 4]);
    expect(done.playerGraveyard.map(c => c.name)).toEqual(['Winds of Change']);
  });
  it('Timetwister and Echo of Eons: hand and graveyard into the library, then seven', () => {
    for (const name of ['Timetwister', 'Echo of Eons']) {
      const s = fourSeatState({ playerHand: cards(1, 'Forest', 'player'), playerGraveyard: cards(2, 'Forest', 'player'), playerLibrary: cards(5, 'Island', 'player'),
        aiLibrary: cards(8, 'Island', 'ai'), ai2Library: cards(8, 'Island', 'ai2'), ai3Library: cards(8, 'Island', 'ai3') });
      const done = cast(s, card(name, 'player'), 'player');
      expect(done.playerHand, name).toHaveLength(7);
      expect(done.playerLibrary.length + done.playerHand.length, name).toBe(8);
      expect(done.aiHand, name).toHaveLength(7);
      expect(done.playerGraveyard.map(c => c.name), name).toEqual([name]);
    }
  });
});

describe('damage, drains and bounces', () => {
  it('Debt to the Deathless drains two times X from each opponent', () => {
    const done = cast(fourSeatState(), card('Debt to the Deathless', 'player', { xValue: 3 }), 'player');
    expect([done.aiLife, done.ai2Life, done.ai3Life, done.playerLife]).toEqual([34, 34, 34, 58]);
  });
  it('Earthquake hits every creature without flying and every player; Hurricane the fliers', () => {
    const bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai2');
    const s = fourSeatState({ aiBattlefield: [bears], ai2Battlefield: [angel] });
    const quake = cast(s, card('Earthquake', 'player', { xValue: 2 }), 'player');
    expect(quake.aiGraveyard.map(c => c.name)).toContain('Grizzly Bears');
    expect(quake.ai2Battlefield.find(c => c.instanceId === angel.instanceId).damageMarked || 0).toBe(0);
    expect([quake.playerLife, quake.aiLife, quake.ai2Life, quake.ai3Life]).toEqual([38, 38, 38, 38]);
    const storm = cast(s, card('Hurricane', 'player', { xValue: 4 }), 'player');
    expect(storm.ai2Graveyard.map(c => c.name)).toContain('Serra Angel');
    expect(storm.aiBattlefield.map(c => c.name)).toContain('Grizzly Bears');
  });
  it('Step Through returns two target creatures to their owners\' hands; Wizardcycling searches for a Wizard', () => {
    const bears = card('Grizzly Bears', 'ai'), angel = card('Serra Angel', 'ai2');
    const done = cast(fourSeatState({ aiBattlefield: [bears], ai2Battlefield: [angel] }), card('Step Through', 'player'), 'player', { targetCardIds: [bears.instanceId, angel.instanceId] });
    expect([done.aiHand.map(c => c.name), done.ai2Hand.map(c => c.name)]).toEqual([['Grizzly Bears'], ['Serra Angel']]);
    const cycling = compileAbilities(card('Step Through', 'player')).find(a => a.keyword === 'landcycling');
    expect(cycling.effects[0].filter).toEqual(expect.objectContaining({ subtypes: ['wizard'] }));
  });
});
