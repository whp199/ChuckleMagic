// 0.5.0 B1 — replacement effects (CR 614).
//
// Deferred from 0.4.0, 0.4.2 and 0.4.3, each time as "structural work that
// would eat a release for 3 cards". Scoping 0.5.0 found the count was six.
//
// The layer lives in `applyMutations`, in front of its switch, because
// architecture rule 2 says there is exactly ONE state applier — so Doubling
// Season doubles tokens made by the named registry, the compiled IR and the
// LLM enactor alike, without any of them knowing this exists.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { collectReplacements, replaceMutation } from '../replacements';
import { applyMutations, enterBattlefield } from '../mutations';

const DOUBLING_SEASON =
  'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\n' +
  'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';

const HARDENED_SCALES =
  'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.';

const perm = (id, name, rulesText = '', typeLine = 'Enchantment') =>
  ({ instanceId: id, name, typeLine, rulesText, counters: {}, owner: 'player' });

const creature = (id, name = 'Bear') =>
  ({ instanceId: id, name, typeLine: 'Creature — Bear', power: '2', toughness: '2', counters: {}, owner: 'player' });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const amountAfter = (s, mut, controller = 'player') =>
  replaceMutation(s, mut, controller).mutation.amount;

describe('collectReplacements reads the printed text', () => {
  it('finds both of Doubling Season\'s clauses', () => {
    const s = state({ playerBattlefield: [perm('DS', 'Doubling Season', DOUBLING_SEASON)] });
    const found = collectReplacements(s);
    expect(found.map(r => `${r.event}:${r.mode}`).sort()).toEqual(['counter:multiply', 'token:multiply']);
    expect(found.every(r => r.side === 'player')).toBe(true);
  });

  it('finds Hardened Scales as an ADDITIVE counter effect on creatures', () => {
    const s = state({ playerBattlefield: [perm('HS', 'Hardened Scales', HARDENED_SCALES)] });
    const [r] = collectReplacements(s);
    expect(r).toMatchObject({ event: 'counter', mode: 'add', amount: 1, counterType: '+1/+1', filter: 'creature' });
  });

  it('finds nothing on an ordinary board', () => {
    expect(collectReplacements(state({ playerBattlefield: [creature('C1')] }))).toEqual([]);
  });
});

describe('Doubling Season', () => {
  const withDS = (extra = []) => state({
    playerBattlefield: [perm('DS', 'Doubling Season', DOUBLING_SEASON), ...extra]
  });

  it('doubles tokens', () => {
    expect(amountAfter(withDS(), { type: 'CREATE_TOKEN', controller: 'player', amount: 1 })).toBe(2);
    expect(amountAfter(withDS(), { type: 'CREATE_TOKEN', controller: 'player', amount: 3 })).toBe(6);
  });

  it('doubles counters of ANY type, on any permanent', () => {
    const s = withDS([creature('C1')]);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 2 })).toBe(4);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: 'charge', amount: 1 })).toBe(2);
  });

  it('does NOT double an opponent\'s tokens or counters', () => {
    // "under your control" / "you control". This engine has been caught by
    // exactly this scoping twice before.
    const s = state({
      playerBattlefield: [perm('DS', 'Doubling Season', DOUBLING_SEASON)],
      aiBattlefield: [{ ...creature('E1'), owner: 'ai' }]
    });
    expect(amountAfter(s, { type: 'CREATE_TOKEN', controller: 'ai', amount: 1 }, 'ai')).toBe(1);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'E1', amount: 1 }, 'ai')).toBe(1);
  });

  it('two Doubling Seasons are FOUR, not two', () => {
    const s = state({ playerBattlefield: [
      perm('DS1', 'Doubling Season', DOUBLING_SEASON),
      perm('DS2', 'Doubling Season', DOUBLING_SEASON)
    ] });
    expect(amountAfter(s, { type: 'CREATE_TOKEN', controller: 'player', amount: 1 })).toBe(4);
  });

  it('applies ONCE per event — it does not re-read its own output', () => {
    // CR 614.5. Without this, one Doubling Season loops forever.
    const s = withDS();
    const once = replaceMutation(s, { type: 'CREATE_TOKEN', controller: 'player', amount: 1 }, 'player');
    expect(once.mutation.amount).toBe(2);
    // Feeding the result back in is what a buggy pipeline would do; the shape
    // of the layer is what prevents it, so assert the guard explicitly.
    const twice = replaceMutation(s, once.mutation, 'player');
    expect(twice.mutation.amount).toBe(4);   // a SECOND event is doubled again
  });
});

