// 0.101 — what the table says when a card's effect did not happen
// (unreadNotices.js, through the real `resolveWithFallback`). The mana used to
// be spent with no sign but a log line that read like success.

import { describe, it, expect } from 'vitest';
import { resolveWithFallback } from '../resolution';
import { finishByHand, newNotices, publicName, effectText } from '../unreadNotices';
import { compileAbilities } from '../abilities';
import { twoSeatState, perm, bear } from './deckd.fixture';

const mindMeld = perm('player', 'meld', 'Vulcan Mind-Meld', 'Sorcery', { manaCost: '{U}', rulesText: 'Target opponent looks at the top card of your library, then exiles it face down. You look at the top two cards of their library, then exile them face down.' });
const divination = perm('player', 'div', 'Divination', 'Sorcery', { manaCost: '{2}{U}', rulesText: 'Draw two cards.' });
const queen = perm('player', 'queen', 'The Borg Queen', 'Legendary Artifact Creature — Borg Noble', {
  power: '4', toughness: '4', rulesText: 'Whenever The Borg Queen enters or attacks, target opponent exiles cards from the top of their library until they exile a creature card. Assimilate that card. They put the rest on the bottom in a random order.' });
const cast = card => ({ instanceId: `stack_${card.instanceId}`, controller: 'player', card, targetCardId: null });
const trigger = (source, id = 'stack_t') => ({ instanceId: id, controller: 'player', isTrigger: true, card: { name: `${source.name} ETB Trigger`, typeLine: 'Triggered Ability', isTrigger: true,
  originalCard: source, ability: compileAbilities(source).find(a => a.kind === 'triggered') } });
const table = (item, over = {}) => twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', stack: [item], playerBattlefield: [queen], ...over });
const settle = (item, ctx, over) => resolveWithFallback(table(item, over), item, ctx);
const texts = state => (state.unreadNotices || []).map(n => n.text);

describe('Practice Mode (no AI to ask)', () => {
  it('a spell says it did nothing, in the notice and the log, and still goes to the graveyard', () => {
    const next = settle(cast(mindMeld), { reason: 'noAi' });
    expect(texts(next)).toEqual(['The game can\'t read "Vulcan Mind-Meld" yet, so it did nothing.']);
    expect(next.logHistory.at(-1)).toBe(texts(next)[0]);
    expect(next.logHistory.some(l => /^\[Enactor\]/.test(l))).toBe(false);
    expect(next.playerGraveyard.map(c => c.name)).toEqual(['Vulcan Mind-Meld']);
    expect(next.stack).toEqual([]);
  });
  it('an unread trigger names the card once a game; a later one is only logged', () => {
    const first = settle(trigger(queen), { reason: 'noAi' });
    const text = 'The game can\'t read this effect of "The Borg Queen" yet, so it was skipped.';
    expect(texts(first)).toEqual([text]);
    const again = trigger(queen, 'stack_t2');
    const second = resolveWithFallback({ ...first, turnNumber: 7, stack: [again] }, again, { reason: 'noAi' });
    expect(texts(second)).toEqual([text]);
    expect(second.logHistory.filter(l => l === text)).toHaveLength(2);
  });
  it('a face-down card is never named', () => {
    const hidden = { ...queen, faceDown: true };
    const next = settle(trigger(hidden), { reason: 'noAi' }, { playerBattlefield: [hidden] });
    expect(texts(next)).toEqual(["The game can't read this effect of a face-down card yet, so it was skipped."]);
    expect(publicName(trigger(hidden))).toBeNull();
  });
  it('a countered spell, a permanent and a spell with nothing to do say nothing', () => {
    expect(texts(settle({ ...cast(mindMeld), countered: true }, { reason: 'noAi' }))).toEqual([]);
    expect(texts(settle(cast(bear('player', 'b')), { reason: 'noAi' }))).toEqual([]);
    const murder = perm('player', 'murder', 'Murder', 'Instant', { manaCost: '{1}{B}{B}', rulesText: 'Destroy target creature.' });
    expect(texts(settle({ ...cast(murder), targetCardId: 'ai_gone' }, { reason: 'noAi' }))).toEqual([]);
  });
});

describe('an AI that gave no usable answer', () => {
  it('says the card did nothing and that Undo brings it back', () => {
    expect(texts(settle(cast(mindMeld), {}))).toEqual(['The AI couldn\'t work out "Vulcan Mind-Meld", so it did nothing. Undo puts it back on the stack.']);
    expect(texts(settle(trigger(queen), {}))).toEqual(['The AI couldn\'t work out an effect of "The Borg Queen", so it was skipped. Undo puts it back on the stack.']);
  });
  it('says so for a card the engine reads too, when it was left to the AI', () => {
    const library = ['a', 'b', 'c'].map(id => bear('player', id));
    expect(texts(settle(cast(divination), {}, { playerLibrary: library }))).toHaveLength(1);
  });
});

describe('by hand', () => {
  it('opens the panel with the card and its text, and gives no notice', () => {
    const next = settle(cast(mindMeld), { reason: 'byHand' });
    expect(next.byHand).toEqual({ id: 'stack_player_meld', name: 'Vulcan Mind-Meld', text: mindMeld.rulesText });
    expect(next.unreadNotices || []).toEqual([]);
    expect(next.logHistory.at(-1)).toMatch(/PLAYER resolves "Vulcan Mind-Meld" by hand/);
    expect(next.playerGraveyard.map(c => c.name)).toEqual(['Vulcan Mind-Meld']);
  });
  it('one ability shows its own line only, and does not claim nothing happened', () => {
    const slinger = perm('player', 'sling', 'Fireslinger', 'Creature — Human Wizard', { rulesText: 'Flying\n{T}: This creature deals 1 damage to any target and 1 damage to you.' });
    const item = { instanceId: 'stack_a', controller: 'player', isAbility: true, card: { name: 'Fireslinger Ability', typeLine: 'Activated Ability', isAbility: true, originalCard: slinger, ability: compileAbilities(slinger).find(a => a.kind === 'activated') } };
    expect(effectText(item)).toBe('{T}: This creature deals 1 damage to any target and 1 damage to you.');
    const next = settle(item, { reason: 'byHand' });
    expect(next.byHand).toMatchObject({ name: 'Fireslinger', text: effectText(item) });
    expect(next.logHistory.join('\n')).not.toMatch(/nothing happened/);
  });
  it('Done closes it with a new stack, which wakes the loops that waited', () => {
    const open = settle(cast(mindMeld), { reason: 'byHand' });
    const closed = finishByHand(open);
    expect(closed.byHand).toBeNull();
    expect(closed.stack).not.toBe(open.stack);
    expect(finishByHand(closed)).toBe(closed);
  });
});

describe('which notices are new', () => {
  it('only the ones since the last look, from this turn', () => {
    const state = { turnNumber: 5, unreadNotices: [{ id: 1, text: 'a', turn: 3 }, { id: 2, text: 'b', turn: 5 }, { id: 3, text: 'c', turn: 5 }] };
    expect(newNotices(2, state).map(n => n.text)).toEqual(['c']);
    expect(newNotices(0, state).map(n => n.text)).toEqual(['b', 'c']);
    expect(newNotices(0, {})).toEqual([]);
  });
});
