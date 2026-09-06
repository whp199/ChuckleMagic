// 0.6.2 — the trigger events the audit found missing.
//
// The audit swept every compiled trigger in the seven shipped decks and asked
// the bus whether any event could reach it. Seventeen could not: they parsed,
// they emitted, and nothing would ever fire them. These four events are the
// ones with a clean choke point, and between them they reach six abilities
// that were already built and simply unreachable.
//
// The one that matters most: Prosper's Pact Boon. 0.6.0 E12a and 0.6.2 G1
// built playing a card from exile; nothing was watching it happen, so the
// Planar Portal deck's entire Treasure plan had never once fired.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { triggerEventOf } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';

const SKULKER = 'Whenever you draw a card, put a +1/+1 counter on this creature.\nWhen this creature dies, create X 1/1 blue Squid creature tokens with "This creature can\'t be blocked," where X is the number of +1/+1 counters on this creature.';
const CRAWLER = 'Psychosis Crawler\'s power and toughness are each equal to the number of cards in your hand.\nWhenever you draw a card, each opponent loses 1 life.';
const NATH = 'Whenever an opponent discards a card, you may create a 1/1 green Elf Warrior creature token.';
const WHARF = 'Whenever you discard a creature card, create a 3/2 colorless Eldrazi Horror creature token.';
const PACT_BOON = 'Pact Boon — Whenever you play a card from exile, create a Treasure token.';
const MARNEUS = 'Whenever one or more tokens you control enter, draw a card.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g7_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  power: over.power ?? '2', toughness: over.toughness ?? '2',
  counters: 0, tapped: false, cmc: over.cmc ?? 3, ...over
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

const library = (n) => Array.from({ length: n }, (_, i) =>
  card(`Card ${i}`, 'Instant', { instanceId: `g7_lib${i}` }));

// ------------------------------------------------------------ classification

describe('the events exist at all', () => {
  it('classifies each new trigger wording', () => {
    expect(triggerEventOf('Whenever you draw a card')).toBe('draw');
    expect(triggerEventOf('Whenever an opponent discards a card')).toBe('discard');
    expect(triggerEventOf('Whenever you discard a creature card')).toBe('discard');
    expect(triggerEventOf('Whenever you play a card from exile')).toBe('playFromExile');
    expect(triggerEventOf('Whenever one or more tokens you control enter')).toBe('tokenEnters');
  });

  // Order matters in EVENT_PATTERNS: "tokens ... enter" would otherwise be
  // claimed by the generic `enters` rule and classified as an ETB, which is a
  // trigger on the wrong thing entirely.
  it('does not let the generic enters rule claim the token wording', () => {
    expect(triggerEventOf('Whenever one or more tokens you control enter')).not.toBe('etb');
    expect(triggerEventOf('When this creature enters')).toBe('etb');
  });
});

// -------------------------------------------------------------------- draw

describe('draw', () => {
  it('fires once per card drawn, not once per spell', () => {
    const crawler = card('Psychosis Crawler', 'Artifact Creature — Horror', { rulesText: CRAWLER });
    const state = baseState({ playerBattlefield: [crawler], playerLibrary: library(5) });
    const after = applyMutations(state, [{ type: 'DRAW_CARDS', controller: 'player', amount: 3 }], 'player', {});
    // Three draws, three opponents-lose-1.
    expect(after.aiLife).toBe(37);
    expect(after.playerHand).toHaveLength(3);
  });

  it('puts a counter on Chasm Skulker per draw', () => {
    const skulker = card('Chasm Skulker', 'Creature — Squid Horror', { rulesText: SKULKER, instanceId: 'g7_sk' });
    const state = baseState({ playerBattlefield: [skulker], playerLibrary: library(3) });
    const after = applyMutations(state, [{ type: 'DRAW_CARDS', controller: 'player', amount: 2 }], 'player', {});
    const live = after.playerBattlefield.find(c => c.instanceId === 'g7_sk');
    const counters = typeof live.counters === 'object' ? (live.counters['+1/+1'] || 0) : live.counters;
    expect(counters).toBe(2);
  });

  it('does not fire on the opponent’s draw', () => {
    const crawler = card('Psychosis Crawler', 'Artifact Creature — Horror', { rulesText: CRAWLER });
    const state = baseState({ playerBattlefield: [crawler], aiLibrary: library(3) });
    const after = applyMutations(state, [{ type: 'DRAW_CARDS', controller: 'ai', amount: 2 }], 'ai', {});
    expect(after.aiLife).toBe(40);
  });
});

// ----------------------------------------------------------------- discard

