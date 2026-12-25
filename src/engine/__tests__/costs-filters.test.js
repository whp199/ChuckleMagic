// A cost names what pays it: a colour, a number of cards, two different lands,
// the source as well. CR 118.3 - a player can't pay a cost without the
// resources to pay it fully; CR 601.2h - each part of a cost is paid.
import { describe, it, expect } from 'vitest';
import { card, table, act, activate, abilityWith, names, RICH } from './costs.fixture';
import { validateCosts, costNeeds, costPickCandidates, autoCostChoices, matchesFilter } from '../abilityCosts';
import { validateAdditionalCastPayment, additionalCastCosts, compileAbilities } from '../abilities';

const mine = (cards, over = {}) => table('ai', { aiBattlefield: cards, aiManaPool: { ...RICH }, ...over });
const can = (s, c, text, zone = 'battlefield') => validateCosts(abilityWith(c, text, zone, s), c, s, 'ai');
const picks = (s, c, text, zone = 'battlefield', index = 0, chosen = {}) => {
  const needs = costNeeds(abilityWith(c, text, zone, s), c);
  return names(costPickCandidates(s, 'ai', needs, index, chosen, c)).sort();
};

describe('a colour in a cost', () => {
  it('Ayara gives up another black creature, not a green one and not herself', () => {
    const ayara = card('Ayara, First of Locthwain'), elf = card('Llanowar Elves'), rat = card('Typhoid Rats');
    expect(can(mine([ayara, elf]), ayara, 'Sacrifice another black creature').ok).toBe(false);
    const s = mine([ayara, elf, rat], { aiLibrary: [card('Forest')] });
    expect(picks(s, ayara, 'Sacrifice another black creature')).toEqual(['Typhoid Rats']);
    const n = activate(s, 'ai', ayara, 'Sacrifice another black creature');
    expect(names(n.aiGraveyard)).toEqual(['Typhoid Rats']);
    expect(n.stack).toHaveLength(1);
  });

  it('Teysa needs three white creatures', () => {
    const teysa = card('Teysa, Orzhov Scion'), white = () => card('Savannah Lions'), victim = card('Llanowar Elves', 'player');
    const two = mine([teysa, white(), card('Llanowar Elves')], { playerBattlefield: [victim] });
    expect(can(two, teysa, 'Sacrifice three white creatures').ok).toBe(false);
    // She is white (and black) herself.
    expect(can(mine([teysa, white(), white()]), teysa, 'Sacrifice three white creatures').ok).toBe(true);
  });

  it('a colorless creature is one without a colour, whatever it costs', () => {
    const tyrant = card('Barrage Tyrant'), golem = card('Ornithopter');
    expect(picks(mine([tyrant, golem, card('Llanowar Elves')]), tyrant, 'Sacrifice another colorless creature')).toEqual(['Ornithopter']);
  });

  it('Natural Order is cast by giving up a green creature', () => {
    const order = card('Natural Order'), s = mine([card('Typhoid Rats')], { aiHand: [order] });
    expect(additionalCastCosts(order)).toMatchObject([{ kind: 'sacrifice', filter: 'green creature' }]);
    expect(validateAdditionalCastPayment(order, s, 'ai', {}).ok).toBe(false);
    expect(act(s, 'ai', { type: 'CAST_SPELL', cardId: order.instanceId }).stack).toHaveLength(0);
    const green = { ...s, aiBattlefield: [...s.aiBattlefield, card('Llanowar Elves')] };
    const n = act(green, 'ai', { type: 'CAST_SPELL', cardId: order.instanceId });
    expect(n.stack).toHaveLength(1);
    expect(names(n.aiGraveyard)).toEqual(['Llanowar Elves']);
  });
});

