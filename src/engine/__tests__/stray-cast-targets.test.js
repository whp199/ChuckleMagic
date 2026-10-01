// Round-3 game (2026-09-18) — two resolutions that did not resolve:
//
//   (1) GLM cast Sign in Blood "targeting spell ID: ai" — a seat — and the
//       spell fizzled "with no legal targets": the compiler had no cast-time
//       target spec for "target player draws two cards and loses 2 life", so
//       the seat id was checked as a permanent; and the spell rung always drew
//       for the caster anyway.
//   (2) Claude Fable cast Angel of Finality with `targetCardId: "ai3"`, the
//       player whose graveyard its ENTRY trigger exiles; stamped on the
//       creature spell, the id fizzled the creature itself into the graveyard.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { fourSeatState, perm, basic, SEATS } from './deckd.fixture';
import { compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';


const sib = (owner) => ({ instanceId: `${owner}_sib`, name: 'Sign in Blood', typeLine: 'Sorcery', manaCost: '{B}{B}', cmc: 2, owner, rulesText: 'Target player draws two cards and loses 2 life.' });
const angel = (owner) => ({ instanceId: `${owner}_angel`, name: 'Angel of Finality', typeLine: 'Creature — Angel', manaCost: '{3}{W}', cmc: 4, power: '3', toughness: '4', owner, keywords: ['Flying'], rulesText: "Flying\nWhen this creature enters, exile all cards from target player's graveyard." });
const resolveTop = (s) => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };

describe('Sign in Blood aimed at a seat', () => {
  it('is a player-target spell', () => {
    expect(compiledSpellTargetSpec(sib('ai3'))).toMatchObject({ zone: 'players', hint: 'player' });
  });
  it.each(SEATS)('%s casts it at a rival: that seat draws two and loses two', (side) => {
    const rival = SEATS.find(x => x !== side);
    let s = fourSeatState({ activePlayer: side, priorityPlayer: side, [`${rival}Library`]: [basic(rival, 'l1', 'Forest', 'G'), basic(rival, 'l2', 'Forest', 'G'), basic(rival, 'l3', 'Forest', 'G')] });
    s.stack = [{ instanceId: 'sib', card: sib(side), controller: side, targetCardId: rival, countered: false }];
    s = resolveTop(s);
    expect(s.stack).toHaveLength(0);
    expect(s[`${rival}Hand`]).toHaveLength(2);
    expect(s[`${rival}Life`]).toBe(38);
    expect(s[`${side}Life`]).toBe(40);
    expect(s.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(false);
  });
  it('a seat that has left the game is not a legal target: the spell fizzles (CR 608.2b)', () => {
    let s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Library: [basic('ai3', 'l1', 'Forest', 'G')], aiLibrary: [basic('ai', 'l1', 'Forest', 'G')] });
    s.seats.ai = { ...s.seats.ai, eliminated: { reason: 'life', turn: 3 } };
    s.stack = [{ instanceId: 'sib', card: sib('ai3'), controller: 'ai3', targetCardId: 'ai', countered: false }];
    s = resolveTop(s);
    expect(s.aiHand).toHaveLength(0);
    expect(s.ai3Hand).toHaveLength(0);
    expect(s.logHistory.some(l => /\[Fizzle\] "Sign in Blood"/.test(l))).toBe(true);
  });
});

describe('a target on a permanent spell that has none', () => {
  const board = () => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1',
    aiHand: [angel('ai')], aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 3 },
    ai3Graveyard: [perm('ai3', 'g1', 'Dead Bear', 'Creature — Bear')],
    playerGraveyard: [perm('player', 'g1', 'Dead Bear', 'Creature — Bear'), perm('player', 'g2', 'Dead Bear', 'Creature — Bear'), perm('player', 'g3', 'Dead Bear', 'Creature — Bear')] });
  it('casts untargeted, keeps the id as an entry hint, and the entry trigger exiles the hinted seat’s graveyard', () => {
    const r = applyAiAction(board(), { type: 'CAST_SPELL', cardId: 'ai_angel', targetCardId: 'ai3' });
    const item = r.state.stack.find(i => i.card.name === 'Angel of Finality');
    expect(item.targetCardId).toBeNull();
    expect(item.card.entryTargetHint).toBe('ai3');
    // 0.51.0 fix pass 2 — the validator's note is the seat's own (`notes`), not a public log line
    expect(r.notes.some(l => /"Angel of Finality" is cast without a target — "ai3" is kept for its entry trigger/.test(l))).toBe(true);
    expect(r.state.logHistory.some(l => /kept for its entry trigger/.test(l))).toBe(false);
    const s = resolveTop(r.state);
    const onField = s.aiBattlefield.find(c => c.name === 'Angel of Finality');
    expect(onField).toBeTruthy();
    expect(onField.entryTargetHint).toBeUndefined();
    expect(s.aiGraveyard.find(c => c.name === 'Angel of Finality')).toBeUndefined();
    expect(s.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(false);
    // The hinted seat, not the policy's biggest graveyard.
    expect(s.ai3Graveyard).toHaveLength(0);
    expect(s.playerGraveyard).toHaveLength(3);
    expect(s.ai3Exile.map(c => c.name)).toEqual(['Dead Bear']);
  });
  it('without a hint the policy still chooses, and a stray id on the stack never fizzles the permanent', () => {
    let s = board();
    s.stack = [{ instanceId: 'angel', card: angel('ai'), controller: 'ai', targetCardId: 'ai3', countered: false }];
    s.aiHand = [];
    s = resolveTop(s);
    expect(s.aiBattlefield.find(c => c.name === 'Angel of Finality')).toBeTruthy();
    expect(s.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(false);
    const exiled = ['player', 'ai2', 'ai3'].filter(seat => s[`${seat}Graveyard`].length === 0 && (s[`${seat}Exile`] || []).length > 0);
    expect(exiled).toHaveLength(1);
  });
});
