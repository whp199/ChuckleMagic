// EDHREC cluster 138 — static power and toughness counts: the vocabulary's new
// shapes (a graveyard union, a sum, Auras attached to a creature, the greatest
// mana value), the counts read per subject (Auras or Equipment attached to it,
// counters on it or on the source, others of its name), a card called by its
// name, toughness-only CDAs, per-creature anthems and +X/+X lords, layer-7b
// base sets applied after every 7a definition, the attach sentence the audit
// only half reads, Wrecking Ball Arm's blocker floor, tokens with a quoted
// definition, Toxrill's sweep and the legend-rule exemption. Every oracle
// string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-statics-138.json';
import { fourSeatState, twoSeatState, human } from './deckd.fixture';
import { compileAbilities, namesCard, parseXDescriptor, toMutations } from '../abilities';
import { parseCountPhrase, parseCdaStats, computeStatics, effectiveStats, staticsFor, unclaimedStaticRestriction, relativeCountOf } from '../statics';
import { selfNamesOf } from '../cardNames';
import { applyMutations } from '../mutations';
import { getStats, hasKeywordWithStatics } from '../../services/rules';
import { blockPairError } from '../../services/combat';
import { goadersOf } from '../goad';
import { castFaceOf } from '../splitFaces';
import { runStateBasedActions } from '../sba';
import { triggerReachable } from '../events';
import { compileGameStatePrompt } from '../../services/gemini';
import { generateDummyActions } from '../../services/dummyAi';
import { cardMenuModel } from '../../components/cardMenuModel';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side = 'player', extra = {}) => Array.from({ length: n }, () => card(name, side, extra));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const stats = (s, c) => getStats(c, staticsFor(computeStatics(s), c));
const pt = (s, c) => { const x = stats(s, c); return `${x.power}/${x.toughness}`; };
const on = (host, source, extra = {}) => ({ ...source, attachedTo: host.instanceId, ...extra });
const abilityOf = (c, test) => compileAbilities(c).find(test);
const run = (s, source, ability, side = 'player', extra = {}) =>
  applyMutations(s, toMutations(ability, { controller: side, sourceCard: source, state: s, ...extra }), side, ctx);

// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('138: the vocabulary', () => {
  it('reads the four new count shapes, and still refuses the rest', () => {
    expect(parseCountPhrase('instant and sorcery cards in your graveyard')).toMatchObject({ zone: 'graveyard', filter: ['instant', 'sorcery'] });
    expect(parseCountPhrase('land you control and each land card in your graveyard')).toMatchObject({ metric: 'sum' });
    expect(parseCountPhrase("Aura you control that's attached to a creature")).toMatchObject({ metric: 'attachedToCreature', filter: 'aura' });
    expect(parseCountPhrase('the greatest mana value among artifacts you control')).toMatchObject({ metric: 'greatestMv', filter: 'artifacts' });
    for (const refused of ['different mana values among cards in all graveyards', 'artifact and enchantment you control', "instant and sorcery spells you've cast"])
      expect(parseCountPhrase(refused)).toBeNull();
  });
  it('reads the counts only a subject gives meaning to, and never shares them', () => {
    expect(relativeCountOf('Aura attached to it')).toMatchObject({ metric: 'attachedToSubject', filter: ['aura'] });
    expect(relativeCountOf('Equipment attached to it')).toMatchObject({ metric: 'attachedToSubject', filter: ['equipment'] });
    expect(relativeCountOf('slime counter on them')).toEqual({ kind: 'count', metric: 'subjectCounters', counter: 'slime' });
    expect(relativeCountOf('+1/+1 counter on this Equipment')).toEqual({ kind: 'count', metric: 'sourceCounters', counter: '+1/+1' });
    expect(relativeCountOf('other creature you control with the same name as that creature')).toMatchObject({ metric: 'sameNameAsSubject' });
    expect(parseXDescriptor('Aura attached to it')).toBeNull();
  });
  it('one rule for a card\'s own names, and namesCard gives its old answers', () => {
    expect(selfNamesOf(card('Jarad, Golgari Lich Lord'))).toEqual(['Jarad, Golgari Lich Lord', 'Jarad']);
    expect(selfNamesOf(card('Beanstalk Giant // Fertile Footsteps'))).toEqual(['Beanstalk Giant']);
    const oldNamesCard = (phrase, c) => {
      const p = String(phrase || '').trim().toLowerCase().replace(/[‘’]/g, "'");
      if (!p) return false;
      if (/^(?:this (?:creature|permanent|artifact|enchantment|land|saga)|it)$/.test(p)) return true;
      const name = String(c?.name || '').split(' // ')[0].toLowerCase().replace(/[‘’]/g, "'");
      if (!name) return false;
      if (p === name || p === name.split(',')[0].trim()) return true;
      return /legendary/i.test(c?.typeLine || '') && p === name.split(',')[0].split(/\s+(?:the|of)\s+/)[0].trim();
    };
    for (const c of fixture.cards) for (const phrase of [c.name, c.name.split(',')[0], 'this creature', 'Grizzly Bears', c.name.split(' ')[0]])
      expect(namesCard(phrase, c)).toBe(oldNamesCard(phrase, c));
  });
  it('reads the CDAs: each, power only, toughness only, a front-face name', () => {
    expect(parseCdaStats(card('Beanstalk Giant // Fertile Footsteps'))).toMatchObject({ readable: true, powerOnly: false });
    expect(parseCdaStats(card('Haughty Djinn'))).toMatchObject({ readable: true, powerOnly: true });
    expect(parseCdaStats(card('Daxos, Blessed by the Sun'))).toMatchObject({ readable: true, toughnessOnly: true });
    expect(parseCdaStats(card('Renata, Called to the Hunt'))).toMatchObject({ readable: true, powerOnly: true });
    expect(parseCdaStats(card('Karn, Legacy Reforged'))).toMatchObject({ readable: true, count: { metric: 'greatestMv' } });
    // EDHREC cluster 180 — Nighthawk Scavenger's "1 plus the number of card
    // types among cards in your opponents' graveyards" reads now.
    expect(parseCdaStats(card('Nighthawk Scavenger'))).toMatchObject({ readable: true, powerOnly: true, count: { metric: 'plus' } });
  });
});