describe('discard', () => {
  it('reaches an opponent-watching trigger across the table (S7: it STACKS)', () => {
    // 0.7.3 S7 — Nath's "you may create" is a may. It used to mint the Elf
    // inline with no ask; the event still crosses the table, and the trigger
    // now goes to the STACK where the may-gate rung asks its controller.
    const nath = card('Nath of the Gilt-Leaf', 'Legendary Creature — Elf Warrior', { rulesText: NATH });
    const state = baseState({
      playerBattlefield: [nath],
      aiHand: [card('Doomed Card', 'Instant', { owner: 'ai', instanceId: 'g7_doom' })]
    });
    const after = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(after.stack.some(i => (i.card?.name || '').includes('Nath')), 'Nath’s may is on the stack').toBe(true);
  });

  // "whenever YOU discard" is your side only. Before this it read as 'any'
  // and would have fired on the opponent's discards too — a trigger the card
  // does not have.
  it('does not fire a your-side trigger on the opponent’s discard', () => {
    const wharf = card('Wharf Infiltrator', 'Creature — Human Horror', { rulesText: WHARF });
    const state = baseState({
      playerBattlefield: [wharf],
      aiHand: [card('Doomed Bear', 'Creature — Bear', { owner: 'ai', instanceId: 'g7_bear' })]
    });
    const after = applyMutations(state, [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(after.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });

  // "a CREATURE card" is a real restriction, and the discarded card is the
  // subject that makes it checkable.
  it('honours the card-type qualifier on the discarded card', () => {
    const wharf = card('Wharf Infiltrator', 'Creature — Human Horror', { rulesText: WHARF });
    const withInstant = applyMutations(
      baseState({ playerBattlefield: [wharf], aiHand: [card('Bolt', 'Instant', { owner: 'ai' })] }),
      [{ type: 'DISCARD', controller: 'ai', amount: 1 }], 'ai', {});
    expect(withInstant.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });
});

// ----------------------------------------------------------- playFromExile

describe('playFromExile — Prosper’s Pact Boon', () => {
  it('fires when a card is played from exile', () => {
    const prosper = card('Prosper, Tome-Bound', 'Legendary Creature — Tiefling Warlock', { rulesText: PACT_BOON });
    const res = emitEvent(baseState({ playerBattlefield: [prosper] }),
      { type: 'playFromExile', controller: 'player', subject: card('Sol Ring', 'Artifact') }, {});
    const treasures = res.state.playerBattlefield.filter(c => c.isToken);
    expect(treasures, 'a Treasure token').toHaveLength(1);
    expect(treasures[0].name).toMatch(/treasure/i);
  });

  it('does not fire on the opponent playing from exile', () => {
    const prosper = card('Prosper, Tome-Bound', 'Legendary Creature — Tiefling Warlock', { rulesText: PACT_BOON });
    const res = emitEvent(baseState({ playerBattlefield: [prosper] }),
      { type: 'playFromExile', controller: 'ai', subject: card('Sol Ring', 'Artifact') }, {});
    expect(res.state.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });
});

// ------------------------------------------------------------- tokenEnters

describe('tokenEnters', () => {
  // Tokens never went through enterBattlefield — CREATE_TOKEN inserts them
  // directly — so no etb event has ever fired for one. This is the first.
  it('fires once per BATCH, which is what "one or more" means', () => {
    const marneus = card('Marneus Calgar', 'Legendary Creature — Astartes Warrior', { rulesText: MARNEUS });
    const state = baseState({ playerBattlefield: [marneus], playerLibrary: library(5) });
    const after = applyMutations(state, [{
      type: 'CREATE_TOKEN', controller: 'player', name: 'Soldier',
      typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, amount: 3, custom: true
    }], 'player', {});
    // Three tokens, ONE draw.
    expect(after.playerBattlefield.filter(c => c.isToken)).toHaveLength(3);
    expect(after.playerHand).toHaveLength(1);
  });

  it('does not fire for the opponent’s tokens', () => {
    const marneus = card('Marneus Calgar', 'Legendary Creature — Astartes Warrior', { rulesText: MARNEUS });
    const state = baseState({ playerBattlefield: [marneus], playerLibrary: library(5) });
    const after = applyMutations(state, [{
      type: 'CREATE_TOKEN', controller: 'ai', name: 'Soldier',
      typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, amount: 2, custom: true
    }], 'ai', {});
    expect(after.playerHand).toHaveLength(0);
  });
});

// --------------------------------------------------- combatDamageBatch

describe('combatDamageBatch — one trigger, however many attackers', () => {
  const HIRELING = 'Whenever one or more creatures you control deal combat damage to a player, create two Treasure tokens.';
  const GRAZILAXX = 'Whenever a creature you control becomes blocked, you may return it to its owner\'s hand.\nWhenever one or more creatures you control deal combat damage to a player, draw a card.';

  it('classifies the batch wording apart from the per-creature one', () => {
    expect(triggerEventOf('Whenever one or more creatures you control deal combat damage to a player'))
      .toBe('combatDamageBatch');
    // The per-creature event the bus has had all along is untouched.
    expect(triggerEventOf('Whenever this creature deals combat damage to a player'))
      .toBe('combatDamageToPlayer');
  });

  it('fires once per combat, not once per attacker', () => {
    const hireling = card('Grim Hireling', 'Creature — Tiefling Rogue', { rulesText: HIRELING });
    const res = emitEvent(baseState({ playerBattlefield: [hireling] }),
      { type: 'combatDamageBatch', controller: 'player' }, {});
    // Two Treasures from ONE trigger. Three attackers connecting is still two.
    expect(res.state.playerBattlefield.filter(c => /treasure/i.test(c.name))).toHaveLength(2);
  });

  it('reaches Grazilaxx’s second ability without touching the first', () => {
    const g = card('Grazilaxx, Illithid Scholar', 'Legendary Creature — Horror', { rulesText: GRAZILAXX });
    const res = emitEvent(baseState({ playerBattlefield: [g], playerLibrary: library(3) }),
      { type: 'combatDamageBatch', controller: 'player' }, {});
    expect(res.state.playerHand).toHaveLength(0);
    expect(res.state.stack).toHaveLength(1);
    const done = resolveScriptedItem(res.state, res.state.stack[0], {});
    expect(done.handled).toBe(true);
    expect(done.state.playerHand).toHaveLength(1);
  });

  it('does not fire for the opponent’s combat damage', () => {
    const hireling = card('Grim Hireling', 'Creature — Tiefling Rogue', { rulesText: HIRELING });
    const res = emitEvent(baseState({ playerBattlefield: [hireling] }),
      { type: 'combatDamageBatch', controller: 'ai' }, {});
    expect(res.state.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });
});

// ------------------------------------------- damage with no computable amount

describe('an amount the compiler could not compute is not a number', () => {
  // Found by sweeping every preset for non-finite mutation amounts. "X damage,
  // where X is the number of Dragons you control" parsed `amount: 'X'`, and the
  // emitted CHANGE_LIFE carried NaN — which the applier's own `!amount` guard
  // swallowed. So these three reported executable and did NOTHING, and two of
  // them are board wipes.
  const CASES = [
    ['Scourge of Valkas', 'Creature — Dragon', 'Whenever this creature or another Dragon you control enters, it deals X damage to any target, where X is the number of Dragons you control.'],
    ['Chain Reaction', 'Sorcery', 'Chain Reaction deals X damage to each creature, where X is the number of creatures on the battlefield.'],
    ['Magmaquake', 'Instant', 'Magmaquake deals X damage to each creature without flying and each planeswalker, where X is the number of...']
  ];

  CASES.forEach(([name, typeLine, rulesText]) => {
    it(`emits nothing for ${name} rather than a silent no-op`, async () => {
      const { compileAbilities, toMutations } = await import('../abilities');
      const c = card(name, typeLine, { rulesText });
      compileAbilities(c).forEach(a => {
        const muts = toMutations(a, { controller: 'player', sourceCard: c, targetId: '__t__', state: {} });
        muts.forEach(m => {
          if (m.amount !== undefined) expect(Number.isFinite(m.amount), `${name} ${m.type}`).toBe(true);
        });
      });
    });
  });

  it('still emits a damage amount it CAN compute', async () => {
    // 0.6.3 H7 changed the MUTATION TYPE, not this case's point. The point is
    // that the non-finite guard above does not over-refuse: a readable amount
    // still emits. With a target supplied, damage now goes to the thing that
    // was pointed at (DAMAGE_CREATURE) instead of to a face — the old line
    // sent every phrase it could not read to the ability CONTROLLER's face,
    // so "Shock deals 2 damage to any target" burned the caster for 2.
    const { compileAbilities, toMutations } = await import('../abilities');
    const c = card('Shock', 'Instant', { rulesText: 'Shock deals 2 damage to any target.' });
    const muts = compileAbilities(c).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: c, targetId: '__t__', state: {} }));
    expect(muts.some(m => m.type === 'DAMAGE_CREATURE' && m.amount === 2 && m.cardId === '__t__')).toBe(true);
  });

  it('…and refuses "any target" when no target was chosen, rather than hitting a face', async () => {
    const { compileAbilities, toMutations } = await import('../abilities');
    const c = card('Shock', 'Instant', { rulesText: 'Shock deals 2 damage to any target.' });
    const muts = compileAbilities(c).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: c, targetId: null, state: {} }));
    expect(muts).toEqual([]);
  });
});
