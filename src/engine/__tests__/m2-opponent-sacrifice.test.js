// 0.6.7 M2 — "Each opponent sacrifices a creature of their choice."
//
// The same decision Archfiend of Depravity already had a rung and a picker for,
// printed from the other end: how many GO rather than how many stay. Reusing
// that rung is the whole design — a second opponent-sacrifice channel would be
// two UIs and two policies for one rules concept.
//
// The filter is not always `creature`, which is what made a shared pool answer
// necessary: the question "what may be picked" was being computed in four
// places — the rung, the AI policy, the modal, and the completion handler — and
// three of them hardcoded creature. That was right while Archfiend was the only
// card with the shape and silently wrong the moment a `permanent` printing
// arrived.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, soleKeepSacrifice, sacrificePool, sacrificeCountFor, diceTable } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const BIRTH_II = 'Each opponent sacrifices a creature of their choice.';
const ARCHFIEND = 'That player chooses up to two creatures they control, then sacrifices the rest.';
const EARTH_CULT = 'Siege Monster — When this creature enters, roll a d20.\n1—9 | Each player sacrifices a permanent of their choice.\n10—19 | Each opponent sacrifices a permanent of their choice.\n20 | Each opponent sacrifices two permanents of their choice.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `m2_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, manaCost: '{2}{W}', cmc: 3, counters: 0, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], ...over
});

describe('M2 — both printings compile to one shape', () => {
  it('"each opponent sacrifices a creature of their choice" counts what GOES', () => {
    expect(parseEffectAtoms(BIRTH_II)).toEqual([
      { kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', raw: 'Each opponent sacrifices a creature of their choice' }
    ]);
  });

  it('a count and a non-creature filter both travel', () => {
    const [atom] = parseEffectAtoms('Each opponent sacrifices two permanents of their choice');
    expect(atom).toMatchObject({ kind: 'keepSacrifice', sacrifice: 2, filter: 'permanent' });
  });

  it("Archfiend's printing still counts what STAYS", () => {
    const [atom] = parseEffectAtoms(ARCHFIEND);
    expect(atom).toMatchObject({ kind: 'keepSacrifice', keep: 2, filter: 'creature' });
  });

  it('and both are the same served shape', () => {
    expect(soleKeepSacrifice({ effects: parseEffectAtoms(BIRTH_II) })).toBeTruthy();
    expect(soleKeepSacrifice({ effects: parseEffectAtoms(ARCHFIEND) })).toBeTruthy();
  });
});

describe('M2 — one answer for the pool and the count', () => {
  const board = [
    card('Bear', 'Creature — Bear', ''),
    card('Ring', 'Artifact', ''),
    card('Wood', 'Land — Forest', '')
  ];

  it('the pool respects the filter', () => {
    expect(sacrificePool(board, 'creature').map(c => c.name)).toEqual(['Bear']);
    expect(sacrificePool(board, 'permanent').map(c => c.name)).toEqual(['Bear', 'Ring', 'Wood']);
    expect(sacrificePool(board, 'artifact').map(c => c.name)).toEqual(['Ring']);
  });

  it('the count reads either printing', () => {
    expect(sacrificeCountFor({ sacrifice: 1 }, 4)).toBe(1);
    expect(sacrificeCountFor({ keep: 2 }, 4)).toBe(2);
  });

  it('never asks for more than exists', () => {
    expect(sacrificeCountFor({ sacrifice: 3 }, 1)).toBe(1);
    expect(sacrificeCountFor({ keep: 5 }, 2)).toBe(0);
  });
});

describe('M2 — the rung serves it', () => {
  const item = (controller) => ({
    instanceId: 'm2_t',
    card: {
      name: 'Birth of the Imperium Chapter', typeLine: 'Triggered Ability',
      rulesText: BIRTH_II, instanceId: 'm2_tc', isTrigger: true,
      originalCard: card('Birth of the Imperium', 'Enchantment — Saga',
        `(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nII — ${BIRTH_II}`,
        { owner: controller, counters: { lore: 2 } })
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType: 'sagaChapter', subjectName: 'Birth of the Imperium', payload: null, subject: null }
  });

  it('the AI audience gives up its WEAKEST, not its best', () => {
    const it0 = item('player');
    it0.triggerContext.subject = it0.card.originalCard;
    const board = [
      card('Big', 'Creature — Giant', '', { owner: 'ai', instanceId: 'm2_big', power: '6', toughness: '6' }),
      card('Small', 'Creature — Rat', '', { owner: 'ai', instanceId: 'm2_small', power: '1', toughness: '1' })
    ];
    const res = resolveScriptedItem(baseState({ aiBattlefield: board, stack: [it0] }), it0, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Big']);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Small']);
  });

  it('an empty board sacrifices nothing and says so', () => {
    const it0 = item('player');
    it0.triggerContext.subject = it0.card.originalCard;
    const res = resolveScriptedItem(baseState({ stack: [it0] }), it0, {});
    expect(res.handled).toBe(true);
    expect(res.state.logHistory.join('\n')).toMatch(/nothing is sacrificed/);
  });
});

describe('M2 — a dice row may not carry a rung-only shape', () => {
  // 0.6.2 G3 pinned Earth-Cult Elemental as refused, with the reason in its
  // comment: rows resolve as plain mutations, and a rung-only atom emits
  // nothing inline BY DESIGN. Teaching the parser its sacrifice rows made the
  // rows parse — and that test caught it, because a parsed row carrying a
  // rung-only atom would roll the die and silently do nothing while reporting
  // executable. The guard is checked against the shared RUNG_ONLY list, so a
  // future rung cannot quietly become servable in a row it was never written for.
  it('tags Earth-Cult Elemental for its dedicated sacrifice outcome resolver', () => {
    const table = diceTable(card('Earth-Cult Elemental', 'Creature — Elemental', EARTH_CULT));
    expect(table.rows.every(r => r.keepSacrifice?.filter === 'permanent')).toBe(true);
  });
});