describe('138: counts read continuously', () => {
  it('Ethereal Armor: +1/+1 per enchantment you control, and first strike', () => {
    const bears = card('Grizzly Bears'), armor = on(bears, card('Ethereal Armor')), rancor = on(bears, card('Rancor'));
    const s = board({ playerBattlefield: [bears, armor, rancor, card('Glorious Anthem')] });
    expect(pt(s, bears)).toBe('8/6'); // 2/2 +3/+3 Armor, +2/+0 Rancor, +1/+1 Anthem
    expect(hasKeywordWithStatics(bears, 'first strike', computeStatics(s))).toBe(true);
    const fewer = board({ playerBattlefield: [bears, armor, rancor] });
    expect(pt(fewer, bears)).toBe('6/4');
  });
  it('Lion Sash: +1/+1 per +1/+1 counter on the Equipment', () => {
    const bears = card('Grizzly Bears');
    expect(pt(board({ playerBattlefield: [bears, on(bears, card('Lion Sash', 'player', { counters: { '+1/+1': 2 } }))] }), bears)).toBe('4/4');
    expect(pt(board({ playerBattlefield: [bears, on(bears, card('Lion Sash', 'player', { counters: { '+1/+1': 3 } }))] }), bears)).toBe('5/5');
  });
  it("Sage's Reverie: its entry draws per Aura on a creature; its static counts them, itself included", () => {
    const bears = card('Grizzly Bears'), elves = card('Llanowar Elves');
    const reverie = on(bears, card("Sage's Reverie")), rancor = on(elves, card('Rancor'));
    const s = board({ playerBattlefield: [bears, elves, reverie, rancor, card('Ethereal Armor')], playerLibrary: many('Island', 5) });
    expect(pt(s, bears)).toBe('4/4');
    const etb = abilityOf(reverie, a => a.kind === 'triggered');
    expect(run(s, reverie, etb).playerHand).toHaveLength(2);
  });
  it('Jarad counts creature cards in its graveyard; Multani lands and land cards', () => {
    const jarad = card('Jarad, Golgari Lich Lord');
    expect(pt(board({ playerBattlefield: [jarad], playerGraveyard: [card('Grizzly Bears'), card('Llanowar Elves'), card('Forest')] }), jarad)).toBe('4/4');
    const multani = card('Multani, Yavimaya\'s Avatar');
    const s = board({ playerBattlefield: [multani, ...many('Forest', 3)], playerGraveyard: many('Forest', 2) });
    expect(pt(s, multani)).toBe('5/5');
    const alone = runStateBasedActions(board({ playerBattlefield: [multani] }));
    expect((alone.state || alone).playerGraveyard.some(c => c.name === multani.name)).toBe(true);
  });
  it('Kor Spiritdancer: +2/+2 per Aura on it, whoever controls the Aura', () => {
    const kor = card('Kor Spiritdancer');
    const s = board({ playerBattlefield: [kor, on(kor, card('Rancor'))], aiBattlefield: [on(kor, card('Shiny Impetus', 'ai'))] });
    expect(pt(s, kor)).toBe('8/8'); // 0/2, +4/+4 for two Auras, +2/+0 Rancor, +2/+2 Shiny Impetus
  });
  it('Beanstalk Giant, Haughty Djinn, Daxos, Renata and Karn read their own definitions', () => {
    const giant = card('Beanstalk Giant // Fertile Footsteps');
    expect(pt(board({ playerBattlefield: [giant, ...many('Forest', 4)] }), giant)).toBe('4/4');
    const djinn = card('Haughty Djinn');
    expect(pt(board({ playerBattlefield: [djinn], playerGraveyard: [card('Opt'), card('Lightning Bolt'), card('Forest')] }), djinn)).toBe('2/4');
    const daxos = card('Daxos, Blessed by the Sun');
    const withWhite = board({ playerBattlefield: [daxos, card('Thalia, Guardian of Thraben')] });
    expect(pt(withWhite, daxos)).toBe(`2/${stats(withWhite, daxos).toughness}`);
    expect(stats(withWhite, daxos).toughness).toBeGreaterThanOrEqual(2);
    expect(effectiveStats({ ...withWhite, playerBattlefield: [card('Thalia, Guardian of Thraben')], stack: [{ controller: 'player', card: daxos }] }, daxos).power).toBe(2);
    const renata = card('Renata, Called to the Hunt');
    const green = board({ playerBattlefield: [renata, card('Llanowar Elves')] });
    expect(stats(green, renata).toughness).toBe(3);
    expect(stats(green, renata).power).toBeGreaterThanOrEqual(2);
    const karn = card('Karn, Legacy Reforged');
    expect(pt(board({ playerBattlefield: [karn, card('Sol Ring')] }), karn)).toBe('5/5');
  });
});

