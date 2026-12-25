// A match saved by an earlier version may hold a spell or an ability on the
// stack that was put there without its target, because that version chose it as
// it resolved. It is aimed when the match is loaded (CR 601.2c, 602.2b).
import { describe, it, expect } from 'vitest';
import { card, human, names, settle, table } from './r3-table.fixture';
import { matchReadAgain } from '../savedAbilities';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { compileAbilities } from '../abilities';
import { canRestorePendingRequests } from '../../services/captureEligibility';

const waiting = (name, controller, over = {}) => { const c = card(name, controller); return { instanceId: `stack_${c.instanceId}`, controller, targetCardId: null, countered: false, castFrom: 'hand', castBy: controller, ...over, card: { ...c, ...over.card } }; };
/** Written to disk and read by this version. */
const loaded = s => matchReadAgain(JSON.parse(JSON.stringify(s)), { playable: canRestorePendingRequests });
const graves = { ai: { gy: ['Gravedigger', 'Isamaru, Hound of Konda', 'Shock'], bf: ['Hill Giant'] }, player: { gy: ['Gravedigger', 'Grizzly Bears', 'Shock'], bf: ['Hill Giant'] } };

describe('a spell that waits without its target', () => {
  it('Persist and Goryo\'s Vengeance of a computer seat return a card they may target', () => {
    const persist = settle(loaded({ ...table(graves), stack: [waiting('Persist', 'ai')] }));
    expect(names(persist, 'ai', 'bf').sort()).toEqual(['Gravedigger', 'Hill Giant']);
    expect(persist.aiBattlefield.find(c => c.name === 'Gravedigger').counters['-1/-1']).toBe(1);
    const goryo = settle(loaded({ ...table(graves), stack: [waiting("Goryo's Vengeance", 'ai')] }));
    expect(names(goryo, 'ai', 'bf').sort()).toEqual(['Hill Giant', 'Isamaru, Hound of Konda']);
  });
  it('a person is asked, may save again, and the spell does what was chosen', () => {
    const s = loaded({ ...human(table(graves), 'player'), stack: [waiting('Persist', 'player')] });
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Persist' });
    const again = loaded(s);
    expect(again.pendingZoneTarget).toEqual(s.pendingZoneTarget);
    const bears = again.playerGraveyard.find(c => c.name === 'Grizzly Bears'), shock = again.playerGraveyard.find(c => c.name === 'Shock');
    expect(chooseZoneTriggerTarget(again, [shock.instanceId])).toBe(again); // not a creature card
    const done = settle(chooseZoneTriggerTarget(again, [bears.instanceId]));
    expect(names(done, 'player', 'bf').sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(names(done, 'player', 'gy').sort()).toEqual(['Gravedigger', 'Persist', 'Shock']);
  });
  it('a number of targets, and targets of several kinds', () => {
    const two = settle(loaded({ ...table(graves), stack: [waiting('Victimize', 'ai')] }));
    expect(names(two, 'ai', 'bf').sort()).toEqual(['Gravedigger', 'Isamaru, Hound of Konda']);
    const four = loaded({ ...table({ ...graves, ai2: { bf: ['Sol Ring', 'Serra Angel', 'Glorious Anthem', 'Forest'] } }), stack: [waiting('Decimate', 'ai')] });
    expect(four.stack[0].targetGroups).toHaveLength(4);
    expect(names(settle(four), 'ai2', 'bf')).toEqual([]);
  });
  it('a computer seat takes the opponent it would have taken as the spell resolved, not always the person', () => {
    const angel = { bf: ['Serra Angel'] }, s = loaded({ ...table({ player: angel, ai2: angel, ai3: { bf: ['Serra Angel', 'Hill Giant'] } }), stack: [waiting('Murder', 'ai')] });
    expect(names(settle(s), 'ai3', 'bf')).toEqual(['Hill Giant']); // the largest board
    const even = loaded({ ...table({ player: angel, ai2: angel, ai3: angel }), stack: [waiting('Murder', 'ai')] });
    expect(names(settle(even), 'ai2', 'bf')).toEqual([]); // next in turn order
  });
  it('an activated ability: Whip of Erebos', () => {
    const s = table({ ...graves, ai: { ...graves.ai, bf: ['Hill Giant', 'Whip of Erebos'] } }), whip = s.aiBattlefield[1];
    const ability = compileAbilities(whip).find(a => a.kind === 'activated');
    const item = { instanceId: 'stack_whip', controller: 'ai', targetCardId: null, isAbility: true, card: { instanceId: 'whip_ability', name: 'Whip of Erebos Ability', typeLine: 'Activated Ability', isAbility: true, ability, originalCard: whip } };
    expect(settle({ ...s, stack: [item] }).logHistory.join(' ')).toMatch(/no longer has its targeted card/); // what was lost
    expect(names(settle(loaded({ ...s, stack: [item] })), 'ai', 'bf').length).toBe(3);
  });
  it('a spell that aims at a spell never aims at itself', () => {
    const s = loaded({ ...table({ ai2: { lib: ['Forest', 'Forest'] } }), stack: [waiting('Reprieve', 'ai')] });
    expect(s.stack[0].targetCardId).toBe(null);
    const under = waiting('Divination', 'ai2'), two = loaded({ ...table({}), stack: [under, waiting('Reprieve', 'ai')] });
    expect(two.stack[1].targetCardId).toBe(under.instanceId);
  });
});

describe('what is left as it was saved', () => {
  const same = s => { const was = JSON.parse(JSON.stringify(s)); expect(loaded(s).stack).toEqual(was.stack); expect(loaded(s).pendingZoneTarget).toBeFalsy(); };
  it.each([
    ['a target chosen as it was cast', () => { const s = table(graves); return { ...s, stack: [waiting('Persist', 'ai', { targetCardId: s.aiGraveyard[0].instanceId })] }; }],
    ['nothing to aim at', () => ({ ...table({}), stack: [waiting('Persist', 'ai')] })],
    ['a countered spell', () => ({ ...table(graves), stack: [waiting('Persist', 'ai', { countered: true })] })],
    ['a spell without a target', () => ({ ...table(graves), stack: [waiting('Divination', 'ai')] })],
    ['a creature spell', () => ({ ...table(graves), stack: [waiting('Gravedigger', 'ai')] })],
    ['an overloaded spell', () => ({ ...table(graves), stack: [waiting('Murder', 'ai', { card: { isOverloaded: true } })] })]
  ])('%s', (_what, make) => same(make()));
});
