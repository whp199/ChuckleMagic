// 0.6.2 G3 — dice.
//
// Three separate things wearing one name: the ROLL, the OUTCOME TABLE it
// indexes, and the EVENT other permanents trigger off. Nothing in src/
// mentioned dice before this.
//
// The sizing done after G1 said this would not move the deck percentage much,
// and that is still true — the four dice cards in the shipped decks carry two
// to six further unreadable clauses each. It is here for **Vrondiss**, whose
// second ability is the engine of the Draconic Rage deck and who does nothing
// at all without it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { toMutations, diceTable, diceRowFor, parseEffectAtoms } from '../abilities';
import { triggerEventOf } from '../abilityTriggers';
import { rollDie, rollDice } from '../../services/gameEngine';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';

const POUCH = '{T}, Remove a component counter from this artifact: Add two mana of different colors.\n{T}: Roll a d20.\n1—9 | Put a component counter on this artifact.\n10—20 | Put two component counters on this artifact.';
const CHANNELER = 'Wild Magic Surge — Whenever this creature attacks, roll a d20.\n1—9 | Exile the top card of your library. You may play it this turn.\n10—19 | Exile the top two cards of your library. You may play them this turn.\n20 | Exile the top three cards of your library. You may play them this turn.';
const EARTH_CULT = 'Siege Monster — When this creature enters, roll a d20.\n1—9 | Each player sacrifices a permanent of their choice.\n10—19 | Each opponent sacrifices a permanent of their choice.\n20 | Each opponent sacrifices two permanents of their choice.';
const VRONDISS = 'Enrage — Whenever Vrondiss is dealt damage, you may create a 5/4 red and green Dragon Spirit creature token with "When this token deals damage, sacrifice it."\nWhenever you roll one or more dice, you may have Vrondiss deal 1 damage to itself.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g3_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  power: over.power ?? '5', toughness: over.toughness ?? '4',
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
  activePlayer: 'player', turnNumber: 1,
  ...over
});

// ------------------------------------------------------------------ the roll

describe('G3 — the roll', () => {
  it('stays inside the die across a lot of rolls', () => {
    const results = Array.from({ length: 400 }, () => rollDie(20));
    expect(Math.min(...results)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...results)).toBeLessThanOrEqual(20);
    // A die that never reaches its ends is a die with a bug in its rounding;
    // 400 rolls of a d20 miss both ends about once in 10^17 runs.
    expect(new Set(results).size, 'a d20 should show many faces').toBeGreaterThan(10);
  });

  it('rolls the number of dice asked for', () => {
    expect(rollDice(3, 6)).toHaveLength(3);
    expect(rollDice(1, 6).every(n => n >= 1 && n <= 6)).toBe(true);
  });

  it('reads a d20 and a d6 off real text', () => {
    expect(parseEffectAtoms('Roll a d20.')).toEqual([{ kind: 'rollDice', count: 1, sides: 20, raw: 'Roll a d20' }]);
    expect(parseEffectAtoms('roll a d6')[0]).toMatchObject({ kind: 'rollDice', sides: 6 });
  });
});

// ----------------------------------------------------------------- the table

