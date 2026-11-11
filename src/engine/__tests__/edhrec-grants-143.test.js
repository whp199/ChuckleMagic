// EDHREC cluster 143 — quoted granted abilities, second part: the mana and
// activated abilities a permanent grants in quotation marks (to a class of
// permanents or to the creature it is attached to), and the emblems whose
// quote the engine reads. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-grants-143.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, manuallyActivatedAbilities, toMutations, activatedQuoteServed, quotedEmblemServed, hostQuotesServed } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics, ownsStaticGrant, unclaimedStaticRestriction, effectiveStats } from '../statics';
import { applyAiAction } from '../aiExecutor';
import { resolveScriptedItem } from '../resolution';
import { emitEvent, pushSpellToStack } from '../events';
import { canRespond } from '../priority';
import { viewFor, fromView, swapAction } from '../mirror';
import { quotedEmblemText, withoutEmblemQuotes } from '../quotedEmblem';
import { validateAiAction } from '../../services/aiValidation';
import { getManaProduction, hasKeywordWithStatics } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';
import { compileGameStatePrompt } from '../../services/gemini';
import { cardMenuModel } from '../../components/cardMenuModel';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const ctx = { tokensData: [] };
const colorsOf = (c, map) => (getManaProduction(c, { staticsMap: map })?.options || [])
  .map(o => Object.entries(o.bundle).filter(([, n]) => n).map(([k, n]) => k.repeat(n)).join('')).sort();
const granted = (s, c) => manuallyActivatedAbilities(c, 'battlefield', computeStatics(s)).filter(a => a.activationGrant);
const act = (s, c, ability, extra = {}) => ({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability.id, ...extra });
const activate = (s, side, action) => fromView(applyAiAction(viewFor(s, side), swapAction(action, side, 'ai')).state, side);
const validate = (s, side, action) => validateAiAction(viewFor(s, side), swapAction(action, side, 'ai'));
const resolveTop = s => {
  const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
  expect(r.handled).toBe(true);
  expect(r.requests).toBeUndefined();
  return r.state;
};
const ultimate = c => compileAbilities(c).filter(a => a.kind === 'loyalty').at(-1);
const withEmblem = (s, walker, side = 'ai2') => applyMutations(s, toMutations(ultimate(walker), { controller: side, state: s, sourceCard: walker }), side, ctx);

