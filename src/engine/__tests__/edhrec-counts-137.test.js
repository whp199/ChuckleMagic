// EDHREC cluster 137 — counts that size an effect: the shared vocabulary
// (adjectives, "other", "tokens", the per-turn tallies, a named power), the
// count read as the effect applies (COUNT_SIZED), the counts the audit
// credited while the game made the wrong amount (a counter's "for each", a
// bare X, a token's "for each", X mana of one colour, the damage template
// swallowing an earlier instruction), and the atoms that now take a count:
// tokens, damage, life, mill, pumps and a doubled power. Every oracle string
// is real Scryfall text.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import fixture from './fixtures/edhrec-counts-137.json';
import { fourSeatState, twoSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, parseXDescriptor, parseXCount, toMutations, triggerTargetSpec } from '../abilities';
import { parseCountPhrase, evaluateCount, effectiveStats, computeStatics } from '../statics';
import { creatureTypeNames, CREATURE_TYPES } from '../creatureTypeEffects';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { hasKeywordWithStatics, getManaProduction } from '../../services/rules';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { validateAiAction } from '../../services/aiValidation';
import { cardMenuModel } from '../../components/cardMenuModel';
import digFixture from './fixtures/edhrec-digs-134.json';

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
const names = cards => (cards || []).map(c => c.name);
const find = (s, id) => ['player', 'ai', 'ai2', 'ai3'].flatMap(p => s[p + 'Battlefield'] || []).find(c => c.instanceId === id);
const abilityOf = (c, test) => compileAbilities(c).find(test);
const spellOf = c => compiledSpellEffects(c)[0];
const tokens = (s, side, name) => (s[side + 'Battlefield'] || []).filter(c => c.isToken && (!name || c.name === name));
const kinds = a => (a?.effects || []).map(e => e.kind);
// An ability's compiled mutations, applied as the engine's compiled rung does.
const run = (s, source, ability, side = 'player', extra = {}) =>
  applyMutations(s, toMutations(ability, { controller: side, sourceCard: source, state: s, ...extra }), side, { tokensData: [] });

// (EDHREC cluster 180 reads Tarmogoyf's real count, edhrec-statics-180; the
// unreadable example is a count still outside the vocabulary.)
describe('137: the count vocabulary', () => {
  it('reads the adjectives a count puts before its noun', () => {
    expect(parseCountPhrase('colorless creature you control').qualifiers).toEqual([{ word: 'colorless' }]);
    expect(parseCountPhrase('green creature you control').qualifiers).toEqual([{ word: 'green' }]);
    expect(parseCountPhrase('basic Swamp you control')).toMatchObject({ filter: 'swamp', qualifiers: [{ word: 'basic' }] });
    expect(parseCountPhrase('creature tokens you control')).toMatchObject({ filter: 'creature', qualifiers: [{ word: 'token' }] });
    expect(parseCountPhrase('nontoken creatures you control').qualifiers).toEqual([{ word: 'token', neg: true }]);
    expect(parseCountPhrase('legendary creatures you control').qualifiers).toEqual([{ word: 'legendary' }]);
    expect(parseCountPhrase('non-Human creatures you control').qualifiers).toEqual([{ word: 'human', neg: true }]);
    for (const refused of ['nonbasic lands that player controls', 'different mana values among cards in all graveyards'])
      expect(parseCountPhrase(refused)).toBeNull();
    // Cluster 138 reads the graveyard union (Haughty Djinn).
    expect(parseCountPhrase('instant and sorcery cards in your graveyard')).toMatchObject({ zone: 'graveyard', filter: ['instant', 'sorcery'] });
  });
  it('leaves every plain count byte-identical: no qualifiers key', () => {
    for (const phrase of ['lands you control', 'Elves you control', 'other Gates you control', 'creature cards in your graveyard', 'artifacts and/or enchantments you control'])
      expect(parseCountPhrase(phrase) && 'qualifiers' in parseCountPhrase(phrase)).toBe(false);
  });
  it('reads the counters, tallies and powers an X may be', () => {
    expect(parseXDescriptor('+1/+1 counter on this creature')).toEqual({ kind: 'selfCounters', counterType: '+1/+1' });
    expect(parseXDescriptor('counter on this creature')).toEqual({ kind: 'selfCounters', counterType: '*' });
    expect(parseXDescriptor('muster counter on this enchantment')).toEqual({ kind: 'selfCounters', counterType: 'muster' });
    expect(parseXDescriptor('the number of descent counters on this enchantment')).toEqual({ kind: 'selfCounters', counterType: 'descent' });
    expect(parseXDescriptor("card you've drawn this turn")).toEqual({ kind: 'drawsThisTurn' });
    expect(parseXDescriptor('the number of tokens you created this turn')).toEqual({ kind: 'tokensCreatedThisTurn' });
    expect(parseXDescriptor("this creature's power")).toEqual({ kind: 'selfPower' });
    expect(parseXDescriptor("Halana and Alena's power")).toEqual({ kind: 'selfPower', on: 'Halana and Alena' });
    expect(parseXDescriptor('the number of creatures you control with power 2 or less')).toEqual({ kind: 'creaturesWithPower', max: 2 });
    expect(parseXDescriptor("that creature's power")).toBeNull();
    expect(parseXDescriptor('permanent destroyed this way')).toBeNull();
  });
  it('keeps "other" and adjectives away from the any-target damage rung, which counts a plain list', () => {
    expect(parseXCount('the number of Dragons you control')).toBeTruthy();
    expect(parseXCount('the number of other Dragons you control')).toBeNull();
    expect(parseXCount('the number of green creatures you control')).toBeNull();
  });
});