describe('G3 — the outcome table', () => {
  it('assembles Component Pouch’s two rows across separate lines', () => {
    const table = diceTable(card('Component Pouch', 'Artifact', { rulesText: POUCH }));
    expect(table).toBeTruthy();
    expect(table.sides).toBe(20);
    expect(table.rows.map(r => [r.min, r.max])).toEqual([[1, 9], [10, 20]]);
    expect(table.rows.every(r => r.effects.every(e => e.kind !== 'unparsed'))).toBe(true);
  });

  it('indexes a result to its row, including both ends', () => {
    const table = diceTable(card('Component Pouch', 'Artifact', { rulesText: POUCH }));
    expect(diceRowFor(table, 1).text).toMatch(/^Put a component counter/);
    expect(diceRowFor(table, 9).text).toMatch(/^Put a component counter/);
    expect(diceRowFor(table, 10).text).toMatch(/^Put two component counters/);
    expect(diceRowFor(table, 20).text).toMatch(/^Put two component counters/);
  });

  // A d20 that does nothing on a 12 and reports success doing it is worse
  // than one the engine admits it cannot run.
  it('refuses a table with a hole in it', () => {
    const holed = card('Probe', 'Artifact', { rulesText: '{T}: Roll a d20.\n1—9 | Put a component counter on this artifact.\n11—20 | Put two component counters on this artifact.' });
    expect(diceTable(holed)).toBeNull();
  });

  // 0.7.3 S4 — Chaos Channeler's deferral is RETIRED: an impulse row is
  // tagged (selfImpulse) and the rung hands it to the same selfImpulseMutation
  // the G1 trigger rung uses, so it is never resolved as plain mutations —
  // which was the reason the 0.6.2 pin existed.
  it('admits Chaos Channeler, its rows tagged as the G1 impulse shape', () => {
    const table = diceTable(card('Chaos Channeler', 'Creature — Human Shaman', { rulesText: CHANNELER }));
    expect(table).toBeTruthy();
    expect(table.rows).toHaveLength(3);
    expect(table.rows.map(r => r.selfImpulse?.amount)).toEqual([1, 2, 3]);
    expect(table.rows.every(r => r.selfImpulse?.verb === 'play')).toBe(true);
    expect(table.rows.every(r => r.selfImpulse?.duration === 'endOfTurn')).toBe(true);
  });

  it('routes Earth-Cult Elemental rows through sacrifice choices', () => {
    const table = diceTable(card('Earth-Cult Elemental', 'Creature — Elemental', { rulesText: EARTH_CULT }));
    expect(table.rows.map(r => r.keepSacrifice.sacrifice)).toEqual([1, 1, 2]);
  });
});

// ----------------------------------------------------------------- the event

describe('G3 — the event', () => {
  it('classifies "whenever you roll one or more dice" as its own event', () => {
    expect(triggerEventOf('Whenever you roll one or more dice, you may have Vrondiss deal 1 damage to itself')).toBe('diceRolled');
  });

  it('stacks Vrondiss’ dice trigger when a roll happens (S7: a may is a DECISION)', () => {
    // 0.7.3 S7 — this used to assert `fired`: the trigger applied inline,
    // which is exactly the auto-take the may-gate exists to end. It now
    // STACKS, and the may-gate rung asks (player) or judges (AI).
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Barbarian',
      { rulesText: VRONDISS, instanceId: 'g3_vr' });
    const res = emitEvent(baseState({ playerBattlefield: [vrondiss] }),
      { type: 'diceRolled', controller: 'player' }, {});
    expect(res.stacked).toContain('Vrondiss, Rage of Ancients');
    expect(res.fired).not.toContain('Vrondiss, Rage of Ancients');
  });

  // THE BUG THIS EVENT EXPOSED, and the reason it is pinned here rather than
  // left to the Vrondiss test above: "deal 1 damage to ITSELF" was compiling
  // its target correctly and then being emitted as CHANGE_LIFE on the
  // CONTROLLER, because toMutations read every damage target that was not an
  // opponent or a player as "the controller". Vrondiss's own ability drained
  // his controller's life, one per roll. Nothing could see it before G3,
  // because the trigger had no event to fire on.
  it('damages the permanent, not its controller — when the may is TAKEN', () => {
    // The G3 target-semantics pin, restated through the S7 ask: the trigger
    // stacks, the player's request arrives, and TAKING it marks the damage
    // on Vrondiss himself — never his controller's life total.
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Barbarian',
      { rulesText: VRONDISS, instanceId: 'g3_self' });
    const res = emitEvent(baseState({ playerBattlefield: [vrondiss] }),
      { type: 'diceRolled', controller: 'player' }, {});
    const trigItem = res.state.stack.find(i => /deal 1 damage/i.test(i.card?.rulesText || ''))
      || res.state.stack[res.state.stack.length - 1];
    const rr = resolveScriptedItem(res.state, trigItem, {});
    expect(rr.handled).toBe(true);
    expect(rr.requests?.[0]?.type).toBe('mayGate');
    const req = rr.requests[0];
    const base = { ...res.state, stack: res.state.stack.filter(i => i.instanceId !== trigItem.instanceId) };
    const muts = toMutations({ effects: req.mayEffects },
      { controller: 'player', sourceCard: req.sourceCard, targetId: null, state: base, subject: req.subject });
    const after = applyMutations(base, muts, 'player', {});
    expect(after.playerLife, 'the controller loses nothing').toBe(40);
    expect(after.playerBattlefield.find(c => c.instanceId === 'g3_self').damageMarked, 'Vrondiss takes it').toBe(1);
  });

  it('does not fire it for the other side’s roll', () => {
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Barbarian',
      { rulesText: VRONDISS, instanceId: 'g3_vr2' });
    const res = emitEvent(baseState({ playerBattlefield: [vrondiss] }),
      { type: 'diceRolled', controller: 'ai' }, {});
    expect(res.state.stack).toHaveLength(0);
  });
});

