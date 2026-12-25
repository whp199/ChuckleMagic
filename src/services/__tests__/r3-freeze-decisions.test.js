import { afterEach, describe, expect, it, vi } from 'vitest';
import { countTry, DECISION_LIMIT, makeDecision, mayLookFurther, takeMostTries } from '../decisionLimit';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { idleWindowSkip } from '../aiTurnSkip';
import { solveManaPayment, parseManaCost } from '../rules';
import { validateAiAction } from '../aiValidation';
import { viewFor } from '../../engine/mirror';
import { resolveAutomaticCastChoice } from '../../engine/resolution';
import { act, card, nameIn, playTurns, settle, table, times } from '../../engine/__tests__/r3-freeze-table.fixture';

afterEach(() => vi.restoreAllMocks());

// What each of these prints: "{T}: Add {C}", a way to store mana as counters, and a way to turn them into mana.
const STORES = [['Crucible of the Spirit Dragon', 'Shivan Dragon', 'Mountain'], ['Mage-Ring Network', 'Mahamoti Djinn', 'Island'], ['Molten Slagheap', 'Shivan Dragon', 'Mountain'],
  ['Saprazzan Cove', 'Mahamoti Djinn', 'Island'], ['Calciform Pools', 'Mahamoti Djinn', 'Island']];
const plays = (plan) => plan.actions.filter(a => a.type !== 'PASS_PHASE');

describe('mana kept as counters on a permanent', () => {
  const cases = STORES.flatMap(row => [1, 2, 3, 5, 12].flatMap(stored => [2, 4].flatMap(lands => [[], ['Counterspell'], ['Counterspell', 'Shock']].map(held => [...row, stored, lands, held]))));
  it.each(cases)('%s: a %s to pay for with %s lands, %i counters, %i of them, and %j held: the seat ends its turn', (store, creature, land, stored, lands, held) => {
    const s = table({ ai: { bf: [card(store, 'ai', { counters: { storage: stored } }), ...times(lands, land)], hand: [creature, ...held] } });
    takeMostTries();
    let now = s;
    for (let n = 0; ; n++) {
      expect(n).toBeLessThan(15);
      const next = plays(generateDummyActions(viewFor(now, 'ai')))[0], after = next && act(now, 'ai', next);
      if (!after) break;
      now = settle(after);
    }
    expect(takeMostTries()).toBeLessThan(400);
  });

  it('is spent where it pays for a creature: Mage-Ring Network casts Mahamoti Djinn', () => {
    const s = table({ ai: { bf: [card('Mage-Ring Network', 'ai', { counters: { storage: 3 } }), ...times(4, 'Island')], hand: ['Mahamoti Djinn'] } });
    expect(plays(generateDummyActions(viewFor(s, 'ai'))).map(a => [a.type, nameIn(s, a.cardId)])).toEqual([['ACTIVATE_ABILITY', 'Mage-Ring Network'], ['CAST_SPELL', 'Mahamoti Djinn']]);
  });
  it('as much of it as keeps the lands of an instant untapped', () => {
    const s = table({ ai: { bf: [card('Mage-Ring Network', 'ai', { counters: { storage: 5 } }), ...times(4, 'Island')], hand: ['Mahamoti Djinn', 'Counterspell'] } });
    const list = plays(generateDummyActions(viewFor(s, 'ai')));
    expect(list.map(a => nameIn(s, a.cardId))).toEqual(['Mage-Ring Network', 'Mahamoti Djinn']);
    const after = list.reduce((state, a) => act(state, 'ai', a), s);
    expect(after.aiBattlefield.filter(c => c.name === 'Island' && !c.tapped)).toHaveLength(2);
  });
  it('and not where nothing could be cast with it', () => {
    const s = table({ ai: { bf: [card('Mage-Ring Network', 'ai', { counters: { storage: 1 } }), 'Island'], hand: ['Mahamoti Djinn'] } });
    expect(plays(generateDummyActions(viewFor(s, 'ai'))).filter(a => a.xValue)).toEqual([]);
  });
});

it('an ability that costs only {X} is not activated for nothing again and again: Helix Pinnacle', () => {
  for (const lands of [0, 4]) {
    let now = table({ ai: { bf: ['Helix Pinnacle', ...times(lands, 'Forest')], hand: ['Shock'] } });
    for (let n = 0; ; n++) {
      expect(n).toBeLessThan(lands + 1);
      const next = plays(generateDummyActions(viewFor(now, 'ai')))[0];
      if (!next) break;
      now = settle(act(now, 'ai', next));
    }
  }
});