describe('137: the evaluator', () => {
  it('Earthshaker Dreadmaw counts the OTHER Dinosaurs, a Changeling among them', () => {
    const dreadmaw = card('Earthshaker Dreadmaw'), trigger = abilityOf(dreadmaw, a => a.kind === 'triggered');
    const s = board({ playerBattlefield: [dreadmaw, card('Ghalta, Primal Hunger'), card('Changeling Outcast')], playerLibrary: many('Island', 5) });
    expect(run(s, dreadmaw, trigger).playerHand).toHaveLength(2);
  });
  it('"tokens you control" counts a token copy, whose type line is the copied one', () => {
    const copy = { ...card('Grizzly Bears'), isToken: true }, count = parseCountPhrase('tokens you control');
    const s = board({ playerBattlefield: [copy, { ...card('Grizzly Bears'), isToken: true }, card('Grizzly Bears')] });
    expect(evaluateCount(count, s, 'player')).toBe(2);
  });
  it('a phased-out Swamp is not counted', () => {
    const s = board({ playerBattlefield: [card('Swamp'), card('Swamp', 'player', { phasedOut: true })] });
    expect(evaluateCount(parseCountPhrase('Swamps you control'), s, 'player')).toBe(1);
  });
  it('the faster creature-type reader gives the old answer, in catalog order, over the fixture type lines', () => {
    const old = c => {
      const subtype = (c.typeLine || '').split(/\s[—–-]\s|—/)[1] || '';
      return CREATURE_TYPES.filter(type => new RegExp(`(?:^|\\s)${type}(?:$|\\s)`, 'i').test(subtype));
    };
    // Use the checked-in corpus so a fresh checkout exercises the same cases.
    const dir = new URL('./fixtures/', import.meta.url), lines = new Set();
    for (const file of readdirSync(dir).filter(name => name.endsWith('.json'))) {
      const { cards } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
      if (!Array.isArray(cards)) continue;
      for (const c of cards) if (c.typeLine) lines.add(c.typeLine);
    }
    lines.add('Creature — Time Lord Doctor');
    expect(lines.size).toBeGreaterThan(500);
    for (const typeLine of lines) expect(creatureTypeNames({ typeLine })).toEqual(old({ typeLine }));
  });
  it('counting a hundred permanents a hundred times stays cheap', () => {
    const field = [...many('Forest', 40), ...many('Grizzly Bears', 30), ...many('Changeling Outcast', 30)];
    const s = board({ playerBattlefield: field }), count = parseCountPhrase('Elves you control'), statics = computeStatics(s);
    const start = performance.now();
    for (let i = 0; i < 100; i += 1) evaluateCount(count, s, 'player', { statics });
    expect(performance.now() - start).toBeLessThan(250);
    expect(evaluateCount(count, s, 'player', { statics })).toBe(30);
  });
});

describe('137: counts the audit credited while the game made the wrong amount', () => {
  // EDHREC cluster 139 flips this: "for each permanent destroyed this way" is
  // the casualty ledger's count, read from what the wipe actually took
  // (edhrec-casualties-139.test.js). The shared vocabulary still refuses it.
  it('Bane of Progress reads its count from the casualty ledger, never the shared vocabulary', () => {
    expect(kinds(abilityOf(card('Bane of Progress'), a => a.kind === 'triggered'))).toEqual(['wipe', 'counter']);
    expect(parseXDescriptor('permanent destroyed this way')).toBeNull();
  });
  it('Immaculate Magistrate puts a counter for each Elf you control', () => {
    const magistrate = card('Immaculate Magistrate'), bears = card('Grizzly Bears');
    const ability = abilityOf(magistrate, a => a.kind === 'activated');
    const s = board({ playerBattlefield: [magistrate, card('Llanowar Elves'), card('Elvish Mystic'), bears] });
    const done = run(s, magistrate, ability, 'player', { targetId: bears.instanceId });
    expect(find(done, bears.instanceId).counters['+1/+1']).toBe(3);
  });
  it('Railway Brawler puts counters equal to the ENTERING creature\'s power on it, not on itself', () => {
    const brawler = card('Railway Brawler'), dragon = card('Shivan Dragon');
    const trigger = abilityOf(brawler, a => a.kind === 'triggered');
    const s = board({ playerBattlefield: [brawler, dragon] });
    const done = run(s, brawler, trigger, 'player', { subject: dragon });
    expect(find(done, dragon.instanceId).counters['+1/+1']).toBe(5);
    expect(find(done, brawler.instanceId).counters['+1/+1'] || 0).toBe(0);
  });
  it('Blast Zone puts X charge counters, a number, with X paid', () => {
    const zone = card('Blast Zone', 'player', { counters: { charge: 1 } }), ability = abilityOf(zone, a => a.kind === 'activated' && /Put X/.test(a.raw));
    expect(ability.effects[0].xFrom).toEqual({ kind: 'activationX' });
    const muts = toMutations(ability, { controller: 'player', sourceCard: zone, state: board({ playerBattlefield: [zone] }), xValue: 2 });
    expect(muts).toContainEqual(expect.objectContaining({ type: 'ADD_COUNTER', cardId: zone.instanceId, counterType: 'charge', amount: 2 }));
  });
  it("Black Sun's Zenith puts X -1/-1 counters on each creature, a number", () => {
    const zenith = card("Black Sun's Zenith", 'player', { xValue: 2 }), bears = card('Grizzly Bears', 'ai');
    const muts = toMutations(spellOf(zenith), { controller: 'player', sourceCard: zenith, state: board({ aiBattlefield: [bears] }) });
    expect(muts).toContainEqual(expect.objectContaining({ type: 'ADD_COUNTER', cardId: bears.instanceId, counterType: '-1/-1', amount: 2 }));
  });
  it('Hangarback Walker dies with three counters: three flying Thopters, off its last known counters', () => {
    const walker = card('Hangarback Walker', 'player', { counters: { '+1/+1': 3 } });
    const trigger = abilityOf(walker, a => a.kind === 'triggered');
    const done = run(board({ playerGraveyard: [walker] }), walker, trigger);
    const thopters = tokens(done, 'player');
    expect(thopters).toHaveLength(3);
    expect(thopters.every(t => /flying/i.test(t.rulesText) && t.name === 'Thopter Token')).toBe(true);
  });
  it('Assemble the Legion: the muster counter lands first, then a Soldier for each (read as it applies)', () => {
    const legion = card('Assemble the Legion', 'player', { counters: { muster: 2 } });
    const trigger = abilityOf(legion, a => a.kind === 'triggered');
    const muts = toMutations(trigger, { controller: 'player', sourceCard: legion, state: board({ playerBattlefield: [legion] }) });
    expect(muts.map(m => m.type)).toEqual(['ADD_COUNTER', 'COUNT_SIZED']);
    const done = run(board({ playerBattlefield: [legion] }), legion, trigger);
    expect(find(done, legion.instanceId).counters.muster).toBe(3);
    expect(tokens(done, 'player')).toHaveLength(3);
    expect(tokens(done, 'player').every(t => /haste/i.test(t.rulesText))).toBe(true);
  });
  it('Twitching Doll sacrificed with three nest counters makes three Spiders; Crowded Crypt four Zombies with decayed', () => {
    const doll = card('Twitching Doll', 'player', { counters: { nest: 3 } });
    const spiders = abilityOf(doll, a => a.kind === 'activated' && kinds(a).includes('token'));
    const afterDoll = run(board({ playerGraveyard: [doll] }), doll, spiders);
    expect(tokens(afterDoll, 'player')).toHaveLength(3);
    const crypt = card('Crowded Crypt', 'player', { counters: { corpse: 4 } });
    const zombies = abilityOf(crypt, a => a.kind === 'activated' && kinds(a).includes('token'));
    const afterCrypt = run(board({ playerGraveyard: [crypt] }), crypt, zombies);
    expect(tokens(afterCrypt, 'player')).toHaveLength(4);
    expect(tokens(afterCrypt, 'player').every(t => /decayed/i.test(t.rulesText))).toBe(true);
  });
  it('X mana of one colour is sized by the board, and an X this cannot read makes none', () => {
    const total = opts => (opts?.options || opts || []).map(o => Object.values(o.bundle || {}).reduce((n, v) => n + v, 0));
    const weaver = card('Sanctum Weaver');
    expect(total(getManaProduction(weaver, { battlefield: [weaver, card('Night of the Sweets\' Revenge'), card('Assemble the Legion')] }))).toEqual([3, 3, 3, 3, 3]);
    const gate = card("Baldur's Gate");
    // (its other ability is "{T}: Add {C}.")
    expect(total(getManaProduction(gate, { battlefield: [gate, card('Azorius Guildgate'), card('Basilisk Gate')] })).filter(n => n !== 1)).toEqual([2, 2, 2, 2, 2]);
    const adherent = card('Arbor Adherent');
    // (its other ability is "{T}: Add one mana of any color.")
    expect(total(getManaProduction(adherent, { battlefield: [adherent, card('Shivan Dragon'), card('Grizzly Bears')] })).filter(n => n !== 1)).toEqual([5, 5, 5, 5, 5]);
    const kami = card('Kami of Whispered Hopes', 'player', { counters: { '+1/+1': 2 } });
    const withKami = board({ playerBattlefield: [kami, card('Glorious Anthem')] });
    const kamiPower = effectiveStats(withKami, kami).power;
    expect(total(getManaProduction(kami, { battlefield: withKami.playerBattlefield, staticsMap: computeStatics(withKami) }))[0]).toBe(kamiPower);
    const core = { ...card('Matzalantli, the Great Door // The Core'), transformFaceIndex: 1 };
    const coreFace = { ...core, ...core.cardFaces?.[1] };
    expect(total(getManaProduction(coreFace, { battlefield: [coreFace] })).length).toBe(0);
  });
  it('Cabal Stronghold adds {B} for each BASIC Swamp only', () => {
    const stronghold = card('Cabal Stronghold');
    const opts = getManaProduction(stronghold, { battlefield: [stronghold, card('Swamp'), card('Snow-Covered Swamp'), card('Urborg, Tomb of Yawgmoth'), card('Sheltered Thicket')] });
    const b = (opts?.options || opts || []).map(o => o.bundle?.B || 0);
    expect(b).toContain(2);
  });
  it('Descent into Avernus: two counters more, then each live seat gets that many Treasures and that much damage — one read', () => {
    const descent = card('Descent into Avernus', 'player', { counters: { descent: 2 } });
    const trigger = abilityOf(descent, a => a.kind === 'triggered');
    const s = board({ playerBattlefield: [descent] });
    const muts = toMutations(trigger, { controller: 'player', sourceCard: descent, state: s });
    expect(muts.filter(m => m.type === 'COUNT_SIZED')).toHaveLength(1);
    const done = run(s, descent, trigger);
    expect(find(done, descent.instanceId).counters.descent).toBe(4);
    for (const seat of ['player', 'ai', 'ai2', 'ai3']) {
      expect(tokens(done, seat, 'Treasure Token')).toHaveLength(4);
      expect(done[seat + 'Life']).toBe(s[seat + 'Life'] - 4);
    }
  });
});

