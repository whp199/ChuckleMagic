import { describe, expect, it } from 'vitest';
import { endChain, followStack, NO_CHAINS, ROUNDS } from '../endlessChain';
import { faceDownObject } from '../faceDown';
import { act, card, playTurns, settle, table, times } from './r3-freeze-table.fixture';

const stopped = (s) => s.logHistory.filter(line => /without an end/.test(line));
const cast = (s, c, more = {}) => act({ ...s, priorityPlayer: 'ai', passedInSuccession: 0 }, 'ai', { type: 'CAST_SPELL', cardId: c.instanceId, ...more });

describe('a loop of abilities that nobody ends (CR 732)', () => {
  it('three Oblivion Rings with nothing else to exile are stopped, and the match goes on', () => {
    const rings = [1, 2, 3].map(() => card('Oblivion Ring'));
    let s = table({ ai: { bf: times(9, 'Plains'), hand: rings, lib: times(9, 'Plains') }, ...Object.fromEntries(['player', 'ai2', 'ai3'].map(seat => [seat, { lib: times(9, 'Plains') }])) });
    s = settle(cast(s, rings[0])); s = settle(cast(s, rings[1]));
    expect(stopped(s)).toEqual([]);
    const ends = [];
    s = settle(cast(s, rings[2]), { onEnd: after => ends.push(after) });
    expect(ends).toHaveLength(1);
    expect(s.stack).toEqual([]);
    expect(stopped(s)).toEqual([expect.stringMatching(/^System: "Oblivion Ring[^"]*".* kept coming back without an end, so the app stopped the loop\. The match goes on from here\./)]);
    // no card is lost: each ring is on the battlefield or in exile
    expect([...s.aiBattlefield, ...s.aiExile].filter(c => c.name === 'Oblivion Ring')).toHaveLength(3);
    let turns = 0;
    playTurns(s, 4, () => { turns += 1; });
    expect(turns).toBe(4);
  });

  it('Marauding Raptor and Polyraptor are stopped before the table is buried in tokens', () => {
    const raptor = card('Polyraptor');
    const s = settle(cast(table({ ai: { bf: [card('Marauding Raptor'), ...times(8, 'Forest')], hand: [raptor] } }), raptor));
    expect(stopped(s)).toHaveLength(1);
    expect(s.aiBattlefield.filter(c => c.name === 'Polyraptor').length).toBeLessThan(3 * ROUNDS);
  });

  it('a chain that uses something up is played to its end: Exquisite Blood and Sanguine Bond drain the whole table', () => {
    const bear = card('Grizzly Bears'), s = settle(cast(table({ ai: { bf: ['Exquisite Blood', 'Sanguine Bond', 'Soul Warden', 'Forest', 'Forest'], hand: [bear] } }), bear));
    expect(stopped(s)).toEqual([]);
    expect(s.gameOver).toMatchObject({ over: true, winner: 'ai' });
    expect(s.aiLife).toBeGreaterThan(100);
  });
});

describe('how a chain is followed', () => {
  const item = (id, name = id, over = {}) => ({ instanceId: id, controller: 'ai', card: { name, isTrigger: true }, ...over });
  const base = table({ ai: { bf: ['Forest'] } });
  const on = (...stack) => ({ ...base, stack });
  const chain = (rounds, change = () => ({})) => {
    let record = NO_CHAINS, state;
    for (let i = 0; i <= rounds && record.endless === null; i++) record = followStack(record, state = { ...on(item(`t${i}`, 'Loop')), ...change(i) });
    return { record, state };
  };

  it('ends only what has come back for two times ROUNDS with nothing used up', () => {
    expect(chain(2 * ROUNDS - 1).record.endless).toBeNull();
    const { record, state } = chain(2 * ROUNDS), after = endChain(state, record);
    expect(record.endless).not.toBeNull();
    expect(after.stack).toEqual([]);
    expect(stopped(after)).toHaveLength(1);
    expect(endChain(after, followStack(record, after))).toBe(after);
  });
  it('it waits for the fullest battlefield of the loop', () => {
    const full = [...base.aiBattlefield, card('Grizzly Bears')], swing = i => ({ aiBattlefield: i % 4 === 3 ? full : base.aiBattlefield });
    const { record, state } = chain(3 * ROUNDS, swing);
    expect(record.endless).not.toBeNull();
    expect(state.aiBattlefield).toBe(full);
  });
  it('a loop that comes round in seven steps is found as well', () => {
    expect(chain(3 * ROUNDS, i => ({ aiLife: 20 + (i % 7), ai2Life: 26 - (i % 7) })).record.endless).not.toBeNull();
  });
  it.each([['life', i => ({ ai3Life: 1000 - i })], ['a library', i => ({ aiLibrary: Array(1000 - i).fill({}) })], ['energy', i => ({ playerCounters: { ai: { energy: 1000 - i } } })],
    ['a counter on a permanent', i => ({ aiBattlefield: [{ ...base.aiBattlefield[0], counters: { charge: 1000 - i } }] })]])('goes on while %s runs out', (_, change) => {
    expect(chain(10 * ROUNDS, change).record.endless).toBeNull();
  });
  it('what is cast or activated afresh is no part of the chain before it', () => {
    let record = NO_CHAINS;
    for (let i = 0; i < 5 * ROUNDS; i++) { record = followStack(record, on(item(`a${i}`, 'Again', { card: { name: 'Again', isAbility: true } }))); record = followStack(record, on()); }
    expect(record.endless).toBeNull();
  });
  it('what follows an answered question belongs to the object that asked it', () => {
    let record = NO_CHAINS, state;
    for (let i = 0; i < 3 * ROUNDS && record.endless === null; i++) {
      record = followStack(record, state = on(item(`q${i}`, 'Asks')));
      if (record.endless === null) record = followStack(record, { ...on(), pendingResolutionChoice: { controller: 'ai' } });
    }
    expect(record.endless).not.toBeNull();
    expect(endChain(state, record).stack).toEqual([]);
  });
  it('other objects on the stack stay, a card of the chain goes where its owner keeps it, and a face-down one is not named', () => {
    const { record, state } = chain(2 * ROUNDS), spell = { instanceId: 's', controller: 'ai2', card: card('Shock', 'ai2') };
    const both = { ...state, stack: [spell, ...state.stack] };
    expect(endChain(both, record).stack).toEqual([spell]);
    const face = { instanceId: state.stack[0].instanceId, controller: 'ai2', card: faceDownObject(card('Grizzly Bears', 'ai2'), 'morph') };
    const after = endChain({ ...state, stack: [face] }, record);
    expect(after.ai2Graveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(after.logHistory.join(' ')).not.toMatch(/Grizzly/);
  });
});