describe('138: per-creature anthems and +X lords', () => {
  it('Bruenor: +2/+0 per Equipment on each creature', () => {
    const bears = card('Grizzly Bears'), elves = card('Wood Elves');
    const s = board({ playerBattlefield: [card('Bruenor Battlehammer'), bears, elves, on(bears, card('Skullclamp')), on(bears, card('Lightning Greaves'))] });
    expect(stats(s, bears).power).toBe(2 + 1 + 4);
    expect(stats(s, elves).power).toBe(1);
  });
  it("Heroes' Podium: each legend gets +1/+1 per OTHER legend; Bears nothing", () => {
    const thalia = card('Thalia, Guardian of Thraben'), ragavan = card('Ragavan, Nimble Pilferer'), sram = card('Sram, Senior Edificer'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [card("Heroes' Podium"), thalia, ragavan, sram, bears] });
    expect(pt(s, thalia)).toBe('4/3');
    expect(pt(s, bears)).toBe('2/2');
    expect(pt(board({ playerBattlefield: [card("Heroes' Podium"), thalia, sram] }), thalia)).toBe('3/2');
  });
  it.each(['player', 'ai'])("Toxrill (%s): creatures you don't control get -1/-1 per slime counter on them", (side) => {
    const other = side === 'player' ? 'ai' : 'player';
    const theirs = card('Craterhoof Behemoth', other, { counters: { slime: 2 } }), mine = card('Grizzly Bears', side, { counters: { slime: 1 } });
    const far = card('Craterhoof Behemoth', 'ai2', { counters: { slime: 1 } });
    const s = board({ [side + 'Battlefield']: [card('Toxrill, the Corrosive', side), mine], [other + 'Battlefield']: [theirs], ai2Battlefield: [far] });
    expect(pt(s, theirs)).toBe('3/3');
    expect(pt(s, far)).toBe('4/4');
    expect(pt(s, mine)).toBe('2/2');
  });
  it('Mirror Box: legends +1/+1, nontoken creatures +1/+1 per other of their name, each applied once', () => {
    const bears1 = card('Grizzly Bears'), bears2 = card('Grizzly Bears'), token = { ...card('Grizzly Bears'), isToken: true };
    const thalia1 = card('Thalia, Guardian of Thraben'), thalia2 = card('Thalia, Guardian of Thraben');
    const s = board({ playerBattlefield: [card('Mirror Box'), bears1, bears2, token, thalia1, thalia2] });
    expect(pt(s, bears1)).toBe('4/4');
    expect(pt(s, token)).toBe('2/2');
    expect(pt(s, thalia1)).toBe('4/3');
  });
  it('Jodah: legendary creatures you control get +X/+X, X your legends, Jodah included', () => {
    const jodah = card('Jodah, the Unifier'), thalia = card('Thalia, Guardian of Thraben'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [jodah, thalia, card('Sram, Senior Edificer'), bears] });
    expect(pt(s, jodah)).toBe('8/8');
    expect(pt(s, thalia)).toBe('5/4');
    expect(pt(s, bears)).toBe('2/2');
  });
  it('pins: Moraug by attacks, Banner of Kinship by its counters, Glorious Anthem once', () => {
    const bears = card('Grizzly Bears', 'player', { attacksThisTurn: 2 });
    expect(stats(board({ playerBattlefield: [card('Moraug, Fury of Akoum'), bears] }), bears).power).toBe(4);
    const banner = card('Banner of Kinship', 'player', { chosenType: 'Bear', counters: { fellowship: 2 } });
    expect(pt(board({ playerBattlefield: [banner, bears] }), bears)).toBe('4/4');
    expect(pt(board({ playerBattlefield: [card('Glorious Anthem'), bears] }), bears)).toBe('3/3');
  });
});

