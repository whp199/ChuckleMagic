// "Mana of any color that a land an opponent controls could produce" and its
// family (reflectedMana.js): exactly the types those lands could make, in the
// payment solver, by hand and in an AI seat's plans.
//
// Every oracle string below is real Scryfall text.
import { describe, it, expect } from 'vitest';
import { computeStatics } from '../statics';
import { reflectedManaOf, freeManaLine, nothingReflectedReason } from '../reflectedMana';
import { compileAbilities, manaAbilityChoices, manaAbilityProduction } from '../abilities';
import { getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';
import { cardMenuModel } from '../../components/cardMenuModel';
import { withoutActivationLocks } from '../namedActivations';
import { twoSeatState, fourSeatState, eliminated, perm, basic, urborg } from './deckd.fixture';

const FOE_COLOR = '{T}: Add one mana of any color that a land an opponent controls could produce.';
const OWN_TYPE = '{T}: Add one mana of any type that a land you control could produce.';
const OWN_COLOR = '{T}: Add one mana of any color that a land you control could produce.';

const land = (owner, id, name, text, typeLine = 'Land', over = {}) => perm(owner, id, name, typeLine, { rulesText: text, ...over });
const orchard = (owner = 'player', id = 'orchard') => land(owner, id, 'Exotic Orchard', FOE_COLOR);
const pool = (owner = 'player', id = 'pool') => land(owner, id, 'Reflecting Pool', OWN_TYPE);
const stone = (owner = 'player') => perm(owner, 'stone', 'Fellwar Stone', 'Artifact', { rulesText: FOE_COLOR, manaCost: '{2}' });
const compass = (owner = 'player') => perm(owner, 'compass', 'Star Compass', 'Artifact',
  { rulesText: 'This artifact enters tapped.\n{T}: Add one mana of any color that a basic land you control could produce.', manaCost: '{2}' });
const explorer = (name, owner = 'player') => perm(owner, 'explorer', name, 'Creature — Elf Druid Scout', { rulesText: FOE_COLOR, power: '1', toughness: '1' });
const harvester = (owner = 'player') => perm(owner, 'harvester', 'Harvester Druid', 'Creature — Human Druid', { rulesText: OWN_COLOR, power: '1', toughness: '1' });
const LETTER = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
const a = (type, owner = 'ai', id = type.toLowerCase()) => basic(owner, id, type, LETTER[type]);
const wastes = (owner = 'ai') => land(owner, 'wastes', 'Wastes', '{T}: Add {C}.', 'Basic Land');
const tomb = (owner = 'ai') => land(owner, 'tomb', 'Overgrown Tomb', '({T}: Add {B} or {G}.)', 'Land — Swamp Forest');

const seatContext = (s, card) => ({ battlefield: s[`${card.owner}Battlefield`], staticsMap: computeStatics(s) });
/** The types `card` taps for, as one string in WUBRG order: '' for nothing. */
const makes = (s, card) => (getManaProduction(card, seatContext(s, card))?.options || [])
  .map(o => Object.keys(o.bundle).filter(t => o.bundle[t] > 0).join('')).join('');
const duel = (mine, theirs) => twoSeatState({ playerBattlefield: mine, aiBattlefield: theirs, activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });

describe('a land an opponent controls', () => {
  const cards = [['Exotic Orchard', orchard], ['Fellwar Stone', stone], ['Sylvok Explorer', () => explorer('Sylvok Explorer')], ['Quirion Explorer', () => explorer('Quirion Explorer')]];
  it.each(cards)('%s makes the colors those lands could make, and nothing when there are none', (_, make) => {
    const card = make();
    const forest = a('Forest', 'player');
    expect(makes(duel([card, forest], [a('Island')]), card)).toBe('U');
    expect(makes(duel([card, forest], [a('Island'), tomb()]), card)).toBe('UBG');
    expect(getManaProduction(card, seatContext(duel([card, forest], []), card))).toBeNull();
    // Colorless is a type of mana and not a color.
    expect(makes(duel([card, forest], [wastes()]), card)).toBe('');
  });

  it('reads every live opponent at a four-player table, and no one who has left', () => {
    const card = orchard();
    const s = fourSeatState({ playerBattlefield: [card], aiBattlefield: [a('Plains')], ai2Battlefield: [a('Island', 'ai2')], ai3Battlefield: [a('Swamp', 'ai3')] });
    expect(makes(s, card)).toBe('WUB');
    expect(makes(eliminated(s, 'ai2'), card)).toBe('WB');
    const theirs = orchard('ai2');
    expect(makes({ ...s, playerBattlefield: [a('Forest', 'player')], ai2Battlefield: [theirs] }, theirs)).toBe('WBG');
  });

  it('works from the boards alone for a caller with no statics map', () => {
    expect(getManaProduction(stone(), { battlefield: [], opponentBattlefields: [[a('Island')], [a('Swamp', 'ai2')]] }).options).toHaveLength(2);
    expect(getManaProduction(stone(), { battlefield: [], opponentBattlefield: [a('Island')] }).options).toHaveLength(1);
    expect(getManaProduction(stone())).toBeNull();
  });
});

describe('a land you control', () => {
  it('Star Compass reads basic lands only', () => {
    const card = compass();
    expect(makes(duel([card, a('Forest', 'player'), tomb('player'), wastes('player')], [a('Island')]), card)).toBe('G');
    expect(makes(duel([card, tomb('player')], []), card)).toBe('');
  });
  it('Harvester Druid makes colors, Reflecting Pool also colorless', () => {
    const mine = [a('Forest', 'player'), wastes('player')];
    const druid = harvester(), mirror = pool();
    expect(makes(duel([druid, ...mine], [a('Island')]), druid)).toBe('G');
    expect(makes(duel([mirror, ...mine], [a('Island')]), mirror)).toBe('GC');
  });
  it('Gond Gate reads Gates only', () => {
    const gate = land('player', 'gond', 'Gond Gate', 'Gates you control enter untapped.\n{T}: Add {C}.\n{T}: Add one mana of any color that a Gate you control could produce.', 'Land — Gate');
    const guild = land('player', 'guild', 'Simic Guildgate', 'This land enters tapped.\n{T}: Add {G} or {U}.', 'Land — Gate');
    expect(makes(duel([gate, a('Mountain', 'player')], []), gate)).toBe('C');
    expect(makes(duel([gate, guild, a('Mountain', 'player')], []), gate)).toBe('CUG');
  });
});

describe('what a land could produce', () => {
  const facing = (...lands) => { const card = orchard(); return makes(duel([card], lands), card); };

  it('costs, restrictions, tapping and spending limits do not matter', () => {
    expect(facing(land('ai', 'confluence', 'Mana Confluence', '{T}, Pay 1 life: Add one mana of any color.'))).toBe('WUBRG');
    expect(facing(land('ai', 'basin', 'Cascade Bluffs', '{T}: Add {C}.\n{U/R}, {T}: Add {U}{U}, {U}{R}, or {R}{R}.'))).toBe('UR');
    expect(facing(land('ai', 'verge', 'Blazemire Verge', '{T}: Add {B}.\n{T}: Add {R}. Activate only if you control a Swamp or a Mountain.'))).toBe('BR');
    expect(facing(land('ai', 'spire', 'Spire of Industry', '{T}: Add {C}.\n{T}, Pay 1 life: Add one mana of any color. Activate only if you control an artifact.'))).toBe('WUBRG');
    expect(facing(land('ai', 'heath', 'Dreadship Reef', '{T}: Add {C}.\n{1}, {T}: Put a storage counter on this land.\n{1}, Remove X storage counters from this land: Add X mana in any combination of {U} and/or {B}.'))).toBe('UB');
    expect(facing(land('ai', 'vault', 'Bottomless Vault', '{T}, Remove any number of storage counters from this land: Add {B} for each storage counter removed this way.'))).toBe('B');
    expect(facing({ ...a('Plains'), tapped: true })).toBe('W');
  });

  it('an ability that would add nothing now makes no color', () => {
    const cradle = land('ai', 'cradle', "Gaea's Cradle", '{T}: Add {G} for each creature you control.', 'Legendary Land');
    expect(facing(cradle)).toBe('');
    expect(facing(cradle, perm('ai', 'elf', 'Llanowar Elves', 'Creature — Elf Druid', { power: '1', toughness: '1' }))).toBe('G');
  });

  it('types and abilities given or taken by another card count', () => {
    const moon = perm('ai', 'moon', 'Blood Moon', 'Enchantment', { rulesText: 'Nonbasic lands are Mountains.' });
    const lantern = perm('ai', 'lantern', 'Chromatic Lantern', 'Artifact', { rulesText: 'Lands you control have "{T}: Add one mana of any color."\n{T}: Add one mana of any color.' });
    expect(facing(tomb(), moon)).toBe('R');
    const rock = stone();
    expect(makes(duel([rock], [a('Island'), urborg('ai')]), rock)).toBe('UB');
    expect(facing(wastes(), lantern)).toBe('WUBRG');
    // Blood Moon takes the Orchard's own ability away as well.
    const card = orchard();
    expect(makes(duel([card, { ...moon, instanceId: 'player_moon', owner: 'player' }], [a('Island')]), card)).toBe('R');
  });

  it("another card's extra mana is not the land's, and a phased-out land is not there", () => {
    const growth = perm('ai', 'growth', 'Wild Growth', 'Enchantment — Aura', { rulesText: 'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.', attachedTo: 'ai_island' });
    expect(facing(a('Island'), growth)).toBe('U');
    expect(facing({ ...a('Swamp'), phasedOut: true }, a('Island'))).toBe('U');
  });

  it("reads an opponent's Command Tower with that opponent's commander", () => {
    const tower = land('ai', 'tower', 'Command Tower', "{T}: Add one mana of any color in your commander's color identity.");
    const command = (...colorIdentity) => ({ commander: { instanceId: 'c', name: 'C', colorIdentity }, inZone: true, tax: 0 });
    const card = orchard();
    const s = { ...duel([card], [tower]), playerCommandZone: command('G'), aiCommandZone: command('U', 'R') };
    expect(makes(s, card)).toBe('UR');
    expect(makes({ ...s, aiCommandZone: command() }, card)).toBe('');
  });
});

describe('lands that read each other', () => {
  it('make nothing alone, and share what one real land feeds them', () => {
    const mine = orchard(), theirs = orchard('ai');
    expect([makes(duel([mine], [theirs]), mine), makes(duel([mine], [theirs]), theirs)]).toEqual(['', '']);
    // The Forest feeds their Orchard, which feeds mine.
    const fed = duel([mine, a('Forest', 'player')], [theirs, pool('ai')]);
    expect([makes(fed, mine), makes(fed, theirs), makes(fed, fed.aiBattlefield[1])]).toEqual(['G', 'G', 'G']);
  });
  it('settle round a four-player table, whoever asks', () => {
    const s = fourSeatState({ playerBattlefield: [orchard()], aiBattlefield: [orchard('ai'), pool('ai')], ai2Battlefield: [orchard('ai2')], ai3Battlefield: [a('Swamp', 'ai3')] });
    for (const seat of ['player', 'ai', 'ai2']) expect(makes(s, s[`${seat}Battlefield`][0]), seat).toBe('B');
    const dry = { ...s, ai3Battlefield: [] };
    for (const seat of ['player', 'ai', 'ai2']) expect(makes(dry, dry[`${seat}Battlefield`][0]), seat).toBe('');
  });
});

describe('paying and tapping', () => {
  const pays = (s, seat, cost) => solveManaPayment(parseManaCost(cost), { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, s[`${seat}Battlefield`], 0,
    { battlefield: s[`${seat}Battlefield`], staticsMap: computeStatics(s) }).ok;

  it('a payment takes the colors in play and no other', () => {
    for (const [seat, foe] of [['player', 'ai'], ['ai', 'player']]) {
      const s = twoSeatState({ [`${seat}Battlefield`]: [stone(seat), orchard(seat)], [`${foe}Battlefield`]: [a('Island', foe)] });
      expect([pays(s, seat, '{U}{U}'), pays(s, seat, '{1}{U}'), pays(s, seat, '{R}'), pays(s, seat, '{1}{R}')]).toEqual([true, true, false, false]);
      const bare = { ...s, [`${foe}Battlefield`]: [] };
      expect([pays(bare, seat, '{U}'), pays(bare, seat, '{1}')]).toEqual([false, false]);
    }
  });

  it('mana already floating stays, whatever happens to the land it copied', () => {
    const pool = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 };
    const tapped = { ...orchard(), tapped: true, floatingFrom: pool };
    const paid = (theirs, cost) => solveManaPayment(parseManaCost(cost), pool, [tapped], 0, { battlefield: [tapped], staticsMap: computeStatics(duel([tapped], theirs)) }).ok;
    expect(['{U}', '{1}', '{R}', '{1}{U}'].map(cost => paid([], cost))).toEqual([true, true, false, false]);
    expect(['{U}', '{1}', '{R}'].map(cost => paid([a('Mountain')], cost))).toEqual([true, true, false]);
    // Both lands there: the floated mana may still be turned into the other color.
    expect(['{U}', '{R}', '{G}'].map(cost => paid([a('Island'), a('Mountain')], cost))).toEqual([true, true, false]);
  });

  it('an AI seat plans only a spell its Fellwar Stone can pay for', () => {
    const goblin = perm('ai', 'goblin', 'Raging Goblin', 'Creature — Goblin Berserker', { rulesText: 'Haste', keywords: ['Haste'], manaCost: '{R}', cmc: 1, power: '1', toughness: '1' });
    const plan = (theirs) => generateDummyActions(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1',
      aiBattlefield: [stone('ai')], aiHand: [goblin], playerBattlefield: theirs })).actions.map(x => `${x.type} ${x.cardId || ''}`);
    expect(plan([a('Island', 'player')])).not.toContain('CAST_SPELL ai_goblin');
    expect(plan([a('Mountain', 'player')])).toContain('CAST_SPELL ai_goblin');
  });

  it('the card menu offers those colors, or says why there are none', () => {
    const card = orchard();
    const tap = (theirs) => cardMenuModel(duel([card], theirs), { card }).sections.flatMap(x => x.items).find(i => i.key === 'tap');
    expect(tap([a('Island'), a('Swamp')])).toMatchObject({ detail: '{U} or {B}', reason: null });
    expect(tap([])).toMatchObject({ label: 'Tap for mana', reason: 'No land an opponent controls could make colored mana.' });
    // Not when something else stops it.
    expect(cardMenuModel(duel([{ ...card, activationLocked: true }], []), { card: { ...card, activationLocked: true } }).sections.flatMap(x => x.items).some(i => i.key === 'tap')).toBe(false);
    expect(nothingReflectedReason(pool())).toBe('No land you control could make mana.');
    expect(nothingReflectedReason(compass())).toBe('No basic land you control could make colored mana.');
    expect(nothingReflectedReason(a('Forest'))).toBe(null);
  });

  it('an ability activated by hand gives the same choices (Horizon of Progress)', () => {
    const horizon = land('player', 'horizon', 'Horizon of Progress', '{T}, Pay 1 life: Add one mana of any type that a land you control could produce.\n{3}, {T}, Sacrifice this land: Draw a card.');
    const of = (mine) => {
      const s = duel([horizon, ...mine], [a('Island')]);
      const ability = compileAbilities(horizon).find(x => x.kind === 'mana');
      return { choices: manaAbilityChoices(ability, { source: horizon, state: s, side: 'player' }).map(c => c.key), made: manaAbilityProduction(ability, { source: horizon, state: s, side: 'player' }) };
    };
    expect(of([a('Forest', 'player'), a('Swamp', 'player')]).choices).toEqual(['B', 'G']);
    expect(of([]).made).toEqual({ mana: {} });
    // The same path for the any-color wording, which used to fall back to all five.
    const card = stone(), s = duel([card], []);
    expect(manaAbilityProduction(compileAbilities(card).find(x => x.kind === 'mana'), { source: card, state: s, side: 'player' })).toEqual({ mana: {} });
  });

  it('a second question about the same table sees a board that has changed', () => {
    const card = pool(), s = duel([card, a('Forest', 'player')], []);
    const staticsMap = computeStatics(s);
    const types = (battlefield) => (getManaProduction(card, { battlefield, staticsMap })?.options || []).length;
    expect([types(s.playerBattlefield), types([card]), types(s.playerBattlefield)]).toEqual([1, 0, 1]);
    // The map the payment paths copy when they lift a lock still knows the opponents.
    const mine = orchard(), t = duel([mine], [a('Island')]);
    expect(getManaProduction(mine, { battlefield: t.playerBattlefield, staticsMap: withoutActivationLocks(computeStatics(t), mine.instanceId) }).options).toHaveLength(1);
  });
});