describe('137: tokens sized by a count', () => {
  it("Brass's Bounty: a Treasure for each land you control", () => {
    const bounty = card("Brass's Bounty"), s = board({ playerBattlefield: many('Mountain', 6) });
    expect(tokens(run(s, bounty, spellOf(bounty)), 'player', 'Treasure Token')).toHaveLength(6);
  });
  it('Elven Ambush and Elvish Promenade: an Elf Warrior for each Elf, a Changeling included', () => {
    const s = board({ playerBattlefield: [card('Llanowar Elves'), card('Elvish Mystic'), card('Changeling Outcast'), card('Grizzly Bears')] });
    for (const name of ['Elven Ambush', 'Elvish Promenade']) {
      const spell = card(name);
      expect(tokens(run(s, spell, spellOf(spell)), 'player')).toHaveLength(3);
    }
  });
  it("Garruk's −6: a Wurm for each land; Avenger of Zendikar a Plant; Phylath a Plant for each BASIC land", () => {
    const garruk = card('Garruk, Primal Hunter', 'player', { counters: { loyalty: 6 } });
    const minus = abilityOf(garruk, a => a.kind === 'loyalty' && /−6/.test(a.raw));
    const s = board({ playerBattlefield: [garruk, ...many('Forest', 4), card('Sheltered Thicket')] });
    expect(tokens(run(s, garruk, minus), 'player', 'Wurm Token')).toHaveLength(5);
    const avenger = card('Avenger of Zendikar');
    expect(tokens(run(s, avenger, abilityOf(avenger, a => a.kind === 'triggered' && /enters/.test(a.trigger))), 'player')).toHaveLength(5);
    const phylath = card('Phylath, World Sculptor');
    expect(tokens(run(s, phylath, abilityOf(phylath, a => a.kind === 'triggered' && /enters/.test(a.trigger))), 'player')).toHaveLength(4);
  });
  it("Mycoloth's upkeep and Hooded Hydra's death: one per +1/+1 counter", () => {
    const mycoloth = card('Mycoloth', 'player', { counters: { '+1/+1': 4 } });
    const upkeep = abilityOf(mycoloth, a => a.kind === 'triggered');
    expect(tokens(run(board({ playerBattlefield: [mycoloth] }), mycoloth, upkeep), 'player', 'Saproling Token')).toHaveLength(4);
    const hydra = card('Hooded Hydra', 'player', { counters: { '+1/+1': 3 } });
    const dies = abilityOf(hydra, a => a.kind === 'triggered' && /dies/.test(a.trigger));
    expect(tokens(run(board({ playerGraveyard: [hydra] }), hydra, dies), 'player', 'Snake Token')).toHaveLength(3);
  });
  it('Thalisse: a flying Spirit for each token created this turn, and the tally grows', () => {
    const thalisse = card('Thalisse, Reverent Medium'), end = abilityOf(thalisse, a => a.kind === 'triggered');
    const s = board({ playerBattlefield: [thalisse], tokensCreatedThisTurn: { player: 3, ai: 0, ai2: 0, ai3: 0 } });
    const done = run(s, thalisse, end);
    expect(tokens(done, 'player')).toHaveLength(3);
    expect(tokens(done, 'player').every(t => /flying/i.test(t.rulesText))).toBe(true);
    expect(done.tokensCreatedThisTurn.player).toBe(6);
  });
  it('The Battle of Bywater: the Foods count the creatures that survived the wipe', () => {
    const battle = card('The Battle of Bywater');
    const s = board({ playerBattlefield: [card('Shivan Dragon'), card('Grizzly Bears'), card('Ghalta, Primal Hunger', 'player', { keywords: ['indestructible'], rulesText: 'Indestructible' })] });
    const muts = toMutations(spellOf(battle), { controller: 'player', sourceCard: battle, state: s });
    expect(muts.map(m => m.type)).toContain('COUNT_SIZED');
    const done = run(s, battle, spellOf(battle));
    expect(names(done.playerGraveyard)).toContain('Shivan Dragon');
    expect(tokens(done, 'player', 'Food Token')).toHaveLength(2);
  });
  it('Jacked Rabbit: Rabbits equal to its power; Elenda: Vampires equal to her last known power', () => {
    const rabbit = card('Jacked Rabbit', 'player', { counters: { '+1/+1': 3 } });
    const attack = abilityOf(rabbit, a => a.kind === 'triggered' && /attacks/.test(a.trigger));
    const s = board({ playerBattlefield: [rabbit] });
    expect(tokens(run(s, rabbit, attack), 'player')).toHaveLength(effectiveStats(s, rabbit).power);
    const elenda = card('Elenda, the Dusk Rose', 'player', { counters: { '+1/+1': 4 } });
    const dies = abilityOf(elenda, a => a.kind === 'triggered' && /dies/.test(a.trigger) && /Elenda dies/i.test(a.trigger));
    const lifelinkers = tokens(run(board({ playerGraveyard: [elenda] }), elenda, dies), 'player');
    expect(lifelinkers).toHaveLength(5);
    expect(lifelinkers.every(t => /lifelink/i.test(t.rulesText))).toBe(true);
  });
  it('the other "for each" mints keep their own shapes', () => {
    expect(kinds(spellOf(card('Second Harvest')))).toEqual(['tokenCopyEachToken']);
    expect(kinds(spellOf(card("Ezuri's Predation")))).toEqual(['tokensFightOpponents']);
    expect(abilityOf(card('Adeline, Resplendent Cathar'), a => a.kind === 'triggered').effects[0]).toMatchObject({ kind: 'token', perOpponent: true });
    // EDHREC cluster 306 — the opponents' poison counters are a count now.
    expect(abilityOf(card('Phyrexian Swarmlord'), a => a.kind === 'triggered').effects[0]).toMatchObject({ kind: 'token', amount: 'X', xFrom: { kind: 'opponentsPlayerCounter', counterType: 'poison' } });
  });
});

