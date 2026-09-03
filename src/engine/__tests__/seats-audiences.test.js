// The four-seat series, step 3D — the compiler's audiences (plan §9.1, §9.2).
//
// "Each opponent", "target opponent", "the defending player" and "each
// player" were one value at two seats: `controller === 'player' ? 'ai' :
// 'player'`. Now every template that folds a subject into `who: 'opponent'`
// carries a `scope` (`each` | `target` | `defending` | `damaged`), "each
// player" is `who: 'each', scope: 'all'` — the caster INCLUDED (CR 102.1–
// 102.3: a player is anyone in the game; an OPPONENT is another player) —
// and every emitter loops the LIST of live seats `audiencesFor` returns. A
// human controller whose "target opponent" has two or more candidates gets
// the `CHOOSE_PLAYER` pseudo-mutation (the applier, step 3E, parks it); an
// AI controller is answered by `chooseOpponent`; the two gain shapes are one
// gain each (§0.4 R13). Every four-seat pin below is on the emitted list AND
// on applied state, with its two-seat regression beside it; every oracle
// string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { toMutations, compileAbilities, compiledSpellEffects, parseEffectAtoms, evaluateCondition, castableFromExile } from '../abilities';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { chooseOpponent } from '../threat';
import { swapSeats } from '../mirror';
import { audiencesFor } from '../decisions';
import { registerResumer, resumerFor } from '../resumers';
// Registers the 'compiledAudience' resumer at load, as Tabletop's import does.
import '../abilityTriggers';
import { fourSeatState, twoSeatState, card } from './seats-statics.fixture';
import {
  CHOOSE_PLAYER_MUTATION, TARGET_DISCARD_ATOM, choosePlayerSource, choosePlayerState, choosePlayerRequestOf
} from './choose-player.fixture';

const ZULAPORT = 'Whenever Zulaport Cutthroat or another creature you control dies, each opponent loses 1 life and you gain 1 life.';
const EXSANGUINATE = 'Each opponent loses X life. You gain life equal to the life lost this way.';
const SYPHON_MIND = 'Each other player discards a card. You draw a card for each card discarded this way.';
const NEMESIS = 'Whenever this creature attacks, defending player mills ten cards.';
const PLAGUE_SPITTER = 'At the beginning of your upkeep, this creature deals 1 damage to each creature and each player.\nWhen this creature dies, it deals 1 damage to each creature and each player.';
const SWORD_FF = 'Equipped creature gets +2/+2 and has protection from black and from green.\nWhenever equipped creature deals combat damage to a player, that player discards a card and you untap all lands you control.\nEquip {2}';

const spell = (owner, name, text, over = {}) =>
  card(`${owner}_${name.replace(/\W/g, '')}`, name, 'Sorcery', { owner, rulesText: text, manaCost: '{B}', ...over });
const perm = (owner, name, typeLine, text, over = {}) =>
  card(`${owner}_${name.replace(/\W/g, '')}`, name, typeLine, { owner, rulesText: text, ...over });
const bear = (owner, id = `${owner}_bear`) =>
  card(id, 'Grizzly Bears', 'Creature — Bear', { owner, power: '2', toughness: '2' });
const elf = (owner, id = `${owner}_elf`) =>
  card(id, 'Llanowar Elves', 'Creature — Elf Druid', { owner, power: '1', toughness: '1' });
const land = (owner, id) => card(id, 'Island', 'Basic Land — Island', { owner });

const spellMutations = (text, ctx, over = {}) => {
  const source = spell(ctx.controller, 'Probe', text, over);
  const [ability] = compiledSpellEffects(source);
  expect(ability, text).toBeTruthy();
  return toMutations(ability, { sourceCard: source, ...ctx });
};
const triggerOf = (permanent, index = 0) => {
  const triggered = compileAbilities(permanent).filter(a => a.kind === 'triggered');
  expect(triggered.length, permanent.name).toBeGreaterThan(index);
  return triggered[index];
};
const lifeOf = (state) => ({ player: state.playerLife, ai: state.aiLife, ai2: state.ai2Life, ai3: state.ai3Life });
const life = (target, amount) => ({ type: 'CHANGE_LIFE', target, amount });
const withEliminated = (state, seat) => ({
  ...state,
  seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } }
});

// ---------------------------------------------------------------- parse time

