// "When …, if …" is asked as the event happens and again as the ability
// resolves (CR 603.4); a condition inside the effect only as it resolves.
import { describe, it, expect } from 'vitest';
import { triggerEventsOf } from '../abilityTriggers';
import { card, table, fire, resolveTop, settle, human, names, find } from './trigger-effects.fixture';

const enters = (permanent, zones = {}, prepare = s => s) => fire(prepare(table({ ...zones, playerBattlefield: [permanent, ...(zones.playerBattlefield || [])] })),
  { type: 'etb', controller: 'player', subject: permanent, payload: {} });
const pile = n => Array.from({ length: n }, (_, i) => card('Shock', 'player', { n: i }));

describe('"if you cast it"', () => {
  for (const name of ['Tiamat', 'Anti-Venom, Horrifying Healer', 'Wedding Ring', 'Geological Appraiser']) {
    it(`${name}: put onto the battlefield it does nothing`, () => {
      expect(enters(card(name, 'player', { wasCast: false }), { playerGraveyard: [card('Grizzly Bears')] }).stack).toHaveLength(0);
    });
    it(`${name}: cast, it triggers`, () => {
      expect(enters(card(name, 'player', { wasCast: true }), { playerGraveyard: [card('Grizzly Bears')] }).stack).toHaveLength(1);
    });
  }
  it('Wedding Ring: one opponent gets the copy, and a person names who (CR 603.3d)', () => {
    const s = settle(enters(card('Wedding Ring', 'player', { wasCast: true })));
    expect(['ai', 'ai2', 'ai3'].flatMap(seat => names(s[`${seat}Battlefield`]))).toEqual(['Wedding Ring']);
    expect(enters(card('Wedding Ring', 'player', { wasCast: true }), {}, x => human(x, 'player')).pendingZoneTarget?.controller).toBe('player');
  });
});

describe('X of the spell in the search of what it became (CR 107.3m)', () => {
  const library = () => [card('Memnite'), card('Grizzly Bears'), card('Siege Mastodon'), card('Forest')];
  const rocco = x => names(settle(enters(card('Rocco, Cabaretti Caterer', 'player', { wasCast: true, xValue: x, entersWithX: x }), { playerLibrary: library() })).playerBattlefield)[1];
  it('X 0 finds a creature card with mana value 0', () => { expect(rocco(0)).toBe('Memnite'); });
  it('X 3 finds nothing above it', () => { expect(rocco(3)).toBe('Grizzly Bears'); });
});

describe('a condition on the board', () => {
  it('Tidecaller Mentor needs seven cards in the graveyard', () => {
    const bears = () => ({ aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(enters(card('Tidecaller Mentor'), { ...bears(), playerGraveyard: pile(6) }).stack).toHaveLength(0);
    expect(names(settle(enters(card('Tidecaller Mentor'), { ...bears(), playerGraveyard: pile(7) })).aiHand)).toEqual(['Grizzly Bears']);
  });
  it('Garruk\'s Uprising needs a creature with power 4 or greater', () => {
    const drawn = creature => settle(enters(card("Garruk's Uprising"), { playerBattlefield: [card(creature)], playerLibrary: [card('Forest')] })).playerHand.length;
    expect([drawn('Elvish Warrior'), drawn('Stone Golem')]).toEqual([0, 1]);
  });
  it('Mana Vault hurts only while it is tapped', () => {
    const type = [triggerEventsOf('At the beginning of your draw step', card('Mana Vault'))].flat()[0];
    const life = tapped => settle(fire(table({ playerBattlefield: [card('Mana Vault', 'player', { tapped })] }), { type, controller: 'player', payload: {} })).playerLife;
    const start = table().playerLife;
    expect([life(true), life(false)]).toEqual([start - 1, start]);
  });
});

describe('"put a +1/+1 counter on equipped creature if it\'s red" (Ring of Valkas)', () => {
  const upkeep = creature => { const ring = card('Ring of Valkas'), host = card(creature); ring.attachedTo = host.instanceId;
    return find(settle(fire(table({ playerBattlefield: [ring, host] }), { type: 'upkeep', controller: 'player' })), host.instanceId).counters; };
  it('a red one grows', () => { expect(upkeep('Goblin Piker')['+1/+1']).toBe(1); });
  it('a green one does not', () => { expect(upkeep('Grizzly Bears')['+1/+1']).toBeUndefined(); });
});

describe('"When you cast this spell, if it was kicked" (Sowing Mycospawn)', () => {
  const cast = isKicked => { const spell = card('Sowing Mycospawn', 'player', { isKicked, kicked: isKicked });
    return fire(table({ stack: [{ instanceId: 'cast', card: spell, controller: 'player' }], aiBattlefield: [card('Forest', 'ai')] }), { type: 'cast', controller: 'player', subject: spell, payload: {} }).stack.length - 1; };
  it('the second ability triggers for a kicked spell only', () => { expect([cast(true), cast(false)]).toEqual([2, 1]); });
});

describe('what enters with toughness 0 is gone before its trigger resolves (CR 704.3)', () => {
  const lumra = lands => settle(enters(card('Lumra, Bellow of the Woods'), { playerBattlefield: Array.from({ length: lands }, (_, n) => card('Forest', 'player', { n })),
    playerLibrary: ['Shock', 'Forest', 'Swamp', 'Divination'].map(n => card(n, 'player', { n: 'l' })) }));
  it('Lumra with three lands stays and returns the milled ones', () => {
    expect(names(lumra(3).playerBattlefield).filter(n => /Lumra|Swamp/.test(n)).sort()).toEqual(['Lumra, Bellow of the Woods', 'Swamp']);
  });
});

describe('an offer to deal damage', () => {
  const upkeep = person => fire((person ? s => human(s, 'player') : s => s)(table({ playerBattlefield: [card('Kyren Sniper')] })), { type: 'upkeep', controller: 'player' });
  it('Kyren Sniper: a person may decline', () => {
    expect(resolveTop(upkeep(true)).requests?.length).toBe(1);
  });
  it('a computer seat hits one opponent', () => {
    const s = settle(upkeep(false)), start = table().aiLife;
    expect(['ai', 'ai2', 'ai3'].reduce((n, seat) => n + start - s[`${seat}Life`], 0)).toBe(1);
  });
  it('Mirror Mockery: the copy is offered, not made unasked', () => {
    const aura = card('Mirror Mockery'), host = card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'player' }); aura.attachedTo = host.instanceId;
    const s = fire(human(table({ playerBattlefield: [aura], aiBattlefield: [host] }), 'player'), { type: 'attack', controller: 'ai', subject: host, defender: 'player', payload: { defender: 'player' } });
    expect(resolveTop(s).requests?.map(q => q.type)).toEqual(['mayGate']);
  });
});