describe('what else a cost says about the permanent', () => {
  it('Savage Order: power 4 or greater, counters included', () => {
    const order = card('Savage Order'), elf = card('Llanowar Elves'), s = mine([elf], { aiHand: [order] });
    expect(validateAdditionalCastPayment(order, s, 'ai', {}).ok).toBe(false);
    expect(validateAdditionalCastPayment(order, { ...s, aiBattlefield: [{ ...elf, counters: { '+1/+1': 3 } }] }, 'ai', {}).ok).toBe(true);
  });

  it('Thopter Foundry takes no token; Etchings of the Chosen the chosen type; Bubbling Cauldron the named card', () => {
    const foundry = card('Thopter Foundry'), clue = card('Ornithopter', 'ai', { isToken: true, name: 'Clue' });
    expect(picks(mine([foundry, clue]), foundry, 'Sacrifice a nontoken artifact')).toEqual(['Thopter Foundry']);
    const etchings = card('Etchings of the Chosen', 'ai', { chosenType: 'Rat' });
    expect(picks(mine([etchings, card('Typhoid Rats'), card('Llanowar Elves')]), etchings, 'of the chosen type')).toEqual(['Typhoid Rats']);
    const cauldron = card('Bubbling Cauldron');
    expect(picks(mine([cauldron, card('Festering Newt'), card('Llanowar Elves')]), cauldron, 'named Festering Newt')).toEqual(['Festering Newt']);
  });

  it('Betrothed of Fire: an untapped creature for one ability, its own host for the other', () => {
    const host = card('Llanowar Elves', 'ai', { tapped: true }), aura = card('Betrothed of Fire', 'ai', { attachedTo: host.instanceId }), rat = card('Typhoid Rats');
    const s = mine([host, aura, rat]);
    expect(picks(s, aura, 'Sacrifice an untapped creature')).toEqual(['Typhoid Rats']);
    expect(picks(s, aura, 'Sacrifice enchanted creature')).toEqual(['Llanowar Elves']);
  });

  it('Transmutation Font takes three artifact tokens, one of a name', () => {
    const token = name => card('Ornithopter', 'ai', { isToken: true, name, typeLine: 'Token Artifact' });
    const font = card('Transmutation Font');
    expect(can(mine([font, token('Clue'), token('Clue'), token('Food')]), font, 'with different names').ok).toBe(false);
    const s = mine([font, token('Clue'), token('Clue'), token('Food'), token('Blood')]);
    expect(can(s, font, 'with different names').ok).toBe(true);
    const chosen = autoCostChoices(s, abilityWith(font, 'with different names', 'battlefield', s), font, 'ai')[0];
    expect(s.aiBattlefield.filter(c => chosen.includes(c.instanceId)).map(c => c.name).sort()).toEqual(['Blood', 'Clue', 'Food']);
  });
});

describe('a number in a cost', () => {
  it('Mondrak: two other artifacts and/or creatures', () => {
    const mondrak = card('Mondrak, Glory Dominus'), a = card('Sol Ring'), b = card('Llanowar Elves');
    expect(can(mine([mondrak, a]), mondrak, 'Sacrifice two other').ok).toBe(false);
    const n = activate(mine([mondrak, a, b, card('Forest')]), 'ai', mondrak, 'Sacrifice two other');
    expect(names(n.aiGraveyard).sort()).toEqual(['Llanowar Elves', 'Sol Ring']);
    expect(names(n.aiBattlefield).sort()).toEqual(['Forest', 'Mondrak, Glory Dominus']);
  });

  it('Drivnod exiles three creature cards', () => {
    const drivnod = card('Drivnod, Carnage Dominus'), dead = ['Llanowar Elves', 'Typhoid Rats', 'Forest'].map(x => card(x));
    expect(can(mine([drivnod], { aiGraveyard: dead }), drivnod, 'Exile three creature cards').ok).toBe(false);
    const n = activate(mine([drivnod], { aiGraveyard: [...dead, card('Savannah Lions')] }), 'ai', drivnod, 'Exile three creature cards');
    expect(names(n.aiGraveyard)).toEqual(['Forest']);
    expect(n.aiExile).toHaveLength(3);
  });

  it('Multani returns two lands to hand to come back', () => {
    const multani = card("Multani, Yavimaya's Avatar"), lands = [card('Forest'), card('Swamp')];
    expect(can(mine(lands.slice(0, 1), { aiGraveyard: [multani] }), multani, 'Return two lands', 'graveyard').ok).toBe(false);
    const n = activate(mine([...lands, card('Sol Ring')], { aiGraveyard: [multani] }), 'ai', multani, 'Return two lands');
    expect(names(n.aiHand).sort()).toEqual(['Forest', 'Swamp']);
    expect(names(n.aiBattlefield)).toEqual(['Sol Ring']);
  });
});

describe('two things in one cost', () => {
  const back = 'Sacrifice a Swamp and a Forest';
  it('Jarad takes a Swamp and a Forest, two lands', () => {
    const jarad = card('Jarad, Golgari Lich Lord'), tomb = card('Overgrown Tomb'), swamp = card('Swamp');
    const dead = { aiGraveyard: [jarad] };
    expect(can(mine([tomb], dead), jarad, back, 'graveyard').ok).toBe(false);
    expect(can(mine([swamp, card('Swamp')], dead), jarad, back, 'graveyard').ok).toBe(false);
    const s = mine([tomb, swamp], dead);
    expect(can(s, jarad, back, 'graveyard').ok).toBe(true);
    // The dual must be kept for the Forest: a person is not offered it as the Swamp.
    expect(picks(s, jarad, back, 'graveyard')).toEqual(['Swamp']);
    const n = activate(s, 'ai', jarad, back);
    expect(names(n.aiGraveyard).sort()).toEqual(['Jarad, Golgari Lich Lord', 'Overgrown Tomb', 'Swamp']);
  });

  it('one land named for both parts pays nothing', () => {
    const jarad = card('Jarad, Golgari Lich Lord'), tomb = card('Overgrown Tomb'), swamp = card('Swamp');
    const s = mine([tomb, swamp], { aiGraveyard: [jarad] });
    const chosen = autoCostChoices(s, abilityWith(jarad, back, 'graveyard', s), jarad, 'ai', { 0: [tomb.instanceId], 1: [tomb.instanceId] });
    expect(new Set([...chosen[0], ...chosen[1]]).size).toBe(2);
  });

  it('Magus of the Order goes with another green creature', () => {
    const magus = card('Magus of the Order'), text = 'another green creature';
    expect(can(mine([magus, card('Typhoid Rats')]), magus, text).ok).toBe(false);
    const n = activate(mine([magus, card('Llanowar Elves')]), 'ai', magus, text);
    expect(names(n.aiGraveyard).sort()).toEqual(['Llanowar Elves', 'Magus of the Order']);
  });

  it('Khalni Heart Expedition is sacrificed with its counters', () => {
    const quest = card('Khalni Heart Expedition', 'ai', { counters: { quest: 3 } });
    expect(can(mine([{ ...quest, counters: { quest: 2 } }]), { ...quest, counters: { quest: 2 } }, 'Remove three quest counters').ok).toBe(false);
    const n = activate(mine([quest]), 'ai', quest, 'Remove three quest counters');
    expect(names(n.aiGraveyard)).toEqual(['Khalni Heart Expedition']);
    expect(n.stack).toHaveLength(1);
  });
});

