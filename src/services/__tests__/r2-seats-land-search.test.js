// A computer seat uses the lands and artifacts that fetch a land: Polluted
// Delta and Evolving Wilds sat on its battlefield for whole games.

import { describe, it, expect } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { refusedPlay, playKey } from '../playRefusal';
import { applyAiAction } from '../../engine/aiExecutor';
import { twoSeatState, perm, basic } from '../../engine/__tests__/deckd.fixture';

const delta = () => perm('ai', 'delta', 'Polluted Delta', 'Land', { rulesText: '{T}, Pay 1 life, Sacrifice this land: Search your library for an Island or Swamp card, put it onto the battlefield, then shuffle.' });
const wilds = () => perm('ai', 'wilds', 'Evolving Wilds', 'Land', { rulesText: '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.' });
const bauble = () => perm('ai', 'bauble', "Wayfarer's Bauble", 'Artifact', { manaCost: '{1}', cmc: 1, rulesText: '{2}, {T}, Sacrifice this artifact: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.' });
const elder = () => perm('ai', 'elder', 'Sakura-Tribe Elder', 'Creature — Snake Shaman', { power: '1', toughness: '1', rulesText: 'Sacrifice this creature: Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.' });
const landscape = () => perm('ai', 'myriad', 'Myriad Landscape', 'Land', { rulesText: 'This land enters tapped.\n{T}: Add {C}.\n{2}, {T}, Sacrifice this land: Search your library for up to two basic land cards that share a land type, put them onto the battlefield tapped, then shuffle.' });
const bears = () => perm('ai', 'bears', 'Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, colors: ['G'], power: '2', toughness: '2' });
const lands = n => Array.from({ length: n }, (_, i) => basic('ai', `forest${i}`, 'Forest', 'G'));
const at = (field, more = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 1, hasPlayedLandThisTurn: true, aiHand: [],
  aiBattlefield: field, aiLibrary: [bears(), basic('ai', 'lib_island', 'Island', 'U'), basic('ai', 'lib_forest', 'Forest', 'G')], ...more });
const first = state => generateDummyActions(state).actions[0];
const uses = (state, name) => { const a = first(state); return a?.type === 'ACTIVATE_ABILITY' && state.aiBattlefield.find(c => c.instanceId === a.cardId)?.name === name; };

describe('a computer seat and what fetches a land', () => {
  it.each([['Polluted Delta', delta], ['Evolving Wilds', wilds]])('cracks %s in its main phase, before it casts anything', (name, make) => {
    const state = at([make(), ...lands(2)], { aiHand: [bears()] });
    expect(uses(state, name)).toBe(true);
    const action = first(state);
    expect(refusedPlay(state, [action])).toBeNull();
    const after = applyAiAction(state, action, { forceStackTriggers: true }).state;
    expect(after.stack).toHaveLength(1);
    expect(after.aiBattlefield.some(c => c.name === name)).toBe(false);
  });
  it('spends spare mana on Wayfarer\'s Bauble, after the spells it can cast', () => {
    expect(uses(at([bauble(), ...lands(2)]), "Wayfarer's Bauble")).toBe(true);
    expect(first(at([bauble(), ...lands(2)], { aiHand: [bears()] }))).toMatchObject({ type: 'CAST_SPELL' });
  });
  it('uses Krosan Verge, which looks for one land of each of two kinds, and no search for a land or something else', () => {
    const verge = rulesText => [perm('ai', 'verge', 'Krosan Verge', 'Land', { rulesText }), ...lands(3)];
    const search = found => `This land enters tapped.\n{T}: Add {C}.\n{2}, {T}, Sacrifice this land: Search your library for ${found}, put them onto the battlefield tapped, then shuffle.`;
    expect(uses(at(verge(search('a Forest card and a Plains card'))), 'Krosan Verge')).toBe(true);
    expect(uses(at(verge(search('a Mountain card and a Plains card'))), 'Krosan Verge')).toBe(false);
    expect(uses(at(verge(search('a creature card and a land card'))), 'Krosan Verge')).toBe(false);
  });
  it.each([
    ['the library holds no such land', { aiLibrary: [] }],
    ['the life would run low', { aiLife: 6 }],
    ['it is another player\'s turn', { activePlayer: 'player' }],
    ['a spell waits on the stack', { stack: [{ instanceId: 'spell', controller: 'player', card: bears() }] }],
  ])('leaves Polluted Delta alone when %s', (_why, more) => {
    expect(uses(at([delta(), ...lands(2)], more), 'Polluted Delta')).toBe(false);
  });
  it('gives up no creature for a land, and no land that makes mana before its spells', () => {
    expect(uses(at([elder(), ...lands(2)]), 'Sakura-Tribe Elder')).toBe(false);
    expect(first(at([landscape(), ...lands(2)], { aiHand: [bears()] }))).toMatchObject({ type: 'CAST_SPELL' });
  });
  it('does not ask again for what was refused in this window, and goes on with its spells', () => {
    const state = at([delta(), ...lands(2)], { aiHand: [bears()] }), action = first(state);
    expect(generateDummyActions(state, { refused: new Set([playKey(action)]) }).actions[0]).toMatchObject({ type: 'CAST_SPELL' });
  });
});
