// What stands behind the recipient of counters or of damage in one sentence:
// a second recipient with its own number, a further instruction, an "if". It
// used to be swallowed with the name of the recipient and never happened.
// CR 608.2c — a spell or ability does everything it says, in the order written.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, act, play, settle, named, names, size, has, human } from './play-table.fixture';
import { compileAbilities, parseEffectAtoms } from '../abilities';
import { matchEffect } from '../effects';
import { runStateBasedActions } from '../sba';

const counters = (s, seat, name) => named(s, seat, name)[0]?.counters;
const lifes = s => [s.aiLife, s.playerLife, s.ai2Life, s.ai3Life];
const landPlayed = s => settle(act(s, { type: 'PLAY_LAND', cardId: s.aiHand[0].instanceId }));

describe('two recipients in one sentence', () => {
  it('Neonate\'s Rush: the creature, its controller and the card', () => {
    const s = cast(table({ ai: { hand: ['Neonate\'s Rush'], lib: ['Forest'] }, ai2: { bf: ['Craw Wurm'] } }), 'Neonate\'s Rush', { targets: ['Craw Wurm'] });
    expect([named(s, 'ai2', 'Craw Wurm')[0].damageMarked, lifes(s), names(s, 'ai', 'Hand')]).toEqual([1, [40, 40, 39, 40], ['Forest']]);
  });
  // The "instead" of threshold (CR 614.15): with six cards the player is spared.
  it('Kamahl\'s Sledge hits the controller too with seven cards in the graveyard, not with six', () => {
    const at = n => cast(table({ ai: { hand: ['Kamahl\'s Sledge'], gy: Array(n).fill('Forest') }, ai2: { bf: [card('Craw Wurm', 'ai2', { toughness: 12 })] } }), 'Kamahl\'s Sledge', { targets: ['Craw Wurm'] });
    expect([at(7), at(6)].map(s => [named(s, 'ai2', 'Craw Wurm')[0].damageMarked, s.ai2Life])).toEqual([[4, 36], [4, 40]]);
  });
  it('Juniper Order Ranger: one counter on the creature that entered and one on the Ranger', () => {
    const s = cast(table({ ai: { bf: ['Juniper Order Ranger'], hand: ['Grizzly Bears'] } }), 'Grizzly Bears');
    expect([counters(s, 'ai', 'Grizzly Bears'), counters(s, 'ai', 'Juniper Order Ranger')]).toEqual([{ '+1/+1': 1 }, { '+1/+1': 1 }]);
  });
  it('Serrated Biskelion: one on itself and one on its target', () => {
    const s = activate(table({ ai: { bf: ['Serrated Biskelion'] }, ai2: { bf: ['Craw Wurm'] } }), 'Serrated Biskelion', /-1\/-1 counter/, { targets: ['Craw Wurm'] });
    expect([size(s, 'Serrated Biskelion'), size(s, 'Craw Wurm')]).toEqual(['1/1', '5/3']);
  });
  it('Claim the Kingdom aims at the creature and keeps count on itself', () => {
    const s = landPlayed(table({ ai: { bf: ['Claim the Kingdom', 'Grizzly Bears'], hand: ['Forest'] } }));
    expect([counters(s, 'ai', 'Grizzly Bears'), counters(s, 'ai', 'Claim the Kingdom')]).toEqual([{ '+1/+1': 1 }, { plan: 1 }]);
  });
  it('Electric Eel\'s pump comes with its damage', () => {
    const s = activate(table({ ai: { bf: ['Electric Eel'] } }), 'Electric Eel', /gets \+2\/\+0/);
    expect([size(s, 'Electric Eel'), s.aiLife]).toEqual(['3/1', 39]);
  });
  // Three targets, each with its own number: not read, so not half done.
  it('Incremental Growth is left to the table', () => {
    expect(parseEffectAtoms(card('Incremental Growth').rulesText).every(a => a.kind === 'unparsed')).toBe(true);
  });
  it('a counter in the description of a target is no second counter', () => {
    expect(parseEffectAtoms('Put a +1/+1 counter on target creature you control that doesn\'t have a +1/+1 counter on it.')).toEqual([
      expect.objectContaining({ kind: 'counter', amount: 1, target: expect.stringMatching(/^target creature you control/) })]);
  });
});