describe('143: mana abilities granted in quotation marks', () => {
  it('Insidious Roots and Springleaf Parade: creature tokens you control tap for any colour; a nontoken or an opponent\'s token does not', () => {
    for (const source of ['Insidious Roots', 'Springleaf Parade']) {
      const token = card('Grizzly Bears', 'ai2', { name: 'Plant Token', isToken: true });
      const bear = card('Grizzly Bears');
      const theirs = card('Grizzly Bears', 'ai3', { name: 'Plant Token', isToken: true });
      const s = fourSeatState({ ai2Battlefield: [card(source), token, bear], ai3Battlefield: [theirs] });
      const map = computeStatics(s);
      expect(colorsOf(token, map)).toEqual(['B', 'G', 'R', 'U', 'W']);
      expect(colorsOf(bear, map)).toEqual([]);
      expect(colorsOf(theirs, map)).toEqual([]);
      expect(getManaProduction({ ...token, summoningSickness: true }, { staticsMap: map }).usableWhileSick).toBe(false);
    }
  });
  it('Night of the Sweets\' Revenge: your Foods tap for {G}', () => {
    const food = { instanceId: 'ai2_food_1', owner: 'ai2', name: 'Food Token', typeLine: 'Token Artifact — Food', isToken: true,
      rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.', keywords: [], counters: {}, enteredAt: 90, tapped: false };
    const s = fourSeatState({ ai2Battlefield: [card("Night of the Sweets' Revenge"), food], ai3Battlefield: [{ ...food, instanceId: 'ai3_food_1', owner: 'ai3' }] });
    const map = computeStatics(s);
    expect(colorsOf(food, map)).toEqual(['G']);
    expect(colorsOf(s.ai3Battlefield[0], map)).toEqual([]);
  });
  it('Great Divide Guide: each land and each Ally you control, the Guide too', () => {
    const guide = card('Great Divide Guide'), ally = card('Kazandu Blademaster'), plains = card('Plains'), bear = card('Grizzly Bears');
    const map = computeStatics(fourSeatState({ ai2Battlefield: [guide, ally, plains, bear] }));
    expect(colorsOf(guide, map)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colorsOf(ally, map)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colorsOf(plains, map)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colorsOf(bear, map)).toEqual([]);
  });
  it('Paradise Mantle and Abundant Growth: the attached permanent taps for any colour, on either side, until the attachment leaves', () => {
    const bear = card('Grizzly Bears', 'ai3'), mantle = card('Paradise Mantle', 'ai2', { attachedTo: bear.instanceId });
    const forest = card('Forest'), growth = card('Abundant Growth', 'ai2', { attachedTo: forest.instanceId });
    let s = fourSeatState({ ai2Battlefield: [mantle, forest, growth], ai3Battlefield: [bear] });
    let map = computeStatics(s);
    expect(colorsOf(bear, map)).toEqual(['B', 'G', 'R', 'U', 'W']);
    expect(colorsOf(forest, map)).toEqual(['B', 'G', 'G', 'R', 'U', 'W'].filter((c, i, a) => a.indexOf(c) === i));
    s = { ...s, ai2Battlefield: s.ai2Battlefield.filter(c => c !== growth) };
    map = computeStatics(s);
    expect(colorsOf(forest, map)).toEqual(['G']);
  });
  it("a mana grant older than the host's ability loss is gone; a newer one stays", () => {
    const bear = card('Grizzly Bears'), mantle = card('Paradise Mantle', 'ai2', { attachedTo: bear.instanceId });
    const lignify = card('Lignify', 'ai3', { attachedTo: bear.instanceId });
    expect(colorsOf(bear, computeStatics(fourSeatState({ ai2Battlefield: [bear, mantle], ai3Battlefield: [lignify] })))).toEqual([]);
    const early = { ...lignify, enteredAt: 0 };
    expect(colorsOf(bear, computeStatics(fourSeatState({ ai2Battlefield: [bear, mantle], ai3Battlefield: [early] })))).toEqual(['B', 'G', 'R', 'U', 'W']);
  });
  it('a class grant obeys the same timestamps: Insidious Roots older than Lignify is gone from the token, newer stays', () => {
    const token = card('Grizzly Bears', 'ai2', { name: 'Plant Token', isToken: true });
    const lignify = card('Lignify', 'ai3', { attachedTo: token.instanceId });
    const roots = { ...card('Insidious Roots'), enteredAt: 0 };
    expect(colorsOf(token, computeStatics(fourSeatState({ ai2Battlefield: [roots, token], ai3Battlefield: [lignify] })))).toEqual([]);
    const later = { ...roots, enteredAt: 999 };
    expect(colorsOf(token, computeStatics(fourSeatState({ ai2Battlefield: [later, token], ai3Battlefield: [lignify] })))).toEqual(['B', 'G', 'R', 'U', 'W']);
  });
  it('the audit claims each of these lines', () => {
    for (const n of ['Insidious Roots', 'Springleaf Parade', "Night of the Sweets' Revenge", 'Great Divide Guide', 'Paradise Mantle', 'Abundant Growth']) {
      expect(ownsStaticGrant(card(n)), n).toBe(true);
      expect(unclaimedStaticRestriction(card(n)), n).toBe(null);
    }
  });
});

describe('143: activated abilities granted in quotation marks', () => {
  it('Umbral Mantle: the equipped creature untaps itself for {3} and gets +2/+2', () => {
    const giant = card('Hill Giant', 'ai2', { tapped: true }), mantle = card('Umbral Mantle', 'ai2', { attachedTo: giant.instanceId });
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [giant, mantle], ai2ManaPool: { C: 3 } });
    const [pump] = granted(s, giant);
    expect(pump.effectText || pump.raw).toMatch(/\+2\/\+2/);
    expect(pump.activationGrant.sourceName).toBe('Umbral Mantle');
    expect(validate(s, 'ai2', act(s, giant, pump)).ok).toBe(true);
    s = activate(s, 'ai2', act(s, giant, pump));
    expect(s.ai2Battlefield.find(c => c.instanceId === giant.instanceId).tapped).toBe(false);
    expect(s.ai2ManaPool.C || 0).toBe(0);
    s = resolveTop(s);
    expect(effectiveStats(s, s.ai2Battlefield.find(c => c.instanceId === giant.instanceId))).toMatchObject({ power: 5, toughness: 5 });
    // Untapped, the {Q} cost cannot be paid.
    const fresh = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [{ ...giant, tapped: false }, mantle], ai2ManaPool: { C: 3 } });
    expect(validate(fresh, 'ai2', act(fresh, giant, pump)).ok).toBe(false);
  });
  it('Thornbite Staff: the equipped creature pings any target as itself; the second quote stays unread', () => {
    const elf = card('Llanowar Elves'), staff = card('Thornbite Staff', 'ai2', { attachedTo: elf.instanceId });
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [elf, staff], ai2ManaPool: { C: 2 } });
    const [ping] = granted(s, elf);
    expect(ping.raw).toMatch(/deals 1 damage to any target/);
    s = activate(s, 'ai2', act(s, elf, ping, { targetCardId: 'ai3' }));
    expect(s.ai2Battlefield.find(c => c.instanceId === elf.instanceId).tapped).toBe(true);
    s = resolveTop(s);
    expect(s.ai3Life).toBe(39);
    expect(ownsStaticGrant(staff)).toBe(false);
    expect(unclaimedStaticRestriction(staff)).toMatch(/Whenever a creature dies/);
  });
  it('Bootleggers\' Stash: each land you control taps for a Treasure; an opponent\'s land does not', () => {
    const forest = card('Forest'), theirs = card('Forest', 'ai3');
    let s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [card("Bootleggers' Stash"), forest], ai3Battlefield: [theirs] });
    expect(granted(s, theirs)).toEqual([]);
    const [treasure] = granted(s, forest);
    s = activate(s, 'ai2', act(s, forest, treasure));
    s = resolveTop(s);
    expect(s.ai2Battlefield.filter(c => /Treasure/.test(c.typeLine || '')).length).toBe(1);
    expect(s.ai2Battlefield.find(c => c.instanceId === forest.instanceId).tapped).toBe(true);
    expect(ownsStaticGrant(card("Bootleggers' Stash"))).toBe(true);
  });
  it('Zombie Master: every other Zombie, whoever controls it, regenerates for {B}; the Master itself does not', () => {
    const master = card('Zombie Master'), mine = card('Walking Corpse'), theirs = card('Walking Corpse', 'ai3');
    let s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai2Battlefield: [master, mine], ai3Battlefield: [theirs], ai3ManaPool: { B: 1 } });
    expect(granted(s, master)).toEqual([]);
    expect(granted(s, mine)).toHaveLength(1);
    const [regen] = granted(s, theirs);
    s = activate(s, 'ai3', act(s, theirs, regen));
    s = resolveTop(s);
    expect(s.ai3Battlefield.find(c => c.instanceId === theirs.instanceId).regenerationShields || s.ai3Battlefield.find(c => c.instanceId === theirs.instanceId).regenerationShield).toBeTruthy();
    expect(ownsStaticGrant(master)).toBe(true);
  });
  it('a granted ability is gone with its source: stale ids are refused', () => {
    const giant = card('Hill Giant', 'ai2', { tapped: true }), mantle = card('Umbral Mantle', 'ai2', { attachedTo: giant.instanceId });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [giant, mantle], ai2ManaPool: { C: 3 } });
    const [pump] = granted(s, giant);
    const gone = { ...s, ai2Battlefield: [giant] };
    expect(granted(gone, giant)).toEqual([]);
    expect(validate(gone, 'ai2', act(gone, giant, pump)).ok).toBe(false);
    expect(activate(gone, 'ai2', act(gone, giant, pump)).stack).toEqual([]);
  });
  it('the quote predicate reads only whole cost: effect lines, never a mana ability', () => {
    expect(activatedQuoteServed('{B}: Regenerate this permanent.')).toBe(true);
    expect(activatedQuoteServed('{T}: Add {G}.')).toBe(false);
    expect(activatedQuoteServed('{T}: Florble the snarf.')).toBe(false);
  });
});

