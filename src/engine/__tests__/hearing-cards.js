// Printed cards (fixtures/hearing.json, real Scryfall records) at a small table,
// for the tests that ask which event a trigger answers to.
import { expect } from 'vitest';
import corpus from './fixtures/hearing.json';
import { applyMutations } from '../mutations';
import { emitEvent, pushSpellToStack } from '../events';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { toEngineCard } from '../../../scripts/lib/deck-source.mjs';

let made = 0;
/** The printed card in a seat's hands: `card('Blood Artist', 'ai', { tapped: true })`. */
export const card = (name, seat = 'ai', over = {}) => {
  const printed = corpus.cards.find(c => c.name === name);
  if (!printed) throw new Error(`Missing in fixtures/hearing.json: ${name}`);
  return { ...toEngineCard(printed, 0), instanceId: `${seat}_${name.toLowerCase().replace(/[^a-z]+/g, '-')}_${made++}`, owner: seat, counters: {}, tapped: false, summoningSickness: false, ...over };
};
export const table = (over = {}) => {
  const seat = s => ({ [`${s}Battlefield`]: [], [`${s}Hand`]: [], [`${s}Graveyard`]: [], [`${s}Exile`]: [], [`${s}Library`]: [], [`${s}Life`]: 40,
    [`${s}ManaPool`]: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, [`${s}CommandZone`]: { commander: null, inZone: false }, [`${s}MulliganState`]: 'kept' });
  return { ...seat('player'), ...seat('ai'), stack: [], logHistory: [], turnNumber: 5, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1',
    seats: { player: { kind: 'human' }, ai: { kind: 'ai' } }, lifeLostThisTurn: { player: 0, ai: 0 }, lifeGainedThisTurn: { player: 0, ai: 0 }, damageToPlayersThisTurn: { player: 0, ai: 0 },
    commanderDamage: { player: {}, ai: {} }, ...over };
};
const CTX = { forceStackTriggers: true };
export const move = (state, id, to, seat = 'ai') => applyMutations(state, [{ type: 'MOVE_CARD', cardId: id, to, controller: seat }], seat, CTX);
export const die = (state, id, seat = 'ai') => move(state, id, 'graveyard', seat);
/** The spell cast from nowhere, with its cast triggers above it. */
export const cast = (state, spell, seat = 'ai', over = {}) => pushSpellToStack(state, { instanceId: `cast_${spell.instanceId}`, card: spell, controller: seat, countered: false, ...over }, CTX).state;
export const stacked = state => state.stack.filter(i => i.card.isTrigger).map(i => (i.card.originalCard || i.card).name);
/** Everything on the stack resolved from the top by the engine alone; stops at a question to a person. */
export const settle = state => {
  let next = state;
  for (let i = 0; next.stack.length && i < 20 && !next.pendingResolutionChoice && !next.pendingZoneTarget; i++) {
    const got = resolveScriptedItem(next, next.stack.at(-1), CTX);
    expect(got.handled, next.stack.at(-1).card.name).toBe(true);
    if (got.requests?.length) return { ...got.state ?? next, requests: got.requests };
    next = got.state;
  }
  return next;
};
/** An event as the bus raises it. */
export const raise = (state, type, subject, seat = 'ai', payload = {}, over = {}) => emitEvent(state, { type, controller: seat, subject, payload, ...over }, CTX).state;
/** Combat damage each of these attackers dealt to a player, one event each and one for them all. */
export const connect = (state, attackers, seat = 'ai', defender = 'player') => raise(attackers.reduce((s, c) => raise(s, 'combatDamageToPlayer', c, seat, { damage: 1, defender }), state),
  'combatDamageBatch', null, seat, { defender, attackers, amount: attackers.length }, { defender });
/** These attackers declared at one player. */
export const declare = (state, attackers, seat = 'ai', defender = 'player') =>
  declareAttackers({ ...state, activePlayer: seat, currentPhase: 'declareAttackers', stack: [] }, seat, attackers.map(c => ({ cardId: c.instanceId, defender }))).state;
