// 0.5.0 B5 — Roaming Throne (#127), three mechanics wearing one card.
//
//   Ward {2}
//   As this creature enters, choose a creature type.              ← B2
//   This creature is the chosen type in addition to its other types.
//   If a triggered ability of another creature you control of the chosen type
//   triggers, it triggers an additional time.
//
// The last clause is a REPLACEMENT of a different shape from B1's. Those
// replace a MUTATION — a number of tokens, a number of counters — and live in
// front of applyMutations' switch. This replaces a TRIGGERING EVENT, which
// happens in events.js before any mutation exists, so it cannot live there.
//
// Four conditions, and every one of them matters:
//   another / creature / you control / of the chosen type

import { describe, it, expect } from 'vitest';
import { extraTriggerTimes, effectiveTypeLine } from '../replacements';
import { emitEvent } from '../events';
import {resolveScriptedItem} from '../resolution';
const finish=s=>{while(s.stack.length){const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);s=r.state;}return s;};
import { asEntersChoice } from '../asEnters';

const THRONE_TEXT =
  'Ward {2}\n' +
  'As this creature enters, choose a creature type.\n' +
  'This creature is the chosen type in addition to its other types.\n' +
  'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.';

const throne = (chosenType, id = 'T') => ({
  instanceId: id, name: 'Roaming Throne', typeLine: 'Artifact Creature — Golem',
  manaCost: '{4}', counters: {}, rulesText: THRONE_TEXT, ...(chosenType ? { chosenType } : {})
});

// A creature with a compiled ETB trigger the engine can read on its own.
const elfDrawer = (id = 'E') => ({
  instanceId: id, name: 'Elvish Visionary', typeLine: 'Creature — Elf Shaman',
  manaCost: '{1}{G}', counters: {},
  rulesText: 'When this creature enters, draw a card.'
});

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: Array.from({ length: 10 }, (_, i) => ({ instanceId: `L${i}`, name: `Card${i}`, owner: 'player' })),
  aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

describe('the as-enters half, which B2 already answers', () => {
  it('asks for a creature type', () => {
    expect(asEntersChoice(throne())).toEqual({ kind: 'creatureType' });
  });
});

describe('"the chosen type in addition to its other types"', () => {
  it('adds the chosen type without rewriting the printed line', () => {
    expect(effectiveTypeLine(throne('Elf'))).toBe('Artifact Creature — Golem Elf');
  });

  it('never compounds when read twice', () => {
    const once = effectiveTypeLine(throne('Elf'));
    expect(effectiveTypeLine({ ...throne('Elf'), typeLine: once })).toBe(once);
  });

  it('is the printed line when nothing was chosen', () => {
    expect(effectiveTypeLine(throne())).toBe('Artifact Creature — Golem');
  });
});

describe('extraTriggerTimes — the four conditions', () => {
  const withThrone = (chosen, others = []) =>
    state({ playerBattlefield: [throne(chosen), ...others] });

  it('doubles a creature of the chosen type', () => {
    const elf = elfDrawer();
    expect(extraTriggerTimes(withThrone('Elf', [elf]), elf, 'player')).toBe(1);
  });

  it('does NOT double a creature of another type', () => {
    const bear = { ...elfDrawer('B'), typeLine: 'Creature — Bear' };
    expect(extraTriggerTimes(withThrone('Elf', [bear]), bear, 'player')).toBe(0);
  });

  it('does not double ITSELF — "another"', () => {
    const t = throne('Golem');
    expect(extraTriggerTimes(state({ playerBattlefield: [t] }), t, 'player')).toBe(0);
  });

  it('does not double a non-creature', () => {
    const rock = { instanceId: 'R', name: 'Rock', typeLine: 'Artifact — Elf', rulesText: '' };
    expect(extraTriggerTimes(withThrone('Elf', [rock]), rock, 'player')).toBe(0);
  });

  it('does not double the OPPONENT\'s creature', () => {
    const elf = elfDrawer();
    const s = state({ playerBattlefield: [throne('Elf')], aiBattlefield: [elf] });
    expect(extraTriggerTimes(s, elf, 'ai')).toBe(0);
  });

  it('doubles NOTHING when the Throne has no chosen type', () => {
    // The over-claim direction: an unstamped Throne doubling every trigger.
    const elf = elfDrawer();
    expect(extraTriggerTimes(withThrone(undefined, [elf]), elf, 'player')).toBe(0);
  });

  it('two Thrones on the same type is two EXTRA triggers, i.e. three total', () => {
    const elf = elfDrawer();
    const s = state({ playerBattlefield: [throne('Elf', 'T1'), throne('Elf', 'T2'), elf] });
    expect(extraTriggerTimes(s, elf, 'player')).toBe(2);
  });
});

describe('through the real event bus', () => {
  it('an ETB draw happens TWICE with a matching Throne out', () => {
    const elf = elfDrawer();
    const s = state({ playerBattlefield: [throne('Elf'), elf] });
    const res = emitEvent(s, { type: 'etb', controller: 'player', subject: elf }, {});
    expect(res.state.playerHand).toHaveLength(2);
    expect(res.state.logHistory.join(' ')).toMatch(/triggers an additional time/);
  });

  it('happens ONCE with no Throne', () => {
    const elf = elfDrawer();
    const s = state({ playerBattlefield: [elf] });
    const res = emitEvent(s, { type: 'etb', controller: 'player', subject: elf }, {});
    expect(res.state.playerHand).toHaveLength(1);
  });

  it('happens once when the Throne named a different type', () => {
    const elf = elfDrawer();
    const s = state({ playerBattlefield: [throne('Zombie'), elf] });
    const res = emitEvent(s, { type: 'etb', controller: 'player', subject: elf }, {});
    expect(res.state.playerHand).toHaveLength(1);
  });
});

