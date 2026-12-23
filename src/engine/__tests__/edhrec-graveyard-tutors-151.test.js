// EDHREC cluster 151 — graveyard tutors: Unmarked Grave's "nonlegendary"
// search filter; the split searches (engine/splitSearch.js — Final Parting,
// Jarad's Orders, Intuition, Gifts Ungiven, Oriq Loremage); Fauna Shaman's
// typed discard cost; Old Stickfingers' "reveal until X creature cards".
// Every oracle string is real Scryfall text
// (fixtures/edhrec-graveyard-tutors-151.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-graveyard-tutors-151.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, matchesSearchFilter, decisionServedActivated, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { applyMutations } from '../mutations';
import { validateCosts, candidatesFor } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const library = side => [card('Grizzly Bears', side), card('Colossal Dreadmaw', side), card('Lightning Bolt', side), card('Teysa Karlov', side), card('Forest', side)];
const cast = (s, name, side, targetCardId = null) => {
  const spell = card(name, side);
  return { ...s, stack: [{ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, ...(targetCardId ? { targetCardId } : {}) }] };
};
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), ctx); expect(r.handled).toBe(true); return r.state; };
const answer = (s, ids) => resumeRequest(s, JSON.parse(JSON.stringify(s.pendingResolutionChoice)), ids, ctx).state;

describe('Unmarked Grave', () => {
  it('searches for a nonlegendary card only', () => {
    const spell = compiledSpellEffects(card('Unmarked Grave', 'ai'))[0].effects[0];
    expect(spell).toMatchObject({ kind: 'search', filter: { any: true, nonlegendary: true }, destination: 'graveyard' });
    expect(matchesSearchFilter(card('Teysa Karlov', 'ai'), spell.filter)).toBe(false);
    expect(matchesSearchFilter(card('Colossal Dreadmaw', 'ai'), spell.filter)).toBe(true);
  });
});

describe('the split searches', () => {
  it('Final Parting for an engine seat: its two costliest, the cheaper to hand, the costlier to the graveyard', () => {
    const s = cast(fourSeatState({ ai2Library: library('ai2') }), 'Final Parting', 'ai2');
    const done = resolve(s);
    expect(names(done.ai2Graveyard)).toEqual(['Colossal Dreadmaw', 'Final Parting']);
    expect(names(done.ai2Hand)).toEqual(['Teysa Karlov']);
    expect(done.ai2Library).toHaveLength(3);
    expect(done.logHistory.some(l => /\[Search\] "Final Parting": AI2 puts a card into their hand and "Colossal Dreadmaw" into their graveyard\./.test(l))).toBe(true);
  });
  it.each(['ai2', 'player'])('Final Parting reveals nothing: no line names the card %s put into its hand', side => {
    let s = cast(fourSeatState({ [side + 'Library']: library(side) }), 'Final Parting', side);
    if (side === 'player') { s = resolve(human(s, 'player')); s = answer(s, s.playerLibrary.filter(c => ['Teysa Karlov', 'Colossal Dreadmaw'].includes(c.name)).map(c => c.instanceId)); s = answer(s, [s.playerLibrary.find(c => c.name === 'Teysa Karlov').instanceId]); }
    else s = resolve(s);
    expect(names(s[side + 'Hand'])).toEqual(['Teysa Karlov']);
    expect(s.logHistory.join('\n')).toContain('Colossal Dreadmaw');
    expect(s.logHistory.join('\n')).not.toContain('Teysa Karlov');
  });
  it("Jarad's Orders reveals both, so its lines name the card that reaches the hand", () => {
    const s = resolve(cast(fourSeatState({ ai2Library: library('ai2') }), "Jarad's Orders", 'ai2'));
    expect(s.ai2Hand).toHaveLength(1);
    expect(s.logHistory.join('\n')).toContain(s.ai2Hand[0].name);
  });
  it('Jarad\'s Orders for the human: search up to two creatures, then choose which reaches the hand', () => {
    let s = human(cast(fourSeatState({ activePlayer: 'player', playerLibrary: library('player') }), "Jarad's Orders", 'player'), 'player');
    s = resolve(s);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2 });
    expect(names(s.pendingResolutionChoice.cards)).toEqual(['Colossal Dreadmaw', 'Grizzly Bears', 'Teysa Karlov']);
    const pick = s.playerLibrary.filter(c => ['Grizzly Bears', 'Colossal Dreadmaw'].includes(c.name)).map(c => c.instanceId);
    s = answer(s, pick);
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1 });
    s = answer(s, [s.playerLibrary.find(c => c.name === 'Grizzly Bears').instanceId]);
    expect(names(s.playerHand)).toEqual(['Grizzly Bears']);
    expect(names(s.playerGraveyard)).toEqual(['Colossal Dreadmaw', "Jarad's Orders"]);
    expect(s.stack).toEqual([]);
  });
  it('Intuition targets an opponent, who chooses the one card that reaches the hand', () => {
    const spec = compiledSpellTargetSpec(card('Intuition', 'ai'));
    expect(spec).toMatchObject({ zone: 'players', opponentOnly: true });
    // The engine searcher finds its three costliest; an engine opponent gives
    // the caster the cheapest of them.
    const s = cast(fourSeatState({ ai2Library: library('ai2') }), 'Intuition', 'ai2', 'ai3');
    const done = resolve(s);
    expect(names(done.ai2Hand)).toEqual(['Grizzly Bears']);
    expect(names(done.ai2Graveyard)).toEqual(['Colossal Dreadmaw', 'Intuition', 'Teysa Karlov']);
    // A human opponent is asked.
    let asked = human(cast(fourSeatState({ ai2Library: library('ai2') }), 'Intuition', 'ai2', 'player'), 'player');
    asked = resolve(asked);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1 });
    asked = answer(asked, [asked.pendingResolutionChoice.cards.find(c => c.name === 'Colossal Dreadmaw').instanceId]);
    expect(names(asked.ai2Hand)).toEqual(['Colossal Dreadmaw']);
  });
  it('Gifts Ungiven: different names, and the opponent sends two to the graveyard', () => {
    const lib = [...library('ai2'), card('Colossal Dreadmaw', 'ai2')];
    const done = resolve(cast(fourSeatState({ ai2Library: lib }), 'Gifts Ungiven', 'ai2', 'ai'));
    const found = [...done.ai2Hand, ...done.ai2Graveyard.filter(c => c.name !== 'Gifts Ungiven')];
    expect(new Set(found.map(c => c.name)).size).toBe(4);
    expect(names(done.ai2Graveyard)).toEqual(['Colossal Dreadmaw', 'Gifts Ungiven', 'Teysa Karlov']);
    // A spell whose target opponent has left finds nothing.
    const gone = resolve(cast(fourSeatState({ ai2Library: library('ai2'), seats: { ...fourSeatState().seats, ai: { kind: 'ai', eliminated: true } } }), 'Gifts Ungiven', 'ai2', 'ai'));
    expect(gone.ai2Hand).toEqual([]);
  });
  it('Oriq Loremage: the found card to the graveyard, a counter when it was an instant or sorcery', () => {
    const oriq = card('Oriq Loremage', 'ai');
    const ability = compileAbilities(oriq).find(a => a.kind === 'activated');
    expect(decisionServedActivated(ability)).toBe(true);
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [oriq], aiLibrary: [card('Lightning Bolt', 'ai'), card('Forest', 'ai')] });
    const act = fromView(applyAiAction(viewFor(s, 'ai'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: oriq.instanceId, abilityId: ability.id }, 'ai', 'ai'), ctx).state, 'ai');
    const done = resolve(act);
    expect(names(done.aiGraveyard)).toEqual(['Lightning Bolt']);
    expect(done.aiBattlefield.find(c => c.name === 'Oriq Loremage').counters).toMatchObject({ '+1/+1': 1 });
  });
});