describe('138: base sets (layer 7b)', () => {
  it('Aettir and Priwen: the host is X/X, X your life total, counters on top', () => {
    const bears = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } });
    const s = board({ playerBattlefield: [bears, on(bears, card('Aettir and Priwen'))], playerLife: 25 });
    expect(pt(s, bears)).toBe('26/26');
  });
  it('Super State: 9/9 with flying, first strike, trample and haste; an anthem on top', () => {
    const bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears, on(bears, card('Super State')), card('Glorious Anthem')] });
    expect(pt(s, bears)).toBe('10/10');
    for (const kw of ['flying', 'first strike', 'trample', 'haste']) expect(hasKeywordWithStatics(bears, kw, computeStatics(s))).toBe(true);
  });
  it('Wrecking Ball Arm: 7/7, not unblockable, and only power 3 or more may block it', () => {
    const bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears, on(bears, card('Wrecking Ball Arm'))] });
    expect(pt(s, bears)).toBe('7/7');
    const map = computeStatics(s);
    expect(hasKeywordWithStatics(bears, 'unblockable', map)).toBe(false);
    expect(map.get(bears.instanceId).minBlockerPower).toBe(3);
    const attacker = { ...bears, attacking: true };
    const atk = board({ playerBattlefield: [attacker, on(attacker, card('Wrecking Ball Arm'))] });
    const atkMap = computeStatics(atk);
    expect(blockPairError(attacker, card('Llanowar Elves', 'ai'), atkMap)).toMatch(/power is less than 3/);
    expect(blockPairError(attacker, card('Grizzly Bears', 'ai'), atkMap)).toMatch(/power is less than 3/);
    expect(blockPairError(attacker, card('Craterhoof Behemoth', 'ai'), atkMap)).toBeFalsy();
  });
  it("Maha: the opponents' creatures have base toughness 1, their power kept", () => {
    const bears = card('Grizzly Bears'), colossus = card('Cultivator Colossus');
    const s = board({ aiBattlefield: [card('Maha, Its Feathers Night', 'ai')], playerBattlefield: [bears, colossus, ...many('Forest', 4), card('Glorious Anthem')] });
    expect(pt(s, bears)).toBe('3/2');
    expect(stats(s, colossus).toughness).toBe(2);
    expect(stats(s, colossus).power).toBe(5);
  });
  it('7a before 7b, and a later base set wins over an earlier one', () => {
    const colossus = card('Cultivator Colossus');
    const s = board({ playerBattlefield: [colossus, ...many('Forest', 4), on(colossus, card('Wrecking Ball Arm'), { attachedAt: 50 })] });
    expect(pt(s, colossus)).toBe('7/7');
    const bears = card('Grizzly Bears');
    const early = board({ playerBattlefield: [bears, on(bears, card('Wrecking Ball Arm'), { attachedAt: 10 }), on(bears, card("Kenrith's Transformation"), { attachedAt: 20 })] });
    expect(pt(early, bears)).toBe('3/3');
    const late = board({ playerBattlefield: [bears, on(bears, card('Wrecking Ball Arm'), { attachedAt: 30 }), on(bears, card("Kenrith's Transformation"), { attachedAt: 20 })] });
    expect(pt(late, bears)).toBe('7/7');
  });
  it('Porcelain Gallery, cast as that half, sets its creatures\' base P/T to their number', () => {
    const shop = card("Dollmaker's Shop // Porcelain Gallery");
    const gallery = { ...castFaceOf(shop, 'hand', 1), instanceId: shop.instanceId };
    expect(gallery.name).toBe('Porcelain Gallery');
    const bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [gallery, bears, card('Llanowar Elves'), card('Craterhoof Behemoth')] });
    expect(pt(s, bears)).toBe('3/3');
    const shopFace = { ...castFaceOf(shop, 'hand', 0), instanceId: shop.instanceId };
    expect(pt(board({ playerBattlefield: [shopFace, bears] }), bears)).toBe('2/2');
  });
});