describe('the number of tries of one decision', () => {
  it('past the limit the seat stops looking, and says so on the console only', () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    takeMostTries();   // what the tests before this one have counted
    let looked = 0;
    expect(makeDecision(() => { while (mayLookFurther()) { countTry(); looked += 1; } return 'the plan so far'; }, () => 'pass')).toBe('the plan so far');
    expect(looked).toBe(DECISION_LIMIT + 1);
    expect(warned).toHaveBeenCalledTimes(1);
    expect(takeMostTries()).toBe(DECISION_LIMIT + 1);
    expect(takeMostTries()).toBe(0);
  });
  it('a search that does not stop by itself is broken off with the best plan it had, or a pass', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const forever = (keep, plan) => { if (plan) keep(plan); for (;;) solveManaPayment(parseManaCost('{1}'), {}, []); };
    expect(makeDecision(keep => forever(keep, 'second best'), () => 'pass')).toBe('second best');
    expect(makeDecision(keep => forever(keep), () => 'pass')).toBe('pass');
  });
  it('a decision within a decision counts as part of it, and its plans are not kept', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(makeDecision(keep => { keep('outer'); return makeDecision(inner => { inner('inner'); for (;;) countTry(); }, () => 'inner pass'); }, () => 'pass')).toBe('outer');
  });
  it('an error of another kind is not swallowed, and the next decision starts afresh', () => {
    expect(() => makeDecision(() => { throw new TypeError('broken'); }, () => 'pass')).toThrow('broken');
    takeMostTries();
    expect(makeDecision(() => 'fine', () => 'pass')).toBe('fine');
    expect(takeMostTries()).toBe(0);
    for (let i = 0; i < 3 * DECISION_LIMIT; i++) countTry();   // outside of a decision nothing is counted
    expect(mayLookFurther()).toBe(true);
  });
  it('a plan and an answer of a real seat go through it, and a legal play comes out', () => {
    const s = table({ ai: { bf: times(6, 'Island'), hand: ['Mahamoti Djinn', 'Counterspell'] } });
    takeMostTries();
    const plan = generateDummyActions(viewFor(s, 'ai'));
    expect(validateAiAction(viewFor(s, 'ai'), plan.actions[0]).ok).toBe(true);
    expect(takeMostTries()).toBeGreaterThan(0);
    const spell = card('Serra Angel', 'player'), asked = { ...s, activePlayer: 'player', stack: [{ instanceId: 'x', controller: 'player', card: spell }] };
    expect(generateDummyResponse(viewFor(asked, 'ai')).actions[0]).toMatchObject({ type: 'CAST_SPELL' });
    expect(takeMostTries()).toBeGreaterThan(0);
  });
});

describe('a seat with a language model asks the same planner', () => {
  it.each(STORES)('%s: the check whether there is anything to do ends', (store, creature, land) => {
    for (const held of [[], ['Counterspell']]) for (const stored of [1, 3, 6]) {
      const s = table({ ai2: { bf: [card(store, 'ai2', { counters: { storage: stored } }), ...times(4, land)], hand: [creature, ...held] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
      takeMostTries();
      idleWindowSkip(viewFor(s, 'ai2'));
      expect(takeMostTries()).toBeLessThan(400);
    }
  });
  it.each(STORES)('%s: a spell it may cast while something resolves is decided on', (store, creature, land) => {
    const spell = card(creature, 'ai2'), shock = card('Shock', 'ai2'), s = table({ ai2: { bf: [card(store, 'ai2', { counters: { storage: 3 } }), ...times(4, land)], hand: [spell, shock, 'Counterspell'] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    takeMostTries();
    // CR 608.2g: cast then or not at all
    const done = resolveAutomaticCastChoice({ ...s, stack: [{ instanceId: 'x', controller: 'ai2', card: { instanceId: 'x', name: 'x', isTrigger: true, ability: { effects: [] } } }], pendingResolutionCast: { controller: 'ai2', cardIds: [spell.instanceId, shock.instanceId], sourceZone: 'Hand', sourceItemId: 'x', sourceCardName: 'x', exiledIds: [] } }, { tokensData: {} });
    expect(done.pendingResolutionCast).toBeFalsy();
    expect(takeMostTries()).toBeLessThan(400);
  });
});

it('a match saved on the turn that used to freeze is resumed and played on', async () => {
  const store = new Map();
  vi.stubGlobal('localStorage', { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) });
  const { saveMatch, loadMatch } = await import('../matchPersistence');
  const lib = times(20, 'Forest'), s = table({ player: { lib }, ai2: { lib }, ai3: { lib },
    ai: { bf: [card('Crucible of the Spirit Dragon', 'ai', { counters: { storage: 2 } }), 'Forest', 'Forest', 'Mountain'], hand: ['Shivan Dragon', 'Counterspell', 'Forest', 'Mountain'], lib } }, { currentPhase: 'untap' });
  expect((await saveMatch(s)).ok).toBe(true);
  const back = await loadMatch();
  let turns = 0;
  takeMostTries();
  playTurns(back, 8, () => { turns += 1; });
  vi.unstubAllGlobals();
  expect(turns).toBe(8);
  expect(takeMostTries()).toBeLessThan(400);
});