describe('Hardened Scales', () => {
  const withHS = (extra = []) => state({
    playerBattlefield: [perm('HS', 'Hardened Scales', HARDENED_SCALES), ...extra]
  });

  it('adds one +1/+1 counter', () => {
    const s = withHS([creature('C1')]);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 1 })).toBe(2);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 3 })).toBe(4);
  });

  it('ignores other counter types', () => {
    const s = withHS([creature('C1')]);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: 'loyalty', amount: 1 })).toBe(1);
  });

  it('ignores non-creatures', () => {
    const s = withHS([perm('A1', 'Some Artifact', '', 'Artifact')]);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'A1', counterType: '+1/+1', amount: 1 })).toBe(1);
  });

  it('does not touch tokens', () => {
    expect(amountAfter(withHS(), { type: 'CREATE_TOKEN', controller: 'player', amount: 1 })).toBe(1);
  });
});

describe('the stacking case — CR 616.1, where the order changes the answer', () => {
  const both = (extra = []) => state({
    playerBattlefield: [
      perm('DS', 'Doubling Season', DOUBLING_SEASON),
      perm('HS', 'Hardened Scales', HARDENED_SCALES),
      ...extra
    ]
  });

  it('is FOUR, not three — additive first, which favours the player', () => {
    // (1 + 1) × 2 = 4, versus 1 × 2 + 1 = 3. The rules give the choice to the
    // affected player; prompting on every counter would be unplayable, so the
    // engine takes the order that favours them and says so in the log.
    const s = both([creature('C1')]);
    expect(amountAfter(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 1 })).toBe(4);
  });

  it('says which order it took, rather than surprising anyone', () => {
    const s = both([creature('C1')]);
    const { notes } = replaceMutation(s, { type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 1 }, 'player');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Hardened Scales.*then.*Doubling Season/);
    expect(notes[0]).toMatch(/1 \+1\/\+1 counter becomes 4/);
  });
});

describe('through the real applier, which is the whole point', () => {
  it('a CREATE_TOKEN mutation actually makes two tokens', () => {
    const s = state({ playerBattlefield: [perm('DS', 'Doubling Season', DOUBLING_SEASON)] });
    const next = applyMutations(s, [{
      type: 'CREATE_TOKEN', controller: 'player', name: 'Treasure Token',
      typeLine: 'Token Artifact — Treasure', amount: 1, custom: true
    }], 'player', {});
    expect(next.playerBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(2);
  });

  it('an ADD_COUNTER mutation actually places the replaced number', () => {
    const s = state({ playerBattlefield: [
      perm('HS', 'Hardened Scales', HARDENED_SCALES), creature('C1')
    ] });
    const next = applyMutations(s, [{
      type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 1
    }], 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'C1').counters['+1/+1']).toBe(2);
  });

  it('leaves an ordinary board completely alone', () => {
    const s = state({ playerBattlefield: [creature('C1')] });
    const next = applyMutations(s, [{
      type: 'ADD_COUNTER', cardId: 'C1', counterType: '+1/+1', amount: 1
    }], 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'C1').counters['+1/+1']).toBe(1);
    expect(next.logHistory.some(l => /Replacement/.test(l))).toBe(false);
  });
});