describe('138: the attach sentence the audit half reads', () => {
  // EDHREC cluster 169 — Colossus Hammer's "loses flying" is read now.
  it('names the remaining partial sentence, and none of the served ones', () => {
    expect(unclaimedStaticRestriction({ ...card('Dance of the Dead'), rulesText: 'Enchanted creature gets +1/+1 and has whistling.' })).toBeTruthy();
    // "gets +1/+1 and doesn't untap …" is a bonus and a host lock (hostLocks.js).
    for (const name of ['Dance of the Dead', 'Eldrazi Conscription', 'Colossus Hammer', 'Bloodthirsty Blade', 'Super State', 'Wrecking Ball Arm', 'Shiny Impetus', 'Parasitic Impetus', 'Ghoulish Impetus',
      'Sword of Feast and Famine', 'Sword of Fire and Ice', "Commander's Plate", 'Angelic Destiny', 'The Reaver Cleaver', 'Thran Power Suit',
      'Mantle of the Ancients', 'Blackblade Reforged', 'Ancestral Mask', "Conqueror's Flail", 'All That Glitters', 'Whispersilk Cloak',
      'Aqueous Form', 'Brotherhood Regalia', 'Silver Shroud Costume', 'Lightning Greaves', 'Swiftfoot Boots', 'Ethereal Armor', 'Lion Sash'])
      expect(unclaimedStaticRestriction(card(name))).toBeNull();
  });
  it('Bloodthirsty Blade goads the creature it is on, for its controller', () => {
    const bears = card('Grizzly Bears', 'ai');
    const s = board({ aiBattlefield: [bears], playerBattlefield: [on(bears, card('Bloodthirsty Blade'))] });
    expect(goadersOf(s, bears)).toEqual(['player']);
  });
  it('the plain "can\'t be blocked" hosts stay unblockable; Colossus Hammer still gives +10/+10', () => {
    for (const name of ['Whispersilk Cloak', 'Aqueous Form']) {
      const bears = card('Grizzly Bears');
      expect(hasKeywordWithStatics(bears, 'unblockable', computeStatics(board({ playerBattlefield: [bears, on(bears, card(name))] })))).toBe(true);
    }
    const bears = card('Grizzly Bears');
    expect(pt(board({ playerBattlefield: [bears, on(bears, card('Colossus Hammer'))] }), bears)).toBe('12/12');
  });
});

