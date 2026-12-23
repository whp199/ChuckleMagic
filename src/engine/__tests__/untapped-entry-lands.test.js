// "When this land enters untapped, …": the trigger belongs to the land, the
// tapped-ness to landEntry. Lands with an entry condition never announced any
// trigger of their own, so Mystic Sanctuary's cycle, the lands that choose one
// as they come in and Riveteers Overlook's cycle did nothing.
import { describe, it, expect } from 'vitest';
import { enterBattlefield } from '../mutations';
import { enterPlayedLand } from '../landPlay';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';

let ids = 0;
const card = (name, typeLine, over = {}) => ({
  instanceId: `u_${++ids}`, name, typeLine, rulesText: '', manaCost: '', tapped: false, counters: {}, ...over
});
const basic = (type) => card(type, `Basic Land — ${type}`);
const creature = () => card('Grizzly Bears', 'Creature — Bear', { power: 2, toughness: 2, manaCost: '{1}{G}', cmc: 2 });
const table = (seat, { field = [], yard = [], library = [] } = {}) => {
  const state = { turnNumber: 5, activePlayer: seat, priorityPlayer: seat, currentPhase: 'main1', stack: [], logHistory: [],
    playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {} };
  for (const side of ['player', 'ai']) for (const zone of ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library']) state[side + zone] = [];
  return { ...state, [`${seat}Battlefield`]: field, [`${seat}Graveyard`]: yard, [`${seat}Library`]: library };
};
const land = (name, type, rulesText) => () => card(name, type, { rulesText });
const cycle = (name, type, plural, effect) => land(name, `Land — ${type}`,
  `This land enters tapped unless you control three or more other ${plural}.\nWhen this land enters untapped, ${effect}`);
const CYCLE = [
  ['Mystic Sanctuary', 'Island', cycle('Mystic Sanctuary', 'Island', 'Islands', 'you may put target instant or sorcery card from your graveyard on top of your library.')],
  ["Witch's Cottage", 'Swamp', cycle("Witch's Cottage", 'Swamp', 'Swamps', 'you may put target creature card from your graveyard on top of your library.')],
  ['Dwarven Mine', 'Mountain', cycle('Dwarven Mine', 'Mountain', 'Mountains', 'create a 1/1 red Dwarf creature token.')],
  ['Gingerbread Cabin', 'Forest', cycle('Gingerbread Cabin', 'Forest', 'Forests', 'create a Food token.')],
  ['Idyllic Grange', 'Plains', cycle('Idyllic Grange', 'Plains', 'Plains', 'put a +1/+1 counter on target creature you control.')]
];
const MODAL = 'This land enters tapped unless you control two or more other lands.\nWhen this land enters untapped, choose one —\n• You gain 2 life.\n• Surveil 1.\n{T}: Add {W}.';

const own = (state, seat, zone) => state[`${seat}${zone}`];
const played = (state, seat, made) => {
  if (seat === 'player') return enterPlayedLand(state, made, seat, false);
  return applyAiAction({ ...state, aiHand: [made] }, { type: 'PLAY_LAND', cardId: made.instanceId }, 'ai').state;
};
const entered = (state, seat, made) => own(state, seat, 'Battlefield').find(c => c.instanceId === made.instanceId);
const resolved = (state) => {
  let now = state;
  for (let i = 0; i < 6 && now.stack.length; i++) {
    const { handled, state: next, requests } = resolveScriptedItem(now, now.stack.at(-1), { tokensData: { availableTokens: [] } });
    expect(handled).toBe(true);
    if (requests) return { state: now, requests };
    now = next;
  }
  return { state: now };
};
const three = (type) => [basic(type), basic(type), basic(type)];

describe.each(['player', 'ai'])('"When this land enters untapped", %s playing it', (seat) => {
  it.each(CYCLE)('%s (three other %s cards) triggers as it enters untapped, and not tapped', (name, type, make) => {
    const open = make(), after = played(table(seat, { field: [...three(type), creature()] }), seat, open);
    expect(entered(after, seat, open).tapped).toBe(false);
    expect(after.stack.map(i => [i.controller, i.card.originalCard.name])).toEqual([[seat, name]]);
    const shut = make(), late = played(table(seat, { field: [basic(type), basic(type), creature()] }), seat, shut);
    expect(entered(late, seat, shut).tapped).toBe(true);
    expect(late.stack).toEqual([]);
  });

  it.each(CYCLE)('%s put onto the battlefield tapped does not trigger', (name, type, make) => {
    const made = make(), after = enterBattlefield(table(seat, { field: three(type) }), made, seat, {}, { tapped: true });
    expect(entered(after, seat, made).tapped).toBe(true);
    expect(after.stack).toEqual([]);
  });

  const cast = (name, setup) => {
    const [, type, make] = CYCLE.find(([n]) => n === name);
    return resolved(played(table(seat, { ...setup, field: [...three(type), ...(setup.field || [])] }), seat, make()));
  };

  it("Witch's Cottage puts the creature card on top of the library", () => {
    const bears = creature(), bolt = card('Lightning Bolt', 'Instant');
    const { state, requests } = cast("Witch's Cottage", { yard: [bolt, bears], library: [basic('Swamp')] });
    // The player picks among the creature cards, and may pick none.
    if (seat === 'player') expect(requests).toMatchObject([{ type: 'cardPick', candidateIds: [bears.instanceId], min: 0, action: 'toLibraryTop' }]);
    else {
      expect(own(state, seat, 'Library')[0].instanceId).toBe(bears.instanceId);
      expect(own(state, seat, 'Graveyard').map(c => c.name)).toEqual(['Lightning Bolt']);
    }
  });

  it('Mystic Sanctuary puts the instant or sorcery card on top of the library', () => {
    const bears = creature(), bolt = card('Lightning Bolt', 'Instant');
    const { state, requests } = cast('Mystic Sanctuary', { yard: [bears, bolt], library: [basic('Island')] });
    if (seat === 'player') expect(requests).toMatchObject([{ type: 'cardPick', candidateIds: [bolt.instanceId], min: 0, action: 'toLibraryTop' }]);
    else {
      expect(own(state, seat, 'Library')[0].instanceId).toBe(bolt.instanceId);
      expect(own(state, seat, 'Graveyard').map(c => c.name)).toEqual(['Grizzly Bears']);
    }
  });

  it('Dwarven Mine makes a 1/1 red Dwarf, Gingerbread Cabin a Food', () => {
    const dwarf = own(cast('Dwarven Mine', {}).state, seat, 'Battlefield').filter(c => c.isToken);
    expect(dwarf).toMatchObject([{ typeLine: expect.stringMatching(/Creature — Dwarf/) }]);
    expect([Number(dwarf[0].power), Number(dwarf[0].toughness), dwarf[0].color]).toEqual([1, 1, 'red']);
    expect(own(cast('Gingerbread Cabin', {}).state, seat, 'Battlefield').filter(c => c.isToken)).toMatchObject([{ typeLine: expect.stringMatching(/Artifact — Food/) }]);
  });

  it('a land that chooses one as it enters untapped', () => {
    const outpost = land('Federation Outpost', 'Land', MODAL);
    const { state, requests } = resolved(played(table(seat, { field: [basic('Plains'), basic('Plains')] }), seat, outpost()));
    if (seat === 'player') expect(requests).toMatchObject([{ type: 'modal' }]);
    else expect(state.aiLife).toBe(42);
    expect(played(table(seat, { field: [basic('Plains')] }), seat, outpost()).stack).toEqual([]);
  });

  it('Riveteers Overlook is sacrificed, and its search follows', () => {
    const overlook = land('Riveteers Overlook', 'Land', 'When this land enters, sacrifice it. When you do, search your library for a basic Swamp, Mountain, or Forest card, put it onto the battlefield tapped, then shuffle and you gain 1 life.')();
    const { state, requests } = resolved(played(table(seat, { library: [basic('Island'), basic('Mountain')] }), seat, overlook));
    expect(own(state, seat, 'Graveyard').map(c => c.name)).toEqual(['Riveteers Overlook']);
    if (seat === 'player') expect(requests).toMatchObject([{ type: 'search', cardFilter: { subtypes: ['swamp', 'mountain', 'forest'], basicOnly: true } }]);
    else expect(own(state, seat, 'Battlefield').map(c => [c.name, c.tapped])).toEqual([['Mountain', true]]);
  });
});

it("Idyllic Grange's counter goes on the creature its controller chose", () => {
  const bears = creature();
  const grange = CYCLE[4][2]();
  const { state } = resolved(played(table('ai', { field: [...three('Plains'), bears] }), 'ai', grange));
  expect(state.aiBattlefield.find(c => c.instanceId === bears.instanceId).counters['+1/+1']).toBe(1);
  const mine = played(table('player', { field: [...three('Plains'), bears] }), 'player', CYCLE[4][2]());
  const aimed = resolveScriptedItem(mine, { ...mine.stack[0], targetCardId: bears.instanceId }, { tokensData: { availableTokens: [] } });
  expect(aimed.state.playerBattlefield.find(c => c.instanceId === bears.instanceId).counters['+1/+1']).toBe(1);
});