describe('Fauna Shaman\'s typed discard cost', () => {
  it('asks for a creature card, and refuses a hand without one', () => {
    const shaman = card('Fauna Shaman', 'ai');
    const ability = compileAbilities(shaman).find(a => a.kind === 'activated');
    expect(ability.costs).toEqual(expect.arrayContaining([{ kind: 'discard', amount: 1, filter: 'creature' }]));
    const noCreature = fourSeatState({ activePlayer: 'ai', aiBattlefield: [shaman], aiHand: [card('Forest', 'ai')], aiManaPool: { G: 1 } });
    expect(validateCosts(ability, shaman, noCreature, 'ai').ok).toBe(false);
    const withCreature = fourSeatState({ activePlayer: 'ai', aiBattlefield: [shaman], aiHand: [card('Forest', 'ai'), card('Grizzly Bears', 'ai')], aiManaPool: { G: 1 } });
    expect(validateCosts(ability, shaman, withCreature, 'ai').ok).toBe(true);
    const discard = ability.costs.find(c => c.kind === 'discard');
    expect(names(candidatesFor(withCreature, 'ai', discard, shaman))).toEqual(['Grizzly Bears']);
  });
});

describe('Old Stickfingers', () => {
  it('reveals until X creature cards: those to the graveyard, the rest to the bottom', () => {
    const sticks = card('Old Stickfingers', 'ai', { xValue: 2 });
    const trigger = compileAbilities(sticks).find(a => a.kind === 'triggered');
    const lib = [card('Forest', 'ai'), card('Grizzly Bears', 'ai'), card('Lightning Bolt', 'ai'), card('Colossal Dreadmaw', 'ai'), card('Teysa Karlov', 'ai')];
    const s = fourSeatState({ aiLibrary: lib });
    const done = applyMutations(s, toMutations(trigger, { state: s, controller: 'ai', sourceCard: sticks }), 'ai', ctx);
    expect(names(done.aiGraveyard)).toEqual(['Colossal Dreadmaw', 'Grizzly Bears']);
    expect(done.aiLibrary[0].name).toBe('Teysa Karlov');
    expect(names(done.aiLibrary.slice(1))).toEqual(['Forest', 'Lightning Bolt']);
  });
});