describe('the sentence', () => {
  it('is read whole or not at all', () => {
    expect(reflectedManaOf('Add one mana of any color that a basic land you control could produce.')).toEqual({ colorsOnly: true, words: ['basic', 'land'], opponents: false });
    expect(reflectedManaOf('Add one mana of any type that a Gate you control could produce.')).toEqual({ colorsOnly: false, words: ['gate'], opponents: false });
    expect(reflectedManaOf('Add one mana of any type the sacrificed land could produce.')).toBe(null);
    expect(reflectedManaOf('Add one mana of any color that a creature you control could produce.')).toBe(null);
    const odd = perm('player', 'odd', 'Odd Stone', 'Artifact', { rulesText: '{T}: Add one mana of any color that a creature you control could produce.' });
    expect(makes(duel([odd, a('Forest', 'player')], []), odd)).toBe('');
  });
  it('a line is read without its cost or its restriction', () => {
    expect(freeManaLine('{T}, Pay 1 life: Add {R} or {W}.')).toBe('{T}: Add {R} or {W}.');
    expect(freeManaLine('{T}: Add {R}. Activate only if you control a Swamp or a Mountain.')).toBe('{T}: Add {R}.');
    expect(freeManaLine('When this land enters, add one mana of any color.')).toBe('{T}: add one mana of any color.');
    for (const line of ['{3}, {T}, Sacrifice this land: Draw a card.', 'Vigilance', 'I — This Saga gains "{T}: Add {C}."']) expect(freeManaLine(line)).toBe(line);
  });
});
