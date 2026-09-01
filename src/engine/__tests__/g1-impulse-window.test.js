// 0.6.2 G1 — impulse exile that grants permission to PLAY, inside a window.
//
// 0.6.0 E12a built the hard half: a cast permission that rides the card, is
// honoured wherever the card sits, and is read through one answer
// (`castableFromExile`). What it did not have is an END. Villainous Wealth's
// permission is unbounded by rules text — "for as long as they remain exiled"
// — but every card in this shape says "until end of turn" or "until the end of
// your next turn", and a permission that never closes is a free extra card
// every turn for the rest of the game.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, soleSelfImpulse, soleApexShape, castableFromExile, decisionServedTrigger } from '../abilities';
import { turnOrdinal, windowExpiry, permissionLapsed } from '../phases';
import { resolveScriptedItem } from '../resolution';
import { progressPhase } from '../../services/gameEngine';

const LIGHT_UP = 'Exile the top two cards of your library. Until the end of your next turn, you may play those cards.';
const IGNITE = 'Exile the top three cards of your library. Until the end of your next turn, you may play those cards. If this spell was cast from a graveyard, you may play cards this way without paying their mana costs.';
const APEX = 'Exile the top seven cards of your library. Until end of turn, you may cast spells from among them.';
const PROSPER = 'Deathtouch\nMystic Arcanum — At the beginning of your end step, exile the top card of your library. Until the end of your next turn, you may play that card.\nPact Boon — Whenever you play a card from exile, create a Treasure token.';
const TECTONIC = 'Whenever this creature attacks or becomes the target of a spell an opponent controls, choose one —\n• This creature deals 3 damage to each opponent.\n• Exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g1_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 1,
  ...over
});

const myLibrary = () => [
  card('Sol Ring', 'Artifact', { instanceId: 'g1_sr', cmc: 1 }),
  card('Grizzly Bears', 'Creature — Bear', { instanceId: 'g1_gb', cmc: 2 }),
  card('Mountain', 'Basic Land — Mountain', { instanceId: 'g1_mt', cmc: 0 })
];

// ---------------------------------------------------------------- the shape

describe('G1 — the compiled shape', () => {
  it('reads Light Up the Stage as exile-then-window', () => {
    const spells = compiledSpellEffects(card('Light Up the Stage', 'Sorcery', { rulesText: LIGHT_UP }));
    expect(spells).toHaveLength(1);
    expect(spells[0].effects.map(e => e.kind)).toEqual(['exileTopSelf', 'playExiledWindow']);
    expect(soleSelfImpulse(spells[0])).toEqual({ amount: 2, fromX: false, duration: 'endOfNextTurn', verb: 'play', free: false });
  });

  it('reads the bare form of Apex of Power as a cast window', () => {
    const apex = compiledSpellEffects(card('Apex of Power', 'Sorcery', { rulesText: APEX }));
    expect(soleSelfImpulse(apex[0])).toEqual({ amount: 7, fromX: false, duration: 'endOfTurn', verb: 'cast', free: false });
  });

  // 0.7.19 — WAS "refuses Ignite the Future and the full Apex of Power".
  // Both refusals were correct at 0.6.2 and are obsolete now: the impulse
  // cluster taught the compiler both riders, so neither card has an unread
  // clause left. Updated rather than deleted, because what the old test was
  // really guarding — a readable clause must not buy an unreadable one — is
  // still the rule and is re-pinned by the negative case below it.
  it('reads Ignite the Future’s graveyard rider as the third member', () => {
    const ignite = compiledSpellEffects(card('Ignite the Future', 'Sorcery', { rulesText: IGNITE }));
    expect(ignite).toHaveLength(1);
    expect(ignite[0].effects.map(e => e.kind))
      .toEqual(['exileTopSelf', 'playExiledWindow', 'windowFreeIfGraveyard']);
    expect(soleSelfImpulse(ignite[0])).toEqual({
      amount: 3, fromX: false, duration: 'endOfNextTurn', verb: 'play',
      free: false, freeIfGraveyard: true
    });
  });

  it('reads the full Apex of Power as impulse + cast-from-hand ritual', () => {
    const apexFull = compiledSpellEffects(card('Apex of Power', 'Sorcery', {
      rulesText: `${APEX}\nIf this spell was cast from your hand, add ten mana of any one color.`
    }));
    expect(apexFull).toHaveLength(2);
    expect(soleApexShape(apexFull)).toEqual({
      impulse: { amount: 7, fromX: false, duration: 'endOfTurn', verb: 'cast', free: false },
      mana: 10
    });
  });

  // THE RULE THE TWO ABOVE USED TO PIN, kept: a readable clause does not buy
  // an unreadable one. An impulse followed by a rider nothing serves still
  // refuses the whole card.
  it('still refuses an impulse whose second clause is unreadable', () => {
    const made_up = compiledSpellEffects(card('Not A Real Card', 'Sorcery', {
      rulesText: `${APEX}\nIf this spell was cast from your hand, ransack the vaults of eternity.`
    }));
    expect(made_up).toEqual([]);
  });

  it('reads Prosper’s Mystic Arcanum as a decision-served trigger', () => {
    const abilities = compileAbilities(card('Prosper, Tome-Bound', 'Legendary Creature — Tiefling Warlock', { rulesText: PROSPER }));
    const arcanum = abilities.find(a => soleSelfImpulse(a));
    expect(arcanum, 'Mystic Arcanum compiles').toBeTruthy();
    expect(soleSelfImpulse(arcanum)).toEqual({ amount: 1, fromX: false, duration: 'endOfNextTurn', verb: 'play', free: false });
    expect(decisionServedTrigger(arcanum)).toBe(true);
  });

  // The half-resolution trap, in its own words: Tectonic Giant puts "Choose
  // one of them." between the two halves, and nothing serves that pick yet.
  // Three effects is not this shape, so the card stays silent rather than
  // exiling two cards and granting permission to play BOTH.
  it('refuses Tectonic Giant, which has a pick between the halves', () => {
    const abilities = compileAbilities(card('Tectonic Giant', 'Creature — Elemental Giant', { rulesText: TECTONIC }));
    abilities.forEach(a => expect(soleSelfImpulse(a), a.raw || '').toBeNull());
  });
});

