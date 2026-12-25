// The continuous effects of a board are worked out once, for every state that
// shows the same board, and again as soon as something they depend on is
// different.
import { describe, it, expect } from 'vitest';
import { rememberBoards, withFields } from '../rememberedReads';
import { preconCard as card, creature, podState } from './precon-helpers';
import { computeStatics, staticsFor } from '../statics';
import { viewFor, fromView } from '../mirror';
import { collectReplacements } from '../replacements';

const counted = (remember, read) => { const seen = { times: 0 }; seen.ask = remember(it => { seen.times++; return read(it); }); return seen; };

describe('a reader of one state', () => {
  const board = () => ({ aiBattlefield: [{ instanceId: 'a', name: 'Forest' }], aiLife: 40, logHistory: [] });
  const names = () => counted(rememberBoards, s => ({ of: s.aiBattlefield.map(c => c.name).join() }));

  it('takes a state with the same board for the same', () => {
    const n = names(), s = board(), first = n.ask(s);
    expect(n.ask({ ...s, logHistory: ['a line'], aiLife: 3 })).toBe(first);
    expect(n.ask({ ...s, aiBattlefield: [...s.aiBattlefield] })).toBe(first);
    expect(n.times).toBe(1);
    expect(n.ask({ ...s, aiBattlefield: [{ ...s.aiBattlefield[0], name: 'Plains' }] }).of).toBe('Plains');
  });

  it('sees what was written on a card or a zone in place before the next state', () => {
    const n = names(), s = board();
    n.ask(s);
    s.aiBattlefield[0].name = 'Swamp';
    expect(n.ask({ ...s }).of).toBe('Swamp');
    s.aiBattlefield.push({ instanceId: 'b', name: 'Island' });
    expect(n.ask({ ...s }).of).toBe('Swamp,Island');
    s.aiBattlefield[1].deep = { counters: { charge: 1 } };
    const deep = counted(rememberBoards, t => t.aiBattlefield[1].deep.counters.charge);
    expect(deep.ask({ ...s })).toBe(1);
    s.aiBattlefield[1].deep.counters.charge = 2;
    expect(deep.ask({ ...s })).toBe(2);
  });

  it('sees a permanent put into a zone of the same state in place, for a reader that looks closely', () => {
    const s = board(), n = counted(read => rememberBoards(read, { closely: true }), t => t.aiBattlefield.length);
    expect([n.ask(s), n.ask(s), n.times]).toEqual([1, 1, 1]);
    s.aiBattlefield.push({ instanceId: 'b', name: 'Island' });
    expect([n.ask(s), n.ask(s), n.times]).toEqual([2, 2, 2]);
  });

  it('collects what the permanents replace once for a board, and again when one is put into it in place', () => {
    const s = podState();
    s.ai3Battlefield = [card('Sol Ring', 'ai3')];
    const doubled = (state = s) => collectReplacements(state).filter(r => r.event === 'counter' && r.mode === 'multiply');
    expect(doubled()).toEqual([]);
    s.ai3Battlefield.push(creature('season', { typeLine: 'Enchantment', name: 'Doubling Season',
      rulesText: 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.' }));
    const [first] = doubled();
    expect(first).toMatchObject({ side: 'ai3', factor: 2 });
    expect(doubled({ ...s, logHistory: ['a line'] })[0]).toBe(first);
    expect(doubled({ ...s, ai3Battlefield: [] })).toEqual([]);
  });

  it('reads through a state with some fields changed, and copies it whole', () => {
    const s = board(), changed = withFields(s, { aiLife: 7, extra: 1 });
    expect([changed.aiLife, changed.extra, changed.logHistory, 'aiLife' in changed, 'none' in changed]).toEqual([7, 1, s.logHistory, true, false]);
    expect({ ...changed }).toEqual({ ...s, aiLife: 7, extra: 1 });
    const lives = counted(rememberBoards, t => withFields(t, { extra: 1 }).aiLife + withFields(t, { extra: 1 }).extra);
    expect(lives.ask(s)).toBe(41);
    expect(lives.ask({ ...s, logHistory: ['a line'] })).toBe(41);
    expect(lives.times).toBe(1);
    expect(lives.ask({ ...s, aiLife: 5 })).toBe(6);
  });
});

describe('the statics of a board', () => {
  it('gives every seat its own view of the statics', () => {
    const s = podState();
    s.ai2Battlefield = [card('Darksteel Mutation', 'ai2', { attachedTo: 'ai3_Anger' })];
    s.ai3Battlefield = [card('Anger', 'ai3')];
    const own = computeStatics(s);
    expect(staticsFor(own, s.ai3Battlefield[0]).losesAbilities).toBe(true);
    for (const seat of ['player', 'ai2', 'ai3']) {
      const view = viewFor(s, seat), anger = [...view.playerBattlefield, ...view.aiBattlefield, ...view.ai2Battlefield, ...view.ai3Battlefield].find(c => c.name === 'Anger');
      expect(staticsFor(computeStatics(view), anger).losesAbilities).toBe(true);
      expect(fromView(view, seat).ai3Battlefield).toEqual(s.ai3Battlefield);
    }
    expect(computeStatics({ ...s, logHistory: ['a line'] })).toBe(own);
    expect(staticsFor(computeStatics({ ...s, ai2Battlefield: [] }), s.ai3Battlefield[0]).losesAbilities).toBeFalsy();
  });

  it('are worked out again when a graveyard or a battlefield they depend on is another', () => {
    const s = podState();
    s.aiBattlefield = [creature('bear')];
    const bear = (state) => staticsFor(computeStatics(state), s.aiBattlefield[0]);
    expect(bear(s).grantedKeywords).toEqual([]);
    const anger = { ...s, aiGraveyard: [card('Anger', 'ai')] };
    expect(bear(anger).grantedKeywords).toEqual([]);
    const mountain = { ...anger, aiBattlefield: [...s.aiBattlefield, card('Mountain', 'ai')] };
    expect(bear(mountain).grantedKeywords).toEqual(['haste']);
    expect(bear({ ...mountain, aiGraveyard: [] }).grantedKeywords).toEqual([]);
    expect(bear({ ...mountain, logHistory: ['a line'] }).grantedKeywords).toEqual(['haste']);
    expect(bear({ ...mountain, aiBattlefield: mountain.aiBattlefield.map(c => c.name === 'Mountain' ? { ...c, phasedOut: true } : c) }).grantedKeywords).toEqual([]);
  });
});