describe('138: tokens with a quoted definition', () => {
  it("Wrenn and Seven −3: a reach Treefolk as big as your lands, growing with them", () => {
    const wrenn = card('Wrenn and Seven', 'player', { counters: { loyalty: 5 } });
    const minus = abilityOf(wrenn, a => a.kind === 'loyalty' && /−3/.test(a.raw));
    expect(minus.effects[0]).toMatchObject({ kind: 'token', power: '*', toughness: '*', cdaToken: true });
    const s = board({ playerBattlefield: [wrenn, ...many('Forest', 5)] });
    const done = run(s, wrenn, minus);
    const treefolk = done.playerBattlefield.find(c => c.isToken);
    expect(pt(done, treefolk)).toBe('5/5');
    expect(hasKeywordWithStatics(treefolk, 'reach', computeStatics(done))).toBe(true);
    expect(pt({ ...done, playerBattlefield: [...done.playerBattlefield, card('Forest')] }, treefolk)).toBe('6/6');
  });
  it("Thousand Moons Smithy's Gnome Soldier counts itself among artifacts and creatures", () => {
    const smithy = card('Thousand Moons Smithy // Barracks of the Thousand');
    const etb = abilityOf(smithy, a => a.kind === 'triggered' && /enters/.test(a.trigger));
    const done = run(board({ playerBattlefield: [smithy, card('Sol Ring'), card('Grizzly Bears')] }), smithy, etb);
    const gnome = done.playerBattlefield.find(c => c.isToken);
    expect(pt(done, gnome)).toBe('4/4'); // Smithy, Sol Ring, Bears and itself
  });
});

describe("138: Toxrill's sweep and the legend rule", () => {
  it("Toxrill's end step puts a slime counter on every other seat's creatures, none on its own", () => {
    const toxrill = card('Toxrill, the Corrosive'), mine = card('Grizzly Bears'), theirs = card('Grizzly Bears', 'ai'), far = card('Craterhoof Behemoth', 'ai3');
    const end = abilityOf(toxrill, a => a.kind === 'triggered' && /end step/.test(a.trigger));
    const done = run(board({ playerBattlefield: [toxrill, mine], aiBattlefield: [theirs], ai3Battlefield: [far] }), toxrill, end);
    const byId = id => ['player', 'ai', 'ai3'].flatMap(p => done[p + 'Battlefield']).find(c => c.instanceId === id);
    expect(byId(theirs.instanceId).counters.slime).toBe(1);
    expect(byId(far.instanceId).counters.slime).toBe(1);
    expect(byId(mine.instanceId).counters.slime || 0).toBe(0);
  });
  it("Archfiend of Ifnir's effect reads, and since cluster 165 its cycle-or-discard header does too: a paid discard emits the discard event", () => {
    const fiend = card('Archfiend of Ifnir'), theirs = card('Grizzly Bears', 'ai2'), mine = card('Llanowar Elves');
    const trigger = abilityOf(fiend, a => a.kind === 'triggered');
    const done = run(board({ playerBattlefield: [fiend, mine], ai2Battlefield: [theirs] }), fiend, trigger);
    expect(done.ai2Battlefield.find(c => c.instanceId === theirs.instanceId).counters['-1/-1']).toBe(1);
    expect(triggerReachable(fiend, trigger)).toBe(true);
  });
  it('Mirror Box and Sakashima exempt their side from the legend rule, and only theirs', () => {
    for (const exempt of ['Mirror Box', 'Sakashima of a Thousand Faces']) {
      const s = board({ aiBattlefield: [card(exempt, 'ai'), card('Thalia, Guardian of Thraben', 'ai'), card('Thalia, Guardian of Thraben', 'ai')],
        ai2Battlefield: [card('Thalia, Guardian of Thraben', 'ai2'), card('Thalia, Guardian of Thraben', 'ai2')] });
      const after = runStateBasedActions(s);
      const st = after.state || after;
      expect(st.aiBattlefield.filter(c => c.name === 'Thalia, Guardian of Thraben')).toHaveLength(2);
      expect(st.ai2Battlefield.filter(c => c.name === 'Thalia, Guardian of Thraben')).toHaveLength(1);
    }
  });
});

describe('138: the three seats', () => {
  it("the model is told Wrecking Ball Arm's blocker floor and the host's current size", () => {
    const bears = card('Grizzly Bears', 'ai');
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiBattlefield: [bears, on(bears, card('Wrecking Ball Arm', 'ai'))] });
    const text = compileGameStatePrompt(s, 'jace');
    expect(text).toMatch(/Grizzly Bears[^\n]*currently 7\/7[^\n]*BLOCK LIMIT: only creatures with power 3 or greater can block it/);
  });
  it("the human's card menu says who may block the host", () => {
    const bears = card('Grizzly Bears');
    const s = human(board({ playerBattlefield: [bears, on(bears, card('Wrecking Ball Arm'))] }), 'player');
    expect(cardMenuModel(s, { card: bears, zone: 'battlefield' }).status).toContain('Blockers need power 3+');
  });
  it('the practice seat puts Rancor on Kor Spiritdancer, whose static counts it', () => {
    const kor = card('Kor Spiritdancer', 'ai'), bears = card('Grizzly Bears', 'ai'), rancor = card('Rancor', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [rancor], aiBattlefield: [kor, bears, ...many('Forest', 2, 'ai')] });
    const cast = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === rancor.instanceId);
    expect(cast?.targetCardId).toBe(kor.instanceId);
  });
});