describe('143: emblems with a quoted ability', () => {
  it('reads the quote, nested quotes made double, and serves only what the engine reads', () => {
    expect(quotedEmblemText(`You get an emblem with "Swamps you control have '{T}: Add {B}{B}{B}{B}.'"`)).toBe('Swamps you control have "{T}: Add {B}{B}{B}{B}."');
    // EDHREC cluster 235 — Tamiyo, Field Researcher's free-cast emblem is read now (staticFreeCastFor).
    for (const n of ['Chandra, Torch of Defiance', 'Nissa, Who Shakes the World', 'Liliana of the Dark Realms', 'Ral, Crackling Wit', 'Tamiyo, Field Researcher'])
      expect(ultimate(card(n)).effects.map(e => e.kind), n).toContain('quotedEmblem');
    // EDHREC cluster 543 — Tezzeret, Cruel Captain's two-sentence quote and Wrenn and Realmbreaker's graveyard plays are read now.
    for (const n of ['Tezzeret, Cruel Captain', 'Wrenn and Realmbreaker'])
      expect(ultimate(card(n)).effects.map(e => e.kind), n).toEqual(['quotedEmblem']);
    expect(quotedEmblemServed('You may activate loyalty abilities of planeswalkers you control three times each turn.')).toBe(false);
    expect(quotedEmblemServed('Whenever you cast a spell, this emblem deals 5 damage to any target.')).toBe(true);
    expect(quotedEmblemServed('You may cast spells from your hand without paying their mana costs.')).toBe(true);
  });
  it('Chandra, Torch of Defiance: each spell you cast stacks the emblem\'s 5 damage; an opponent\'s does not, and Chandra never observes her own quote', () => {
    const chandra = card('Chandra, Torch of Defiance');
    let s = withEmblem(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [chandra] }), chandra);
    expect(s.emblems).toEqual([expect.objectContaining({ kind: 'quoted', controller: 'ai2', name: 'Chandra, Torch of Defiance Emblem' })]);
    const opt = card('Opt');
    const cast = emitEvent({ ...s, stack: [{ instanceId: 'stack_opt', card: opt, controller: 'ai2' }] }, { type: 'cast', controller: 'ai2', subject: opt }, {}).state;
    expect(cast.stack.map(i => i.card.name)).toEqual(['Opt', 'Chandra, Torch of Defiance Emblem']);
    const after = resolveTop(cast);
    expect(['player', 'ai', 'ai3'].reduce((n, seat) => n + (40 - after[`${seat}Life`]), 0)).toBe(5);
    const theirs = emitEvent({ ...s, stack: [{ instanceId: 'stack_opt', card: opt, controller: 'ai3' }] }, { type: 'cast', controller: 'ai3', subject: opt }, {}).state;
    expect(theirs.stack.map(i => i.card.name)).toEqual(['Opt']);
    const bare = fourSeatState({ activePlayer: 'ai2', ai2Battlefield: [card('Chandra, Torch of Defiance')] });
    expect(emitEvent({ ...bare, stack: [{ instanceId: 'stack_opt', card: opt, controller: 'ai2' }] }, { type: 'cast', controller: 'ai2', subject: opt }, {}).state.stack).toHaveLength(1);
    expect(withoutEmblemQuotes(chandra.rulesText)).not.toMatch(/Whenever you cast/);
  });
  it('Tezzeret, Cruel Captain never observes his emblem\'s beginning-of-combat quote', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'beginCombat', ai2Battlefield: [card('Tezzeret, Cruel Captain')] });
    expect(emitEvent(s, { type: 'beginCombat', controller: 'ai2', subject: null }, {}).state.stack).toEqual([]);
  });
  it('Nissa, Who Shakes the World: your lands are indestructible, an opponent\'s are not; the Forest search still resolves', () => {
    const nissa = card('Nissa, Who Shakes the World'), forest = card('Forest'), theirs = card('Forest', 'ai3');
    let s = withEmblem(fourSeatState({ activePlayer: 'ai2', ai2Battlefield: [nissa, forest], ai3Battlefield: [theirs] }), nissa);
    const map = computeStatics(s);
    expect(hasKeywordWithStatics(forest, 'indestructible', map)).toBe(true);
    expect(hasKeywordWithStatics(theirs, 'indestructible', map)).toBe(false);
    const geddon = compileAbilities(card('Armageddon')).find(a => a.kind === 'spell');
    s = applyMutations(s, toMutations(geddon, { controller: 'ai3', state: s }), 'ai3', ctx);
    expect(s.ai2Battlefield.some(c => c.instanceId === forest.instanceId)).toBe(true);
    expect(s.ai3Battlefield.some(c => c.instanceId === theirs.instanceId)).toBe(false);
  });
  it('Liliana of the Dark Realms: your Swamps tap for {B}{B}{B}{B}', () => {
    const lili = card('Liliana of the Dark Realms'), swamp = card('Swamp'), theirs = card('Swamp', 'ai3');
    const s = withEmblem(fourSeatState({ ai2Battlefield: [lili, swamp], ai3Battlefield: [theirs] }), lili);
    const map = computeStatics(s);
    expect(colorsOf(swamp, map)).toEqual(['B', 'BBBB']);
    expect(colorsOf(theirs, map)).toEqual(['B']);
  });
  it('Ral, Crackling Wit: an instant or sorcery you cast gets storm; a creature spell does not', () => {
    const ral = card('Ral, Crackling Wit');
    let s = withEmblem(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [ral], ai2Library: ['Island', 'Island', 'Island', 'Island'].map(n => card(n)) }), ral);
    expect(s.ai2Hand).toHaveLength(3);
    const shock = card('Shock');
    const cast = pushSpellToStack({ ...s, spellsCastThisTurn: { ai2: { all: 3 } } }, { instanceId: 'stack_shock', card: shock, controller: 'ai2', targetCardId: 'ai3' }, {}).state;
    const storm = cast.stack.find(i => i.card.copyInstruction?.kind === 'storm');
    expect(storm).toBeTruthy();
    const bear = card('Grizzly Bears');
    const creature = pushSpellToStack(s, { instanceId: 'stack_bear', card: bear, controller: 'ai2' }, {}).state;
    expect(creature.stack.some(i => i.card.copyInstruction?.kind === 'storm')).toBe(false);
  });
});