describe('3D — the parser tags every opponent subject with its scope', () => {
  const atom = (text) => parseEffectAtoms(text)[0];

  it('"each opponent" / "each other player" / "your opponents" are scope:each', () => {
    expect(atom('Each opponent loses 2 life')).toMatchObject({ kind: 'life', amount: -2, who: 'opponent', scope: 'each' });
    expect(atom('Each opponent draws a card')).toMatchObject({ kind: 'draw', amount: 1, who: 'opponent', scope: 'each' });
    expect(atom('Each other player discards a card')).toMatchObject({ kind: 'discard', amount: 1, who: 'opponent', scope: 'each' });
    expect(atom('Each opponent mills two cards')).toMatchObject({ kind: 'millPlayers', amount: 2, who: 'opponent', scope: 'each' });
    expect(atom('Each opponent loses the game')).toMatchObject({ kind: 'loseGame', who: 'opponent', scope: 'each' });
    expect(atom('Destroy all creatures your opponents control')).toMatchObject({ kind: 'wipe', filter: 'creature', side: 'opponent', scope: 'each' });
    expect(atom('Each opponent loses life equal to the number of creatures you control'))
      .toMatchObject({ kind: 'life', who: 'opponent', scope: 'each', sign: -1 });
  });

  it('"target opponent" and "target player" (folded into the opponent) are scope:target', () => {
    expect(atom('Target opponent loses 2 life')).toMatchObject({ kind: 'life', amount: -2, who: 'opponent', scope: 'target' });
    expect(atom('Target player loses 2 life')).toMatchObject({ kind: 'life', amount: -2, who: 'opponent', scope: 'target' });
    expect(atom('Target opponent discards a card')).toMatchObject({ kind: 'discard', amount: 1, who: 'opponent', scope: 'target' });
    expect(atom("Exile target player's graveyard")).toMatchObject({ kind: 'exileZone', zone: 'graveyard', side: 'opponent', scope: 'target' });
    expect(atom('Tap all creatures target opponent controls')).toMatchObject({ kind: 'tapAllTargetOpponent', filter: 'creatures', scope: 'target' });
    expect(atom("Target opponent loses life equal to this creature's power")).toMatchObject({ kind: 'life', who: 'opponent', scope: 'target' });
    // A "target player" the caster may be chosen for keeps `who: 'target'` and says so.
    expect(atom('Target player draws a card')).toMatchObject({ kind: 'draw', amount: 1, who: 'target', scope: 'player' });
  });

  it('"defending player" is scope:defending, "that player" (after a damage clause) scope:damaged', () => {
    expect(atom('Defending player mills three cards')).toMatchObject({ kind: 'millPlayers', amount: 3, who: 'opponent', scope: 'defending' });
    expect(atom('Defending player loses 2 life')).toMatchObject({ kind: 'life', amount: -2, who: 'opponent', scope: 'defending' });
    expect(atom('That player discards a card')).toMatchObject({ kind: 'discard', amount: 1, who: 'opponent', scope: 'damaged' });
  });

  it('"each player" is who:each, scope:all — the caster included', () => {
    expect(atom('Each player draws a card')).toMatchObject({ kind: 'draw', amount: 1, who: 'each', scope: 'all' });
    expect(atom('Each player discards a card')).toMatchObject({ kind: 'discard', amount: 1, who: 'each', scope: 'all' });
    expect(atom('Each player mills two cards')).toMatchObject({ kind: 'millPlayers', amount: 2, who: 'player', scope: 'all' });
  });

  it('set conditions over "an opponent" are scope:each', () => {
    const [knoll] = parseEffectAtoms('Play the exiled card without paying its mana cost if an opponent was dealt 7 or more damage this turn');
    expect(knoll.condition).toEqual({ kind: 'damageDealt', who: 'opponent', scope: 'each', min: 7 });
  });

  it('SUBJECT_PREFIX carries the scope through: a "target opponent" tail stays targeted (§14.1 risk 7)', () => {
    const atoms = parseEffectAtoms('Target opponent loses 3 life and discards a card');
    expect(atoms.map(a => a.kind)).toEqual(['life', 'discard']);
    expect(atoms[0]).toMatchObject({ who: 'opponent', scope: 'target' });
    expect(atoms[1]).toMatchObject({ who: 'opponent', scope: 'target' });
    const each = parseEffectAtoms('Each opponent loses 3 life and discards a card');
    expect(each.map(a => a.scope)).toEqual(['each', 'each']);
  });

  it('the SHAPE changes by the additive scope key only: the seven pin files\' atoms', () => {
    expect(atom('Each opponent loses 10 life and you gain 10 life')).toMatchObject({ kind: 'life', amount: -10, who: 'opponent', scope: 'each' });
    const [gary] = compileAbilities(perm('player', 'Gray Merchant of Asphodel', 'Creature — Zombie',
      'When this creature enters, each opponent loses X life, where X is your devotion to black. You gain life equal to the life lost this way.'));
    expect(gary.effects.map(e => e.kind)).toEqual(['life', 'gainLifeLostThisWay']);
    expect(gary.effects[0]).toMatchObject({ who: 'opponent', scope: 'each', sign: -1 });
  });
});

