// 0.102 — a trigger whose words the engine cannot read, at the table. Nobody
// may carry out its effect as if it had triggered: an AI is asked first whether
// it did, and in Practice Mode the table says once that it cannot tell, then
// leaves the player in peace and the menu item to do it by hand.
import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { oncePerTurnSpent } from '../abilityTriggers';
import { emitEvent, pushSpellToStack } from '../events';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { triggersByHandFrom } from '../untoldTriggers';
import { announcedTriggerSpec } from '../zoneTargets';
import { quietTrigger, isQuietTrigger, wakeTriggers } from '../quietTriggers';
import { applyEnactorResolution, resolveScriptedItem, resolveWithFallback } from '../resolution';
import { isUnreadItem } from '../unreadEffects';
import { triggerByHand, openTriggerByHand } from '../unreadNotices';
import { cardMenuModel } from '../../components/cardMenuModel';
import { compileEnactResolutionPrompt } from '../../services/gemini';
import { fourSeatState, twoSeatState, perm, bear } from './deckd.fixture';

const LINE = 'Whenever this creature attacks while the moon is gribbled, draw two cards.';
const dancer = (owner, over = {}) => perm(owner, 'dancer', 'Moon Dancer', 'Creature — Elf', { power: '2', toughness: '2', manaCost: '{1}{G}', rulesText: LINE, ...over });
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const table = (seat, card, over = {}) => ({ ...twoSeatState({ activePlayer: seat, priorityPlayer: seat, currentPhase: 'declareAttackers' }), [`${seat}Battlefield`]: [{ ...card, attacking: true }],
  [`${seat}Library`]: ['a', 'b', 'c', 'd'].map(id => bear(seat, id)), ...over });
const attacks = (s, seat, card, how = ctx) => emitEvent(s, { type: 'attack', controller: seat, subject: card, defender: seat === 'ai' ? 'player' : 'ai', payload: { attackerId: card.instanceId } }, how).state;
const settle = s => resolveWithFallback(s, s.stack.at(-1), { reason: 'noAi' });
const texts = s => (s.unreadNotices || []).map(n => n.text);

describe('nobody takes an unread trigger for a yes', () => {
  it.each([['at once', {}], ['from the stack', ctx]])('its effect is not carried out %s', (_, how) => {
    const card = dancer('ai'), s = attacks(table('ai', card), 'ai', card, how);
    expect([s.aiHand.length, s.stack.length]).toEqual([0, 1]);
    const item = s.stack[0];
    expect(item.card.ability.unreadTrigger).toMatch(/moon is gribbled/);
    expect(item.card.rulesText).toBe(LINE);
    expect(resolveScriptedItem(s, item, ctx).handled).toBeFalsy();
    expect(isUnreadItem(s, item)).toBe(true);
  });
  it('an event it surely is not about puts nothing on the stack', () => {
    const card = dancer('ai'), other = bear('ai', 'other'), s = table('ai', card, { aiBattlefield: [{ ...card }, { ...other, attacking: true }] });
    expect(attacks(s, 'ai', other).stack).toEqual([]);
    expect(emitEvent(s, { type: 'upkeep', controller: 'ai' }, ctx).state.stack).toEqual([]);
  });
});