describe('137: damage, life and mill sized by a count', () => {
  it('Kabira Takedown: damage equal to your creatures, and the practice seat aims it at an opponent', () => {
    const takedown = card('Kabira Takedown // Kabira Plateau', 'ai'), dragon = card('Shivan Dragon');
    const spell = spellOf(takedown);
    expect(spell.effects[0]).toMatchObject({ kind: 'damage', amount: 'X', target: 'target creature or planeswalker' });
    const s = board({ activePlayer: 'ai', aiBattlefield: [card('Grizzly Bears', 'ai'), card('Llanowar Elves', 'ai'), card('Wood Elves', 'ai')], playerBattlefield: [dragon] });
    const muts = toMutations(spell, { controller: 'ai', sourceCard: takedown, state: s, targetId: dragon.instanceId });
    expect(muts).toContainEqual(expect.objectContaining({ type: 'DAMAGE_CREATURE', cardId: dragon.instanceId, amount: 3 }));
  });
  it('Consuming Corruption: X to the target and X life, one X', () => {
    const corruption = card('Consuming Corruption'), dragon = card('Shivan Dragon', 'ai');
    const spell = spellOf(corruption);
    expect(spell.effects.map(e => e.sharedX)).toEqual(['damageAndGain', 'damageAndGain']);
    const s = board({ playerBattlefield: many('Swamp', 3), aiBattlefield: [dragon] });
    const done = run(s, corruption, spell, 'player', { targetId: dragon.instanceId });
    expect(find(done, dragon.instanceId).damageMarked).toBe(3);
    expect(done.playerLife).toBe(s.playerLife + 3);
  });
  it('Arabella: X to each opponent and X life, X her creatures with power 2 or less (herself included)', () => {
    const arabella = card('Arabella, Abandoned Doll'), attack = abilityOf(arabella, a => a.kind === 'triggered');
    const s = board({ playerBattlefield: [arabella, card('Grizzly Bears'), card('Shivan Dragon')] });
    const done = run(s, arabella, attack);
    expect(done.playerLife).toBe(s.playerLife + 2);
    for (const seat of ['ai', 'ai2', 'ai3']) expect(done[seat + 'Life']).toBe(s[seat + 'Life'] - 2);
  });
  it('The Water Crystal: each opponent mills cards equal to your hand', () => {
    const crystal = card('The Water Crystal'), mill = abilityOf(crystal, a => a.kind === 'activated');
    const s = board({ playerBattlefield: [crystal], playerHand: many('Island', 4), aiLibrary: many('Island', 10, 'ai'), ai2Library: many('Island', 10, 'ai2'), ai3Library: many('Island', 10, 'ai3') });
    const done = run(s, crystal, mill);
    for (const seat of ['ai', 'ai2', 'ai3']) expect(done[seat + 'Graveyard'].length).toBeGreaterThanOrEqual(4);
  });
  it('Tomb of the Spirit Dragon counts colorless creatures; Freyalise green creatures; Regal Force too', () => {
    const tomb = card('Tomb of the Spirit Dragon'), gain = abilityOf(tomb, a => a.kind === 'activated' && /life/.test(a.raw));
    const s = board({ playerBattlefield: [tomb, card('Ornithopter'), card('Solemn Simulacrum'), card('Grizzly Bears')] });
    expect(run(s, tomb, gain).playerLife).toBe(s.playerLife + 2);
    const freyalise = card("Freyalise, Llanowar's Fury", 'player', { counters: { loyalty: 6 } });
    const minus = abilityOf(freyalise, a => a.kind === 'loyalty' && /−6/.test(a.raw));
    const green = board({ playerBattlefield: [freyalise, card('Llanowar Elves'), card('Grizzly Bears'), card('Shivan Dragon')], playerLibrary: many('Island', 5) });
    expect(run(green, freyalise, minus).playerHand).toHaveLength(2);
    const force = card('Regal Force');
    expect(run({ ...green, playerBattlefield: [...green.playerBattlefield, force] }, force, abilityOf(force, a => a.kind === 'triggered')).playerHand).toHaveLength(3);
  });
  it('One with the Machine: no artifact is a logged X=0; Sol Ring and Solemn Simulacrum draw 4', () => {
    const one = card('One with the Machine');
    const none = toMutations(spellOf(one), { controller: 'player', sourceCard: one, state: board({}) });
    expect(none).toEqual([expect.objectContaining({ type: 'LOG_MESSAGE', message: expect.stringMatching(/X=0/) })]);
    const s = board({ playerBattlefield: [card('Sol Ring'), card('Solemn Simulacrum')], playerLibrary: many('Island', 6) });
    expect(run(s, one, spellOf(one)).playerHand).toHaveLength(4);
  });
  it('Vivi Ornitier: the counter on it, then its damage — the damage template no longer swallows the counter', () => {
    const vivi = card('Vivi Ornitier'), cast = abilityOf(vivi, a => a.kind === 'triggered');
    expect(kinds(cast)).toEqual(['counter', 'damage']);
    const s = board({ playerBattlefield: [vivi] });
    const done = run(s, vivi, cast);
    expect(find(done, vivi.instanceId).counters['+1/+1']).toBe(1);
    for (const seat of ['ai', 'ai2', 'ai3']) expect(done[seat + 'Life']).toBe(s[seat + 'Life'] - 1);
  });
  it('what stays unread: Caesar\'s reflexive sacrifice, the quoted token triggers', () => {
    // EDHREC cluster 392 — Alchemist's Talent's Treasure condition is read now (engine/treasureMana.js).
    const talent = abilityOf(card("Alchemist's Talent"), a => /mana from a Treasure/.test(a.raw));
    expect(kinds(talent)).toEqual(['damage']);
    expect(talent.interveningIf).toEqual({ kind: 'treasureManaSpent' });
    expect(kinds(spellOf(card('Circle of Power')) || { effects: [{ kind: 'unparsed' }] })).not.toContain('damage');
    expect(kinds(abilityOf(card("Astarion's Thirst"), a => a.kind === 'spell'))).toContain('unparsed');
    expect(kinds(abilityOf(card('Syr Konrad, the Grim'), a => a.kind === 'triggered'))).toEqual(['damage']);
    expect(kinds(abilityOf(card('Vigor'), a => /for each 1 damage/.test(a.raw)))).not.toContain('counter');
  });
});