// ------------------------------------------------------------- audiencesFor

describe('3D — audiencesFor normalises its controller (the wave-2 carried item)', () => {
  it('a capitalised legacy token reads as the seat', () => {
    const state = fourSeatState();
    expect(audiencesFor({ who: 'opponent', scope: 'each' }, { controller: 'Player', state })).toEqual({ seats: ['ai', 'ai2', 'ai3'] });
    // APNAP from the active player (player), the controller skipped.
    expect(audiencesFor({ who: 'opponent', scope: 'each' }, { controller: 'AI', state })).toEqual({ seats: ['player', 'ai2', 'ai3'] });
    expect(audiencesFor({ who: 'you' }, { controller: 'AI', state })).toEqual({ seats: ['ai'] });
  });
});

// ------------------------------------------------------ the emitters, N = 4

describe('3D — "each opponent" is every live opponent, in APNAP order', () => {
  it('loses 2 life: three CHANGE_LIFE, none for an eliminated seat, applied', () => {
    const state = fourSeatState();
    expect(spellMutations('Each opponent loses 2 life.', { controller: 'player', state }))
      .toEqual([life('ai', -2), life('ai2', -2), life('ai3', -2)]);
    // APNAP from the active player (player), the controller skipped.
    expect(spellMutations('Each opponent loses 2 life.', { controller: 'ai2', state }))
      .toEqual([life('player', -2), life('ai', -2), life('ai3', -2)]);
    const gone = withEliminated(state, 'ai3');
    const muts = spellMutations('Each opponent loses 2 life.', { controller: 'player', state: gone });
    expect(muts).toEqual([life('ai', -2), life('ai2', -2)]);
    const after = applyMutations(gone, muts, 'player', {});
    expect(lifeOf(after)).toEqual({ player: 40, ai: 38, ai2: 38, ai3: 40 });
  });

  it('Zulaport Cutthroat at four seats: three −1 and the controller +1 — not +3 (§0.4 R13)', () => {
    const zula = perm('player', 'Zulaport Cutthroat', 'Creature — Human Rogue Ally', ZULAPORT, { power: '1', toughness: '1' });
    const state = fourSeatState({ playerBattlefield: [zula] });
    const muts = toMutations(triggerOf(zula), { controller: 'player', sourceCard: zula, state });
    expect(muts).toEqual([life('ai', -1), life('ai2', -1), life('ai3', -1), life('player', 1)]);
    expect(lifeOf(applyMutations(state, muts, 'player', {}))).toEqual({ player: 41, ai: 39, ai2: 39, ai3: 39 });
  });

  it('Exsanguinate X=2: three −2 and ONE +6; a life-locked opponent contributes 0 to the sum', () => {
    const state = fourSeatState();
    const muts = spellMutations(EXSANGUINATE, { controller: 'player', state }, { xValue: 2 });
    expect(muts).toEqual([life('ai', -2), life('ai2', -2), life('ai3', -2), life('player', 6)]);
    expect(lifeOf(applyMutations(state, muts, 'player', {}))).toEqual({ player: 46, ai: 38, ai2: 38, ai3: 38 });
    // Teferi's Protection on ai2: its loss does not happen, so it is not "life lost this way".
    const locked = { ...state, playerProtection: { ai2: { everything: true, lifeLocked: true, source: "Teferi's Protection" } } };
    const lockedMuts = spellMutations(EXSANGUINATE, { controller: 'player', state: locked }, { xValue: 2 });
    expect(lockedMuts).toEqual([life('ai', -2), life('ai2', -2), life('ai3', -2), life('player', 4)]);
    expect(lifeOf(applyMutations(locked, lockedMuts, 'player', {}))).toEqual({ player: 44, ai: 38, ai2: 40, ai3: 38 });
  });

  it('Wound Reflection-style "loses life equal to the life they lost this turn" drains each opponent by its own row', () => {
    const state = fourSeatState({ lifeLostThisTurn: { player: 4, ai: 3, ai2: 0, ai3: 5 } });
    const muts = spellMutations('Each opponent loses life equal to the life they lost this turn.', { controller: 'player', state });
    expect(muts).toEqual([life('ai', -3), life('ai3', -5)]);
  });

  it('Syphon Mind: one discard per opponent, one draw per opponent that discarded', () => {
    const state = fourSeatState({
      aiHand: [land('ai', 'ai_h1')], ai2Hand: [land('ai2', 'ai2_h1'), land('ai2', 'ai2_h2')], ai3Hand: [],
      playerLibrary: [land('player', 'player_l1'), land('player', 'player_l2'), land('player', 'player_l3')]
    });
    const muts = spellMutations(SYPHON_MIND, { controller: 'player', state });
    expect(muts).toEqual([
      { type: 'DISCARD', controller: 'ai', amount: 1 },
      { type: 'DISCARD', controller: 'ai2', amount: 1 },
      { type: 'DISCARD', controller: 'ai3', amount: 1 },
      { type: 'DRAW_CARDS', controller: 'player', amount: 2 }
    ]);
    const after = applyMutations(state, muts, 'player', {});
    expect(after.aiHand).toHaveLength(0);
    expect(after.ai2Hand).toHaveLength(1);
    expect(after.playerHand).toHaveLength(2);
  });

  it('"destroy all creatures your opponents control" names the seat list', () => {
    const state = fourSeatState();
    expect(spellMutations('Destroy all creatures your opponents control.', { controller: 'player', state }))
      .toEqual([{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: ['ai', 'ai2', 'ai3'] }, exile: false }]);
    expect(spellMutations('Destroy all creatures your opponents control.', { controller: 'ai2', state: withEliminated(state, 'ai3') })[0].filter.side)
      .toEqual(['player', 'ai']);
    // Cyclonic Rift's overload (the `massBounce` atom the overload converter builds).
    expect(toMutations({ effects: [{ kind: 'massBounce', filter: "nonland permanent you don't control" }] }, { controller: 'ai', state })[0].filter.side)
      .toEqual(['ai2', 'ai3', 'player']);
  });

  it('"each opponent loses the game" is one LOSE_GAME per live opponent', () => {
    const state = fourSeatState();
    const muts = spellMutations('Each opponent loses the game.', { controller: 'ai3', state: withEliminated(state, 'ai2') });
    expect(muts.map(m => [m.type, m.loser])).toEqual([['LOSE_GAME', 'player'], ['LOSE_GAME', 'ai']]);
  });
});