describe('Practice Mode', () => {
  it('the player is told once what the menu can do, and the next attacks pass without a word or a stop', () => {
    const card = dancer('player'), first = settle(attacks(table('player', card), 'player', card));
    expect(texts(first)).toEqual(['The game can\'t tell when an ability of "Moon Dancer" triggers, so it won\'t happen by itself. When it should, choose "Do its trigger by hand" in the card\'s menu.']);
    expect([first.playerHand.length, first.stack.length]).toEqual([0, 0]);
    const again = attacks({ ...first, turnNumber: 7 }, 'player', card);
    expect([again.stack.length, again.logHistory.length, texts(again).length]).toEqual([0, first.logHistory.length, 1]);
  });
  it('an AI seat\'s does nothing and says so once', () => {
    const card = dancer('ai'), first = settle(attacks(table('ai', card), 'ai', card));
    expect(texts(first)).toEqual(['The game can\'t tell when an ability of "Moon Dancer" triggers, so it does nothing.']);
    expect(first.aiHand).toEqual([]);
    expect(attacks({ ...first, turnNumber: 7 }, 'ai', card).stack).toEqual([]);
  });
  it('a face-down card is not named', () => {
    const card = dancer('ai', { faceDown: true });
    const item = { instanceId: 'stack_t', controller: 'ai', isTrigger: true, card: { name: 'Moon Dancer Attack Trigger', typeLine: 'Triggered Ability', isTrigger: true, originalCard: card, ability: compileAbilities(dancer('ai'))[0] } };
    const next = resolveWithFallback(table('ai', card, { stack: [item] }), item, { reason: 'noAi' });
    expect(texts(next)).toEqual(['The game can\'t tell when an ability of a face-down card triggers, so it does nothing.']);
  });
  it('another ability of the same card still works', () => {
    const card = dancer('player', { rulesText: `${LINE}\nWhenever this creature attacks, you gain 3 life.` });
    const both = attacks(table('player', card), 'player', card), unread = both.stack.find(i => i.card.ability.unreadTrigger);
    expect(both.stack).toHaveLength(2);
    const quiet = settle({ ...both, stack: [unread] });
    const next = attacks({ ...quiet, turnNumber: 7 }, 'player', card);
    expect(next.stack.map(i => i.card.ability.raw)).toEqual(['Whenever this creature attacks, you gain 3 life.']);
  });
  it('quiet is one ability of one card, and ends when an AI answers at the table', () => {
    const card = dancer('player'), [ability] = compileAbilities(card), s = quietTrigger(table('player', card), 'player', card, ability);
    expect([isQuietTrigger(s, 'player', card, ability), isQuietTrigger(s, 'player', { ...card, name: 'Sun Dancer' }, ability), isQuietTrigger(s, 'ai', card, ability), isQuietTrigger(table('player', card), 'player', card, ability)]).toEqual([true, false, false, false]);
    expect(quietTrigger(s, 'player', card, ability)).toBe(s);
    expect(attacks(wakeTriggers(s), 'player', card).stack).toHaveLength(1);
    // A trigger the engine reads is never silenced.
    const read = compileAbilities(dancer('player', { rulesText: 'Whenever this creature attacks, draw two cards.' }))[0];
    const same = table('player', card);
    expect(quietTrigger(same, 'player', card, read)).toBe(same);
  });
  it('the player does it by hand from the card\'s menu, with an AI at the table too; on an opponent\'s card there is no such item', () => {
    const card = dancer('player'), s = table('player', card, { currentPhase: 'main1' });
    const find = (state, of, over = {}) => cardMenuModel(state, { card: of, zone: 'battlefield', ...over }).sections.flatMap(x => x.items).find(i => i.action?.type === 'trigger_by_hand');
    expect(find(s, card)).toMatchObject({ label: 'Do its trigger by hand', detail: LINE });
    const theirs = dancer('ai');
    expect(find(table('ai', theirs), theirs, { seat: 'ai' })).toBeUndefined();
    const open = triggerByHand(s, card, compileAbilities(card)[0]);
    expect(open.byHand).toMatchObject({ name: 'Moon Dancer', text: LINE });
    expect(open.logHistory.at(-1)).toMatch(/PLAYER says "Moon Dancer" triggers/);
    expect(triggerByHand(open, card, compileAbilities(card)[0])).toBe(open);
  });
});

