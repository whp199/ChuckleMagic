// What a mana ability adds, and what else it does, as the card says it.
// CR 605.1a: an activated ability that could add mana, has no target and is no
// loyalty ability is a mana ability; CR 605.3b: it resolves at once, all of it.
import { describe, it, expect } from 'vitest';
import { card, table, act, activate, manaOf, names, lines, RICH } from './costs.fixture';
import { SEATS } from './deckd.fixture';
import { compileAbilities, manuallyActivatedAbilities, manaAbilityServed, manaAbilityChoices } from '../abilities';
import { applyTapPlanSacrifices } from '../mutations';
import { castRidersFor } from '../castRiders';
import { pushSpellToStack } from '../events';
import { computeStatics } from '../statics';
import { opponentsOf, zoneKey } from '../seats';
import { parseManaCost, solveManaPayment } from '../../services/rules';

const field = (who, mine, over = {}) => table(who, { [who + 'Battlefield']: mine, ...over });
const pay = (s, who, cost, extra = {}) => solveManaPayment(parseManaCost(cost), s[who + 'ManaPool'], s[who + 'Battlefield'], 0,
  { battlefield: s[who + 'Battlefield'], staticsMap: computeStatics(s), opponentBattlefields: opponentsOf(s, who).map(x => s[zoneKey(x, 'Battlefield')]), commanderIdentity: ['W', 'U', 'B', 'R', 'G'], ...extra });
const paid = (s, who, cost) => { const payment = pay(s, who, cost); expect(payment.ok).toBe(true); return applyTapPlanSacrifices(s, payment.tapPlan, who, {}); };

describe('the amount and the colours', () => {
  it.each(SEATS)('Mox Amber gives %s only the colours of its own legends', who => {
    const mox = card('Mox Amber', who);
    expect(manaOf(field(who, [mox, card('Isamaru, Hound of Konda', who)]), who, mox)).toEqual(['W']);
    // A nonlegendary creature of its own and a legend across the table are none.
    const other = SEATS.find(x => x !== who);
    expect(manaOf(field(who, [mox, card('Craw Wurm', who)], { [other + 'Battlefield']: [card('Isamaru, Hound of Konda', other)] }), who, mox)).toEqual([]);
  });

  it('The Grey Havens reads the legendary creature cards in its own graveyard', () => {
    const land = card('The Grey Havens', 'ai');
    expect(manaOf(field('ai', [land], { aiGraveyard: [card('Isamaru, Hound of Konda'), card('Craw Wurm')] }), 'ai', land)).toEqual(['C', 'W']);
    expect(manaOf(field('ai', [land], { playerGraveyard: [card('Isamaru, Hound of Konda', 'player')] }), 'ai', land)).toEqual(['C']);
  });

  it('Crypt of Agadeem counts black creature cards in the graveyard, and only those', () => {
    const land = card('Crypt of Agadeem', 'ai');
    const s = field('ai', [land], { aiGraveyard: [card('Vampire Nighthawk'), card('Vampire Nighthawk'), card('Craw Wurm')] });
    expect(manaOf(s, 'ai', land)).toEqual(['B', 'BB']);
  });

  it("Urza's lands add more only with the other two (CR 205.3i), and the lands' types decide", () => {
    const [mine, plant, tower] = ["Urza's Mine", "Urza's Power Plant", "Urza's Tower"].map(n => card(n, 'ai'));
    const all = field('ai', [mine, plant, tower]);
    expect([mine, plant, tower].map(c => manaOf(all, 'ai', c))).toEqual([['CC'], ['CC'], ['CCC']]);
    const two = field('ai', [mine, tower]);
    expect([mine, tower].map(c => manaOf(two, 'ai', c))).toEqual([['C'], ['C']]);
  });

  it('River of Tears asks whether its controller played a land this turn', () => {
    const land = card('River of Tears', 'ai');
    expect(manaOf(field('ai', [land]), 'ai', land)).toEqual(['U']);
    expect(manaOf(field('ai', [land], { landsPlayedThisTurn: 1 }), 'ai', land)).toEqual(['B']);
    // The land another player played on their own turn does not count.
    expect(manaOf(field('ai', [land], { landsPlayedThisTurn: 1, activePlayer: 'ai2' }), 'ai', land)).toEqual(['U']);
  });

  it('Ilysian Caryatid doubles with a creature of power 4 or greater', () => {
    const plant = card('Ilysian Caryatid', 'ai');
    expect(manaOf(field('ai', [plant]), 'ai', plant)).toEqual(['W', 'U', 'B', 'R', 'G']);
    expect(manaOf(field('ai', [plant, card('Craw Wurm')]), 'ai', plant)).toEqual(['WW', 'UU', 'BB', 'RR', 'GG']);
  });

  it('Firemind Vessel adds two different colours, Relic of Sauron any two of its three', () => {
    const vessel = card('Firemind Vessel', 'ai'), relic = card('Relic of Sauron', 'ai');
    const s = field('ai', [vessel, relic]);
    expect(manaOf(s, 'ai', vessel)).toEqual(['WU', 'WB', 'WR', 'WG', 'UB', 'UR', 'UG', 'BR', 'BG', 'RG']);
    expect(manaOf(s, 'ai', relic).sort()).toEqual(['BB', 'BR', 'RR', 'UB', 'UR', 'UU']);
  });

  it('Kydele counts the cards drawn, and a Leafkin Avenger the strong creatures', () => {
    const kydele = card('Kydele, Chosen of Kruphix', 'ai'), avenger = card('Leafkin Avenger', 'ai');
    const s = field('ai', [kydele, avenger, card('Craw Wurm'), card('Grizzly Bears')], { drawsThisTurn: { ai: 3, player: 7 } });
    expect(manaOf(s, 'ai', kydele)).toEqual(['CCC']);
    expect(manaOf(s, 'ai', avenger)).toEqual(['GG']);
    expect(manaOf({ ...s, drawsThisTurn: { player: 7 } }, 'ai', kydele)).toEqual([]);
  });
});

