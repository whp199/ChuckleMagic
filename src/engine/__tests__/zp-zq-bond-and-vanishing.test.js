// 0.7.23 ZP / ZQ — two over-firings from one live game.
//
// ZP  Elemental Bond ("Whenever a creature you control with power 3 or greater
//     enters, draw a card") drew for every 1/1 Squirrel token. The etb
//     observer's noun capture was capped at 28 characters, the 43-character
//     phrase never matched, and with an empty noun the type gate was skipped.
//     The qualifier is read from the whole clause now, closed vocabulary.
// ZQ  Deep Forest Hermit lost TWO time counters at one upkeep: the registry's
//     preScan removed one and the vanishing REMINDER TEXT matched the upkeep
//     scan, stacking a second trigger the enactor resolved. Catalog patterns
//     read the text with reminder text removed.

import { describe, it, expect } from 'vitest';
import { emitEvent, triggerReachable } from '../events';
import { enterBattlefield } from '../mutations';

const BOND = { instanceId: 'player_bond', owner: 'player', name: 'Elemental Bond', typeLine: 'Enchantment', counters: 0,
  rulesText: 'Whenever a creature you control with power 3 or greater enters, draw a card.' };
const HERMIT = { instanceId: 'player_hermit', owner: 'player', name: 'Deep Forest Hermit', typeLine: 'Creature — Elf Druid',
  rulesText: 'Vanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)\nWhen this creature enters, create four 1/1 green Squirrel creature tokens.\nSquirrels you control get +1/+1.',
  power: '1', toughness: '1', counters: { time: 3 }, tapped: false };
const creature = (id, power, over = {}) => ({ instanceId: `player_${id}`, owner: 'player', name: `Creature ${id}`, typeLine: 'Creature — Beast', rulesText: '', power: String(power), toughness: '3', counters: 0, ...over });
const lib = (n) => Array.from({ length: n }, (_, i) => ({ instanceId: `player_lib${i}`, owner: 'player', name: `Card ${i}`, typeLine: 'Instant', rulesText: '' }));
const state = (over = {}) => ({
  playerBattlefield: [BOND], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: lib(8), aiLibrary: [], playerLife: 40, aiLife: 40, stack: [], logHistory: [], turnNumber: 4, activePlayer: 'player', ...over
});
const enters = (s, card) => emitEvent(s, { type: 'etb', controller: 'player', subject: card }, {}).state;

describe('ZP — Elemental Bond', () => {
  it('draws for a 3-power creature and not for a 1/1 token', () => {
    expect(enters(state(), creature('big', 3)).playerHand).toHaveLength(1);
    expect(enters(state(), creature('sq', 1, { isToken: true, typeLine: 'Token Creature — Squirrel' })).playerHand).toHaveLength(0);
    expect(enters(state(), creature('two', 2)).playerHand).toHaveLength(0);
  });
  it('"or less", mana value, and a keyword qualifier all read; an unknown qualifier refuses', () => {
    const lessBond = { ...BOND, rulesText: 'Whenever a creature you control with power 2 or less enters, draw a card.' };
    expect(enters(state({ playerBattlefield: [lessBond] }), creature('x', 2)).playerHand).toHaveLength(1);
    expect(enters(state({ playerBattlefield: [lessBond] }), creature('x', 5)).playerHand).toHaveLength(0);
    const mvBond = { ...BOND, rulesText: 'Whenever a creature you control with mana value 4 or greater enters, draw a card.' };
    expect(enters(state({ playerBattlefield: [mvBond] }), creature('x', 1, { cmc: 5 })).playerHand).toHaveLength(1);
    expect(enters(state({ playerBattlefield: [mvBond] }), creature('x', 1, { cmc: 2 })).playerHand).toHaveLength(0);
    const flyBond = { ...BOND, rulesText: 'Whenever a creature you control with flying enters, draw a card.' };
    expect(enters(state({ playerBattlefield: [flyBond] }), creature('x', 1, { rulesText: 'Flying' })).playerHand).toHaveLength(1);
    expect(enters(state({ playerBattlefield: [flyBond] }), creature('x', 1)).playerHand).toHaveLength(0);
    const oddBond = { ...BOND, rulesText: 'Whenever a creature you control with a +1/+1 counter on it enters, draw a card.' };
    expect(enters(state({ playerBattlefield: [oddBond] }), creature('x', 5)).playerHand).toHaveLength(0);
  });
  it('the qualifier-free wording still fires for any creature', () => {
    const plain = { ...BOND, rulesText: 'Whenever a creature you control enters, draw a card.' };
    expect(enters(state({ playerBattlefield: [plain] }), creature('x', 1)).playerHand).toHaveLength(1);
  });
});

describe('ZQ — vanishing reminder text', () => {
  it('the upkeep event removes exactly ONE time counter and stacks nothing for the enactor', () => {
    const s = state({ playerBattlefield: [HERMIT] });
    const res = emitEvent(s, { type: 'upkeep', controller: 'player' }, {});
    const hermit = res.state.playerBattlefield.find(c => c.name === 'Deep Forest Hermit');
    expect(hermit.counters.time).toBe(2);
    expect(res.state.stack).toEqual([]);
    expect(res.stacked).toEqual([]);
  });
  it('the reminder text is not a reachable upkeep trigger, and the real ETB still is', () => {
    const upkeep = { trigger: 'At the beginning of your upkeep', raw: 'Vanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)' };
    expect(triggerReachable(HERMIT, upkeep)).toBe(false);
    const s = enterBattlefield(state({ playerBattlefield: [] }), { ...HERMIT, counters: 0 }, 'player', {});
    expect(s.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
  });
});