describe('138: found in review', () => {
  const ring = (seat, tempted) => ({ id: `emblem_${seat}_${tempted}`, controller: seat, kind: 'theRing', name: 'The Ring', tempted });
  it('a Ring-bearer is legendary for the subject as well as the count (Jodah, Mirror Box)', () => {
    const jodah = card('Jodah, the Unifier'), bearer = card('Grizzly Bears', 'player', { ringBearer: { controller: 'player' } });
    const s = board({ playerBattlefield: [jodah, bearer], emblems: [ring('player', 1)] });
    expect(pt(s, jodah)).toBe('7/7');
    expect(pt(s, bearer)).toBe('4/4');
    const box = board({ playerBattlefield: [card('Mirror Box'), bearer], emblems: [ring('player', 1)] });
    expect(pt(box, bearer)).toBe('3/3');
  });
  it("a later Oko +1 beats an older base set: Maha's toughness 1, Wrecking Ball Arm's 7/7", () => {
    const bears = card('Grizzly Bears', 'player', { enteredAt: 10 });
    const oko = s => applyMutations(s, [{ type: 'BECOME_VANILLA_CREATURE', cardId: bears.instanceId, color: 'green', subtype: 'Elk', power: 3, toughness: 3 }], 'ai', ctx);
    const maha = oko(board({ ai2Battlefield: [card('Maha, Its Feathers Night', 'ai2', { enteredAt: 1 })], playerBattlefield: [bears] }));
    expect(pt(maha, maha.playerBattlefield.find(c => c.instanceId === bears.instanceId))).toBe('3/3');
    const arm = oko(board({ playerBattlefield: [bears, on(bears, card('Wrecking Ball Arm'), { attachedAt: 5 })] }));
    expect(pt(arm, arm.playerBattlefield.find(c => c.instanceId === bears.instanceId))).toBe('3/3');
  });
  it("the practice seat's walker budget reads effective power: a 7/7 alone goes at the walker", () => {
    const host = card('Grizzly Bears', 'ai'), others = many('Grizzly Bears', 2, 'ai');
    const walker = card('Wrenn and Seven', 'player', { counters: { loyalty: 3 } });
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareAttackers', turnNumber: 8,
      aiBattlefield: [host, on(host, card('Wrecking Ball Arm', 'ai')), ...others], playerBattlefield: [walker] });
    const attacks = (generateDummyActions(s).actions || []).filter(a => a.type === 'DECLARE_ATTACK');
    expect(attacks.filter(a => a.target === walker.instanceId).map(a => a.cardId)).toEqual([host.instanceId]);
  });
  it("the practice seat's helpful Aura is held rather than given to an opponent's creature", () => {
    // EDHREC cluster 142 (review) — with no creature of its own, Rancor went
    // on the opponents' biggest creature: mana spent to make theirs better.
    const rancor = card('Rancor', 'ai'), kor = card('Kor Spiritdancer'), hoof = card('Craterhoof Behemoth');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [rancor], aiBattlefield: many('Forest', 2, 'ai'), playerBattlefield: [kor, hoof] });
    const cast = (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === rancor.instanceId);
    expect(cast).toBeUndefined();
  });
  it("Wrecking Ball Arm's floor is checked as blockers are declared, not again at damage", () => {
    const attacker = card('Grizzly Bears', 'player', { attacking: true });
    const s = board({ playerBattlefield: [attacker, on(attacker, card('Wrecking Ball Arm'))] });
    const small = card('Grizzly Bears', 'ai'), map = computeStatics(s);
    expect(blockPairError(attacker, small, map)).toMatch(/power is less than 3/);
    expect(blockPairError(attacker, small, map, { atDamage: true })).toBeNull();
  });
});