describe('137: pumps sized by a count, and a doubled power', () => {
  it('Basilisk Gate: target creature gets +X/+X, X the Gates you control', () => {
    const gate = card('Basilisk Gate'), bears = card('Grizzly Bears'), pump = abilityOf(gate, a => a.kind === 'activated' && /\+X/.test(a.raw));
    const s = board({ playerBattlefield: [gate, card('Azorius Guildgate'), card("Baldur's Gate"), bears] });
    const done = run(s, gate, pump, 'player', { targetId: bears.instanceId });
    expect(effectiveStats(done, find(done, bears.instanceId))).toMatchObject({ power: 5, toughness: 5 });
  });
  it("Night of the Sweets' Revenge and Tyvar: creatures you control get +X/+X, read before the pump", () => {
    const night = card("Night of the Sweets' Revenge"), bears = card('Grizzly Bears');
    const food = { ...card('Grizzly Bears'), name: 'Food', typeLine: 'Token Artifact — Food', isToken: true, power: undefined, toughness: undefined, rulesText: '' };
    const s = board({ playerBattlefield: [night, bears, food, { ...food, instanceId: 'food2' }] });
    const done = run(s, night, abilityOf(night, a => a.kind === 'activated' && /\+X/.test(a.raw)));
    expect(effectiveStats(done, find(done, bears.instanceId)).power).toBe(4);
    const tyvar = card('Tyvar, the Pummeler'), dragon = card('Shivan Dragon');
    const t = board({ playerBattlefield: [tyvar, dragon, card('Grizzly Bears')] });
    const pumped = run(t, tyvar, abilityOf(tyvar, a => a.kind === 'activated' && /\+X/.test(a.raw)));
    expect(effectiveStats(pumped, find(pumped, dragon.instanceId)).power).toBe(10);
  });
  it("Olivia's Wrath: each non-Vampire creature gets -X/-X; a Changeling is a Vampire and is spared", () => {
    const wrath = card("Olivia's Wrath"), bears = card('Grizzly Bears', 'ai'), changeling = card('Changeling Outcast', 'ai');
    const s = board({ playerBattlefield: [card('Cordial Vampire'), card('Vampire Nighthawk')], aiBattlefield: [bears, changeling] });
    const done = run(s, wrath, spellOf(wrath));
    expect(names(done.aiGraveyard)).toContain('Grizzly Bears');
    expect(find(done, changeling.instanceId)).toBeTruthy();
  });
  it('Mutilate: all creatures -1/-1 for each Swamp, a phased-out Swamp not counted', () => {
    const mutilate = card('Mutilate'), dragon = card('Shivan Dragon', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = board({ playerBattlefield: [...many('Swamp', 3), card('Swamp', 'player', { phasedOut: true })], aiBattlefield: [dragon, bears] });
    const done = run(s, mutilate, spellOf(mutilate));
    expect(effectiveStats(done, find(done, dragon.instanceId))).toMatchObject({ power: 2, toughness: 2 });
    expect(names(done.aiGraveyard)).toContain('Grizzly Bears');
  });
  it('Summon: Titan III — another target creature you control gains trample and gets +X/+X; Titan itself is not a legal target', () => {
    const titan = card('Summon: Titan'), bears = card('Grizzly Bears');
    const chapter = abilityOf(titan, a => /^III/.test(a.raw || ''));
    expect(chapter.effects[0]).toMatchObject({ kind: 'targetPumpGrant', target: 'another creature you control', power: 'X', toughness: 'X' });
    const s = board({ playerBattlefield: [titan, bears, ...many('Forest', 3)] });
    const spec = triggerTargetSpec(chapter, titan), statics = computeStatics(s);
    expect(spec.legal(titan, statics, s)).toBe(false);
    expect(spec.legal(bears, statics, s)).toBe(true);
    const done = run(s, titan, chapter, 'player', { targetId: bears.instanceId });
    const pumped = find(done, bears.instanceId);
    expect(effectiveStats(done, pumped).power).toBe(5);
    expect(hasKeywordWithStatics(pumped, 'trample', computeStatics(done))).toBe(true);
  });
  it('Fists of Flame: its own draw counts (read as the pump applies): +2/+0 after one earlier draw, and trample', () => {
    const fists = card('Fists of Flame'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears], playerLibrary: many('Island', 3), drawsThisTurn: { player: 1, ai: 0, ai2: 0, ai3: 0 } });
    const muts = toMutations(spellOf(fists), { controller: 'player', sourceCard: fists, state: s, targetId: bears.instanceId });
    expect(muts.map(m => m.type)).toEqual(['DRAW_CARDS', 'COUNT_SIZED']);
    const done = applyMutations(s, muts, 'player', ctx);
    expect(effectiveStats(done, find(done, bears.instanceId))).toMatchObject({ power: 4, toughness: 2 });
    expect(hasKeywordWithStatics(find(done, bears.instanceId), 'trample', computeStatics(done))).toBe(true);
  });
  it("Xenagos: +X/+X where X is the TARGET's power, and haste; a negative power gives +0", () => {
    const xenagos = card('Xenagos, God of Revels'), dragon = card('Shivan Dragon');
    const trigger = abilityOf(xenagos, a => a.kind === 'triggered');
    expect(trigger.effects[0]).toMatchObject({ kind: 'targetPumpGrant', xFrom: { kind: 'targetPower' } });
    const done = run(board({ playerBattlefield: [xenagos, dragon] }), xenagos, trigger, 'player', { targetId: dragon.instanceId });
    expect(effectiveStats(done, find(done, dragon.instanceId))).toMatchObject({ power: 10, toughness: 10 });
    const shrunk = card('Grizzly Bears', 'player', { tempPower: -3 });
    const flat = run(board({ playerBattlefield: [xenagos, shrunk] }), xenagos, trigger, 'player', { targetId: shrunk.instanceId });
    expect(effectiveStats(flat, find(flat, shrunk.instanceId)).toughness).toBe(effectiveStats(board({ playerBattlefield: [shrunk] }), shrunk).toughness);
  });
  it('Bulk Up and Unleash Fury double a power; Legion Leadership adds first strike; The Skullspore Nexus does it for {2}', () => {
    for (const name of ['Bulk Up', 'Unleash Fury']) {
      const spell = card(name), dragon = card('Shivan Dragon');
      const done = run(board({ playerBattlefield: [dragon] }), spell, spellOf(spell), 'player', { targetId: dragon.instanceId });
      expect(effectiveStats(done, find(done, dragon.instanceId))).toMatchObject({ power: 10, toughness: 5 });
    }
    const leadership = card('Legion Leadership // Legion Stronghold'), bears = card('Grizzly Bears');
    expect(kinds(spellOf(leadership))).toEqual(['doublePower', 'grantKeywordsIt']);
    const led = run(board({ playerBattlefield: [bears] }), leadership, spellOf(leadership), 'player', { targetId: bears.instanceId });
    expect(effectiveStats(led, find(led, bears.instanceId)).power).toBe(4);
    expect(hasKeywordWithStatics(find(led, bears.instanceId), 'first strike', computeStatics(led))).toBe(true);
    const nexus = card('The Skullspore Nexus'), ability = abilityOf(nexus, a => a.kind === 'activated');
    const n = run(board({ playerBattlefield: [nexus, bears] }), nexus, ability, 'player', { targetId: bears.instanceId });
    expect(effectiveStats(n, find(n, bears.instanceId)).power).toBe(4);
  });
  it("Two-Handed Axe doubles the equipped attacker; Tifa her own power; Thrakkus each Dragon, a Changeling included", () => {
    const axe = card('Two-Handed Axe // Sweeping Cleave'), dragon = card('Shivan Dragon');
    const axed = { ...axe, attachedTo: dragon.instanceId };
    const attack = abilityOf(axe, a => a.kind === 'triggered');
    const a = run(board({ playerBattlefield: [dragon, axed] }), axed, attack, 'player', { subject: dragon });
    expect(effectiveStats(a, find(a, dragon.instanceId)).power).toBe(10);
    const tifa = card('Tifa Lockhart', 'player', { counters: { '+1/+1': 2 } });
    const t = run(board({ playerBattlefield: [tifa] }), tifa, abilityOf(tifa, a => a.kind === 'triggered'));
    expect(effectiveStats(t, find(t, tifa.instanceId)).power).toBe(2 * effectiveStats(board({ playerBattlefield: [tifa] }), tifa).power);
    const thrakkus = card('Thrakkus the Butcher'), changeling = card('Changeling Outcast'), bears = card('Grizzly Bears');
    const th = run(board({ playerBattlefield: [thrakkus, dragon, changeling, bears] }), thrakkus, abilityOf(thrakkus, a => a.kind === 'triggered'));
    expect(effectiveStats(th, find(th, dragon.instanceId)).power).toBe(10);
    expect(effectiveStats(th, find(th, changeling.instanceId)).power).toBe(2);
    expect(effectiveStats(th, find(th, bears.instanceId)).power).toBe(2);
  });
  // EDHREC cluster 268 — Liliana of the Dark Realms' −3 is read now: the
  // sign is its rung's question (resolution.js), the X the Swamp count.
  it('a negative power doubled goes further down (CR 701.9); Liliana of the Dark Realms −3 is a choice of sign', () => {
    const bulk = card('Bulk Up'), weak = card('Grizzly Bears', 'player', { tempPower: -4 });
    const s = board({ playerBattlefield: [weak] });
    const before = effectiveStats(s, weak).power;
    const done = run(s, bulk, spellOf(bulk), 'player', { targetId: weak.instanceId });
    expect(effectiveStats(done, find(done, weak.instanceId)).power).toBe(2 * before);
    expect(kinds(abilityOf(card('Liliana of the Dark Realms'), a => a.kind === 'loyalty' && /−3/.test(a.raw)))).toEqual(['pumpOrShrinkX']);
  });
});

