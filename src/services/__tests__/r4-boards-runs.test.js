// A long run of the same trigger resolves in slices (services/stackRuns.js):
// the same game as one by one, and a new round of passes as soon as anything
// but its controller's own things changes.
import { describe, it, expect } from 'vitest';
import { landTable, playLand, many, act, human, withoutIds, card } from '../../engine/__tests__/r4-boards-table.fixture';
import { fromView, viewFor } from '../../engine/mirror';
import { resolveScriptedItem } from '../../engine/resolution';
import { seatIsAi } from '../../engine/seats';
import { LONG_RUN } from '../../engine/sameTrigger';
import { afterSlice, drawnStack, resolveRunSlice, runOnTop, sameButPasses } from '../stackRuns';

const CTX = { tokensData: {} };
const alone = s => {
  const item = s.stack.at(-1), onView = item.controller !== 'ai' && seatIsAi(s, item.controller), v = onView ? viewFor(s, item.controller) : s;
  const r = resolveScriptedItem(v, v.stack.at(-1), { ...CTX, skipTargeting: onView });
  if (!r.handled || r.requests) throw new Error(`"${item.card.name}" asks`);
  return onView ? fromView(r.state, item.controller) : r.state;
};
const oneByOne = s => { while (s.stack.length) s = alone(s); return s; };
// The table's way: a slice where there is a run, else one alone; `slices` notes how many each took.
const inRuns = (s, slices = [], more = {}) => {
  while (s.stack.length) {
    let slice = resolveRunSlice(s, { ...CTX, ...more });
    if (!slice.resolved) { s = alone(s); slices.push(1); continue; }
    let n = slice.resolved;
    while (slice.goesOn) { const next = resolveRunSlice(slice.state, { ...CTX, ...more, begun: true }); if (!next.resolved) break; slice = next; n += slice.resolved; }
    s = slice.state; slices.push(n);
  }
  return s;
};
const board = s => withoutIds({ ...s, logHistory: undefined, holdingPriority: undefined });
const land = (n, name, zones) => playLand(landTable(n, name, zones), zones?.seat);

describe('a run is the same game as one by one', () => {
  const six = ['Doubling Season', 'Parallel Lives', 'Impact Tremors', 'Soul Warden', "Cathars' Crusade", 'Anointed Procession'];
  for (const others of [[], ...six.map(name => [name]), ['Soul Warden', "Cathars' Crusade", 'Parallel Lives'], ['Impact Tremors', 'Anointed Procession', 'Doubling Season']])
    it(`Scute Swarm with ${others.join(', ') || 'nothing else'}`, () => {
      const s = land(12, 'Scute Swarm', { others }), slices = [], end = inRuns(s, slices);
      expect(board(end)).toBe(board(oneByOne(s)));
      expect(end.aiBattlefield.length).toBeGreaterThanOrEqual(6 + others.length + 12 + 1 + 12);
      // Impact Tremors hurts the others: everybody is asked again after each.
      expect(slices[0]).toBe(others.includes('Impact Tremors') ? 1 : 12);
    });
  it('for a computer seat that is not across the table', () => {
    const s = land(12, 'Scute Swarm', { seat: 'ai2', others: ['Soul Warden'] }), slices = [], end = inRuns(s, slices);
    expect(board(end)).toBe(board(oneByOne(s)));
    expect([slices, end.ai2Life - s.ai2Life, end.logHistory.some(l => /\bAI2\b.*life/.test(l))]).toEqual([[12], 12, true]);
  });
  it('and for a person', () => {
    const seated = human(land(12, 'Scute Swarm', { seat: 'player' }), 'player'), slices = [];
    expect(board(inRuns(seated, slices))).toBe(board(oneByOne(seated)));
    expect(slices).toEqual([12]);
  });
  it('however small the slices are', () => {
    const s = land(25, 'Scute Swarm', { others: ['Soul Warden'] }), slices = []; let now = 0;
    const end = inRuns(s, slices, { sliceMs: 5, clock: () => (now += 2) });
    expect([board(end) === board(oneByOne(s)), slices, end.logHistory]).toEqual([true, [25], inRuns(s).logHistory]);
  });
});

