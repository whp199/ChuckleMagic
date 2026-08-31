// 0.4.0 W5 — holding up mana.
//
// W4 gave the AI a reason to KEEP its instants. That is only half of it: an
// opponent who holds a Counterspell and then taps out for a creature is
// holding a Counterspell it cannot cast. In the W4 driven game the AI
// countered only because its deck had nothing else to spend mana on.
//
// The failure modes are opposite:
//   too greedy  — the AI holds two lands up from turn two and never develops,
//                 and a game where nobody commits anything is worse than one
//                 where the AI taps out
//   too loose   — it taps out every turn and the counter never gets cast,
//                 which is the 0.3.x behaviour with extra steps
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  shouldHoldUp, cheapestHeldInstant, stillAffordsAfter, HOLD_UP_MIN_SOURCES
} from '../manaHold';
import { generateDummyActions } from '../../services/dummyAi';
import { parseManaCost, solveManaPayment } from '../../services/rules';

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const island = (id, tapped = false) => ({
  instanceId: `ai_${id}`, owner: 'ai', name: 'Island',
  typeLine: 'Basic Land — Island', rulesText: '', tapped
});

const counterspell = {
  instanceId: 'ai_counter', owner: 'ai', name: 'Counterspell',
  typeLine: 'Instant', manaCost: '{U}{U}', cmc: 2,
  rulesText: 'Counter target spell.'
};

// {3}{U} — cheap enough to cast off four lands, expensive enough that casting
// it and holding up Counterspell at the same time is impossible.
const merfolk = {
  instanceId: 'ai_merfolk', owner: 'ai', name: 'Man-o\'-War',
  typeLine: 'Creature — Jellyfish', manaCost: '{2}{U}', cmc: 3,
  rulesText: 'When this creature enters, return target creature to its owner\'s hand.',
  power: 2, toughness: 2
};

const baseState = (over = {}) => ({
  playerHand: [], aiHand: [],
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  stack: [], currentPhase: 'main1', activePlayer: 'ai',
  priorityPlayer: 'ai', passedInSuccession: 0, turnNumber: 5,
  landsPlayedThisTurn: 1, logHistory: [],
  ...over
});

const payFor = (state, card, sources) => solveManaPayment(
  parseManaCost(card.manaCost), state.aiManaPool, sources, 0,
  { battlefield: state.aiBattlefield, commanderIdentity: null }
);

describe('W5 — what is worth holding', () => {
  it('finds the cheapest castable instant in hand', () => {
    const state = baseState({
      aiHand: [counterspell],
      aiBattlefield: [island('l1'), island('l2'), island('l3')]
    });
    expect(cheapestHeldInstant(state, 'ai')?.card.name).toBe('Counterspell');
  });

  it('holds nothing when there is no instant', () => {
    const state = baseState({
      aiHand: [merfolk],
      aiBattlefield: [island('l1'), island('l2'), island('l3')]
    });
    expect(cheapestHeldInstant(state, 'ai')).toBeNull();
  });

  // A pitch spell costs no mana, so there is nothing to reserve for it.
  // Reserving lands to hold up Force of Will is precisely backwards.
  it('does not reserve mana for a free cast', () => {
    const state = baseState({
      aiHand: [{
        instanceId: 'ai_fg', owner: 'ai', name: 'Fierce Guardianship',
        typeLine: 'Instant', manaCost: '{2}{U}', cmc: 3,
        rulesText: 'If you control a commander, you may cast this spell without paying its mana cost.\nCounter target noncreature spell.'
      }],
      aiBattlefield: [
        island('l1'), island('l2'), island('l3'),
        { instanceId: 'ai_cmd', owner: 'ai', name: 'Aesi, Tyrant of Gyre Strait', typeLine: 'Legendary Creature — Serpent', rulesText: '', isCommander: true, tapped: false }
      ]
    });
    expect(cheapestHeldInstant(state, 'ai')).toBeNull();
  });
});

