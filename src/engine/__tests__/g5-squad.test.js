// 0.6.2 G5 — Squad {N}.
//
// "As an additional cost to cast this spell, you may pay {N} any number of
// times. When this creature enters, create that many tokens that are copies
// of it."
//
// The whole meaning of the keyword lives in REMINDER TEXT, which the ability
// compiler strips — there is no clause to compile, only the keyword and its
// cost, which is why this is read off the rules text like kicker rather than
// through the IR. Six cards in the shipped Forces of the Imperium deck carry
// it, the most of any single shape in that deck.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { getSquadCost, repeatCost, addCosts, parseManaCost, formatManaCost } from '../../services/rules';
import { enterBattlefield } from '../mutations';
import { applyAiAction } from '../aiExecutor';

const SQUAD_REMINDER = 'Squad {2} (As an additional cost to cast this spell, you may pay {2} any number of times. When this creature enters, create that many tokens that are copies of it.)';
const DEVASTATOR = `${SQUAD_REMINDER}\nGrav-cannon — When this creature enters, destroy up to one target artifact or enchantment.`;
const ARCO = `${SQUAD_REMINDER}\nThis creature can't block.\nEndurant — Pay 3 life: This creature gains indestructible until end of turn.`;

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g5_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  power: over.power ?? '3', toughness: over.toughness ?? '3',
  counters: 0, tapped: false, cmc: over.cmc ?? 4, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 1, landsPlayedThisTurn: 0,
  ...over
});

const plains = (id, over = {}) => ({
  instanceId: id, name: 'Plains', typeLine: 'Basic Land — Plains',
  rulesText: '({T}: Add {W}.)', tapped: false, counters: 0, owner: 'ai', ...over
});

// -------------------------------------------------------------------- the cost

describe('G5 — the cost', () => {
  it('reads Squad off the rules text, reminder text and all', () => {
    expect(formatManaCost(getSquadCost(card('Space Marine Devastator', 'Creature — Astartes Warrior',
      { rulesText: DEVASTATOR })))).toBe('{2}');
  });

  it('is null on a card without it', () => {
    expect(getSquadCost(card('Grizzly Bears', 'Creature — Bear', { rulesText: '' }))).toBeNull();
  });

  it('repeats the cost rather than multiplying a generic number', () => {
    // Squad is generic today, but repeatCost must not assume that: a coloured
    // or hybrid squad cost has to repeat its pips, not collapse into generic.
    const three = repeatCost(parseManaCost('{1}{W}'), 3);
    expect(three.generic).toBe(3);
    expect(three.pips.W).toBe(3);
    expect(repeatCost(parseManaCost('{2}'), 0).generic).toBe(0);
  });

  it('adds onto the printed cost the way kicker does', () => {
    const total = addCosts(parseManaCost('{3}{W}'), repeatCost(parseManaCost('{2}'), 2));
    expect(total.generic).toBe(7);
    expect(total.pips.W).toBe(1);
  });
});

// ------------------------------------------------------------------ the tokens

describe('G5 — the tokens', () => {
  const enter = (squadCount) => enterBattlefield(
    baseState(),
    card('Space Marine Devastator', 'Creature — Astartes Warrior', { rulesText: DEVASTATOR, squadCount }),
    'player', {});

  it('creates one token copy per payment', () => {
    const state = enter(2);
    const tokens = state.playerBattlefield.filter(c => c.isToken);
    expect(tokens).toHaveLength(2);
    expect(state.playerBattlefield).toHaveLength(3); // the real one plus two copies
  });

  it('copies the printed stats and text, not a vanilla body', () => {
    const token = enter(1).playerBattlefield.find(c => c.isToken);
    expect(token.name).toBe('Space Marine Devastator');
    expect(token.power).toBe('3');
    expect(token.toughness).toBe('3');
    expect(token.rulesText).toContain('Grav-cannon');
    expect(token.typeLine).toMatch(/^Token /);
  });

  // Without this the copies would each make copies of their own. A single
  // Devastator would fill the board, and it would look like a rules engine
  // that had lost its mind rather than one missing a `delete`.
  it('does not let a copy make copies of its own', () => {
    const token = enter(3).playerBattlefield.find(c => c.isToken);
    expect(token.squadCount).toBeUndefined();
    const again = enterBattlefield(baseState(), token, 'player', {});
    expect(again.playerBattlefield.filter(c => c.isToken)).toHaveLength(1);
  });

  it('does nothing at all when squad was not paid', () => {
    [undefined, 0].forEach(count => {
      const state = enterBattlefield(baseState(),
        card('Arco-Flagellant', 'Creature — Human', { rulesText: ARCO, squadCount: count }), 'player', {});
      expect(state.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
    });
  });

  it('says so in the log, with the count', () => {
    expect(enter(2).logHistory.join('\n')).toMatch(/\[Squad\].*2 squad payment/i);
  });
});

// -------------------------------------------------------------- the AI's choice

describe('G5 — the side with no prompt', () => {
  const castDevastator = (lands) => {
    const state = baseState({
      aiHand: [card('Space Marine Devastator', 'Creature — Astartes Warrior',
        { rulesText: DEVASTATOR, manaCost: '{3}{W}', owner: 'ai', instanceId: 'g5_dev' })],
      aiBattlefield: Array.from({ length: lands }, (_, i) => plains(`g5_p${i}`))
    });
    return applyAiAction(state, { type: 'CAST_SPELL', cardId: 'g5_dev' }, {});
  };

  it('takes every squad payment it can afford — free upside is not a decision', () => {
    // {3}{W} plus two squad payments of {2} is eight mana exactly.
    const res = castDevastator(8);
    const stackCard = res.state.stack[res.state.stack.length - 1]?.card;
    expect(stackCard?.squadCount).toBe(2);
    expect(res.state.logHistory.join('\n')).toMatch(/\[Squad\] AI pays .* 2 extra time/i);
  });

  it('casts with no squad payments when it can only just afford the spell', () => {
    const res = castDevastator(4);
    const stackCard = res.state.stack[res.state.stack.length - 1]?.card;
    expect(stackCard).toBeTruthy();
    expect(stackCard.squadCount).toBeUndefined();
  });

  // The probe has to ask the real solver. Counting untapped lands would have
  // said "six lands, three payments" and then failed to pay for the spell.
  it('never claims more payments than it can actually pay for', () => {
    const res = castDevastator(6);
    const stackCard = res.state.stack[res.state.stack.length - 1]?.card;
    expect(stackCard.squadCount).toBe(1);
    const untapped = res.state.aiBattlefield.filter(c => !c.tapped);
    expect(untapped, 'all six lands were spent').toHaveLength(0);
  });
});