describe('each player is told of their own card', () => {
  const both = () => table('ai', dancer('ai'), { playerBattlefield: [dancer('player')] });
  it('an opponent\'s copy that has been told does not silence the player\'s', () => {
    const first = settle(attacks(both(), 'ai', dancer('ai')));
    expect(texts(first)).toHaveLength(1);
    const next = settle(attacks({ ...first, activePlayer: 'player' }, 'player', dancer('player')));
    expect(texts(next)).toHaveLength(2);
    expect(texts(next)[1]).toContain('"Do its trigger by hand"');
    // …and from then on both are quiet.
    expect([attacks(next, 'ai', dancer('ai')).stack, attacks(next, 'player', dancer('player')).stack]).toEqual([[], []]);
  });
  const GOAT = 'When this creature dies, if it had one or more -1/-1 counters on it, its owner draws that many cards and each other player loses that much life.';
  const goat = id => perm('player', id, 'Oft-Nabbed Goat', 'Creature — Goat', { power: '0', toughness: '5', manaCost: '{1}{B}', rulesText: GOAT, counters: { '-1/-1': 1 } });
  const dies = (s, id) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: `player_${id}`, to: 'graveyard' }], 'player', ctx);
  it('a card that died is done by hand from the notice or the graveyard, and the next one is told again', () => {
    const s = twoSeatState({ playerBattlefield: [goat('g1'), goat('g2')], playerLibrary: [bear('player', 'a')] });
    const one = settle(dies(s, 'g1'));
    expect(texts(one)).toEqual(['The game can\'t tell when an ability of "Oft-Nabbed Goat" triggers, so it didn\'t happen by itself. If it should have, choose "Do its trigger by hand" under the card in your graveyard.']);
    expect(one.unreadNotices[0].byHand).toMatchObject({ name: 'Oft-Nabbed Goat', text: GOAT });
    const open = openTriggerByHand(one, one.unreadNotices[0].byHand);
    expect(open.byHand).toMatchObject({ name: 'Oft-Nabbed Goat', text: GOAT });
    expect(triggersByHandFrom(one.playerGraveyard[0], 'graveyard').map(a => a.raw)).toEqual([GOAT]);
    expect(texts(settle(dies(one, 'g2')))).toHaveLength(2);
  });
  it('a card nobody can find any more is done from the notice', () => {
    const s = twoSeatState({ playerBattlefield: [{ ...goat('g1'), isToken: true }], playerLibrary: [bear('player', 'a')] });
    const gone = settle(dies(s, 'g1'));
    expect(texts(gone)[0]).toMatch(/choose "Do it by hand" here\.$/);
  });
  it('a creature in the graveyard whose trigger needs the battlefield offers nothing there', () => {
    expect(triggersByHandFrom(dancer('player'), 'graveyard')).toEqual([]);
  });
});

describe('a trigger on an event the game does not know', () => {
  const LENS = 'Whenever a land with the same name as the exiled card is tapped for mana, its controller adds one mana of any type that land produced.';
  const lens = (seat, over = {}) => perm(seat, 'lens', 'Extraplanar Lens', 'Artifact', { manaCost: '{3}', rulesText: LENS, ...over });
  const enters = (seat, over = {}, card = lens(seat)) => runStateBasedActions(applyMutations(twoSeatState({ [`${seat}Hand`]: [card], ...over }), [{ type: 'MOVE_CARD', cardId: card.instanceId, to: 'battlefield', controller: seat }], seat, ctx), ctx);
  it('is told once to its controller as the card arrives', () => {
    const s = enters('player');
    expect(texts(s)).toEqual(['The game can\'t tell when an ability of "Extraplanar Lens" triggers, so it won\'t happen by itself. When it should, choose "Do its trigger by hand" in the card\'s menu.']);
    expect(runStateBasedActions(s, ctx)).toMatchObject({ unreadNotices: s.unreadNotices, logHistory: s.logHistory });
    expect(texts(enters('ai'))).toEqual(['The game can\'t tell when an ability of "Extraplanar Lens" triggers, so it does nothing.']);
  });
  it('a second copy is not told again, another player\'s is', () => {
    const s = enters('player'), more = runStateBasedActions({ ...s, playerBattlefield: [...s.playerBattlefield, { ...lens('player'), instanceId: 'player_lens2' }], aiBattlefield: [lens('ai')] }, ctx);
    expect(texts(more)).toHaveLength(2);
  });
  it('a face-down card, or one that lost its abilities, says nothing', () => {
    expect(texts(runStateBasedActions(twoSeatState({ aiBattlefield: [lens('ai', { faceDown: true })] }), ctx))).toEqual([]);
  });
});