describe('W5 — the reservation decision', () => {
  it('declines a spell that would tap out over a held counter', () => {
    // Four lands, Man-o'-War is {2}{U} and Counterspell is {U}{U}: casting
    // the creature leaves one land, which cannot pay for the counter.
    const sources = [island('l1'), island('l2'), island('l3'), island('l4')];
    const state = baseState({ aiHand: [counterspell, merfolk], aiBattlefield: sources });
    const res = shouldHoldUp(state, 'ai', payFor(state, merfolk, sources), sources);
    expect(res.hold).toBe(true);
    expect(res.held.card.name).toBe('Counterspell');
    expect(res.reason).toMatch(/holding 2 for Counterspell/);
  });

  it('allows it once there is enough mana for both', () => {
    // Five lands: {2}{U} plus {U}{U} is five, so nothing has to be given up.
    const sources = [island('l1'), island('l2'), island('l3'), island('l4'), island('l5')];
    const state = baseState({ aiHand: [counterspell, merfolk], aiBattlefield: sources });
    const res = shouldHoldUp(state, 'ai', payFor(state, merfolk, sources), sources);
    expect(res.hold).toBe(false);
    expect(res.reason).toMatch(/stays castable/);
  });

  it('develops rather than holding when it has too few sources', () => {
    // Two lands and a Counterspell: holding here means never playing anything.
    const sources = [island('l1'), island('l2')];
    const state = baseState({ aiHand: [counterspell], aiBattlefield: sources });
    const res = shouldHoldUp(state, 'ai', { ok: true, tapPlan: sources, leftover: emptyPool() }, sources);
    expect(res.hold).toBe(false);
    expect(res.reason).toMatch(/developing/);
    expect(sources.length).toBeLessThan(HOLD_UP_MIN_SOURCES);
  });

  it('never holds when there is nothing to hold', () => {
    const sources = [island('l1'), island('l2'), island('l3'), island('l4')];
    const state = baseState({ aiHand: [merfolk], aiBattlefield: sources });
    const res = shouldHoldUp(state, 'ai', payFor(state, merfolk, sources), sources);
    expect(res.hold).toBe(false);
    expect(res.reason).toMatch(/nothing worth holding/);
  });

  it('treats an unaffordable play as nothing to decide', () => {
    const sources = [island('l1'), island('l2'), island('l3')];
    const state = baseState({ aiHand: [counterspell], aiBattlefield: sources });
    expect(stillAffordsAfter(state, 'ai', { ok: false }, cheapestHeldInstant(state, 'ai'), sources)).toBe(true);
  });
});

describe('W5 — the practice opponent actually holds up', () => {
  it('passes on a creature it can afford, to keep Counterspell live', () => {
    const sources = [island('l1'), island('l2'), island('l3'), island('l4')];
    const res = generateDummyActions(baseState({
      aiHand: [counterspell, merfolk], aiBattlefield: sources
    }));
    expect(res.actions.filter(a => a.type === 'CAST_SPELL')).toEqual([]);
    // …and says why, so a skipped play does not read as a bug in the log.
    expect(res.thoughtProcess).toMatch(/Not casting Man-o'-War — holding 2 for Counterspell/);
  });

  it('casts it once the mana stretches to both', () => {
    const sources = [island('l1'), island('l2'), island('l3'), island('l4'), island('l5')];
    const res = generateDummyActions(baseState({
      aiHand: [counterspell, merfolk], aiBattlefield: sources
    }));
    expect(res.actions.some(a => a.type === 'CAST_SPELL' && a.cardId === 'ai_merfolk')).toBe(true);
  });

  it('still develops on an early board', () => {
    // Three lands, no counter in hand: nothing to hold, so play the creature.
    const sources = [island('l1'), island('l2'), island('l3')];
    const res = generateDummyActions(baseState({ aiHand: [merfolk], aiBattlefield: sources }));
    expect(res.actions.some(a => a.type === 'CAST_SPELL' && a.cardId === 'ai_merfolk')).toBe(true);
  });
});