describe('an "if" behind the damage', () => {
  it('Tomb of Urami hurts only a player without an Ogre', () => {
    const tap = more => { const s = table({ ai: { bf: ['Tomb of Urami', ...more] } });
      return play(s, { type: 'TAP_CARD', cardId: s.aiBattlefield[0].instanceId, addMana: 'B' }).aiLife; };
    expect([tap([]), tap([card('Hill Giant', 'ai', { typeLine: 'Creature — Ogre' })])]).toEqual([39, 40]);
  });
});

describe('"It" behind a counter on the permanent itself', () => {
  it('Syndicate Trafficker gains indestructible, and only until end of turn', () => {
    const s = activate(table({ ai: { bf: ['Syndicate Trafficker', 'Sol Ring', 'Grizzly Bears'] } }), 'Syndicate Trafficker', /indestructible/);
    expect([size(s, 'Syndicate Trafficker'), has(s, 'Syndicate Trafficker', 'indestructible'), has(s, 'Grizzly Bears', 'indestructible')]).toEqual(['4/2', true, false]);
    expect(has(cast(table({ ai: { bf: ['Syndicate Trafficker'], hand: ['Grizzly Bears'] } }), 'Grizzly Bears'), 'Syndicate Trafficker', 'indestructible')).toBe(false);
  });
});

describe('damage to each creature of a kind', () => {
  const dead = s => runStateBasedActions(s);
  it('Scorch the Fields reaches the Humans of every seat and nobody else', () => {
    const s = dead(cast(table({ ai: { hand: ['Scorch the Fields'], bf: [card('Grizzly Bears', 'ai', { name: 'Mine', typeLine: 'Creature — Human', toughness: 1 })] },
      ai2: { bf: ['Forest', card('Grizzly Bears', 'ai2', { name: 'Theirs', typeLine: 'Creature — Human', toughness: 1 }), card('Grizzly Bears', 'ai2', { name: 'Bear', toughness: 1 })] } }), 'Scorch the Fields', { targets: ['Forest'] }));
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield')]).toEqual([[], ['Bear']]);
  });
  it('Sagittars\' Volley: with flying, and of the opponents only', () => {
    const s = cast(table({ ai: { hand: ['Sagittars\' Volley'], bf: ['Wind Drake'] }, ai2: { bf: [card('Wind Drake', 'ai2', { name: 'First' })] }, ai3: { bf: ['Craw Wurm', card('Wind Drake', 'ai3', { name: 'Second', toughness: 3 })] } }), 'Sagittars\' Volley', { targets: ['First'] });
    expect([named(s, 'ai', 'Wind Drake')[0].damageMarked || 0, named(s, 'ai3', 'Craw Wurm')[0].damageMarked || 0, named(s, 'ai3', 'Second')[0].damageMarked]).toEqual([0, 0, 1]);
  });
  // CR 700.12 — an outlaw is an Assassin, Mercenary, Pirate, Rogue or Warlock.
  it('Caught in the Crossfire tells the outlaws from the others', () => {
    const hit = mode => { const s = cast(table({ ai: { hand: ['Caught in the Crossfire'] }, ai2: { bf: [card('Craw Wurm', 'ai2', { name: 'Pirate', typeLine: 'Creature — Orc Pirate' }), 'Craw Wurm'] } }), 'Caught in the Crossfire', { chosenModes: [mode] });
      return ['Pirate', 'Craw Wurm'].map(n => named(s, 'ai2', n)[0].damageMarked || 0); };
    expect([hit(0), hit(1)]).toEqual([[2, 0], [0, 2]]);
  });
  it('"each nonwhite creature" (Oros, the Avenger\'s sentence) leaves the white ones alone', () => {
    const s = cast(table({ ai: { hand: [card('Opt', 'ai', { rulesText: 'Oros deals 3 damage to each nonwhite creature.' })] }, ai2: { bf: ['Craw Wurm', 'Serra Angel'] } }), 'Opt');
    expect(['Craw Wurm', 'Serra Angel'].map(n => named(s, 'ai2', n)[0].damageMarked || 0)).toEqual([3, 0]);
  });
  it('Themberchaud spares itself and the creatures with flying', () => {
    const s = cast(table({ ai: { hand: ['Themberchaud'], bf: ['Mountain', 'Mountain', 'Wind Drake'] }, ai2: { bf: ['Craw Wurm'] } }), 'Themberchaud');
    expect([lifes(s), ...[['ai', 'Themberchaud'], ['ai', 'Wind Drake'], ['ai2', 'Craw Wurm']].map(([seat, n]) => named(s, seat, n)[0].damageMarked || 0)]).toEqual([[38, 38, 38, 38], 0, 0, 2]);
  });
});