// The bug this test exists for: `toCount` returns the STRING 'X', and
// Commune with Lava is in the shipped Planar Portal deck. Coerced to a number
// that is NaN, which slices ZERO cards — the card would have reported
// executable and exiled nothing. X is its own member of the shape, served only
// where an X exists to read.
describe('G1 — X counts', () => {
  const COMMUNE = 'Exile the top X cards of your library. Until the end of your next turn, you may play those cards.';

  it('reads Commune with Lava as an X-count window', () => {
    const spells = compiledSpellEffects(card('Commune with Lava', 'Instant', { rulesText: COMMUNE }));
    expect(soleSelfImpulse(spells[0])).toMatchObject({ amount: null, fromX: true, duration: 'endOfNextTurn' });
  });

  it('exiles the spell’s own X, not one card and not zero', () => {
    const spell = card('Commune with Lava', 'Instant', { rulesText: COMMUNE, instanceId: 'g1_clv', xValue: 2 });
    const item = { instanceId: 'g1_clv_i', card: spell, controller: 'player', targetCardId: null, countered: false };
    const { state } = resolveScriptedItem(
      baseState({ playerLibrary: myLibrary(), stack: [item] }), item, {});
    expect(state.playerExile.map(c => c.name)).toEqual(['Sol Ring', 'Grizzly Bears']);
    expect(state.playerExile[0].castPermission?.by).toBe('player');
  });

  it('refuses an X count on a TRIGGER, which has no X to read', () => {
    // Synthetic: no real card has this shape, and that is exactly why the
    // narrowing needs pinning — the next card to have it must not silently
    // exile zero.
    const trigger = compileAbilities(card('Synthetic Warlock', 'Creature — Warlock', {
      rulesText: 'At the beginning of your end step, exile the top X cards of your library. Until end of turn, you may play those cards.'
    })).find(a => soleSelfImpulse(a));
    expect(soleSelfImpulse(trigger)?.fromX).toBe(true);
    expect(decisionServedTrigger(trigger), 'nothing serves an X trigger').toBe(false);
  });
});

// ------------------------------------------------------------ window maths

describe('G1 — the window', () => {
  const at = (turnNumber, activePlayer) => ({ turnNumber, activePlayer });

  it('orders turns even though turnNumber counts rounds', () => {
    // turnNumber increments only on the way BACK to the player, so the
    // player's turn 1 and the AI's turn 1 share a number.
    const seq = [at(1, 'player'), at(1, 'ai'), at(2, 'player'), at(2, 'ai')].map(turnOrdinal);
    expect(seq).toEqual([...seq].sort((a, b) => a - b));
    expect(new Set(seq).size).toBe(4);
  });

  it('closes an end-of-turn window at the end of the turn it opened in', () => {
    const now = at(1, 'player');
    const until = windowExpiry(now, 'player', 'endOfTurn');
    expect(permissionLapsed({ expiresAfterTurn: until }, now)).toBe(false);
    expect(permissionLapsed({ expiresAfterTurn: until }, at(1, 'ai'))).toBe(true);
  });

  it('carries an end-of-NEXT-turn window through the opponent’s turn', () => {
    const now = at(1, 'player');
    const until = windowExpiry(now, 'player', 'endOfNextTurn');
    expect(permissionLapsed({ expiresAfterTurn: until }, at(1, 'ai')), 'opponent turn').toBe(false);
    expect(permissionLapsed({ expiresAfterTurn: until }, at(2, 'player')), 'your next turn').toBe(false);
    expect(permissionLapsed({ expiresAfterTurn: until }, at(2, 'ai')), 'after that').toBe(true);
  });

  it('opens one turn only when the window starts on the opponent’s turn', () => {
    // Tectonic Giant's trigger can fire on an opponent's turn ("becomes the
    // target of a spell an opponent controls"). "Your next turn" is then the
    // very next turn, not two out.
    const until = windowExpiry(at(1, 'ai'), 'player', 'endOfNextTurn');
    expect(permissionLapsed({ expiresAfterTurn: until }, at(2, 'player'))).toBe(false);
    expect(permissionLapsed({ expiresAfterTurn: until }, at(2, 'ai'))).toBe(true);
  });

  // 0.6.0 E12a's permission has no duration in its rules text and must keep
  // not having one. Reading `undefined` as "expired at turn undefined" would
  // silently revoke Villainous Wealth.
  it('leaves an unbounded E12a permission alone forever', () => {
    expect(permissionLapsed({ by: 'player', free: true }, at(99, 'ai'))).toBe(false);
  });
});

