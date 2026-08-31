// 0.7.14 — the practice opponent holds the instants it can USE, not all of them.
//
// 0.4.0 W4 stopped the AI firing instants at sorcery speed into an empty stack
// — a driven game logged four Counterspells in a row, each one "resolves, but
// there was no spell to counter". Its reasoning is exactly right about counters
// and about removal saved for an attacker, and it was implemented as "hold
// EVERY instant", which is exactly wrong about everything else.
//
// `generateDummyResponse` spends an instant on precisely two shapes: a counter
// against a real spell on the stack, or removal aimed at the biggest attacker.
// An instant matching neither was not being held, it was being buried — it
// could not be cast in ANY window, ever. Measured across the 65 instants in the
// cache: 30 were dead cards, including Akroma's Will, Fact or Fiction, Growth
// Spiral, Heroic Intervention and Cyclonic Rift.
//
// The predicate is lifted FROM the response rung's own patterns so the two
// policies cannot drift: whatever that rung learns to spend, this one holds.

import { describe, it, expect } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { shouldHoldUp, cheapestHeldInstant } from '../../engine/manaHold';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `ze_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine, rulesText, manaCost: over.manaCost || '', cmc: over.cmc ?? 2,
  power: over.power ?? null, toughness: over.toughness ?? null, tapped: false, ...over
});

const land = (i, type, colour) => card(`${type}${i}`, `Basic Land — ${type}`,
  `({T}: Add {${colour}}.)`, { instanceId: `ze_l${type}${i}`, cmc: 0 });
const lands = [['Plains', 'W'], ['Island', 'U'], ['Forest', 'G']]
  .flatMap(([t, c]) => [1, 2, 3, 4].map(i => land(i, t, c)));

const beast = (side, i, power) => card(`Beast${side}${i}`, 'Creature — Beast', '',
  { instanceId: `ze_${side}b${i}`, owner: side, power: String(power), toughness: '3', summoningSickness: false, cmc: 3 });

const board = (hand, over = {}) => ({
  aiHand: hand, playerHand: [],
  aiBattlefield: [...lands, beast('ai', 1, 3)],
  playerBattlefield: [beast('player', 1, 5)],
  aiGraveyard: [], playerGraveyard: [], aiExile: [], playerExile: [],
  aiLibrary: [], playerLibrary: [], aiLife: 40, playerLife: 40,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai', turnNumber: 9,
  hasPlayedLandThisTurn: true,
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  ...over
});

const castsIt = (spell, over) => {
  const actions = generateDummyActions(board([spell], over)).actions || [];
  return actions.some(a => a.type === 'CAST_SPELL' && a.cardId === spell.instanceId);
};

// Real Scryfall text.
const HEROIC = card('Heroic Intervention', 'Instant',
  'Permanents you control gain hexproof and indestructible until end of turn.', { manaCost: '{1}{G}' });
const FACT = card('Fact or Fiction', 'Instant',
  'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the rest into your graveyard.', { manaCost: '{3}{U}' });
const COUNTERSPELL = card('Counterspell', 'Instant', 'Counter target spell.', { manaCost: '{U}{U}' });
const SWORDS = card('Swords to Plowshares', 'Instant',
  'Exile target creature. Its controller gains life equal to its power.', { manaCost: '{W}' });

describe('0.7.14 — an instant with nothing to react to gets cast', () => {
  it('casts a proactive instant in the main phase', () => {
    expect(castsIt(HEROIC)).toBe(true);
  });

  it('casts a card-advantage instant too', () => {
    expect(castsIt(FACT)).toBe(true);
  });
});

describe('0.7.14 — W4 is preserved exactly', () => {
  it('still HOLDS a counterspell', () => {
    // The bug W4 was written for: four Counterspells fired into an empty stack.
    expect(castsIt(COUNTERSPELL)).toBe(false);
  });

  it('still HOLDS instant-speed removal for an attacker', () => {
    expect(castsIt(SWORDS)).toBe(false);
  });

  it('and the response rung can still spend the counter it kept', () => {
    const playerSpell = {
      instanceId: 'ze_stack', controller: 'player',
      card: card('Big Thing', 'Creature — Giant', '', { owner: 'player', manaCost: '{5}' })
    };
    const res = generateDummyResponse(board([COUNTERSPELL], { stack: [playerSpell] }));
    expect((res.actions || []).some(a => a.cardId === COUNTERSPELL.instanceId)).toBe(true);
  });
});

describe('0.7.14 — a spell is not its own reason to hold mana back', () => {
  // Latent and unreachable until the filter above narrowed: an instant was
  // never the spell being considered, so nothing ever asked this question. The
  // moment it could, it closed into a perfect deadlock — asked whether to cast
  // Heroic Intervention, the AI answered "no, I am holding two mana for Heroic
  // Intervention", every turn, forever.
  const state = () => board([HEROIC]);

  it('excludes the card being cast from the hold-up decision', () => {
    const sources = state().aiBattlefield.filter(c => !c.tapped);
    const payment = { ok: true, tapPlan: sources.slice(0, 2), leftover: {} };
    const held = shouldHoldUp(state(), 'ai', payment, sources, HEROIC.instanceId);
    expect(held.held?.card?.instanceId).not.toBe(HEROIC.instanceId);
  });

  it('still holds for a DIFFERENT instant in hand', () => {
    const st = board([HEROIC, COUNTERSPELL]);
    expect(cheapestHeldInstant(st, 'ai', HEROIC.instanceId)?.card?.name).toBe('Counterspell');
  });

  it('with no exclusion, behaves exactly as before', () => {
    const st = board([COUNTERSPELL]);
    expect(cheapestHeldInstant(st, 'ai')?.card?.name).toBe('Counterspell');
  });
});
