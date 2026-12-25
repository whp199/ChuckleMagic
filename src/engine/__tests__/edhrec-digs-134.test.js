// EDHREC cluster 134 — library digs: look at or reveal the top cards of your
// library, pick some for your hand or the battlefield, and put the rest on the
// bottom, on top or into the graveyard. 134a widens the shared vocabulary
// (typed creature cards, historic, permanent), the mill-pick's "from among the
// milled cards", and credits Forbidden Alchemy with a capture validator.
// Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-digs-134.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, parseSearchFilter, matchesSearchFilter, decisionServedActivated, soleLookPick, toMutations, stackedEffectRequired } from '../abilities';
import { applyMutations, completeAsEntersChoice, enterBattlefield } from '../mutations';
import { triggerReachable } from '../events';
import { concedeSeat } from '../elimination';
import { generateDummyActions } from '../../services/dummyAi';
import { castFaceOf } from '../castFaces';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const names = cards => (cards || []).map(c => c.name);
const loyalty = (name, cost) => compileAbilities(card(name)).find(a => a.kind === 'loyalty' && a.costs[0]?.amount === cost);

describe('134a: the shared search vocabulary', () => {
  it('a typed creature card: Dragon creature and non-Human creature', () => {
    const dragon = parseSearchFilter('dragon creature'), nonHuman = parseSearchFilter('non-human creature');
    expect(dragon).toMatchObject({ types: ['creature'], subtypes: ['dragon'] });
    expect(matchesSearchFilter(card('Shivan Dragon'), dragon)).toBe(true);
    expect(matchesSearchFilter(card('Serra Angel'), dragon)).toBe(false);
    expect(matchesSearchFilter(card('Thraben Inspector'), nonHuman)).toBe(false);
    expect(matchesSearchFilter(card('Serra Angel'), nonHuman)).toBe(true);
  });
  it('historic: artifacts, legendaries and Sagas', () => {
    const historic = parseSearchFilter('historic');
    expect(matchesSearchFilter(card('Sol Ring'), historic)).toBe(true);
    expect(matchesSearchFilter(card('History of Benalia'), historic)).toBe(true);
    expect(matchesSearchFilter(card('Harald, King of Skemfar'), historic)).toBe(true);
    expect(matchesSearchFilter(card('Shivan Dragon'), historic)).toBe(false);
  });
  it('permanent and nonland permanent', () => {
    const permanent = parseSearchFilter('permanent'), nonland = parseSearchFilter('nonland permanent');
    expect(matchesSearchFilter(card('Forest'), permanent)).toBe(true);
    expect(matchesSearchFilter(card('Opt'), permanent)).toBe(false);
    expect(matchesSearchFilter(card('Dryad Arbor'), nonland)).toBe(false);
    expect(matchesSearchFilter(card('Sol Ring'), nonland)).toBe(true);
  });
  it('an unknown word still refuses, and a value cap on historic refuses rather than being dropped', () => {
    expect(parseSearchFilter('lhurgoyf creature')).toBeNull();
    const weatherlight = compileAbilities(card('Weatherlight')).find(a => a.kind === 'triggered');
    expect(soleLookPick(weatherlight)).toMatchObject({ amount: 5, to: 'hand' });
  });
  it('the look-picks through the existing rungs: Kinnan, Ureni, Weatherlight and Monumental Henge', () => {
    const kinnan = compileAbilities(card('Kinnan, Bonder Prodigy')).find(a => a.kind === 'activated');
    expect(soleLookPick(kinnan)).toMatchObject({ amount: 5, to: 'battlefield' });
    const ureni = compileAbilities(card('Ureni of the Unwritten')).find(a => a.kind === 'triggered');
    expect(soleLookPick(ureni)).toMatchObject({ amount: 8, to: 'battlefield' });
    const henge = compileAbilities(card('Monumental Henge')).find(a => a.kind === 'activated' && !a.isManaAbility);
    expect(soleLookPick(henge)).toMatchObject({ amount: 5, to: 'hand' });
  });
});

describe('134a: the mill-pick from among the milled cards', () => {
  it("Wrenn and Realmbreaker's −2 is a served decision", () => {
    const minus = loyalty('Wrenn and Realmbreaker', -2);
    expect(minus.effects.map(e => e.kind)).toEqual(['millSelection']);
    expect(decisionServedActivated(minus)).toBe(true);
  });
  it('the engine seat takes a permanent card from among the milled cards', () => {
    const wrenn = card('Wrenn and Realmbreaker'), ability = loyalty('Wrenn and Realmbreaker', -2);
    const library = ['Opt', 'Sol Ring', 'Lightning Bolt', 'Forest'].map(n => card(n));
    const s = board({ playerLibrary: library, playerBattlefield: [wrenn],
      stack: [{ instanceId: 'st_wrenn', controller: 'player', card: { ...wrenn, isAbility: true, ability, sourceId: wrenn.instanceId } }] });
    const done = resolveScriptedItem(s, s.stack[0], ctx).state;
    expect(names(done.playerHand)).toEqual(['Sol Ring']);
    expect(names(done.playerGraveyard)).toEqual(['Opt', 'Lightning Bolt']);
    expect(names(done.playerLibrary)).toEqual(['Forest']);
  });
});