// ------------------------------------------------------------------ the rung

describe('G3 — resolving a roll', () => {
  const pouchAbility = (controller = 'player') => {
    const original = card('Component Pouch', 'Artifact', { rulesText: POUCH, instanceId: 'g3_pouch', owner: controller });
    return {
      item: {
        instanceId: 'g3_item',
        card: {
          ...original, isAbility: true, originalCard: original,
          typeLine: 'Activated Ability', rulesText: 'Roll a d20.'
        },
        controller, targetCardId: 'g3_pouch', countered: false
      },
      original
    };
  };

  it('logs the number BEFORE the outcome, every time', () => {
    for (let i = 0; i < 20; i++) {
      const { item, original } = pouchAbility();
      const { handled, state } = resolveScriptedItem(
        baseState({ playerBattlefield: [original], stack: [item] }), item, {});
      expect(handled).toBe(true);
      const log = state.logHistory.join('\n');
      const roll = log.match(/rolls a d20 for "Component Pouch": (\d+)\./);
      expect(roll, 'the roll is logged with its result').toBeTruthy();
      const result = parseInt(roll[1], 10);
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(20);
      // …and the row it landed in is named, so the player can check the engine.
      expect(log).toMatch(result <= 9 ? /Put a component counter/ : /Put two component counters/);
    }
  });

  it('applies the row the result landed in', () => {
    let sawOne = false, sawTwo = false;
    for (let i = 0; i < 40 && !(sawOne && sawTwo); i++) {
      const { item, original } = pouchAbility();
      const { state } = resolveScriptedItem(
        baseState({ playerBattlefield: [original], stack: [item] }), item, {});
      const pouch = state.playerBattlefield.find(c => c.instanceId === 'g3_pouch');
      const added = pouch.counters?.component ?? pouch.counters ?? 0;
      const result = parseInt(state.logHistory.join('\n').match(/": (\d+)\./)[1], 10);
      expect(added, `result ${result}`).toBe(result <= 9 ? 1 : 2);
      if (result <= 9) sawOne = true; else sawTwo = true;
    }
    expect(sawOne && sawTwo, 'both rows were exercised across 40 rolls').toBe(true);
  });

  it('the roll still reaches Vrondiss — his trigger STACKS off the rung’s event (S7)', () => {
    const { item, original } = pouchAbility();
    const vrondiss = card('Vrondiss, Rage of Ancients', 'Legendary Creature — Dragon Barbarian',
      { rulesText: VRONDISS, instanceId: 'g3_vr3' });
    const { state } = resolveScriptedItem(
      baseState({ playerBattlefield: [original, vrondiss], stack: [item] }), item, {});
    // The whole point of the milestone, S7-shaped: the roll's diceRolled
    // event reached Vrondiss and put his may on the stack for a real answer.
    expect(state.stack.some(i => (i.card?.name || '').includes('Vrondiss'))).toBe(true);
    expect(state.playerLife).toBe(40);
  });
});
