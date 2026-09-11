// EDHREC top-1000 — the "can't be countered" statics: "Spells you control
// can't be countered" (Chimil, the Inner Sun; Hexing Squelcher), "Creature
// spells you control can't be countered" (Rhythm of the Wild), "Creature and
// enchantment spells you control can't be countered" (Destiny Spinner), and
// Mistrise Village's one-shot "The next spell you cast this turn can't be
// countered". The counter applier reads one shield: the spell's own printed
// property, the one-shot stamp written as the spell is cast, or a static its
// controller controls — and it no longer reads the whole text of the spell
// being countered, which shielded Rhythm of the Wild itself.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { spellCantBeCountered } from '../uncounterable';
import { uncounterableSpellsOf, printedCantBeCountered } from '../uncounterableShape';
import { staticClauseServed } from '../statics';
import '../abilityTriggers';
import {
  twoSeatState, fourSeatState, bear, spellItem, abilityItem,
  rhythm, squelcher, chimil, spinner, mistrise, counterspell, murder, giantGrowth
} from './deckd.fixture';

const counter = (state, source, targetItemId, controller = 'ai') =>
  applyMutations(state, [{ type: 'COUNTER_STACK_ITEM', stackItemId: targetItemId, sourceName: source }], controller, {});
const onStack = (s, name) => (s.stack || []).some(i => i.card.name === name);

describe('the sentence readers', () => {
  it('read the three static printings and nothing else', () => {
    expect(uncounterableSpellsOf("Spells you control can't be countered.")).toEqual({ types: null });
    expect(uncounterableSpellsOf("Creature spells you control can't be countered.")).toEqual({ types: ['creature'] });
    expect(uncounterableSpellsOf("Creature and enchantment spells you control can't be countered.")).toEqual({ types: ['creature', 'enchantment'] });
    expect(uncounterableSpellsOf("This spell can't be countered.")).toBeNull();
    expect(uncounterableSpellsOf("Spells your opponents cast can't be countered.")).toBeNull();
    expect(printedCantBeCountered(squelcher('player'))).toBe(true);
    expect(printedCantBeCountered(rhythm('player'))).toBe(false);
  });

  it('are claimed by the statics scan for the coverage report', () => {
    expect(staticClauseServed(rhythm('player'), "Creature spells you control can't be countered.")).toBe(true);
    expect(staticClauseServed(chimil('player'), "Spells you control can't be countered.")).toBe(true);
    expect(staticClauseServed(spinner('player'), "Creature and enchantment spells you control can't be countered.")).toBe(true);
  });

  it("Mistrise Village's activation compiles to the one-shot grant", () => {
    const grant = compileAbilities(mistrise('player')).find(a => a.kind === 'activated');
    expect(grant.effects).toMatchObject([{ kind: 'nextSpellUncounterable' }]);
    expect(toMutations(grant, { controller: 'player', sourceCard: mistrise('player'), state: twoSeatState() }))
      .toMatchObject([{ type: 'GRANT_NEXT_SPELL_UNCOUNTERABLE', controller: 'player', sourceName: 'Mistrise Village' }]);
  });
});

describe('the shield', () => {
  it("Rhythm of the Wild shields its controller's creature spells, not noncreature ones, and not an opponent's", () => {
    const creature = spellItem(bear('player', 'cast'), 'player');
    const noncreature = spellItem(giantGrowth('player'), 'player');
    const theirs = spellItem(bear('ai', 'cast'), 'ai');
    const s = twoSeatState({ playerBattlefield: [rhythm('player')] });
    expect(spellCantBeCountered(s, creature)).toEqual({ source: 'Rhythm of the Wild', reason: 'static' });
    expect(spellCantBeCountered(s, noncreature)).toBeNull();
    expect(spellCantBeCountered(s, theirs)).toBeNull();
  });

  it('Destiny Spinner takes creature and enchantment spells; Chimil takes every spell; a source that lost its abilities takes none', () => {
    const s = twoSeatState({ playerBattlefield: [spinner('player')] });
    expect(spellCantBeCountered(s, spellItem(rhythm('player'), 'player'))?.source).toBe('Destiny Spinner');
    expect(spellCantBeCountered(s, spellItem(giantGrowth('player'), 'player'))).toBeNull();
    const c = twoSeatState({ playerBattlefield: [chimil('player')] });
    expect(spellCantBeCountered(c, spellItem(giantGrowth('player'), 'player'))?.source).toBe('Chimil, the Inner Sun');
    const silenced = twoSeatState({ playerBattlefield: [chimil('player', { rulesText: '', keywords: [] })] });
    expect(spellCantBeCountered(silenced, spellItem(giantGrowth('player'), 'player'))).toBeNull();
  });

  it("the printed property shields the spell itself; Rhythm of the Wild as a SPELL is NOT shielded by its own text", () => {
    const s = twoSeatState();
    expect(spellCantBeCountered(s, spellItem(squelcher('player'), 'player'))).toEqual({ source: null, reason: 'printed' });
    expect(spellCantBeCountered(s, spellItem(rhythm('player'), 'player'))).toBeNull();
    // An ability on the stack is never a spell.
    expect(spellCantBeCountered(s, abilityItem(mistrise('player'), compileAbilities(mistrise('player')).find(a => a.kind === 'activated'), 'player'))).toBeNull();
  });
});