// ------------------------------------------------------------------ the rung

describe('G1 — resolution stamps a window', () => {
  const resolveSpell = (rulesText, over = {}) => {
    const spell = card('Light Up the Stage', 'Sorcery', { rulesText, instanceId: 'g1_spell', ...over });
    const state = baseState({ playerLibrary: myLibrary(), stack: [{ instanceId: 'g1_item', card: spell, controller: 'player' }] });
    const item = { instanceId: 'g1_item', card: spell, controller: 'player', targetCardId: null, countered: false };
    return resolveScriptedItem(state, item, {});
  };

  it('exiles the named number from the caster’s own library', () => {
    const { handled, state } = resolveSpell(LIGHT_UP);
    expect(handled).toBe(true);
    expect(state.playerLibrary).toHaveLength(1);
    expect(state.playerExile.map(c => c.name)).toEqual(['Sol Ring', 'Grizzly Bears']);
  });

  it('stamps a playable, non-free permission with an expiry', () => {
    const { state } = resolveSpell(LIGHT_UP);
    const sol = state.playerExile.find(c => c.name === 'Sol Ring');
    expect(sol.castPermission).toMatchObject({ by: 'player', free: false });
    // Cast at main1 of the player's own turn 1: open through their turn 2.
    expect(sol.castPermission.expiresAfterTurn).toBe(windowExpiry(baseState(), 'player', 'endOfNextTurn'));
    expect(castableFromExile(sol, state, 'player')).toBe(true);
  });

  // A land is not a spell and cannot be cast, but "you may PLAY those cards"
  // covers playing it as a land — which the E12a stamp deliberately skipped,
  // because Villainous Wealth says CAST. The two shapes want different
  // filters and this is where that shows.
  it('stamps lands too, because the text says play and not cast', () => {
    const { state } = resolveSpell('Exile the top three cards of your library. Until the end of your next turn, you may play those cards.');
    const land = state.playerExile.find(c => c.name === 'Mountain');
    expect(land.castPermission?.by).toBe('player');
  });

  it('does not stamp when the text says cast rather than play', () => {
    const { state } = resolveSpell('Exile the top three cards of your library. Until end of turn, you may cast spells from among them.');
    expect(state.playerExile.find(c => c.name === 'Mountain').castPermission).toBeUndefined();
    expect(state.playerExile.find(c => c.name === 'Sol Ring').castPermission?.by).toBe('player');
  });
});

// ------------------------------------------------------------- the sweep

describe('G1 — the window closes', () => {
  const stamped = (expiresAfterTurn) => card('Sol Ring', 'Artifact', {
    instanceId: 'g1_stamped', cmc: 1,
    castPermission: { by: 'player', maxMv: null, free: false, sourceName: 'Light Up the Stage', expiresAfterTurn }
  });

  const runToNextTurn = (state) => {
    // Walk the whole turn rather than jumping: the sweep lives on the
    // end-of-turn boundary inside progressPhase, and a test that pokes the
    // boundary directly would pass with the sweep wired to nothing.
    let s = state;
    for (let i = 0; i < 24 && s.activePlayer === state.activePlayer; i++) s = progressPhase(s);
    return s;
  };

  it('strips a lapsed stamp at the end of the turn, and says so', () => {
    const at1 = baseState();
    const state = baseState({ playerExile: [stamped(windowExpiry(at1, 'player', 'endOfTurn'))] });
    const next = runToNextTurn(state);
    expect(next.activePlayer).toBe('ai');
    expect(next.playerExile[0].castPermission).toBeUndefined();
    expect(next.logHistory.join('\n')).toMatch(/Light Up the Stage/i);
  });

  it('leaves a window that is still open alone', () => {
    const at1 = baseState();
    const state = baseState({ playerExile: [stamped(windowExpiry(at1, 'player', 'endOfNextTurn'))] });
    const next = runToNextTurn(state);
    expect(next.playerExile[0].castPermission?.by).toBe('player');
    expect(castableFromExile(next.playerExile[0], next, 'player')).toBe(true);
  });

  it('never touches an unbounded E12a permission', () => {
    const state = baseState({
      playerExile: [card('Doom Blade', 'Instant', {
        instanceId: 'g1_vw', castPermission: { by: 'player', maxMv: 4, free: true, sourceName: 'Villainous Wealth' }
      })]
    });
    const next = runToNextTurn(state);
    expect(next.playerExile[0].castPermission?.free).toBe(true);
  });
});