describe('3D — "each player" reaches the caster (CR 102.1–102.3)', () => {
  it('"each player draws a card" is four DRAW_CARDS, APNAP from the active player, the caster included', () => {
    const state = fourSeatState({ activePlayer: 'ai' });
    expect(spellMutations('Each player draws a card.', { controller: 'ai2', state }))
      .toEqual(['ai', 'ai2', 'ai3', 'player'].map(seat => ({ type: 'DRAW_CARDS', controller: seat, amount: 1 })));
    expect(spellMutations('Each player discards a card.', { controller: 'player', state: withEliminated(state, 'ai3') }))
      .toEqual(['ai', 'ai2', 'player'].map(seat => ({ type: 'DISCARD', controller: seat, amount: 1 })));
    expect(spellMutations('Each player mills two cards.', { controller: 'player', state }).map(m => m.controller))
      .toEqual(['ai', 'ai2', 'ai3', 'player']);
  });

  it('Plague Spitter: 1 damage to every creature on every field and to every live face', () => {
    const spitter = perm('player', 'Plague Spitter', 'Creature — Phyrexian Horror', PLAGUE_SPITTER, { power: '2', toughness: '2' });
    const state = fourSeatState({
      playerBattlefield: [spitter, elf('player')], aiBattlefield: [bear('ai')],
      ai2Battlefield: [elf('ai2'), land('ai2', 'ai2_land')], ai3Battlefield: [bear('ai3')]
    }, { eliminated: ['ai3'] });
    const muts = toMutations(triggerOf(spitter, 0), { controller: 'player', sourceCard: spitter, state });
    const hits = muts.filter(m => m.type === 'DAMAGE_CREATURE').map(m => m.cardId);
    // Every creature on every LIVE field (ai3 has left; its objects are gone with it — the fixture's bear is a leftover the sweep would have removed).
    expect(hits).toEqual(['player_PlagueSpitter', 'player_elf', 'ai_bear', 'ai2_elf']);
    expect(muts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -1, isDamage: true, sourceCard: { name: 'Plague Spitter', typeLine: 'Creature — Phyrexian Horror', instanceId: 'player_PlagueSpitter' }, sourceSide: 'player' },
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1, isDamage: true, sourceCard: { name: 'Plague Spitter', typeLine: 'Creature — Phyrexian Horror', instanceId: 'player_PlagueSpitter' }, sourceSide: 'player' },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: -1, isDamage: true, sourceCard: { name: 'Plague Spitter', typeLine: 'Creature — Phyrexian Horror', instanceId: 'player_PlagueSpitter' }, sourceSide: 'player' }
    ]);
    const after = applyMutations(state, muts, 'player', {});
    expect(lifeOf(after)).toEqual({ player: 39, ai: 39, ai2: 39, ai3: 40 });
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Plague Spitter']);
    expect(after.ai2Battlefield.map(c => c.name)).toEqual(['Island']);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});