describe('mana sized by what paid for it', () => {
  it.each(SEATS)("Food Chain gives %s one more than the exiled creature's mana value", who => {
    const chain = card('Food Chain', who), wurm = card('Craw Wurm', who);
    const s = field(who, [chain, wurm]);
    const done = activate(s, who, chain, 'Exile a creature', { manaColors: ['G'] });
    expect(names(done[who + 'Exile'])).toEqual(['Craw Wurm']);
    expect(done[who + 'ManaPool'].G).toBe(7);
    // Only for creature spells.
    expect(solveManaPayment(parseManaCost('{1}'), done[who + 'ManaPool'], [], 0, { spell: card('Divination', who) }).ok).toBe(false);
  });

  it('Priest of Yawgmoth sacrifices an artifact and reads its mana value', () => {
    const priest = card('Priest of Yawgmoth', 'ai'), idol = card('Mind Stone', 'ai');
    const done = activate(field('ai', [priest, idol]), 'ai', priest, 'Sacrifice an artifact');
    expect(names(done.aiGraveyard)).toEqual(['Mind Stone']);
    expect(done.aiManaPool.B).toBe(2);
  });

  it('an amount nothing states is refused, not guessed', () => {
    const beast = card('Haruspex', 'ai', { counters: { '+1/+1': 3 } });
    const s = field('ai', [beast]);
    const [ability] = manuallyActivatedAbilities(beast, 'battlefield', computeStatics(s)).filter(a => a.kind === 'mana');
    expect(manaAbilityChoices(ability, { source: beast, state: s, side: 'ai' })).toEqual([]);
    expect(manaAbilityServed(ability, beast, { battlefield: [beast] })).toBe(false);
  });
});