describe('143: the seats', () => {
  const mantled = side => {
    const giant = card('Hill Giant', side, { tapped: true });
    return fourSeatState({ activePlayer: side, priorityPlayer: side,
      [`${side}Battlefield`]: [giant, card('Umbral Mantle', side, { attachedTo: giant.instanceId }), ...['Forest', 'Forest', 'Forest'].map(n => card(n, side))] });
  };
  it('a model sees the granted ability with where it comes from, and the emblems in play', () => {
    let s = mantled('ai');
    const prompt = compileGameStatePrompt(s, 'ai');
    expect(prompt).toMatch(/#granted\.[^\]]+\] on \[ID: ai_Hill_Giant_\d+\] "Hill Giant" — Cost: \{3\}, \{Q\} → This creature gets \+2\/\+2 until end of turn\. \(granted by "Umbral Mantle"\) \(\{Q\} is the untap symbol/);
    const chandra = card('Chandra, Torch of Defiance', 'ai');
    s = withEmblem(s, chandra, 'ai');
    expect(compileGameStatePrompt(s, 'ai')).toMatch(/Emblem \(ai\): Chandra, Torch of Defiance Emblem — "Whenever you cast a spell, this emblem deals 5 damage to any target\."/);
  });
  it('the human\'s card menu lists the granted ability and names its source', () => {
    const s = human(mantled('player'), 'player');
    const giant = s.playerBattlefield[0];
    const items = cardMenuModel(s, { card: giant }).sections.flatMap(x => x.items).filter(i => i.action.type === 'activate');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ label: '{3}, {Q}', reason: null });
    expect(items[0].detail).toMatch(/\+2\/\+2 until end of turn\.? — From Umbral Mantle$/);
  });
  it('the practice seat keeps a Thornbite Staff creature for combat and pings after it', () => {
    const giant = card('Hill Giant', 'ai');
    const board = phase => fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: phase,
      aiBattlefield: [giant, card('Thornbite Staff', 'ai', { attachedTo: giant.instanceId }), card('Forest', 'ai'), card('Forest', 'ai')] });
    const ping = s => (generateDummyActions(s).actions || []).find(a => a.type === 'ACTIVATE_ABILITY');
    expect(ping(board('main1'))).toBeUndefined();
    const action = ping(board('main2'));
    expect(action).toMatchObject({ cardId: giant.instanceId });
    expect(action.abilityId).toContain('#granted.');
    // A creature that cannot attack pings at once.
    const wall = { ...giant, rulesText: 'Defender', keywords: ['Defender'] };
    const walled = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1',
      aiBattlefield: [wall, card('Thornbite Staff', 'ai', { attachedTo: wall.instanceId }), card('Forest', 'ai'), card('Forest', 'ai')] });
    expect(ping(walled)).toMatchObject({ cardId: wall.instanceId });
  });
  it('a land\'s Treasure tap is not a response: it banks mana, as a mana ability does', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai2', ai2Battlefield: [card("Bootleggers' Stash"), card('Forest')] });
    expect(granted(s, s.ai2Battlefield[1])).toHaveLength(1);
    expect(canRespond(s, 'ai2')).toBe(false);
    const elf = card('Llanowar Elves');
    const pinger = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai2', ai2Battlefield: [elf, card('Thornbite Staff', 'ai2', { attachedTo: elf.instanceId }), card('Forest'), card('Forest')] });
    expect(canRespond(pinger, 'ai2')).toBe(true);
  });
  it('a stale granted id is refused, never swapped for the ability that remains', () => {
    const giant = card('Hill Giant', 'ai2', { tapped: true, rulesText: '{1}: This creature gets +1/+0 until end of turn.' });
    const mantle = card('Umbral Mantle', 'ai2', { attachedTo: giant.instanceId });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [giant, mantle], ai2ManaPool: { C: 4 } });
    const [pump] = granted(s, giant);
    const gone = { ...s, ai2Battlefield: [giant] };
    expect(manuallyActivatedAbilities(giant, 'battlefield', computeStatics(gone))).toHaveLength(1);
    expect(validate(gone, 'ai2', act(gone, giant, pump)).ok).toBe(false);
    expect(activate(gone, 'ai2', act(gone, giant, pump)).stack).toEqual([]);
  });
});