describe('an unread trigger leaves nothing of its effect behind', () => {
  // Gollum, Riddle Master: the ability announces its mode as it is put on the
  // stack (CR 603.3c); unread, it has no modes to announce.
  const GOLLUM = "As Gollum enters, choose odd or even. (Zero is even.)\nWhenever an opponent casts a spell with mana value of the chosen quality, choose one that hasn't been chosen —\n• Put a +1/+1 counter on Gollum.\n• Each opponent loses 2 life and you gain 2 life.\n• Draw a card.";
  const caster = seat => perm(seat, 'gollum', 'Gollum, Riddle Master', 'Legendary Creature — Halfling Horror', { power: '3', toughness: '1', rulesText: GOLLUM });
  it.each([['player', 'ai'], ['ai', 'player']])('%s\'s modal trigger lets a spell of %s be cast', (seat, foe) => {
    const s = twoSeatState({ [`${seat}Battlefield`]: [caster(seat)], activePlayer: foe });
    const spell = { instanceId: 'sp', card: perm(foe, 'sp', 'Divination', 'Sorcery', { manaCost: '{2}{U}', rulesText: 'Draw two cards.' }), controller: foe, countered: false };
    const next = pushSpellToStack(s, spell, {}).state;
    expect(next.stack.map(i => i.card.name)).toContain('Divination');
  });
  it('whatever a reader made of the effect goes with it', () => {
    const unread = compileAbilities(caster('ai')).filter(a => a.unreadTrigger);
    expect(unread).toHaveLength(1);
    for (const ability of unread) {
      expect(announcedTriggerSpec(ability)).toBeNull();
      expect(ability).toMatchObject({ costs: [], targetSpec: null, confidence: 'unparsed' });
      expect(Object.keys(ability).filter(k => /mode|choose|target|announced|also|then/i.test(k) && ability[k])).toEqual([]);
    }
  });
});

describe('with an AI at the table', () => {
  it('the judge gets the whole printed line and must first say whether it triggers', () => {
    const card = dancer('ai'), s = attacks(table('ai', card), 'ai', card), item = s.stack[0];
    const prompt = compileEnactResolutionPrompt(s, item);
    expect(prompt).toContain(LINE);
    expect(prompt).toMatch(/FIRST decide whether it triggers at all/);
    const plain = dancer('ai', { rulesText: 'Whenever this creature attacks, exile the top card of each library in a neat pile.' });
    const known = attacks(table('ai', plain), 'ai', plain);
    expect(compileEnactResolutionPrompt(known, known.stack[0])).not.toMatch(/FIRST decide whether/);
  });
  it('"only once each turn" is spent when the judge says it triggered, and only then', () => {
    const card = dancer('ai', { rulesText: `${LINE} This ability triggers only once each turn.` }), s = attacks(table('ai', card), 'ai', card), item = s.stack[0];
    const spent = state => oncePerTurnSpent(state.aiBattlefield[0], item.card.ability, state);
    expect(spent(s)).toBe(false);
    expect(spent(applyEnactorResolution(s, item, [{ type: 'LOG_MESSAGE', message: 'It does not trigger.' }]))).toBe(false);
    expect(spent(applyEnactorResolution(s, item, [{ type: 'DRAW_CARDS', controller: 'ai', amount: 2 }]))).toBe(true);
  });
  it('at four seats it is the controller\'s ability whoever is asked', () => {
    const card = dancer('ai2'), s = { ...fourSeatState({ currentPhase: 'declareAttackers' }), ai2Battlefield: [{ ...card, attacking: true }] };
    expect(attacks(s, 'ai2', card).stack.map(i => i.controller)).toEqual(['ai2']);
  });
});