describe('3D — "target opponent" is a chosen seat', () => {
  it('a supplied chosenSeat is the audience; a departed one refuses', () => {
    const state = choosePlayerState();
    expect(toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state, chosenSeat: 'ai3' }))
      .toEqual([{ type: 'DISCARD', controller: 'ai3', amount: 1 }]);
    const gone = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state: withEliminated(state, 'ai3'), chosenSeat: 'ai3' });
    expect(gone).toEqual([{ type: 'LOG_MESSAGE', message: 'Probe Discard: AI3 has left the game — no effect.' }]);
  });

  it("an AI controller without a chosenSeat takes chooseOpponent's pick", () => {
    const state = choosePlayerState();
    const pick = chooseOpponent(state, 'ai', { purpose: 'discard', candidates: ['ai2', 'ai3', 'player'] });
    expect(pick).toBe('ai2'); // the fullest hand
    const source = { ...choosePlayerSource(), owner: 'ai', instanceId: 'ai_probe' };
    expect(toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'ai', sourceCard: source, state }))
      .toEqual([{ type: 'DISCARD', controller: 'ai2', amount: 1 }]);
  });

  it('a human controller with three live opponents gets the CHOOSE_PLAYER pseudo-mutation — the shared fixture, byte for byte', () => {
    const state = choosePlayerState();
    const muts = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state });
    expect(muts).toEqual([CHOOSE_PLAYER_MUTATION]);
    // A departed seat is never among the candidates; two left is still a choice.
    const two = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state: withEliminated(state, 'ai2') });
    expect(two[0].among).toEqual(['ai', 'ai3']);
    // One candidate left is no choice at all.
    const one = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state: withEliminated(withEliminated(state, 'ai2'), 'ai3') });
    expect(one).toEqual([{ type: 'DISCARD', controller: 'ai', amount: 1 }]);
  });

  it('one choice serves the whole tail: "target opponent loses 3 life and discards a card"', () => {
    const state = choosePlayerState();
    const muts = spellMutations('Target opponent loses 3 life and discards a card.', { controller: 'player', state });
    expect(muts).toHaveLength(1);
    expect(muts[0].type).toBe('CHOOSE_PLAYER');
    expect(muts[0].payload.atoms.map(a => a.kind)).toEqual(['life', 'discard']);
    expect(muts[0].purpose).toBe('drain');
  });

  it('a protected seat cannot be targeted: excluded from `among`, refused when it is the chosen one', () => {
    const state = { ...choosePlayerState(), playerProtection: { ai3: { everything: true, source: 'The One Ring' } } };
    const muts = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state });
    expect(muts[0].type).toBe('CHOOSE_PLAYER');
    expect(muts[0].among).toEqual(['ai', 'ai2']);
    const chosen = toMutations({ effects: [TARGET_DISCARD_ATOM] }, { controller: 'player', sourceCard: choosePlayerSource(), state, chosenSeat: 'ai3' });
    expect(chosen).toEqual([{ type: 'LOG_MESSAGE', message: "Probe Discard: AI3 has protection from everything and can't be targeted — no effect." }]);
  });

  it('"tap all creatures target opponent controls" taps the chosen seat\'s creatures', () => {
    const state = fourSeatState({ aiBattlefield: [bear('ai')], ai2Battlefield: [bear('ai2'), elf('ai2')], ai3Battlefield: [elf('ai3')] });
    const muts = spellMutations('Tap all creatures target opponent controls.', { controller: 'player', state, chosenSeat: 'ai2' });
    expect(muts).toEqual([
      { type: 'TAP_UNTAP_CARD', cardId: 'ai2_bear', tapped: true },
      { type: 'TAP_UNTAP_CARD', cardId: 'ai2_elf', tapped: true }
    ]);
    // An AI controller takes the tap-all policy's seat (the largest board,
    // nudged by the persona knobs — read off threat.js, never assumed here).
    const picked = chooseOpponent(state, 'ai3', { purpose: 'tapAll' });
    expect(['ai', 'ai2']).toContain(picked);
    expect(spellMutations('Tap all creatures target opponent controls.', { controller: 'ai3', state }).map(m => m.cardId))
      .toEqual(state[`${picked}Battlefield`].map(c => c.instanceId));
  });
});