describe('a cost in front of the damage', () => {
  // CR 602.1a — what stands before the colon is the cost. The line used to be
  // read as damage alone, counted as playable and never offered.
  it('Stormbind\'s random discard is not read, and the ability says so', () => {
    const [ability] = compileAbilities(card('Stormbind'));
    expect([ability?.confidence === 'parsed' && ability.kind === 'activated' && ability.costs.every(c => c.kind !== 'unparsed'), parseEffectAtoms(card('Stormbind').rulesText)[0].kind]).toEqual([false, 'unparsed']);
  });
});

// CR 107.3 — the X of an ability is the X its cost was paid with.
it.each([['Sands of Delirium', 2], ['Whetwheel', 1], ['Whetwheel', 0]])('%s mills the X paid for it: %i', (name, xValue) => {
  const s = activate(table({ ai: { bf: [name] }, ai2: { lib: ['Forest', 'Forest', 'Forest'] } }), name, /mills X/, { targets: ['ai2'], xValue });
  expect(names(s, 'ai2', 'Graveyard')).toHaveLength(xValue);
});

describe('what follows the first instruction', () => {
  // CR 608.2c — in the order written, one after another.
  it('Recover and Resourceful Return draw their card, the second one with an artifact only', () => {
    const cast1 = (name, bf = []) => { const s = cast(table({ ai: { hand: [name], bf, gy: ['Hill Giant'], lib: ['Forest', 'Forest'] } }), name); return names(s, 'ai', 'Hand').sort(); };
    expect([cast1('Recover'), cast1('Resourceful Return', ['Sol Ring']), cast1('Resourceful Return')]).toEqual([['Forest', 'Hill Giant'], ['Forest', 'Hill Giant'], ['Hill Giant']]);
  });
  it('Shattered Crypt takes no life for cards it does not return', () => {
    const crypt = table({ ai: { hand: ['Shattered Crypt'], gy: ['Hill Giant'] } }), s = cast(crypt, 'Shattered Crypt', { xValue: 1, targetCardIds: [crypt.aiGraveyard[0].instanceId] });
    expect([s.aiLife, names(s, 'ai', 'Hand')]).toEqual([39, ['Hill Giant']]);
  });
  it('a counter on the card by its own name goes there, not on the target (She-Hulk)', () => {
    const s = activate(table({ ai: { bf: ['She-Hulk, Jade Defender'] }, ai2: { bf: ['Sol Ring'] } }), 'She-Hulk, Jade Defender', /Destroy up to one/, { targets: ['Sol Ring'] });
    expect([names(s, 'ai2', 'Graveyard'), size(s, 'She-Hulk, Jade Defender')]).toEqual([['Sol Ring'], '5/5']);
  });
  it('a person who picks the card draws after the pick', () => {
    const s = human(table({ player: { hand: ['Recover'], gy: ['Hill Giant', 'Craw Wurm'], lib: ['Forest'] } }), 'player'), spell = card('Recover', 'player');
    const asked = matchEffect(spell).resolve({ state: s, item: { card: spell, controller: 'player', instanceId: 'recover' }, controller: 'player' });
    expect(asked.requests[0]).toMatchObject({ type: 'graveyardPick', destination: 'hand', afterMutations: [{ type: 'DRAW_CARDS', controller: 'player', amount: 1 }] });
  });
  it('Unlicensed Disintegration asks for the artifact once the creature is gone', () => {
    const lost = (bf, target) => { const s = cast(table({ ai: { hand: ['Unlicensed Disintegration'], bf }, ai2: { bf: ['Craw Wurm'] } }), 'Unlicensed Disintegration', { targets: [target] }); return [s.aiLife, s.ai2Life]; };
    expect([lost([], 'Craw Wurm'), lost(['Sol Ring'], 'Craw Wurm'), lost(['Memnite'], 'Memnite'), lost(['Memnite', 'Sol Ring'], 'Memnite')]).toEqual([[40, 40], [40, 37], [40, 40], [37, 40]]);
  });
  it('one X for damage and life is one number, or the line is not read', () => {
    expect(parseEffectAtoms('This spell deals X damage to target creature and you gain X life, where X is the number of Swamps you control.').map(a => [a.kind, !!a.xFrom])).toEqual([['damage', true], ['life', true]]);
    expect(parseEffectAtoms('Zenith Flare deals X damage to any target and you gain X life, where X is the number of cards with a cycling ability in your graveyard.').map(a => a.kind)).toEqual(['unparsed']);
  });
});