describe('the rest of a mana ability', () => {
  it.each(SEATS)('The Great Henge gains %s two life for each payment', who => {
    const henge = card('The Great Henge', who);
    expect(compileAbilities(henge).find(a => a.raw.includes('{G}{G}')).kind).toBe('mana');
    const s = paid(field(who, [henge]), who, '{G}{G}');
    expect(s[who + 'Life']).toBe(42);
    expect(SEATS.filter(x => x !== who).every(x => s[x + 'Life'] === 40)).toBe(true);
  });

  it('Grove of the Burnwillows feeds every opponent for {R} or {G}, and nobody for {C}', () => {
    const land = card('Grove of the Burnwillows', 'ai');
    const red = paid(field('ai', [land]), 'ai', '{R}');
    expect(['player', 'ai', 'ai2', 'ai3'].map(x => red[x + 'Life'])).toEqual([41, 40, 41, 41]);
    const plain = paid(field('ai', [land]), 'ai', '{1}');
    expect(['player', 'ai', 'ai2', 'ai3'].map(x => plain[x + 'Life'])).toEqual([40, 40, 40, 40]);
  });

  it('Cloudcrest Lake stays tapped through the next untap step when it made a colour', () => {
    const land = card('Cloudcrest Lake', 'ai');
    expect(paid(field('ai', [land]), 'ai', '{U}').aiBattlefield[0].skipNextUntap).toBeTruthy();
    expect(paid(field('ai', [land]), 'ai', '{1}').aiBattlefield[0].skipNextUntap).toBeFalsy();
  });

  it('Twitching Doll gets its nest counter, once', () => {
    const doll = card('Twitching Doll', 'ai');
    const s = act(field('ai', [doll]), 'ai', { type: 'TAP_CARD', cardId: doll.instanceId, addMana: 'G' });
    expect(s.aiManaPool.G).toBe(1);
    expect(s.aiBattlefield[0].counters).toMatchObject({ nest: 1 });
    // Mana already floating is spent, not made again.
    const payment = pay(s, 'ai', '{G}');
    expect(applyTapPlanSacrifices(s, payment.tapPlan, 'ai', {}).aiBattlefield[0].counters).toMatchObject({ nest: 1 });
  });

  it('Tomb of Urami hurts a player without an Ogre, and Avid Reclaimer heals only beside a Nissa', () => {
    const tomb = card('Tomb of Urami', 'ai'), dork = card('Avid Reclaimer', 'ai');
    expect(paid(field('ai', [tomb]), 'ai', '{B}').aiLife).toBe(39);
    expect(paid(field('ai', [tomb, card('Gray Ogre')]), 'ai', '{B}').aiLife).toBe(40);
    expect(paid(field('ai', [dork]), 'ai', '{G}').aiLife).toBe(40);
    expect(paid(field('ai', [dork, card('Nissa, Who Shakes the World')]), 'ai', '{U}').aiLife).toBe(42);
  });

  it('a painless colour already floating is not turned into a painful one for nothing', () => {
    const land = card('Battlefield Forge', 'ai', { tapped: true, floatingFrom: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } });
    const s = field('ai', [land], { aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } });
    expect(paid(s, 'ai', '{R}').aiLife).toBe(39);
    expect(paid(s, 'ai', '{1}').aiLife).toBe(40);
  });

  it('says so when it cannot do the rest, and does not count the line as read', () => {
    const vale = card('Rainbow Vale', 'ai');
    const s = paid(field('ai', [vale]), 'ai', '{G}');
    expect(lines(s)).toMatch(/can't read the rest of this mana ability/);
    expect(compileAbilities(vale)[0].kind).toBe('activated');
  });

  it('an ability with a target, or one the card gives the stack, pays for nothing by itself', () => {
    const shaman = card('Deathrite Shaman', 'ai'), sphere = card('Chromatic Sphere', 'ai'), engine = card('Witch Engine', 'ai');
    const s = field('ai', [shaman, sphere, engine], { aiManaPool: { ...RICH } });
    expect([shaman, sphere, engine].map(c => manaOf(s, 'ai', c))).toEqual([[], [], []]);
    expect(activate(s, 'ai', sphere, 'Add one mana', { manaColors: ['G'] }).stack).toHaveLength(1);
  });
});

describe('what the mana does to the spell it pays for', () => {
  const cast = (s, who, spell, source, cost) => {
    const payment = pay(s, who, cost, { spell });
    expect(payment.ok).toBe(true);
    const riders = castRidersFor(payment, spell, s, who);
    return { riders, state: pushSpellToStack(s, { instanceId: 'cast_1', controller: who, card: { ...spell, ...(riders.length ? { castManaRiders: riders } : {}) } }, { isCast: true }).state };
  };
  const commander = (who, taxCount) => ({ ...card('Isamaru, Hound of Konda', who), isCommander: true, taxCount });

  it.each(SEATS)("Opal Palace gives %s's commander a counter for each cast from the command zone", who => {
    const palace = card('Opal Palace', who), forest = card('Forest', who), leader = commander(who);
    const s = field(who, [palace, forest], { [who + 'CommandZone']: { commander: leader, taxCount: 2, inZone: false } });
    const { riders, state } = cast(s, who, leader, palace, '{W}');
    expect(riders).toMatchObject([{ kind: 'entryCounter', amount: 'commanderCasts' }]);
    expect(state.stack[0].card.nextCastCounters).toEqual({ '+1/+1': 2 });
    // Another creature is not the commander.
    expect(cast(s, who, card('Savannah Lions', who), palace, '{W}').riders).toEqual([]);
  });

  it('Study Hall scries for the casts, Gilanra draws for a big spell, and neither for less', () => {
    const hall = card('Study Hall', 'ai'), gilanra = card('Gilanra, Caller of Wirewood', 'ai'), leader = commander('ai');
    const s = field('ai', [hall, card('Forest', 'ai')], { aiCommandZone: { commander: leader, taxCount: 3, inZone: false } });
    const top = cast(s, 'ai', leader, hall, '{W}').state.stack.at(-1);
    expect(top.card.ability.effects).toMatchObject([{ kind: 'scry', amount: 3 }]);
    const g = field('ai', [gilanra]);
    expect(cast(g, 'ai', card('Craw Wurm', 'ai'), gilanra, '{G}').state.stack.at(-1).card.ability.effects).toMatchObject([{ kind: 'draw', amount: 1 }]);
    expect(cast(g, 'ai', card('Grizzly Bears', 'ai'), gilanra, '{G}').riders).toEqual([]);
  });

  it("Animal Attendant's counter is for a creature that is no Human", () => {
    const attendant = card('Animal Attendant', 'ai'), s = field('ai', [attendant]);
    expect(cast(s, 'ai', card('Grizzly Bears', 'ai'), attendant, '{G}').riders).toMatchObject([{ kind: 'entryCounter' }]);
    expect(cast(s, 'ai', card('Thraben Inspector', 'ai'), attendant, '{W}').riders).toEqual([]);
  });
});