describe('3D — "the defending player" is the seat the attack was aimed at', () => {
  const nemesis = (owner) => perm(owner, 'Nemesis of Reason', 'Creature — Leviathan Horror', NEMESIS, { power: '3', toughness: '7' });
  const libraries = () => ({
    playerLibrary: Array.from({ length: 12 }, (_, i) => land('player', `player_l${i}`)),
    aiLibrary: Array.from({ length: 12 }, (_, i) => land('ai', `ai_l${i}`)),
    ai2Library: Array.from({ length: 12 }, (_, i) => land('ai2', `ai2_l${i}`))
  });

  it('a stamped defender mills, applied', () => {
    const n = nemesis('ai3');
    const state = fourSeatState({ ...libraries(), ai3Battlefield: [{ ...n, attacking: true, attackingPlayer: 'ai' }] });
    const muts = toMutations(triggerOf(n), { controller: 'ai3', sourceCard: n, state, defender: 'ai' });
    expect(muts).toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
    expect(applyMutations(state, muts, 'ai3', {}).aiLibrary).toHaveLength(2);
    // No payload: read off the stamped attackers.
    expect(toMutations(triggerOf(n), { controller: 'ai3', sourceCard: n, state })).toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
  });

  it('two attacked seats and no stamp: the human controller chooses among them (CR 802.3a)', () => {
    const n = nemesis('player');
    const state = fourSeatState({
      ...libraries(),
      playerBattlefield: [{ ...n, attacking: true, attackingPlayer: 'ai2' }, { ...bear('player'), attacking: true, attackingPlayer: 'ai' }]
    });
    const muts = toMutations(triggerOf(n), { controller: 'player', sourceCard: n, state });
    expect(muts).toHaveLength(1);
    expect(muts[0]).toMatchObject({ type: 'CHOOSE_PLAYER', controller: 'player', purpose: 'defender', among: ['ai', 'ai2'], resumeKey: 'compiledAudience' });
    // An AI controller decides by policy (the lowest life among the attacked seats).
    const ai3 = nemesis('ai3');
    const aiState = fourSeatState({
      ...libraries(), aiLife: 12,
      ai3Battlefield: [{ ...ai3, attacking: true, attackingPlayer: 'ai2' }, { ...bear('ai3'), attacking: true, attackingPlayer: 'ai' }]
    });
    expect(toMutations(triggerOf(ai3), { controller: 'ai3', sourceCard: ai3, state: aiState })).toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
  });

  it('outside combat there is no defending player — refused with the reason, never defaulted (§0.4 R10)', () => {
    const n = nemesis('player');
    const state = fourSeatState({ ...libraries(), playerBattlefield: [n] });
    const muts = toMutations(triggerOf(n), { controller: 'player', sourceCard: n, state });
    expect(muts).toEqual([{ type: 'LOG_MESSAGE', message: 'Nemesis of Reason: there is no defending player — no effect.' }]);
    expect(applyMutations(state, muts, 'player', {}).aiLibrary).toHaveLength(12);
  });

  it('"that player" after a combat-damage clause is the damaged seat', () => {
    const sword = perm('player', 'Sword of Feast and Famine', 'Artifact — Equipment', SWORD_FF);
    const state = fourSeatState({ playerBattlefield: [sword], ai2Hand: [land('ai2', 'ai2_h1')] });
    const muts = toMutations(triggerOf(sword), { controller: 'player', sourceCard: sword, state, defender: 'ai2' });
    expect(muts[0]).toEqual({ type: 'DISCARD', controller: 'ai2', amount: 1 });
    expect(applyMutations(state, muts, 'player', {}).ai2Hand).toHaveLength(0);
  });
});

describe('3D — conditions and permissions read every live opponent', () => {
  it('"an opponent lost/was dealt N" is any live opponent; a departed seat\'s row is ignored (§0.4 R14)', () => {
    const state = fourSeatState({ lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 5 }, damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 7, ai3: 0 } });
    expect(evaluateCondition(state, { kind: 'lifeLost', who: 'opponent', scope: 'each', min: 3 }, 'player', null)).toBe(true);
    expect(evaluateCondition(withEliminated(state, 'ai3'), { kind: 'lifeLost', who: 'opponent', scope: 'each', min: 3 }, 'player', null)).toBe(false);
    expect(evaluateCondition(state, { kind: 'damageDealt', who: 'opponent', scope: 'each', min: 7 }, 'ai3', null)).toBe(true);
    expect(evaluateCondition(state, { kind: 'damageDealt', who: 'opponent', scope: 'each', min: 7 }, 'ai2', null)).toBe(false);
    expect(evaluateCondition(fourSeatState({ ai3Graveyard: Array.from({ length: 3 }, (_, i) => land('ai3', `g${i}`)) }),
      { kind: 'graveyardCount', who: 'opponent', scope: 'each', min: 3 }, 'player', null)).toBe(true);
  });

  it('"if an opponent lost life this turn" on a cast permission is any live opponent', () => {
    const exiled = card('ai2_treat', 'Treat', 'Sorcery', { owner: 'ai2', castPermission: { by: 'player', requiresOpponentLostLife: true } });
    const yes = fourSeatState({ playerExile: [exiled], lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 2 } });
    expect(castableFromExile(exiled, yes, 'player')).toBe(true);
    const no = fourSeatState({ playerExile: [exiled], lifeLostThisTurn: { player: 3, ai: 0, ai2: 0, ai3: 0 } });
    expect(castableFromExile(exiled, no, 'player')).toBe(false);
  });
});