describe('137: COUNT_SIZED, the count read as it applies', () => {
  const legion = () => card('Assemble the Legion', 'player', { counters: { muster: 1 } });
  const wrapped = (source, s) => toMutations(abilityOf(source, a => a.kind === 'triggered'), { controller: 'player', sourceCard: source, state: s }).find(m => m.type === 'COUNT_SIZED');
  it('scales only the fields the count sizes: the Soldier stays a 1/1', () => {
    const source = legion(), s = board({ playerBattlefield: [source] });
    const m = wrapped(source, s);
    expect(m.parts).toHaveLength(1);
    expect(m.parts[0].scale).toEqual({ amount: 1 });
    const done = applyMutations({ ...s, playerBattlefield: [{ ...source, counters: { muster: 4 } }] }, [m], 'player', ctx);
    expect(tokens(done, 'player')).toHaveLength(4);
    expect(tokens(done, 'player').every(t => Number(t.power) === 1 && Number(t.toughness) === 1)).toBe(true);
  });
  it('a count of zero is logged, and an unreadable one applies nothing', () => {
    const source = legion(), s = board({ playerBattlefield: [source] });
    const m = wrapped(source, s);
    const zero = applyMutations({ ...s, playerBattlefield: [{ ...source, counters: {} }] }, [m], 'player', ctx);
    expect(tokens(zero, 'player')).toHaveLength(0);
    expect(zero.logHistory.join('\n')).toMatch(/X=0/);
    const unread = applyMutations(s, [{ ...m, xFrom: { kind: 'selfCounters', counterType: 'muster', on: 'Some Other Card' } }], 'player', ctx);
    expect(tokens(unread, 'player')).toHaveLength(0);
    expect(unread.logHistory.join('\n')).toMatch(/cannot be read/);
  });
  it('a saved continuation holding one is checked: shape, no nesting, a live count, at most eight parts, finite units', () => {
    const grisly = { ...digFixture.cards.find(c => c.name === 'Grisly Salvage'), instanceId: 'grisly', owner: 'player', counters: {} };
    const library = ['Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Island']
      .map((n, i) => ({ ...digFixture.cards.find(c => c.name === n), instanceId: `lib_${i}`, owner: 'player', counters: {} }));
    const s = human(board({ playerLibrary: library, stack: [{ instanceId: 'st_grisly', controller: 'player', card: grisly }] }), 'player');
    const parked = resolveScriptedItem(s, s.stack[0], ctx).state, req = parked.pendingResolutionChoice;
    const source = legion(), m = wrapped(source, board({ playerBattlefield: [source] }));
    const withStep = mutation => ({ ...parked, pendingResolutionChoice: { ...req, payload: { ...req.payload, continuations: [{ controller: 'player', mutations: [mutation] }] } } });
    expect(canRestorePendingRequests(withStep(m))).toBe(true);
    expect(canRestorePendingRequests(withStep({ ...m, parts: [{ mutation: m, scale: {} }] }))).toBe(false);
    expect(canRestorePendingRequests(withStep({ ...m, xFrom: { kind: 'costPaid.sacrificed' } }))).toBe(false);
    expect(canRestorePendingRequests(withStep({ ...m, parts: Array(9).fill(m.parts[0]) }))).toBe(false);
    expect(canRestorePendingRequests(withStep({ ...m, parts: [{ ...m.parts[0], scale: { amount: Infinity } }] }))).toBe(false);
  });
});