describe('0.5.1 — a removal is not "putting counters" (CR 614: the event must match)', () => {
  // The enactor validator deliberately preserves negative ADD_COUNTER amounts
  // as removals (contrast REMOVE_COUNTER, floored at 1). "If counters would
  // be put on" does not describe a removal: Doubling Season must not turn
  // "remove two" into "remove four", and Hardened Scales must not cancel a
  // -1 into 0 while confidently logging the change.
  const board = (replacementCard) => state({
    playerBattlefield: [replacementCard, creature('C1')]
  });

  it('Doubling Season does not double a negative ADD_COUNTER', () => {
    const s = board(perm('DS', 'Doubling Season', DOUBLING_SEASON));
    const { mutation, notes } = replaceMutation(s, { type: 'ADD_COUNTER', cardId: 'C1', amount: -2 }, 'player');
    expect(mutation.amount).toBe(-2);
    expect(notes).toEqual([]);
  });

  it('Hardened Scales does not cancel a -1 into 0', () => {
    const s = board(perm('HS', 'Hardened Scales', HARDENED_SCALES));
    const { mutation, notes } = replaceMutation(s, { type: 'ADD_COUNTER', cardId: 'C1', amount: -1 }, 'player');
    expect(mutation.amount).toBe(-1);
    expect(notes).toEqual([]);
  });

  it('a zero amount is likewise not an event', () => {
    const s = board(perm('HS', 'Hardened Scales', HARDENED_SCALES));
    const { mutation } = replaceMutation(s, { type: 'ADD_COUNTER', cardId: 'C1', amount: 0 }, 'player');
    expect(mutation.amount).toBe(0);
  });
});

describe('0.5.1 — enters-with counters and starting loyalty meet the layer (CR 614.1c)', () => {
  // Found by the architecture review: seedEnterCounters and starting loyalty
  // are stamped onto the card object before insertion and never exist as an
  // ADD_COUNTER mutation, so Doubling Season and Hardened Scales never saw
  // them — a planeswalker under Doubling Season entered with printed loyalty,
  // the canonical DS interaction and the reason it is a superfriends staple.
  const walker = () => ({
    instanceId: 'PW1', name: 'Liliana of the Veil', typeLine: 'Legendary Planeswalker — Liliana',
    manaCost: '{1}{B}{B}', loyalty: 3, counters: {}, rulesText: '', owner: 'player'
  });
  const spike = () => ({
    instanceId: 'SF1', name: 'Spike Feeder', typeLine: 'Creature — Spike',
    manaCost: '{1}{G}{G}', counters: {},
    rulesText: 'This creature enters with two +1/+1 counters on it.', owner: 'player'
  });

  it('Doubling Season doubles a planeswalker\'s starting loyalty', () => {
    const s = state({ playerBattlefield: [perm('DS', 'Doubling Season', DOUBLING_SEASON)] });
    const next = enterBattlefield(s, walker(), 'player', {});
    const pw = next.playerBattlefield.find(c => c.instanceId === 'PW1');
    expect(pw.counters.loyalty).toBe(6);
    expect(next.logHistory.join(' ')).toMatch(/\[Replacement\].*loyalty/);
  });

  it('Hardened Scales adds one to a creature entering with +1/+1 counters', () => {
    const s = state({ playerBattlefield: [perm('HS', 'Hardened Scales', HARDENED_SCALES)] });
    const next = enterBattlefield(s, spike(), 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'SF1').counters['+1/+1']).toBe(3);
  });

  it('an OPPONENT\'s Doubling Season does not touch the entry', () => {
    const s = state({ aiBattlefield: [{ ...perm('DS', 'Doubling Season', DOUBLING_SEASON), owner: 'ai' }] });
    const next = enterBattlefield(s, walker(), 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'PW1').counters.loyalty).toBe(3);
  });

  it('a plain entry on a plain board is untouched', () => {
    const next = enterBattlefield(state(), spike(), 'player', {});
    expect(next.playerBattlefield.find(c => c.instanceId === 'SF1').counters['+1/+1']).toBe(2);
  });
});