// ------------------------------------------------ the carrier and the resumer

describe('3D — the CHOOSE_PLAYER carrier (shared with 3E)', () => {
  it('survives JSON', () => {
    expect(JSON.parse(JSON.stringify(CHOOSE_PLAYER_MUTATION))).toEqual(CHOOSE_PLAYER_MUTATION);
  });

  it('the transposition swaps its seat values and is an involution on it', () => {
    const wrapped = { ...choosePlayerState(), pendingPlayerChoice: choosePlayerRequestOf(CHOOSE_PLAYER_MUTATION) };
    const view = swapSeats(wrapped, 'ai2', 'ai');
    expect(view.pendingPlayerChoice.among).toEqual(['ai2', 'ai', 'ai3']);
    expect(view.pendingPlayerChoice.controller).toBe('player');
    expect(view.pendingPlayerChoice.payload.ctx.controller).toBe('player');
    expect(view.pendingPlayerChoice.payload.atom).toEqual(TARGET_DISCARD_ATOM);
    expect(swapSeats(view, 'ai2', 'ai')).toEqual(wrapped);
    const human = swapSeats(wrapped, 'player', 'ai');
    expect(human.pendingPlayerChoice.controller).toBe('ai');
    expect(human.pendingPlayerChoice.among).toEqual(['player', 'ai2', 'ai3']);
  });

  it("'compiledAudience' is registered at load and re-runs the atoms for the chosen seat, then applies `rest`", () => {
    expect(resumerFor('compiledAudience')).toBeTypeOf('function');
    const request = choosePlayerRequestOf(CHOOSE_PLAYER_MUTATION, [{ type: 'CHANGE_LIFE', target: 'player', amount: 1 }]);
    const state = { ...choosePlayerState(), pendingPlayerChoice: request };
    const res = resumeRequest(state, request, 'ai3', {});
    expect(res.request).toBeNull();
    expect(res.state.pendingPlayerChoice).toBeNull();
    expect(res.state.ai3Hand).toHaveLength(0);
    expect(res.state.ai2Hand).toHaveLength(2);
    expect(res.state.playerLife).toBe(41);
    expect(res.state.logHistory.some(l => /AI3 discards/.test(l))).toBe(true);
    // The answer can also ride the request (`chosenSeat`) when the walk carries none.
    const stamped = { ...request, chosenSeat: 'ai2', answers: [] };
    const again = resumeRequest({ ...choosePlayerState(), pendingPlayerChoice: stamped }, stamped, undefined, {});
    expect(again.state.ai2Hand).toHaveLength(1);
  });

  it('a JSON round trip of the parked request resumes the same way (the request lives in state)', () => {
    const request = JSON.parse(JSON.stringify(choosePlayerRequestOf(CHOOSE_PLAYER_MUTATION)));
    const res = resumeRequest({ ...choosePlayerState(), pendingPlayerChoice: request }, request, 'ai', {});
    expect(res.state.aiHand).toHaveLength(0);
  });

  it('an injected applier is preferred over the module import', () => {
    const request = choosePlayerRequestOf(CHOOSE_PLAYER_MUTATION);
    let seen = null;
    const applyMutationsSpy = (state, muts) => { seen = muts; return { ...state, logHistory: [...state.logHistory, 'spy'] }; };
    const res = resumeRequest({ ...choosePlayerState(), pendingPlayerChoice: request }, request, 'ai3', { applyMutations: applyMutationsSpy });
    expect(seen).toEqual([{ type: 'DISCARD', controller: 'ai3', amount: 1 }]);
    expect(res.state.logHistory.at(-1)).toBe('spy');
    // registerResumer is the one door: a re-registration replaces the factory (vi.resetModules parity).
    expect(registerResumer('compiledAudience', resumerFor('compiledAudience'))).toBe(resumerFor('compiledAudience'));
  });
});

// ------------------------------------------------------- N = 2, unchanged