describe('137: the three seats', () => {
  const aiTurn = over => board({ activePlayer: 'ai', priorityPlayer: 'ai', ...over });
  const activates = (st, source) => (generateDummyActions(st).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === source.instanceId);
  const casts = (st, spell) => (generateDummyActions(st).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === spell.instanceId);
  it("the practice seat does not spend Garruk's −6 or Night of the Sweets' Revenge on a count of zero", () => {
    const garruk = card('Garruk, Primal Hunter', 'ai', { counters: { loyalty: 7 } });
    const minusSix = abilityOf(garruk, a => a.kind === 'loyalty' && /−6/.test(a.raw));
    const noLands = aiTurn({ aiBattlefield: [garruk] });
    expect(generateDummyActions(noLands).actions.some(a => a.abilityId === minusSix.id)).toBe(false);
    const night = card("Night of the Sweets' Revenge", 'ai');
    expect(activates(aiTurn({ aiBattlefield: [night, ...many('Forest', 7, 'ai'), card('Grizzly Bears', 'ai')] }), night)).toBe(false);
  });
  it('the practice seat casts Mutilate only when it kills more of their creatures than its own', () => {
    const mutilate = card('Mutilate', 'ai');
    const theirs = aiTurn({ aiHand: [mutilate], aiBattlefield: many('Swamp', 4, 'ai'), playerBattlefield: many('Grizzly Bears', 3) });
    expect(casts(theirs, mutilate)).toBeTruthy();
    const mine = aiTurn({ aiHand: [mutilate], aiBattlefield: [...many('Swamp', 4, 'ai'), ...many('Grizzly Bears', 3, 'ai')], playerBattlefield: [card('Grizzly Bears')] });
    expect(casts(mine, mutilate)).toBeFalsy();
  });
  it('the practice seat casts Bulk Up on its own attack-ready creature in its first main phase, not after combat', () => {
    const bulk = card('Bulk Up', 'ai'), ready = card('Grizzly Bears', 'ai'), sick = card('Shivan Dragon', 'ai', { summoningSickness: true });
    const field = [...many('Mountain', 2, 'ai'), ready, sick];
    const cast = casts(aiTurn({ aiHand: [bulk], aiBattlefield: field }), bulk);
    expect(cast?.targetCardId).toBe(ready.instanceId);
    // After combat, or with nothing that can attack, it keeps the card.
    expect(casts(aiTurn({ currentPhase: 'main2', aiHand: [bulk], aiBattlefield: field }), bulk)).toBeFalsy();
    expect(casts(aiTurn({ aiHand: [bulk], aiBattlefield: [...many('Mountain', 2, 'ai'), sick] }), bulk)).toBeFalsy();
  });
  it('the practice seat aims Kabira Takedown at an opponent, never its own creature', () => {
    const takedown = card('Kabira Takedown // Kabira Plateau', 'ai'), dragon = card('Shivan Dragon');
    const own = [card('Grizzly Bears', 'ai'), card('Wood Elves', 'ai'), ...many('Plains', 2, 'ai')];
    // (its land drop spent, so the modal card is cast rather than played)
    const cast = casts(aiTurn({ aiHand: [takedown], aiBattlefield: own, playerBattlefield: [dragon], landsPlayedThisTurn: 1 }), takedown);
    expect(cast?.targetCardId).toBe(dragon.instanceId);
  });
  it('the model is told the count now, on the card and on its ability row; Bulk Up needs a target', () => {
    const gate = card('Basilisk Gate', 'ai'), bounty = card("Brass's Bounty", 'ai');
    const s = aiTurn({ aiBattlefield: [gate, card('Azorius Guildgate', 'ai'), card("Baldur's Gate", 'ai'), ...many('Island', 2, 'ai'), card('Grizzly Bears', 'ai')], aiHand: [bounty] });
    const text = compileGameStatePrompt(twoSeatState({ ...s, seats: undefined }), 'jace');
    expect(text).toMatch(/Basilisk Gate[\s\S]*?Now: X = 3 now \(gates you control\)/);
    expect(text).toMatch(/Brass's Bounty[\s\S]*?Now: X = 5 now \(land you control\)/);
    expect(text).toMatch(/\[abilityId: [^\]]+\] on \[ID: [^\]]+\] "Basilisk Gate"[^\n]*\[X = 3 now/);
    const bulk = card('Bulk Up', 'ai'), bears = card('Grizzly Bears', 'ai');
    const mountains = many('Mountain', 2, 'ai');
    const withBulk = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', aiHand: [bulk], aiBattlefield: [bears, ...mountains] });
    expect(validateAiAction(withBulk, { type: 'CAST_SPELL', cardId: bulk.instanceId, targetCardId: mountains[0].instanceId }).ok).toBe(false);
    expect(validateAiAction(withBulk, { type: 'CAST_SPELL', cardId: bulk.instanceId, targetCardId: bears.instanceId }).ok).toBe(true);
  });
  it("the human's card menu says the count: Basilisk Gate's ability, Brass's Bounty's cast", () => {
    const gate = card('Basilisk Gate'), bounty = card("Brass's Bounty");
    const s = human(board({ playerBattlefield: [gate, card('Azorius Guildgate'), ...many('Mountain', 3)], playerHand: [bounty] }), 'player');
    const items = m => m.sections.flatMap(x => x.items);
    const gateMenu = items(cardMenuModel(s, { card: gate, zone: 'battlefield' }));
    expect(gateMenu.find(i => /\+X/.test(i.detail || ''))?.detail).toMatch(/X = 2 now \(gates you control\)/);
    const bountyMenu = items(cardMenuModel(s, { card: bounty, zone: 'hand' }));
    // Both Gates are lands too: five.
    expect(bountyMenu.find(i => i.key === 'cast')?.detail).toMatch(/X = 5 now \(land you control\)/);
  });
});