describe('0.5.1 — the funnel: REGISTRY rungs double too, not just the compiled one', () => {
  // Found by the 0.5.1 architecture review: extraTriggerTimes was hand-
  // inserted at four of the ~ten emission sites, so the observed- and
  // scan-mode registry paths — Blood Artist, Scute Swarm: exactly the
  // most-played cards — never doubled while the compiled rung did.
  const SCUTE_TEXT =
    'Landfall — Whenever a land enters the battlefield under your control, create a 1/1 green Insect creature token. ' +
    'If you control six or more lands, create a token that\'s a copy of Scute Swarm instead.';
  const scute = (id = 'S') => ({
    instanceId: id, name: 'Scute Swarm', typeLine: 'Creature — Insect',
    manaCost: '{2}{G}', counters: {}, rulesText: SCUTE_TEXT
  });
  const BLOOD_ARTIST_TEXT =
    'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.';
  const bloodArtist = (id = 'BA') => ({
    instanceId: id, name: 'Blood Artist', typeLine: 'Creature — Vampire',
    manaCost: '{1}{B}', counters: {}, rulesText: BLOOD_ARTIST_TEXT
  });
  const bear = (id = 'D') => ({ instanceId: id, name: 'Grizzly Bears', typeLine: 'Creature — Bear', rulesText: '', counters: {} });

  it('Scute Swarm landfall stacks an additional trigger', () => {
    const s = state({ playerBattlefield: [throne('Insect'), scute()] });
    const res = emitEvent(s, { type: 'landfall', controller: 'player' }, {});
    expect(res.state.stack).toHaveLength(2);
    expect(finish(res.state).playerBattlefield.filter(c => c.isToken)).toHaveLength(2);
    expect(res.state.logHistory.join(' ')).toMatch(/triggers an additional time/);
  });

  it('the same landfall makes ONE token with no Throne', () => {
    const s = state({ playerBattlefield: [scute()] });
    const res = emitEvent(s, { type: 'landfall', controller: 'player' }, {});
    expect(res.state.stack).toHaveLength(1);
    expect(finish(res.state).playerBattlefield.filter(c => c.isToken)).toHaveLength(1);
  });

  it('an observed-mode registry trigger (Blood Artist on a death) fires an additional time', () => {
    const s = state({ playerBattlefield: [throne('Vampire'), bloodArtist()] });
    const res = emitEvent(s, { type: 'dies', controller: 'player', subject: bear() }, {});
    expect(res.state.playerLife).toBe(42);
    expect(res.state.aiLife).toBe(38);
    expect(res.state.logHistory.join(' ')).toMatch(/triggers an additional time/);
  });

  it('Blood Artist drains once with no Throne', () => {
    const s = state({ playerBattlefield: [bloodArtist()] });
    const res = emitEvent(s, { type: 'dies', controller: 'player', subject: bear() }, {});
    expect(res.state.playerLife).toBe(41);
    expect(res.state.aiLife).toBe(39);
  });

  it('a Throne of the WRONG type doubles neither registry rung', () => {
    const s = state({ playerBattlefield: [throne('Zombie'), scute(), bloodArtist()] });
    const land = emitEvent(s, { type: 'landfall', controller: 'player' }, {});
    expect(land.state.stack).toHaveLength(1);
    expect(finish(land.state).playerBattlefield.filter(c => c.isToken)).toHaveLength(1);
    const death = emitEvent(s, { type: 'dies', controller: 'player', subject: bear() }, {});
    expect(death.state.playerLife).toBe(41);
  });
});

describe('0.5.1 — the type-granting clause is WIRED, not just tested', () => {
  // 0.5.0 shipped effectiveTypeLine with direct unit tests and zero engine
  // call sites — a Throne stamped "Elf" was an Elf by its own printed
  // ability and received no Elf-lord buff. statics.js and extraTriggerTimes
  // now read the derived line.
  it('a Throne stamped Elf receives the Elf lord anthem', async () => {
    const { computeStatics } = await import('../statics');
    const lord = {
      instanceId: 'L', name: 'Elvish Archdruid', typeLine: 'Creature — Elf Druid',
      counters: {}, rulesText: 'Other Elf creatures you control get +1/+1.\n{T}: Add {G} for each Elf you control.'
    };
    const s = state({ playerBattlefield: [lord, throne('Elf')] });
    const buffs = computeStatics(s);
    expect(buffs.get('T')).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
  });

  it('an unstamped Throne gets nothing from the lord', async () => {
    const { computeStatics } = await import('../statics');
    const lord = {
      instanceId: 'L', name: 'Elvish Archdruid', typeLine: 'Creature — Elf Druid',
      counters: {}, rulesText: 'Other Elf creatures you control get +1/+1.\n{T}: Add {G} for each Elf you control.'
    };
    const s = state({ playerBattlefield: [lord, throne()] });
    expect(computeStatics(s).get('T')).toBeUndefined();
  });
});