describe('3D — at two seats every emitter answers as before (the enumerated "each player" lines aside)', () => {
  const two = (over = {}) => twoSeatState(over);

  it('life, drain and the gain shapes', () => {
    expect(spellMutations('Each opponent loses 2 life.', { controller: 'player', state: two() })).toEqual([life('ai', -2)]);
    expect(spellMutations('Each opponent loses 2 life.', { controller: 'ai', state: two() })).toEqual([life('player', -2)]);
    expect(spellMutations('Target opponent loses 2 life.', { controller: 'player', state: two() })).toEqual([life('ai', -2)]);
    // The coverage probe: no state at all reads the two-seat defaults.
    expect(spellMutations('Each opponent loses 2 life.', { controller: 'player' })).toEqual([life('ai', -2)]);
    const zula = perm('player', 'Zulaport Cutthroat', 'Creature — Human Rogue Ally', ZULAPORT, { power: '1', toughness: '1' });
    expect(toMutations(triggerOf(zula), { controller: 'player', sourceCard: zula, state: two() })).toEqual([life('ai', -1), life('player', 1)]);
    expect(spellMutations(EXSANGUINATE, { controller: 'ai', state: two() }, { xValue: 3 })).toEqual([life('player', -3), life('ai', 3)]);
    expect(spellMutations('Each opponent loses life equal to the life they lost this turn.', { controller: 'ai', state: two({ lifeLostThisTurn: { player: 4, ai: 1 } }) }))
      .toEqual([life('player', -4)]);
  });

  it('discard, draw-per-discarded, mill, the wipe and the bounce', () => {
    const state = two({ aiHand: [land('ai', 'ai_h1')], playerLibrary: [land('player', 'p_l1')] });
    expect(spellMutations('Target opponent discards a card.', { controller: 'player', state })).toEqual([{ type: 'DISCARD', controller: 'ai', amount: 1 }]);
    expect(spellMutations('Target opponent discards a card.', { controller: 'ai', state })).toEqual([{ type: 'DISCARD', controller: 'player', amount: 1 }]);
    expect(spellMutations(SYPHON_MIND, { controller: 'player', state }))
      .toEqual([{ type: 'DISCARD', controller: 'ai', amount: 1 }, { type: 'DRAW_CARDS', controller: 'player', amount: 1 }]);
    expect(spellMutations(SYPHON_MIND, { controller: 'ai', state })).toEqual([{ type: 'DISCARD', controller: 'player', amount: 1 }]);
    expect(spellMutations('Destroy all creatures your opponents control.', { controller: 'player', state }))
      .toEqual([{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'ai' }, exile: false }]);
    expect(toMutations({ effects: [{ kind: 'massBounce', filter: "nonland permanent you don't control" }] }, { controller: 'ai', state }))
      .toEqual([{ type: 'BOUNCE_ALL', filter: { side: 'player', nonland: true, types: undefined } }]);
    expect(spellMutations("Exile target player's graveyard.", { controller: 'ai', state })).toEqual([{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'player' }]);
    const n = perm('player', 'Nemesis of Reason', 'Creature — Leviathan Horror', NEMESIS, { power: '3', toughness: '7' });
    const combat = two({ playerBattlefield: [{ ...n, attacking: true }] });
    expect(toMutations(triggerOf(n), { controller: 'player', sourceCard: n, state: combat })).toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
    expect(toMutations(triggerOf(n), { controller: 'player', sourceCard: n, state: combat, defender: 'ai' })).toEqual([{ type: 'MILL', controller: 'ai', amount: 10 }]);
  });

  it('"each player" — the enumerated lines: the caster is reached, in APNAP order (CR 101.4)', () => {
    // Draw and discard already reached both seats; their order is now APNAP
    // from the active player rather than "the caster first" — identical while
    // the caster is the active player.
    expect(spellMutations('Each player draws a card.', { controller: 'player', state: two() }))
      .toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }, { type: 'DRAW_CARDS', controller: 'ai', amount: 1 }]);
    expect(spellMutations('Each player draws a card.', { controller: 'ai', state: two({ activePlayer: 'ai' }) }))
      .toEqual([{ type: 'DRAW_CARDS', controller: 'ai', amount: 1 }, { type: 'DRAW_CARDS', controller: 'player', amount: 1 }]);
    expect(spellMutations('Each player draws a card.', { controller: 'ai', state: two() }))
      .toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }, { type: 'DRAW_CARDS', controller: 'ai', amount: 1 }]);
    // The named fix: the damage face phrase "each player" had hit the one
    // opponent only. Plague Spitter now hits both faces (and every creature).
    const spitter = perm('player', 'Plague Spitter', 'Creature — Phyrexian Horror', PLAGUE_SPITTER, { power: '2', toughness: '2' });
    const state = two({ playerBattlefield: [spitter, elf('player')], aiBattlefield: [elf('ai'), bear('ai')] });
    const muts = toMutations(triggerOf(spitter, 0), { controller: 'player', sourceCard: spitter, state });
    expect(muts.map(m => (m.type === 'DAMAGE_CREATURE' ? m.cardId : `${m.target} ${m.amount}`)))
      .toEqual(['player_PlagueSpitter', 'player_elf', 'ai_elf', 'ai_bear', 'player -1', 'ai -1']);
    const after = applyMutations(state, muts, 'player', {});
    expect(lifeOf(after)).toMatchObject({ player: 39, ai: 39 });
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Plague Spitter']);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(after.playerGraveyard.map(c => c.name)).toEqual(['Llanowar Elves']);
  });
});