describe('a cost the game cannot judge', () => {
  // "that dealt damage this turn", "with mana value X", "all permanents you
  // control and discard your hand": left unread, so the card is not called playable.
  it.each(['Treacherous Greed', "Nahiri's Sacrifice", "Kaervek's Spite"])('%s keeps its cost unread', name => {
    expect(additionalCastCosts(card(name))).toEqual([]);
    expect(compileAbilities(card(name))[0].effects).toMatchObject([{ kind: 'unparsed' }]);
  });
});

describe('a creature type in a cost', () => {
  it('Nemata may give up a changeling, which is a Saproling too (CR 702.73a), but no other creature', () => {
    const nemata = card('Nemata, Primeval Warden'), changeling = card('Mothdust Changeling');
    expect(picks(mine([nemata, changeling, card('Craw Wurm')]), nemata, '{G}, Sacrifice a Saproling')).toEqual(['Mothdust Changeling']);
    // It is a creature of every type, and still no artifact or land.
    for (const [filter, holds] of [['Goblins', true], ['non-Human creature', false], ['artifact', false], ['Clue', false]]) expect(matchesFilter(changeling, filter, null), filter).toBe(holds);
  });
  it('reads whole words: a Pirate is no Rat', () => {
    expect(matchesFilter(card('Captain Lannery Storm'), 'Rat', null)).toBe(false);
    expect(matchesFilter(card('Typhoid Rats'), 'Rat', null)).toBe(true);
    expect(matchesFilter(card('Llanowar Elves'), 'Elves', null)).toBe(true);
  });
});

describe('a counter of a kind, from whichever permanent has one', () => {
  const plus = n => ({ counters: { '+1/+1': n } });
  it('Ghave takes it from any creature of his controller, not only from himself', () => {
    const ghave = card('Ghave, Guru of Spores', 'ai', plus(1)), wurm = card('Craw Wurm', 'ai', plus(2)), bare = card('Llanowar Elves');
    const s = mine([ghave, wurm, bare], { ai2Battlefield: [card('Craw Wurm', 'ai2', plus(3))] });
    expect(picks(s, ghave, 'Remove a +1/+1 counter')).toEqual(['Craw Wurm', 'Ghave, Guru of Spores']);
    const n = activate(s, 'ai', ghave, 'Remove a +1/+1 counter');
    expect(n.stack).toHaveLength(1);
    expect(n.aiBattlefield.map(c => c.counters['+1/+1'] || 0).reduce((a, b) => a + b, 0)).toBe(2);
    expect(can(mine([ghave, bare].map(c => ({ ...c, counters: {} }))), ghave, 'Remove a +1/+1 counter').ok).toBe(false);
  });
  it('Iron Spider needs two, from one artifact or from two', () => {
    const text = 'Remove two +1/+1 counters', spider = n => card('Iron Spider, Stark Upgrade', 'ai', plus(n));
    const one = spider(1), two = spider(2), relic = card('Ornithopter', 'ai', plus(1));
    // The Wurm's counter is on no artifact.
    expect(can(mine([one, card('Craw Wurm', 'ai', plus(1))]), one, text).ok).toBe(false);
    for (const field of [[two], [one, relic]]) {
      const n = activate(mine(field), 'ai', field[0], text);
      expect(n.stack).toHaveLength(1);
      expect(n.aiBattlefield.map(c => c.counters['+1/+1'])).toEqual(field.map(() => 0));
    }
    // With the first counter named, a permanent that has no other is no longer offered.
    expect(picks(mine([one, relic]), one, text, 'battlefield', 1, { 0: [relic.instanceId] })).toEqual(['Iron Spider, Stark Upgrade']);
  });
  it('an X of counters that nothing asks for is left unread, and takes none', () => {
    const baku = card('Skullmane Baku', 'ai', { counters: { ki: 3 } });
    expect(abilityWith(baku, 'Remove X ki counters')).toBeUndefined();
    expect(compileAbilities(baku).at(-1).effects).toMatchObject([{ kind: 'unparsed' }]);
  });
});