describe('the counter applier', () => {
  it('leaves a shielded spell on the stack and says so; counters an unshielded one', () => {
    const creature = spellItem(bear('player', 'cast'), 'player');
    const shielded = counter(twoSeatState({ playerBattlefield: [rhythm('player')], stack: [creature] }), 'Counterspell', creature.instanceId);
    expect(onStack(shielded, 'Bear cast')).toBe(true);
    expect(shielded.logHistory.join('\n')).toMatch(/"Bear cast" can't be countered \("Rhythm of the Wild"\)!/);
    const open = counter(twoSeatState({ stack: [creature] }), 'Counterspell', creature.instanceId);
    expect(onStack(open, 'Bear cast')).toBe(false);
    expect(open.playerGraveyard.map(c => c.name)).toEqual(['Bear cast']);
  });

  it('the fix: Rhythm of the Wild itself can be countered', () => {
    const r = spellItem(rhythm('player'), 'player');
    const countered = counter(twoSeatState({ stack: [r] }), 'Counterspell', r.instanceId);
    expect(onStack(countered, 'Rhythm of the Wild')).toBe(false);
    expect(countered.playerGraveyard.map(c => c.name)).toEqual(['Rhythm of the Wild']);
  });

  it("the printed property still shields: Hexing Squelcher can't be countered", () => {
    const sq = spellItem(squelcher('player'), 'player');
    const s = counter(twoSeatState({ stack: [sq] }), 'Counterspell', sq.instanceId);
    expect(onStack(s, 'Hexing Squelcher')).toBe(true);
  });
});

describe("Mistrise Village's one-shot", () => {
  it('the grant is written on state, the next spell that seat casts is stamped, the grant is spent, and the turn clears it', () => {
    const land = mistrise('player');
    const ability = compileAbilities(land).find(a => a.kind === 'activated');
    let s = twoSeatState({ playerBattlefield: [land] });
    s = applyMutations(s, toMutations(ability, { controller: 'player', sourceCard: land, state: s }), 'player', {});
    expect(s.nextSpellUncounterable).toEqual({ player: 'Mistrise Village' });
    // The cast funnel stamps the pushed spell and spends the grant.
    const first = spellItem(giantGrowth('player'), 'player');
    s = pushSpellToStack({ ...s, stack: [...s.stack, first] }, first, {}).state;
    const stamped = s.stack.find(i => i.instanceId === first.instanceId);
    expect(stamped.cantBeCountered).toBe(true);
    expect(stamped.cantBeCounteredBy).toBe('Mistrise Village');
    expect(s.nextSpellUncounterable).toEqual({});
    expect(spellCantBeCountered(s, stamped)).toEqual({ source: 'Mistrise Village', reason: 'stamp' });
    // The second spell is not.
    const second = spellItem(bear('player', 'cast'), 'player');
    s = pushSpellToStack({ ...s, stack: [...s.stack, second] }, second, {}).state;
    expect(s.stack.find(i => i.instanceId === second.instanceId).cantBeCountered).toBeUndefined();
    // The stamped spell survives a counter.
    const after = counter(s, 'Counterspell', first.instanceId);
    expect(onStack(after, 'Giant Growth')).toBe(true);
    expect(after.logHistory.join('\n')).toMatch(/"Giant Growth" can't be countered \("Mistrise Village"\)!/);
    // An opponent's cast is not the seat's next spell.
    let t = twoSeatState({ playerBattlefield: [land], nextSpellUncounterable: { player: 'Mistrise Village' } });
    const theirs = spellItem(bear('ai', 'cast'), 'ai');
    t = pushSpellToStack({ ...t, stack: [theirs] }, theirs, {}).state;
    expect(t.stack[0].cantBeCountered).toBeUndefined();
    expect(t.nextSpellUncounterable).toEqual({ player: 'Mistrise Village' });
  });
});

describe('the practice opponent', () => {
  it("does not spend a counter on a spell that can't be countered, and does otherwise", async () => {
    const { generateDummyResponse } = await import('../../services/dummyAi');
    const creature = spellItem(bear('player', 'cast'), 'player');
    const base = twoSeatState({
      aiHand: [counterspell('ai')], aiManaPool: { W: 0, U: 2, B: 0, R: 0, G: 0, C: 0 },
      stack: [creature], priorityPlayer: 'ai', activePlayer: 'player', currentPhase: 'main1'
    });
    const open = generateDummyResponse(base);
    expect(open.actions.find(a => a.type === 'CAST_SPELL')?.cardId).toBe('ai_counterspell');
    const shielded = generateDummyResponse({ ...base, playerBattlefield: [rhythm('player')] });
    expect(shielded.actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
  });
});

describe('four seats', () => {
  it("a third seat's Rhythm does not shield the caster; the caster's own does", () => {
    const creature = spellItem(bear('ai2', 'cast'), 'ai2');
    const others = fourSeatState({ ai3Battlefield: [rhythm('ai3')], stack: [creature] });
    expect(spellCantBeCountered(others, creature)).toBeNull();
    const own = fourSeatState({ ai2Battlefield: [rhythm('ai2')], stack: [creature] });
    expect(spellCantBeCountered(own, creature)?.source).toBe('Rhythm of the Wild');
    expect(compiledSpellEffects(murder('player')).length).toBe(1);
  });
});