describe('where a run ends', () => {
  const first = (s, more) => resolveRunSlice(s, { ...CTX, ...more });
  it('there is none below the length', () => {
    expect([runOnTop(land(LONG_RUN - 1, 'Scute Swarm')), runOnTop(land(LONG_RUN, 'Scute Swarm'))]).toEqual([0, LONG_RUN]);
    expect(first(land(LONG_RUN - 1, 'Scute Swarm')).resolved).toBe(0);
  });
  it('another trigger in between ends it', () => {
    const s = land(24, 'Scute Swarm'), other = land(1, 'Jaddi Offshoot').stack[0];
    const mixed = { ...s, stack: [...s.stack.slice(0, 12), other, ...s.stack.slice(12)] };
    expect([runOnTop(mixed), first(mixed)]).toMatchObject([12, { resolved: 12, goesOn: false }]);
  });
  it('one that has a target is none (CR 603.3d)', () => {
    const s = land(12, 'Scute Swarm'), aimed = { ...s, stack: s.stack.map(item => ({ ...item, targetCardId: s.aiBattlefield[0].instanceId })) };
    expect([runOnTop(aimed), first(aimed).resolved]).toEqual([0, 0]);
  });
  // CR 117.3b: the active player has priority after each, and somebody has something new to answer.
  it.each([['Ruin Crab', 'cards of the others'], ['Hedron Crab', 'a player to choose']])('%s: %s', (name) => {
    const slice = first(land(12, name, { player: { lib: many(9, 'Forest', 'player') } }));
    expect([slice.resolved <= 1, slice.goesOn]).toEqual([true, false]);
  });
  it("damage to the others ends it after the one that dealt it", () => expect(first(land(12, 'Scute Swarm', { others: ['Impact Tremors'] }))).toMatchObject({ resolved: 1, goesOn: false }));
  it('a question of a person is asked the ordinary way', () => {
    const s = land(12, 'Grazing Gladehart', { seat: 'player' }), seated = human(s, 'player');
    expect(first(seated)).toMatchObject({ resolved: 0, goesOn: false, state: seated });
    expect(first(s).resolved).toBe(12);
  });
  it('a new object on the stack ends it', () => {
    const s = land(12, 'Scute Swarm'), top = s.stack.at(-1);
    // a stand-in for whatever a trigger could put there
    const slice = first({ ...s, stack: [...s.stack.slice(0, 11), { ...top, countered: true }] });
    expect(slice.resolved).toBe(0);
  });
});

describe('what the player sees of it', () => {
  it('the log names the number once', () => {
    const s = land(40, 'Scute Swarm', { others: ['Soul Warden'] }), said = inRuns(s).logHistory.slice(s.logHistory.length);
    expect(said.length).toBeLessThan(8);
    expect(said.filter(l => /Scute Swarm/.test(l)).every(l => l.endsWith(' (40 times)'))).toBe(true);
    // the life total is the one after the last of them
    expect(said.find(l => /life total/.test(l))).toContain(`New: ${s.aiLife + 40} HP`);
  });
  it('also when each puts a counter on every creature', () => {
    const s = land(12, 'Scute Swarm', { others: ["Cathars' Crusade"] }), said = inRuns(s).logHistory.slice(s.logHistory.length);
    expect(said.filter(l => l.startsWith('Placed'))).toEqual(Array.from({ length: 12 }, (_, i) => `Placed 1 +1/+1 counter on ${13 + i} cards.`));
  });
  it('and nothing of it depends on what is in a hand', () => {
    const s = land(12, 'Scute Swarm'), t = { ...s, playerHand: [card('Forest', 'player')], ai2Hand: many(5, 'Grizzly Bears', 'ai2') };
    expect(first(s)).toEqual(first(t));
    function first(x) { const { resolved, goesOn, block } = resolveRunSlice(x, CTX); return [resolved, goesOn, block]; }
  });
  it('one tile for the run, with its number, and one for everything else', () => {
    const s = land(12, 'Scute Swarm'), other = land(1, 'Jaddi Offshoot').stack[0], stack = [other, ...s.stack];
    expect(drawnStack(stack)).toEqual([{ item: other, index: 0, times: 1 }, { item: s.stack[11], index: 12, times: 12 }]);
    expect(drawnStack(s.stack.slice(0, 9))).toHaveLength(9);
    // an arrow points at the third: it keeps its own tile
    expect(drawnStack(s.stack.slice(0, 12), new Set([s.stack[2].instanceId])).map(t => t.times)).toEqual(Array(12).fill(1));
  });
});

describe('a slice worked out before the table has written the pass', () => {
  it('is right for the table after it, and only for that', () => {
    const s = land(12, 'Scute Swarm'), slice = resolveRunSlice(s, CTX), passed = { ...s, priorityPlayer: 'player', passedInSuccession: 3, logHistory: [...s.logHistory, 'Everybody passes.'] };
    expect(sameButPasses(s, passed)).toBe(true);
    expect(afterSlice(passed, slice)).toEqual({ ...slice.state, logHistory: [...passed.logHistory, ...slice.lines] });
    // "Hold" pressed while it was worked out is not lost
    expect(afterSlice({ ...passed, holdingPriority: true }, slice).holdingPriority).toBe(true);
    expect(sameButPasses(s, { ...s, aiLife: s.aiLife - 1 })).toBe(false);
    expect(sameButPasses(s, act({ ...s, stack: [], aiHand: [card('Forest')], hasPlayedLandThisTurn: false }, { type: 'PASS_PHASE' }))).toBe(false);
  });
});