describe('134a: Forbidden Alchemy', () => {
  const alchemyBoard = () => {
    const alchemy = card('Forbidden Alchemy');
    const library = ['Shivan Dragon', 'Forest', 'Opt', 'Island', 'Serra Angel'].map(n => card(n));
    const s = human(board({ playerLibrary: library, stack: [{ instanceId: 'st_alchemy', controller: 'player', card: alchemy }] }), 'player');
    return { s, library };
  };
  it('still compiles to the whole-text look-and-choose', () => {
    expect(compiledSpellEffects(card('Forbidden Alchemy'))[0].effects.map(e => e.kind)).toEqual(['lookChooseGraveyard']);
  });
  it("the human's pending choice can be saved, and a tampered or stale one cannot", () => {
    const { s, library } = alchemyBoard();
    const parked = resolveScriptedItem(s, s.stack[0], ctx).state;
    const req = parked.pendingResolutionChoice;
    expect(req.resumeKey).toBe('lookChooseGraveyard');
    expect(canRestorePendingRequests(parked)).toBe(true);
    const tamper = over => ({ ...parked, pendingResolutionChoice: { ...req, ...over } });
    expect(canRestorePendingRequests(tamper({ max: 2 }))).toBe(false);
    expect(canRestorePendingRequests(tamper({ payload: { ...req.payload, targetCardIds: [...req.payload.targetCardIds].reverse() } }))).toBe(false);
    expect(canRestorePendingRequests(tamper({ payload: { ...req.payload, stage: 'other' } }))).toBe(false);
    expect(canRestorePendingRequests({ ...parked, playerLibrary: library.slice(1) })).toBe(false);
    expect(canRestorePendingRequests({ ...parked, stack: [] })).toBe(false);
    const done = answerResolutionChoice(parked, [library[2].instanceId], ctx);
    expect(names(done.playerHand)).toEqual(['Opt']);
    expect(names(done.playerGraveyard)).toEqual(expect.arrayContaining(['Shivan Dragon', 'Forest', 'Island', 'Forbidden Alchemy']));
    expect(names(done.playerLibrary)).toEqual(['Serra Angel']);
  });
});

// --- 134b: the dig atom -----------------------------------------------------
const lib = (...cardNames) => cardNames.map(n => card(n));
const aiLib = (...cardNames) => cardNames.map(n => card(n, 'ai'));
const spellItem = (c, side = 'player', extra = {}) => ({ instanceId: `st_${c.instanceId}`, controller: side, card: c, ...extra });
const resolve = (s, item = s.stack[s.stack.length - 1]) => resolveScriptedItem(s, item, ctx).state;
const abilityItem = (source, ability, side = 'player', extra = {}) => ({ instanceId: `st_${source.instanceId}_${ability.id}`, controller: side,
  card: { ...source, isAbility: true, ability, originalCard: source, sourceId: source.instanceId }, ...extra });

describe('134b: the atom', () => {
  it('folds the head, the pick and the rest into one atom beside the other sentences', () => {
    expect(compiledSpellEffects(card('Experimental Augury'))[0].effects.map(e => e.kind)).toEqual(['libraryDig', 'proliferate']);
    expect(loyalty('Professor Onyx', 1).effects.map(e => e.kind)).toEqual(['life', 'libraryDig']);
    expect(compiledSpellEffects(card('Malevolent Rumble'))[0].effects.map(e => e.kind)).toEqual(['libraryDig', 'token']);
    const grisly = compiledSpellEffects(card('Grisly Salvage'))[0].effects[0];
    expect(grisly).toMatchObject({ amount: 5, reveal: 'all', rest: { to: 'graveyard' } });
    expect(grisly.slots).toEqual([expect.objectContaining({ min: 0, max: 1, to: 'hand', filter: expect.objectContaining({ types: ['creature', 'land'] }) })]);
    expect(compiledSpellEffects(card('Sleight of Hand'))[0].effects[0].rest).toEqual({ to: 'bottom', order: 'chosen' });
  });
  it('the trio read back unchanged: Harald, Elvish Rejuvenator and Belisarius Cawl', () => {
    const harald = compileAbilities(card('Harald, King of Skemfar')).find(a => a.kind === 'triggered');
    expect(soleLookPick(harald)).toEqual({ amount: 5, filter: { subtypes: ['elf', 'warrior'], names: ['tyvar'], basicOnly: false }, to: 'hand', tapped: false, optional: true });
    const rejuvenator = compileAbilities(card('Elvish Rejuvenator')).find(a => a.kind === 'triggered');
    expect(soleLookPick(rejuvenator)).toEqual({ amount: 5, filter: { types: ['land'], basicOnly: false }, to: 'battlefield', tapped: true, optional: true });
    const cawl = compileAbilities(card('Belisarius Cawl')).find(a => a.effects?.[0]?.kind === 'libraryDig');
    expect(soleLookPick(cawl)).toEqual({ amountFromCost: 'tappedCount', filter: { types: ['artifact'], basicOnly: false }, to: 'hand', tapped: false, optional: true });
  });
  // EDHREC cluster 540 — Armored Skyhunter's dig is read now (its attach rider is the dig's own): edhrec-attach-540.test.js.
  it('declines what it cannot read: Gonti, Coiling Oracle, Bag of Tricks, Genesis Hydra; Impulse and Forbidden Alchemy keep their shapes', () => {
    const kinds = name => compileAbilities(card(name)).find(a => a.kind === 'triggered' || a.kind === 'activated').effects.map(e => e.kind);
    expect(kinds('Gonti, Lord of Luxury')).toEqual(['lookTopN', 'takeLooked', 'bottomRest', 'grantExiledCast']);
    expect(kinds('Coiling Oracle')).toEqual(['revealTop', 'routeLandBattlefield', 'routeOtherHand']);
    expect(kinds('Bag of Tricks')).not.toContain('libraryDig');
    expect(kinds('Armored Skyhunter')).toEqual(['libraryDig']);
    expect(kinds('Genesis Hydra')).not.toContain('libraryDig');
    expect(compiledSpellEffects(card('Impulse'))[0].effects[0].kind).toBe('librarySelection');
    expect(compiledSpellEffects(card('Dig Through Time'))[0].effects[0].kind).toBe('librarySelection');
  });
});