describe('137: found in review', () => {
  it('a late-bound draw counts once, not squared (a draw for each green creature after a token mint)', () => {
    // No printed card reaches this pair yet; the two atoms are real ones:
    // Brass's Bounty's Treasures, then Regal Force's draw.
    const bounty = card("Brass's Bounty"), force = card('Regal Force');
    const ability = { kind: 'spell', effects: [...spellOf(bounty).effects, ...abilityOf(force, a => a.kind === 'triggered').effects] };
    for (const green of [2, 3]) {
      const s = board({ playerBattlefield: [...many('Llanowar Elves', green), card('Forest')], playerLibrary: many('Island', 12) });
      const muts = toMutations(ability, { controller: 'player', sourceCard: bounty, state: s });
      expect(muts.map(m => m.type)).toEqual(['CREATE_TOKEN', 'COUNT_SIZED']);
      expect(run(s, bounty, ability).playerHand).toHaveLength(green);
    }
  });
  it("Elenda's Vampires count her last known power, an anthem included", () => {
    const elenda = card('Elenda, the Dusk Rose', 'player', { counters: { '+1/+1': 4 } });
    const s = board({ playerBattlefield: [elenda, card('Glorious Anthem')] });
    expect(effectiveStats(s, elenda).power).toBe(6);
    const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: elenda.instanceId, to: 'graveyard' }], 'player', ctx);
    const item = died.stack.find(i => /Elenda/.test(i.card.name) && /dies/i.test(i.card.ability?.trigger || ''));
    expect(item).toBeTruthy();
    const done = run(died, item.card.originalCard, item.card.ability);
    expect(tokens(done, 'player')).toHaveLength(6);
  });
  it('a count of zero still grants what X does not size: Fists of Flame gives trample at +0/+0', () => {
    const fists = card('Fists of Flame'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears], playerLibrary: many('Island', 3), drawsThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 } });
    const wrapper = toMutations(spellOf(fists), { controller: 'player', sourceCard: fists, state: s, targetId: bears.instanceId }).find(m => m.type === 'COUNT_SIZED');
    const done = applyMutations(s, [wrapper], 'player', ctx);
    expect(effectiveStats(done, find(done, bears.instanceId)).power).toBe(2);
    expect(hasKeywordWithStatics(find(done, bears.instanceId), 'trample', computeStatics(done))).toBe(true);
  });
  it('the practice seat still casts The Battle of Bywater with no creature of its own: the wipe is worth it', () => {
    const battle = card('The Battle of Bywater', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [battle], aiBattlefield: many('Plains', 5, 'ai'), playerBattlefield: many('Shivan Dragon', 2) });
    expect((generateDummyActions(s).actions || []).some(a => a.type === 'CAST_SPELL' && a.cardId === battle.instanceId)).toBe(true);
  });
  it("the practice seat aims Basilisk Gate's pump at a creature that can attack, not its summoning-sick best", () => {
    const gate = card('Basilisk Gate', 'ai'), bears = card('Grizzly Bears', 'ai'), dragon = card('Shivan Dragon', 'ai', { summoningSickness: true });
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [gate, card('Azorius Guildgate', 'ai'), ...many('Island', 2, 'ai'), bears, dragon] });
    const act = (generateDummyActions(s).actions || []).find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === gate.instanceId);
    expect(act?.targetCardId).toBe(bears.instanceId);
  });
  it("the model's note for a card it may cast from another seat's exile counts from its own seat", () => {
    const bounty = card("Brass's Bounty", 'player', { castPermission: { by: 'ai' } });
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', playerExile: [bounty],
      aiBattlefield: many('Mountain', 6, 'ai'), playerBattlefield: many('Forest', 2) });
    expect(compileGameStatePrompt(s, 'jace')).toMatch(/Brass's Bounty[\s\S]*?Now: X = 6 now/);
  });
});
