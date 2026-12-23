// 0.101: the game log is public, and it is read into the AI judge's prompt.
// These cards wrote hidden cards into it by name: a hand shuffled away
// (Timetwister), a card put back on top (Sylvan Library), a card exiled face
// down (Gonti). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { emitEvent } from '../events';
import { conditionDescription } from '../abilities';
import { publicExileCard } from '../concealedCard';
import { viewFor, fromView, swapAction } from '../mirror';
import { drawCards } from '../../services/gameEngine';
import { bears, card, emptySeat, forest, fourSeatState } from '../../services/__tests__/seats-prompts.fixture';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ctx = { forceStackTriggers: true, tokensData: [] };
const lines = (s, from = 0) => (s.logHistory || []).slice(from).join('\n');
const table = (by, over = {}) => fourSeatState({
  ...Object.assign({}, ...SEATS.map(emptySeat)),
  ...Object.fromEntries(SEATS.map(seat => [`${seat}Library`, Array.from({ length: 12 }, (_, i) => forest(`${seat}_l${i}`, seat))])),
  activePlayer: by, priorityPlayer: by, currentPhase: 'main1', stack: [], logHistory: [], ...over
});
const cast = (state, by, spell) => {
  const s = { ...state, [`${by}Hand`]: [...state[`${by}Hand`], spell], [`${by}ManaPool`]: { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 } };
  const action = { type: 'CAST_SPELL', cardId: spell.instanceId, payMana: {} };
  const onStack = fromView(applyAiAction(viewFor(s, by), swapAction(action, by, 'ai'), ctx).state, by);
  expect(onStack.stack).toHaveLength(1);
  const done = resolveScriptedItem(onStack, onStack.stack[0], ctx);
  expect(done.handled).toBe(true);
  return done.state;
};

describe('a hand that is shuffled away', () => {
  const HELD = { player: 'Pale Lantern', ai: 'Iron Gale', ai2: 'Night Ledger', ai3: 'Ember Oath' };
  const everyone = 'Each player shuffles their hand and graveyard into their library, then draws seven cards.';
  it.each([
    ['Timetwister', `${everyone} (Then put Timetwister into its owner's graveyard.)`],
    ['Echo of Eons', `${everyone}\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)`],
    ['Winds of Change', 'Each player shuffles the cards from their hand into their library, then draws that many cards.']
  ])('is not read out by %s', (name, rulesText) => {
    const held = Object.fromEntries(SEATS.map(seat => [`${seat}Hand`, [card(`${seat}_h`, seat, HELD[seat], 'Instant')]]));
    const done = cast(table('ai2', { ...held, playerGraveyard: [bears('player_g', 'player')] }), 'ai2', card('wheel', 'ai2', name, 'Sorcery', { manaCost: '{U}', cmc: 1, rulesText }));
    for (const seat of SEATS) {
      expect(lines(done)).not.toContain(HELD[seat]);
      expect([...done[`${seat}Hand`], ...done[`${seat}Library`]].map(c => c.name)).toContain(HELD[seat]);
    }
    // A graveyard is open to all.
    if (/graveyard into/.test(rulesText)) expect(lines(done)).toContain('Grizzly Bears');
  });
});

it('Sylvan Library does not name the cards an AI player puts back', () => {
  const library = card('syl', 'ai', 'Sylvan Library', 'Enchantment', { rulesText: 'At the beginning of your draw step, you may draw two additional cards. If you do, choose two cards in your hand drawn this turn. For each of those cards, pay 4 life or put the card on top of your library.' });
  const names = ['Pale Lantern', 'Iron Gale', 'Night Ledger'];
  let s = table('ai', { currentPhase: 'draw', aiLife: 6, aiBattlefield: [library], aiLibrary: [...names.map((name, i) => card(`ai_t${i}`, 'ai', name, 'Instant')), forest('ai_l', 'ai')] });
  s = emitEvent(drawCards(s, 'ai', 1), { type: 'drawStep', controller: 'ai' }, { forceStackTriggers: true }).state;
  const from = s.logHistory.length, done = resolveScriptedItem(s, s.stack.at(-1), {}).state;
  expect(done.aiLife).toBe(6);
  expect(done.aiLibrary).toHaveLength(3);
  for (const name of names) expect(lines(done, from)).not.toContain(name);
});

describe('a card exiled face down', () => { // and Rev, Tithe Extractor: edhrec-combat-payoffs-399
  const unseen = (state, from, to) => {
    const [taken] = state[`${from}Exile`];
    expect(taken).toMatchObject({ name: 'Craterhoof Behemoth', faceDown: true, castPermission: { by: to } });
    expect(lines(state)).not.toContain('Craterhoof Behemoth');
    for (const seat of SEATS) expect(publicExileCard(taken, seat).name).toBe(seat === to ? 'Craterhoof Behemoth' : 'Face-down card');
  };
  const hoof = (seat) => card(`${seat}_hoof`, seat, 'Craterhoof Behemoth', 'Creature — Beast', { manaCost: '{5}{G}{G}{G}', cmc: 8, power: '5', toughness: '5' });
  const stocked = Object.fromEntries(SEATS.map(seat => [`${seat}Library`, [hoof(seat), ...Array.from({ length: 6 }, (_, i) => forest(`${seat}_l${i}`, seat))]]));

  it('by Gonti, Lord of Luxury is known only to the player who took it', () => {
    const gonti = card('gonti', 'ai', 'Gonti, Lord of Luxury', 'Legendary Creature — Aetherborn Rogue', { manaCost: '{2}{B}{B}', cmc: 4, power: '2', toughness: '3', rulesText: "Deathtouch\nWhen Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, then put the rest on the bottom of that library in a random order. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell." });
    const entered = cast(table('ai', stocked), 'ai', gonti);
    const done = resolveScriptedItem(entered, entered.stack.at(-1), ctx).state;
    unseen(done, SEATS.find(seat => done[`${seat}Exile`].length), 'ai');
  });
});

it('a condition without words of its own is not called "undefined"', () => {
  for (const condition of [{ kind: 'creaturePower', min: 4 }, { kind: 'controlCommander' }, { kind: 'dealtDamageThisWayType' }]) {
    expect(conditionDescription(condition)).toBe('its condition');
  }
  expect(conditionDescription({ kind: 'somethingElse', min: 3, filter: 'artifact' })).toBe('3+ artifact');
});