describe('134b: the engine seat', () => {
  it('Grisly Salvage: a creature or land to hand, the rest into the graveyard', () => {
    const grisly = card('Grisly Salvage', 'ai');
    const s = board({ aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Island'), stack: [spellItem(grisly, 'ai')] });
    const done = resolve(s);
    expect(names(done.aiHand)).toEqual(['Forest']);
    expect(names(done.aiGraveyard)).toEqual(['Opt', 'Shivan Dragon', 'Lightning Bolt', 'Sol Ring', 'Grisly Salvage']);
    expect(names(done.aiLibrary)).toEqual(['Island']);
    expect(done.logHistory.join('\n')).toContain('reveals "Opt", "Shivan Dragon", "Lightning Bolt", "Forest", "Sol Ring"');
  });
  it('with four lands the engine seat takes the biggest creature instead', () => {
    const grisly = card('Grisly Salvage', 'ai');
    const s = board({ aiBattlefield: aiLib('Forest', 'Forest', 'Island', 'Island'),
      aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Forest', 'Grizzly Bears', 'Island'), stack: [spellItem(grisly, 'ai')] });
    expect(names(resolve(s).aiHand)).toEqual(['Shivan Dragon']);
  });
  it('Rest in Peace exiles the rest', () => {
    const grisly = card('Grisly Salvage', 'ai');
    const s = board({ playerBattlefield: [card('Rest in Peace')], aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring'), stack: [spellItem(grisly, 'ai')] });
    const done = resolve(s);
    expect(names(done.aiExile)).toEqual(expect.arrayContaining(['Opt', 'Shivan Dragon', 'Lightning Bolt', 'Sol Ring']));
    expect(names(done.aiGraveyard)).not.toContain('Opt');
  });
  it("Professor Onyx's +1: lose 1 life, then one of three to hand and the rest to the graveyard", () => {
    const onyx = card('Professor Onyx', 'ai'), plus = loyalty('Professor Onyx', 1);
    const s = board({ aiBattlefield: [onyx], aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Grizzly Bears', 'Island'), stack: [abilityItem(onyx, plus, 'ai')] });
    const done = resolve(s);
    expect(done.aiLife).toBe(s.aiLife - 1);
    expect(names(done.aiHand)).toEqual(['Shivan Dragon']);
    expect(names(done.aiGraveyard)).toEqual(['Opt', 'Grizzly Bears']);
    expect(names(done.aiLibrary)).toEqual(['Island']);
  });
  it('Malevolent Rumble: the dig and then the Spawn', () => {
    const rumble = card('Malevolent Rumble', 'ai');
    const s = board({ aiLibrary: aiLib('Opt', 'Sol Ring', 'Lightning Bolt', 'Island', 'Forest'), stack: [spellItem(rumble, 'ai')] });
    const done = resolve(s);
    // Short of lands, the engine seat takes the land among the permanents.
    expect(names(done.aiHand)).toEqual(['Island']);
    expect(done.aiBattlefield.some(c => /Spawn/.test(c.name))).toBe(true);
    expect(names(done.aiGraveyard)).toEqual(['Opt', 'Sol Ring', 'Lightning Bolt', 'Malevolent Rumble']);
  });
  it('Wrenn and Seven +1: every land to hand, the rest to the graveyard, asking nobody', () => {
    const wrenn = card('Wrenn and Seven'), plus = loyalty('Wrenn and Seven', 1);
    const s = human(board({ playerBattlefield: [wrenn], playerLibrary: lib('Forest', 'Opt', 'Island', 'Shivan Dragon', 'Swamp'), stack: [abilityItem(wrenn, plus)] }), 'player');
    const done = resolve(s);
    expect(done.pendingResolutionChoice).toBeFalsy();
    expect(names(done.playerHand)).toEqual(['Forest', 'Island']);
    expect(names(done.playerGraveyard)).toEqual(['Opt', 'Shivan Dragon']);
    expect(names(done.playerLibrary)).toEqual(['Swamp']);
  });
  it('Fomori Vault: X is the artifacts you control; X = 0 does nothing', () => {
    const vault = card('Fomori Vault', 'ai'), ability = compileAbilities(vault).find(a => a.kind === 'activated' && a.effects[0]?.kind === 'libraryDig');
    const s = board({ aiBattlefield: [vault, card('Sol Ring', 'ai')], aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Island'), stack: [abilityItem(vault, ability, 'ai')] });
    const done = resolve(s);
    expect(names(done.aiHand)).toEqual(['Opt']);
    expect(names(done.aiLibrary)).toEqual(['Shivan Dragon', 'Island']);
  });
  it("Heroes' Podium reads the activation's X", () => {
    const podium = card("Heroes' Podium", 'ai'), ability = compileAbilities(podium).find(a => a.kind === 'activated');
    const s = board({ aiBattlefield: [podium], aiLibrary: aiLib('Opt', 'Harald, King of Skemfar', 'Island', 'Gonti, Lord of Luxury'), stack: [abilityItem(podium, ability, 'ai', { xValue: 3 })] });
    const done = resolve(s);
    expect(names(done.aiHand)).toEqual(['Harald, King of Skemfar']);
    expect(names(done.aiLibrary)).toEqual(expect.arrayContaining(['Gonti, Lord of Luxury']));
    expect(done.aiLibrary[0].name).toBe('Gonti, Lord of Luxury');
  });
  it('Silundi Vision: the spell is filed after the dig', () => {
    const vision = card('Silundi Vision // Silundi Isle', 'ai');
    const s = board({ aiLibrary: aiLib('Grizzly Bears', 'Opt', 'Island', 'Forest', 'Lightning Bolt', 'Shivan Dragon', 'Swamp'), stack: [spellItem(vision, 'ai')] });
    const done = resolve(s);
    expect(names(done.aiHand)).toEqual(['Opt']);
    expect(done.aiLibrary[0].name).toBe('Swamp');
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Silundi Vision // Silundi Isle']);
  });
});

describe('134b: the human', () => {
  const grislyBoard = () => {
    const grisly = card('Grisly Salvage');
    const library = lib('Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Island');
    return { s: human(board({ playerLibrary: library, stack: [spellItem(grisly)] }), 'player'), library };
  };
  it('Grisly Salvage parks one choice with only creatures and lands selectable, and the spell waits', () => {
    const { s, library } = grislyBoard();
    const parked = resolve(s);
    const req = parked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'libraryDig', kind: 'cards', min: 0, max: 1, audience: 'player' });
    expect(req.cards.map(c => c.name)).toEqual(['Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring']);
    expect(req.selectableIds).toEqual([library[1].instanceId, library[3].instanceId]);
    expect(names(parked.playerGraveyard)).toEqual([]);
    expect(canRestorePendingRequests(parked)).toBe(true);
    const done = answerResolutionChoice(parked, [library[1].instanceId], ctx);
    expect(names(done.playerHand)).toEqual(['Shivan Dragon']);
    expect(names(done.playerGraveyard)).toEqual(['Opt', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Grisly Salvage']);
    expect(done.pendingResolutionChoice).toBeFalsy();
  });
  it('a card the slot cannot take is refused, and so is taking none where one is required', () => {
    const { s, library } = grislyBoard();
    const parked = resolve(s);
    expect(answerResolutionChoice(parked, [library[0].instanceId], ctx)).toBe(parked);
    const sleight = card('Sleight of Hand'), two = lib('Opt', 'Island', 'Forest');
    const p2 = resolve(human(board({ playerLibrary: two, stack: [spellItem(sleight)] }), 'player'));
    expect(p2.pendingResolutionChoice).toMatchObject({ min: 1, max: 1 });
    expect(answerResolutionChoice(p2, [], ctx)).toBe(p2);
  });
  it('Experimental Augury: the pick, then the bottom order, then the proliferate', () => {
    const augury = card('Experimental Augury'), library = lib('Opt', 'Island', 'Shivan Dragon', 'Forest');
    const bears = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } });
    const s = human(board({ playerLibrary: library, playerBattlefield: [bears], stack: [spellItem(augury)] }), 'player');
    const parked = resolve(s);
    expect(parked.pendingResolutionChoice.payload.stage).toBe('slot0');
    const ordering = answerResolutionChoice(parked, [library[2].instanceId], ctx);
    expect(ordering.pendingResolutionChoice).toMatchObject({ orderCards: true, min: 2, max: 2 });
    expect(ordering.pendingResolutionChoice.payload.stage).toBe('order');
    expect(canRestorePendingRequests(ordering)).toBe(true);
    const after = answerResolutionChoice(ordering, [library[1].instanceId, library[0].instanceId], ctx);
    expect(names(after.playerHand)).toEqual(['Shivan Dragon']);
    expect(names(after.playerLibrary)).toEqual(['Forest', 'Island', 'Opt']);
    expect(after.pendingResolutionChoice?.resumeKey).toBe('proliferate');
    expect(names(after.playerGraveyard)).toEqual([]);
  });
  it('a library changed under the park moves nothing', () => {
    const { s, library } = grislyBoard();
    const parked = resolve(s);
    const shuffled = { ...parked, playerLibrary: [...parked.playerLibrary].reverse() };
    expect(canRestorePendingRequests(shuffled)).toBe(false);
    const done = answerResolutionChoice(shuffled, [library[1].instanceId], ctx);
    expect(names(done.playerHand)).toEqual([]);
    expect(done.logHistory.join('\n')).toContain('no longer on top of the library');
  });
  it('capture refuses a tampered spec, stage, look or selectable list', () => {
    const { s } = grislyBoard();
    const parked = resolve(s), req = parked.pendingResolutionChoice;
    const tamper = over => ({ ...parked, pendingResolutionChoice: { ...req, ...over } });
    const payload = over => tamper({ payload: { ...req.payload, ...over } });
    expect(canRestorePendingRequests(payload({ spec: { ...req.payload.spec, slots: [{ ...req.payload.spec.slots[0], to: 'exile' }] } }))).toBe(false);
    expect(canRestorePendingRequests(payload({ stage: 'order' }))).toBe(false);
    expect(canRestorePendingRequests(payload({ lookedIds: req.payload.lookedIds.slice(1) }))).toBe(false);
    expect(canRestorePendingRequests(tamper({ selectableIds: req.cards.map(c => c.instanceId) }))).toBe(false);
    expect(canRestorePendingRequests(payload({ continuations: [{ bogus: true }] }))).toBe(false);
  });
});

// --- 134c: the battlefield, several slots, any number ------------------------
const trigger = (name, kind = 'triggered') => compileAbilities(card(name)).find(a => a.kind === kind && a.effects?.some(e => e.kind === 'libraryDig'));
const run = (s, ability, source, side = 'ai', extra = {}) =>
  applyMutations(s, toMutations(ability, { controller: side, sourceCard: source, state: s, ...extra }), side, ctx);

describe('134c: the battlefield', () => {
  it('Turntimber Symbiosis: a creature of mana value 3 or less enters with three more +1/+1 counters; a bigger one without', () => {
    const small = card('Turntimber Symbiosis // Turntimber, Serpentine Wood', 'ai');
    const s = board({ aiLibrary: aiLib('Opt', 'Grizzly Bears', 'Island'), stack: [spellItem(small, 'ai')] });
    const bears = resolve(s).aiBattlefield.find(c => c.name === 'Grizzly Bears');
    expect(bears.counters).toMatchObject({ '+1/+1': 3 });
    const big = card('Turntimber Symbiosis // Turntimber, Serpentine Wood', 'ai');
    const s2 = board({ aiLibrary: aiLib('Grizzly Bears', 'Colossal Dreadmaw', 'Island'), stack: [spellItem(big, 'ai')] });
    const done = resolve(s2), dreadmaw = done.aiBattlefield.find(c => c.name === 'Colossal Dreadmaw');
    expect(dreadmaw.counters?.['+1/+1'] || 0).toBe(0);
    expect(names(done.aiLibrary)).toEqual(expect.arrayContaining(['Grizzly Bears', 'Island']));
  });
  it("Gishath: that many cards, every Dinosaur onto the battlefield, the rest on the bottom", () => {
    const gishath = card("Gishath, Sun's Avatar", 'ai'), ability = trigger("Gishath, Sun's Avatar");
    expect(stackedEffectRequired(ability)).toBe(true);
    const s = board({ aiBattlefield: [gishath], aiLibrary: aiLib('Regisaur Alpha', 'Forest', 'Carnage Tyrant', 'Grizzly Bears', 'Island') });
    const done = run(s, ability, gishath, 'ai', { damage: 4 });
    expect(names(done.aiBattlefield)).toEqual(expect.arrayContaining(['Regisaur Alpha', 'Carnage Tyrant']));
    expect(done.aiLibrary[0].name).toBe('Island');
    expect(names(done.aiLibrary.slice(1))).toEqual(expect.arrayContaining(['Forest', 'Grizzly Bears']));
    expect(toMutations(ability, { controller: 'ai', sourceCard: gishath, state: s })).toEqual([]);
  });
  it('Genesis Wave: X caps the mana value; the rest go to the graveyard', () => {
    const wave = card('Genesis Wave', 'ai', { xValue: 4 });
    const s = board({ aiLibrary: aiLib('Sol Ring', 'Shivan Dragon', 'Grizzly Bears', 'Opt', 'Island'), stack: [spellItem(wave, 'ai')] });
    const done = resolve(s);
    expect(names(done.aiBattlefield)).toEqual(expect.arrayContaining(['Sol Ring', 'Grizzly Bears']));
    expect(names(done.aiGraveyard)).toEqual(['Shivan Dragon', 'Opt', 'Genesis Wave']);
    expect(names(done.aiLibrary)).toEqual(['Island']);
  });
  it('Planar Genesis: the second slot is asked only after the land slot takes nothing', () => {
    const genesis = card('Planar Genesis'), library = lib('Opt', 'Forest', 'Shivan Dragon', 'Island', 'Swamp');
    const s = human(board({ playerLibrary: library, stack: [spellItem(genesis)] }), 'player');
    const parked = resolve(s);
    expect(parked.pendingResolutionChoice).toMatchObject({ min: 0, max: 1, selectableIds: [library[1].instanceId, library[3].instanceId] });
    const second = answerResolutionChoice(parked, [], ctx);
    expect(second.pendingResolutionChoice.payload.stage).toBe('slot1');
    expect(second.pendingResolutionChoice).toMatchObject({ min: 1, max: 1 });
    expect(canRestorePendingRequests(second)).toBe(true);
    const done = answerResolutionChoice(second, [library[2].instanceId], ctx);
    expect(names(done.playerHand)).toEqual(['Shivan Dragon']);
    const again = resolve(human(board({ playerLibrary: lib('Opt', 'Forest', 'Shivan Dragon', 'Island'), stack: [spellItem(card('Planar Genesis'))] }), 'player'));
    const forest = again.pendingResolutionChoice.selectableIds[0];
    const landed = answerResolutionChoice(again, [forest], ctx);
    expect(landed.pendingResolutionChoice).toBeFalsy();
    expect(landed.playerBattlefield.find(c => c.name === 'Forest')).toMatchObject({ tapped: true });
    expect(names(landed.playerHand)).toEqual([]);
  });
  it('Ojer Kaslem: the creature slot and the land slot; Dryad Arbor taken as the creature is not offered as the land', () => {
    const ojer = card('Ojer Kaslem, Deepest Growth // Temple of Cultivation'), ability = trigger('Ojer Kaslem, Deepest Growth // Temple of Cultivation');
    const library = lib('Dryad Arbor', 'Forest', 'Opt', 'Island');
    const s = human(board({ playerBattlefield: [ojer], playerLibrary: library }), 'player');
    const parked = run(s, ability, ojer, 'player', { damage: 3 });
    expect(parked.pendingResolutionChoice.selectableIds).toEqual([library[0].instanceId]);
    const land = answerResolutionChoice(parked, [library[0].instanceId], ctx);
    expect(land.pendingResolutionChoice.payload.stage).toBe('slot1');
    expect(land.pendingResolutionChoice.cards.map(c => c.name)).toEqual(['Forest', 'Opt']);
    expect(land.pendingResolutionChoice.selectableIds).toEqual([library[1].instanceId]);
    const done = answerResolutionChoice(land, [library[1].instanceId], ctx);
    expect(names(done.playerBattlefield)).toEqual(expect.arrayContaining(['Dryad Arbor', 'Forest']));
    expect(done.playerLibrary.at(-1).name === 'Opt' || done.playerLibrary.at(-2).name === 'Opt').toBe(true);
  });
  it("two stages with the same cards mount two modals (the key names the stage)", () => {
    const genesis = card('Planar Genesis'), library = lib('Opt', 'Forest', 'Shivan Dragon', 'Island');
    const parked = resolve(human(board({ playerLibrary: library, stack: [spellItem(genesis)] }), 'player'));
    const second = answerResolutionChoice(parked, [], ctx);
    const key = r => `${r.resumeKey}:${r.payload?.stage ?? ''}:${r.cards.map(c => c.instanceId).join('|')}`;
    expect(key(parked.pendingResolutionChoice)).not.toBe(key(second.pendingResolutionChoice));
  });
  it("a Pacifism picked by a human waits for its host, then the rest follow", () => {
    const wave = card('Genesis Wave', 'player', { xValue: 3 }), library = lib('Pacifism', 'Opt', 'Grizzly Bears', 'Island');
    const s = human(board({ playerLibrary: library, aiBattlefield: [card('Serra Angel', 'ai'), card('Shivan Dragon', 'ai')], stack: [spellItem(wave)] }), 'player');
    const parked = resolve(s);
    const hosting = answerResolutionChoice(parked, [library[0].instanceId, library[2].instanceId], ctx);
    expect(hosting.pendingAsEntersChoice?.kind).toBe('auraAttachment');
    expect(names(hosting.playerGraveyard)).toEqual([]);
    const angel = hosting.aiBattlefield.find(c => c.name === 'Serra Angel');
    const done = completeAsEntersChoice(hosting, { kind: 'permanent', cardId: angel.instanceId, enteredAt: angel.enteredAt ?? null }, ctx);
    expect(done.playerBattlefield.find(c => c.name === 'Pacifism')).toMatchObject({ attachedTo: angel.instanceId });
    expect(names(done.playerBattlefield)).toContain('Grizzly Bears');
    expect(names(done.playerGraveyard)).toEqual(['Opt', 'Genesis Wave']);
    expect(names(done.playerLibrary)).toEqual(['Island']);
  });
  it('a Clone picked by a human waits for its copy choice, then the finish replays whole', () => {
    const wave = card('Genesis Wave', 'player', { xValue: 4 }), library = lib('Clone', 'Grizzly Bears', 'Opt', 'Island', 'Swamp');
    const angel = card('Serra Angel', 'ai');
    const s = human(board({ playerLibrary: library, aiBattlefield: [angel], stack: [spellItem(wave)] }), 'player');
    const parked = resolve(s);
    const copying = answerResolutionChoice(parked, [library[0].instanceId, library[1].instanceId], ctx);
    expect(copying.pendingCardPick?.action).toBe('enterAsCopy');
    expect(names(copying.playerLibrary)).toEqual(['Clone', 'Grizzly Bears', 'Opt', 'Island', 'Swamp']);
    const done = applyMutations({ ...copying, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...copying.pendingCardPick.rider, copyOfId: angel.instanceId }], 'player', ctx);
    expect(done.playerBattlefield.find(c => c.instanceId === library[0].instanceId)?.name).toBe('Serra Angel');
    expect(names(done.playerBattlefield)).toContain('Grizzly Bears');
    expect(names(done.playerGraveyard)).toEqual(['Opt', 'Island', 'Genesis Wave']);
    expect(names(done.playerLibrary)).toEqual(['Swamp']);
  });
  it('Risen Reef, Explorer\'s Scope and Fecund Greenshell: the one card, and where it goes when it stays off the battlefield', () => {
    const reef = card('Risen Reef', 'ai');
    const landTop = run(board({ aiBattlefield: [reef], aiLibrary: aiLib('Forest', 'Opt') }), trigger('Risen Reef'), reef);
    expect(landTop.aiBattlefield.find(c => c.name === 'Forest')).toMatchObject({ tapped: true });
    const spellTop = run(board({ aiBattlefield: [reef], aiLibrary: aiLib('Opt', 'Forest') }), trigger('Risen Reef'), reef);
    expect(names(spellTop.aiHand)).toEqual(['Opt']);
    const scope = card("Explorer's Scope", 'ai');
    const kept = run(board({ aiBattlefield: [scope], aiLibrary: aiLib('Opt', 'Forest') }), trigger("Explorer's Scope"), scope);
    expect(names(kept.aiLibrary)).toEqual(['Opt', 'Forest']);
    const shell = card('Fecund Greenshell', 'ai'), shellAbility = trigger('Fecund Greenshell');
    expect(names(run(board({ aiBattlefield: [shell], aiLibrary: aiLib('Opt', 'Forest') }), shellAbility, shell).aiHand)).toEqual(['Opt']);
    // A person who leaves the land out gets it into the hand as well: "Otherwise".
    const mine = card('Fecund Greenshell'), asked = run(human(board({ playerBattlefield: [mine], playerLibrary: lib('Forest', 'Opt') }), 'player'), shellAbility, mine, 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ min: 0, max: 1 });
    const left = answerResolutionChoice(asked, [], ctx);
    expect([names(left.playerHand), names(left.playerLibrary)]).toEqual([['Forest'], ['Opt']]);
  });
});

// --- 134d: reveal until -------------------------------------------------------
describe('134d: reveal until', () => {
  it('The Regalia: the first land enters tapped, the rest go to the bottom', () => {
    const regalia = card('The Regalia', 'ai');
    const done = run(board({ aiBattlefield: [regalia], aiLibrary: aiLib('Opt', 'Shivan Dragon', 'Forest', 'Island') }), trigger('The Regalia'), regalia);
    expect(done.aiBattlefield.find(c => c.name === 'Forest')).toMatchObject({ tapped: true });
    expect(done.aiLibrary[0].name).toBe('Island');
    expect(names(done.aiLibrary.slice(1))).toEqual(expect.arrayContaining(['Opt', 'Shivan Dragon']));
    expect(done.logHistory.join('\n')).toContain('reveals "Opt", "Shivan Dragon", "Forest"');
  });
  it('with no land the whole library is revealed and goes to the bottom', () => {
    const lookout = card('Clifftop Lookout', 'ai');
    const done = run(board({ aiBattlefield: [lookout], aiLibrary: aiLib('Opt', 'Shivan Dragon') }), trigger('Clifftop Lookout'), lookout);
    expect(names(done.aiLibrary)).toEqual(expect.arrayContaining(['Opt', 'Shivan Dragon']));
    expect(done.aiBattlefield.map(c => c.name)).toEqual(['Clifftop Lookout']);
  });
  it('Hermit Druid: the basic land to hand, everything else revealed to the graveyard; with no basic, the library', () => {
    const druid = card('Hermit Druid', 'ai'), ability = trigger('Hermit Druid', 'activated');
    const done = run(board({ aiBattlefield: [druid], aiLibrary: aiLib('Opt', 'Dryad Arbor', 'Forest', 'Island') }), ability, druid);
    expect(names(done.aiHand)).toEqual(['Forest']);
    expect(names(done.aiGraveyard)).toEqual(['Opt', 'Dryad Arbor']);
    expect(names(done.aiLibrary)).toEqual(['Island']);
    const empty = run(board({ aiBattlefield: [druid], aiLibrary: aiLib('Opt', 'Dryad Arbor') }), ability, druid);
    expect(names(empty.aiGraveyard)).toEqual(['Opt', 'Dryad Arbor']);
    expect(empty.aiLibrary).toEqual([]);
  });
  it("The Prismatic Bridge (Esika's back face): a creature or planeswalker onto the battlefield", () => {
    const bridge = { ...castFaceOf(card('Esika, God of the Tree // The Prismatic Bridge', 'ai'), 'hand', 1), instanceId: 'ai_bridge' };
    const ability = compileAbilities(bridge).find(a => a.effects?.some(e => e.kind === 'libraryDig'));
    expect(ability.effects[0]).toMatchObject({ until: true, slots: [expect.objectContaining({ to: 'battlefield' })] });
    const done = run(board({ aiBattlefield: [bridge], aiLibrary: aiLib('Opt', 'Forest', 'Shivan Dragon', 'Island') }), ability, bridge);
    expect(names(done.aiBattlefield)).toContain('Shivan Dragon');
    expect(done.aiLibrary[0].name).toBe('Island');
  });
});

// --- found by the corpus routing sweep --------------------------------------
describe('the sweep: gains beyond the plan, and two refusals made honest', () => {
  it('Sea Gate Oracle, Kiora, Ajani Unyielding and Evolutionary Leap read as digs', () => {
    expect(trigger('Sea Gate Oracle').effects[0]).toMatchObject({ amount: 2, rest: { to: 'bottom', order: 'chosen' } });
    expect(loyalty('Kiora, Master of the Depths', -2).effects[0].slots).toHaveLength(2);
    expect(loyalty('Ajani Unyielding', 2).effects[0].slots[0]).toMatchObject({ max: 'all', filter: expect.objectContaining({ excludedTypes: ['land'] }) });
    expect(trigger('Evolutionary Leap', 'activated').effects[0]).toMatchObject({ until: true, rest: { to: 'bottom', order: 'random' } });
  });
  it("Sarkhan Unbroken's −8 fetches every Dragon now that \"Dragon creature\" reads", () => {
    const sarkhan = card('Sarkhan Unbroken', 'ai'), minus = loyalty('Sarkhan Unbroken', -8);
    const s = board({ aiBattlefield: [sarkhan], aiLibrary: aiLib('Shivan Dragon', 'Forest', 'Grizzly Bears') });
    const done = resolve(s, abilityItem(sarkhan, minus, 'ai'));
    expect(names(done.aiBattlefield)).toContain('Shivan Dragon');
    expect(names(done.aiBattlefield)).not.toContain('Grizzly Bears');
  });
  it("a trigger's search capped at mana value X is read on the entry of the permanent cast with it (Invasion of Ikoria, CR 107.3m)", () => {
    const siege = compileAbilities(card('Invasion of Ikoria // Zilortha, Apex of Ikoria')).find(a => a.kind === 'triggered');
    expect(siege.effects[0]).toMatchObject({ kind: 'search', zones: ['library', 'graveyard'], filter: { excludedTypes: ['human'], mvMax: 'X' } });
  });
  // EDHREC cluster 414 — the matcher reads "with toughness greater than its power" now.
  it("Fecund Greenshell's qualifier is read, so its trigger is reachable (the matcher's own vocabulary)", () => {
    const shell = card('Fecund Greenshell'), ability = trigger('Fecund Greenshell');
    expect(triggerReachable(shell, ability)).toBe(true);
    expect(triggerReachable(card('Risen Reef'), trigger('Risen Reef'))).toBe(true);
  });
  it('Risen Reef triggers for itself and for another Elemental entering', () => {
    const reef = card('Risen Reef', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [reef], aiLibrary: aiLib('Forest', 'Opt') });
    const both = enterBattlefield(s, card('Risen Reef', 'ai'), 'ai');
    expect(both.stack.filter(i => i.card.name === 'Risen Reef' || i.card.originalCard?.name === 'Risen Reef').length).toBe(2);
    const none = enterBattlefield(s, card('Grizzly Bears', 'ai'), 'ai');
    expect(none.stack || []).toHaveLength(0);
  });
});

// --- found in review ----------------------------------------------------------
describe('review: fixes with tests', () => {
  it('a Changeling is every creature type: Kinnan skips it as a Human, Gishath takes it as a Dinosaur', () => {
    const outcast = card('Changeling Outcast', 'ai');
    expect(matchesSearchFilter(outcast, parseSearchFilter('non-human creature'))).toBe(false);
    expect(matchesSearchFilter(outcast, parseSearchFilter('dragon creature'))).toBe(true);
    const kinnan = card('Kinnan, Bonder Prodigy', 'ai'), dig = compileAbilities(kinnan).find(a => a.effects?.[0]?.kind === 'libraryDig');
    const s = board({ aiBattlefield: [kinnan], aiLibrary: aiLib('Changeling Outcast', 'Thraben Inspector', 'Grizzly Bears', 'Opt', 'Island') });
    const done = resolve(s, abilityItem(kinnan, dig, 'ai'));
    expect(names(done.aiBattlefield)).toContain('Grizzly Bears');
    expect(names(done.aiBattlefield)).not.toContain('Changeling Outcast');
    const gishath = card("Gishath, Sun's Avatar", 'ai');
    const g = run(board({ aiBattlefield: [gishath], aiLibrary: aiLib('Taurean Mauler', 'Colossal Dreadmaw', 'Forest') }), trigger("Gishath, Sun's Avatar"), gishath, 'ai', { damage: 3 });
    expect(names(g.aiBattlefield)).toContain('Taurean Mauler');
  });
  it("Cartographer's Survey: up to two lands, none required", () => {
    const dig = compiledSpellEffects(card("Cartographer's Survey"))[0].effects[0];
    expect(dig.slots[0]).toMatchObject({ min: 0, max: 2, to: 'battlefield', tapped: true });
    const survey = card("Cartographer's Survey", 'ai');
    const s = board({ aiLibrary: aiLib('Forest', 'Island', 'Opt', 'Swamp', 'Sol Ring', 'Forest', 'Opt', 'Shivan Dragon'), stack: [spellItem(survey, 'ai')] });
    const done = resolve(s);
    expect(done.aiBattlefield.filter(c => /Forest|Island|Swamp/.test(c.name))).toHaveLength(2);
    expect(done.aiBattlefield.every(c => c.tapped)).toBe(true);
    const library = lib('Forest', 'Island', 'Opt', 'Swamp', 'Sol Ring', 'Forest', 'Opt', 'Shivan Dragon');
    const parked = resolve(human(board({ playerLibrary: library, stack: [spellItem(card("Cartographer's Survey"))] }), 'player'));
    expect(parked.pendingResolutionChoice).toMatchObject({ min: 0, max: 2 });
    expect(answerResolutionChoice(parked, [], ctx).pendingResolutionChoice).toBeFalsy();
  });
  it('a count the fold cannot read declines instead of becoming one card', () => {
    // A plural with no count names no number of cards.
    expect(compileAbilities({ ...card('Opt'), name: 'Probe', typeLine: 'Sorcery',
      rulesText: 'Look at the top five cards of your library. Put creature cards from among them into your hand. Put the rest on the bottom of your library in a random order.' })
      .flatMap(a => a.effects).some(e => e.kind === 'libraryDig')).toBe(false);
  });
  it('the practice seat leaves Fomori Vault alone with no artifacts, and uses it with two', () => {
    const vault = card('Fomori Vault', 'ai');
    const base = over => board({ activePlayer: 'ai', priorityPlayer: 'ai', landsPlayedThisTurn: 1, aiHand: [card('Shivan Dragon', 'ai')],
      aiLibrary: aiLib('Opt', 'Island', 'Forest'), ...over });
    const acts = s => (generateDummyActions(s).actions || []).filter(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === vault.instanceId);
    expect(acts(base({ aiBattlefield: [vault, ...aiLib('Forest', 'Forest', 'Forest')] }))).toHaveLength(0);
    expect(acts(base({ aiBattlefield: [vault, ...aiLib('Forest', 'Forest', 'Forest', 'Sol Ring', 'Sol Ring')] })).length).toBeGreaterThan(0);
  });
  it('a human who leaves with a dig open does not break the table; the spell still resolves', () => {
    const grisly = card('Grisly Salvage'), library = lib('Opt', 'Shivan Dragon', 'Lightning Bolt', 'Forest', 'Sol Ring', 'Island');
    const parked = resolve(human(board({ playerLibrary: library, stack: [spellItem(grisly)] }), 'player'));
    expect(parked.pendingResolutionChoice?.resumeKey).toBe('libraryDig');
    let after;
    expect(() => { after = concedeSeat(parked, 'player', ctx); }).not.toThrow();
    expect(after.pendingResolutionChoice?.resumeKey).not.toBe('libraryDig');
  });
});