describe('143: the review', () => {
  it('a control lock that takes all abilities takes the granted ones too, older or not', () => {
    const lock = { id: 'control_1', controller: 'ai2', lockAbilitiesAndCombat: true, timestamp: 50 };
    const token = card('Grizzly Bears', 'ai3', { name: 'Plant Token', isToken: true, controlEffects: [lock] });
    const zombie = card('Walking Corpse', 'ai3', { controlEffects: [lock] });
    const s = fourSeatState({ ai2Battlefield: [{ ...card('Insidious Roots'), enteredAt: 1 }, { ...card('Zombie Master'), enteredAt: 1 }, token, zombie] });
    const map = computeStatics(s);
    expect(colorsOf(token, map)).toEqual([]);
    expect(manuallyActivatedAbilities(zombie, 'battlefield', map).filter(a => a.activationGrant)).toEqual([]);
  });
  it('a basic land type set by Song of the Dryads removes printed abilities only: Bootleggers\' Stash still reaches the land', () => {
    const cradle = card("Gaea's Cradle", 'ai2', { enteredAt: 2 });
    const song = card('Song of the Dryads', 'ai3', { attachedTo: cradle.instanceId, enteredAt: 9 });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [{ ...card("Bootleggers' Stash"), enteredAt: 1 }, cradle], ai3Battlefield: [song] });
    expect(granted(s, cradle).map(a => a.raw)).toEqual([expect.stringMatching(/Create a Treasure token/)]);
    expect(colorsOf(cradle, computeStatics(s))).toEqual(['G']);
  });
  it('Liliana\'s emblem reaches a land that is a Swamp only through Urborg', () => {
    const lili = card('Liliana of the Dark Realms'), urborg = card('Urborg, Tomb of Yawgmoth'), forest = card('Forest');
    const s = withEmblem(fourSeatState({ ai2Battlefield: [lili, urborg, forest] }), lili);
    const map = computeStatics(s);
    expect(colorsOf(forest, map)).toContain('BBBB');
    expect(colorsOf(urborg, map)).toContain('BBBB');
  });
  it('an emblem\'s cast trigger reads its spell qualifier; a dies trigger fires for any creature', () => {
    const emblem = (text, id) => ({ id, controller: 'ai2', kind: 'quoted', name: 'Probe Emblem', text, enteredAt: 1 });
    // EDHREC cluster 234 — a typed cast is served now; the qualifier is read below.
    expect(quotedEmblemServed('Whenever you cast an instant or sorcery spell, you gain 1 life.')).toBe(true);
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', emblems: [emblem('Whenever you cast an instant or sorcery spell, you gain 1 life.', 'emblem_a')] });
    const cast = spell => emitEvent({ ...s, stack: [{ instanceId: 'stack_x', card: spell, controller: 'ai2' }] }, { type: 'cast', controller: 'ai2', subject: spell }, {}).state.stack.length;
    expect(cast(card('Grizzly Bears'))).toBe(1);
    expect(cast(card('Opt'))).toBe(2);
    const bear = card('Grizzly Bears', 'ai3');
    const d = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai3Graveyard: [bear], emblems: [emblem('Whenever a creature dies, you gain 1 life.', 'emblem_b')] });
    const died = emitEvent(d, { type: 'dies', controller: 'ai3', subject: bear }, { forceStackTriggers: true }).state;
    expect(died.stack.map(i => i.card.name)).toEqual(['Probe Emblem']);
    expect(resolveTop(died).ai2Life).toBe(41);
  });
  it('an irregular plural reaches its creatures, and the audit claims only the attach wordings the reader grants', () => {
    // A synthetic lord (no printed card has this exact line).
    const lord = { ...card('Grizzly Bears'), name: 'Probe Elf Lord', rulesText: 'Other Elves have "{1}: This creature gets +1/+1 until end of turn."' };
    const elf = card('Llanowar Elves');
    expect(granted(fourSeatState({ ai2Battlefield: [lord, elf] }), elf)).toHaveLength(1);
    expect(hostQuotesServed('Equipped creature has "{3}, {Q}: This creature gets +2/+2 until end of turn.')).toBe(true);
    expect(hostQuotesServed('Equipped creature gets +1/+0 and has first strike and "{R}: This creature gets +1/+0 until end of turn."')).toBe(false);
    expect(hostQuotesServed('Enchanted permanent has "{1}: This creature gets +1/+1 until end of turn."')).toBe(false);
  });
});
