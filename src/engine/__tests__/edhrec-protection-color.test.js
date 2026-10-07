// EDHREC top-1000 — protection from a chosen colour, and the Equipment
// protections the report refused. Mother of Runes' tap and Sejiri Shelter's
// "Target creature you control gains protection from the color of your choice
// until end of turn" is a rung-only atom aimed like any target grant, whose
// colour is the resolution's question: a human is asked through the chooseOne
// request with each colour's grant as its option, an AI seat takes the first
// (the colour of whatever on the stack is aimed at the creature, else the
// colour most present among its opponents' permanents). Commander's Plate's
// "protection from each color that's not in your commander's color identity"
// is resolved at the statics scan from the controller's command zone. The
// Swords' "protection from black and from green" has reached the host since
// 0.8.2; the report's partial-static arm now knows it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, soleChosenColorProtection, decisionServedActivated, compiledSpellEffects } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics, unclaimedStaticRestriction } from '../statics';
import { protectionFrom, canTarget } from '../targeting';
import { protectionColorOptions } from '../protectionColor';
import { resolveScriptedItem } from '../resolution';
import { fourSeatState, twoSeatState, human, perm, bear, spellItem, abilityItem } from './deckd.fixture';

const MOTHER_TEXT = '{T}: Target creature you control gains protection from the color of your choice until end of turn.';
const SHELTER_TEXT = 'Target creature you control gains protection from the color of your choice until end of turn.';
const PLATE_TEXT = "Equipped creature gets +3/+3 and has protection from each color that's not in your commander's color identity.\nEquip commander {3}\nEquip {5}";
const FEAST_TEXT = 'Equipped creature gets +2/+2 and has protection from black and from green.\nWhenever equipped creature deals combat damage to a player, that player discards a card and you untap all lands you control.\nEquip {2}';

const mother = (owner) => perm(owner, 'mother', 'Mother of Runes', 'Creature — Human Cleric', { rulesText: MOTHER_TEXT, manaCost: '{W}', cmc: 1, power: '1', toughness: '1' });
const shelter = (owner) => perm(owner, 'shelter', 'Sejiri Shelter', 'Instant', { rulesText: SHELTER_TEXT, manaCost: '{1}{W}', cmc: 2 });
const plate = (owner, over = {}) => perm(owner, 'plate', "Commander's Plate", 'Artifact — Equipment', { rulesText: PLATE_TEXT, manaCost: '{1}', cmc: 1, ...over });
const feast = (owner, over = {}) => perm(owner, 'feast', 'Sword of Feast and Famine', 'Artifact — Equipment', { rulesText: FEAST_TEXT, manaCost: '{3}', cmc: 3, ...over });
const murder = (owner) => perm(owner, 'murder', 'Murder', 'Instant', { rulesText: 'Destroy target creature.', manaCost: '{1}{B}{B}', cmc: 3, colors: ['B'] });
const bolt = (owner) => perm(owner, 'bolt', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.', manaCost: '{R}', cmc: 1, colors: ['R'] });
const rancor = (owner) => perm(owner, 'rancor', 'Rancor', 'Enchantment — Aura', { rulesText: 'Enchant creature', manaCost: '{G}', cmc: 1, colors: ['G'] });
const elf = (owner, id) => perm(owner, id, 'Llanowar Elves', 'Creature — Elf Druid', { manaCost: '{G}', cmc: 1, power: '1', toughness: '1', colors: ['G'] });
const commander = (owner, identity) => perm(owner, 'cmd', `Commander ${owner}`, 'Legendary Creature — Human Knight', { colorIdentity: identity, isCommander: true });

const tapOf = (card) => compileAbilities(card).find(a => a.kind === 'activated');
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, {}); expect(r.handled).toBe(true); return r; };
const colorsOf = (options) => options.map(o => o.color);

describe('the compiler', () => {
  it('Mother of Runes: the tap is one rung-only atom aimed at a creature you control, and the rung claims it', () => {
    const a = tapOf(mother('player'));
    expect(a.costs.map(c => c.kind)).toEqual(['tap']);
    expect(a.effects).toEqual([{ kind: 'chosenColorProtection', target: 'creature you control', keywords: [], raw: expect.any(String) }]);
    expect(soleChosenColorProtection([a])).toMatchObject({ kind: 'chosenColorProtection' });
    expect(decisionServedActivated(a)).toBe(true);
    expect(toMutations(a, { controller: 'player', sourceCard: mother('player'), state: twoSeatState(), targetId: 'player_bear' })).toEqual([]);
  });
  it('Sejiri Shelter: the spell form escapes for the same rung', () => {
    const compiled = compiledSpellEffects(shelter('player'));
    expect(soleChosenColorProtection(compiled)).toMatchObject({ kind: 'chosenColorProtection', target: 'creature you control' });
  });
  it('a mass grant naming the chosen colour refuses rather than granting a colour called "chosen"', () => {
    const a = compileAbilities(perm('player', 'x', 'Test', 'Instant', { rulesText: 'Creatures you control gain protection from the color of your choice until end of turn.' }));
    expect(a.every(x => x.effects.every(e => e.kind !== 'targetGrant' && e.kind !== 'massGrant' && e.kind !== 'chosenColorProtection'))).toBe(true);
    expect(a.some(x => x.effects.some(e => e.kind === 'unparsed'))).toBe(true);
  });
});

describe('the colour the AI takes', () => {
  const board = (over = {}) => fourSeatState({ playerBattlefield: [bear('player', 'b')], activePlayer: 'ai', priorityPlayer: 'player', ...over });
  it('the colour of the spell on the stack aimed at the creature comes first', () => {
    const s = board({ stack: [spellItem(murder('ai2'), 'ai2', { targetCardId: 'player_b' })], ai3Battlefield: [elf('ai3', 'e1'), elf('ai3', 'e2')] });
    expect(colorsOf(protectionColorOptions(s, 'player', bear('player', 'b'), { keywords: [] }))[0]).toBe('black');
  });
  it("else the colour most present among the opponents' creatures, then their other permanents; the printed order breaks ties", () => {
    const s = board({ ai3Battlefield: [elf('ai3', 'e1'), elf('ai3', 'e2')], ai2Battlefield: [perm('ai2', 'shrine', 'Red Shrine', 'Enchantment', { colors: ['R'] })] });
    expect(colorsOf(protectionColorOptions(s, 'player', bear('player', 'b'), { keywords: [] })).slice(0, 2)).toEqual(['green', 'red']);
    expect(colorsOf(protectionColorOptions(board(), 'player', bear('player', 'b'), { keywords: [] }))).toEqual(['white', 'blue', 'black', 'red', 'green']);
    const own = board({ playerBattlefield: [bear('player', 'b'), elf('player', 'mine')], stack: [spellItem(murder('player'), 'player', { targetCardId: 'player_b' })] });
    expect(colorsOf(protectionColorOptions(own, 'player', bear('player', 'b'), { keywords: [] }))[0]).toBe('white');
  });
  it('each option is one GRANT_TEMP of that colour on the target', () => {
    const [first] = protectionColorOptions(board(), 'player', bear('player', 'b'), { keywords: [] });
    expect(first).toEqual({ color: 'white', label: 'White', mutations: [{ type: 'GRANT_TEMP', cardIds: ['player_b'], flags: [], protection: ['white'] }] });
  });
});

describe('the rung', () => {
  it("an AI seat's Mother of Runes answers the black removal aimed at its creature: the Bears is protected from black until end of turn", () => {
    const m = mother('ai');
    const s = twoSeatState({ aiBattlefield: [m, bear('ai', 'b')], playerBattlefield: [], activePlayer: 'player', priorityPlayer: 'ai',
      stack: [spellItem(murder('player'), 'player', { targetCardId: 'ai_b' })] });
    const item = abilityItem(m, tapOf(m), 'ai', { targetCardId: 'ai_b' });
    const r = resolve({ ...s, stack: [...s.stack, item] }, item);
    const protectedBear = r.state.aiBattlefield.find(c => c.instanceId === 'ai_b');
    expect(protectedBear.tempProtection).toEqual(['black']);
    expect(protectionFrom(protectedBear)).toContain('black');
    expect(canTarget(murder('player'), 'player', protectedBear, 'ai', computeStatics(r.state))).toBe(false);
    expect(canTarget(bolt('player'), 'player', protectedBear, 'ai', computeStatics(r.state))).toBe(true);
    expect(r.state.logHistory.some(l => /AI chooses Black for "Mother of Runes"/.test(l))).toBe(true);
    expect(r.state.stack.map(i => i.instanceId)).toEqual(['stack_player_murder']);
  });
  it('a human is asked with the five colours as options, and applying an option grants that colour', () => {
    const s = human(twoSeatState({ playerBattlefield: [mother('player'), bear('player', 'b')], activePlayer: 'player', priorityPlayer: 'player' }), 'player');
    const item = spellItem(shelter('player'), 'player', { targetCardId: 'player_b' });
    const r = resolve({ ...s, stack: [item] }, item);
    expect(r.requests).toHaveLength(1);
    expect(r.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', sourceCardName: 'Sejiri Shelter', choiceKind: 'color', min: 1, max: 1,
      labels: ['White', 'Blue', 'Black', 'Red', 'Green'] });
    const green = r.requests[0].labels.indexOf('Green');
    const done = applyMutations({ ...s, stack: [] }, r.requests[0].optionMutations[green], 'player', {});
    expect(done.playerBattlefield.find(c => c.instanceId === 'player_b').tempProtection).toEqual(['green']);
  });
  it('a target gone by resolution fizzles the ability (the generic target check, ahead of the rung)', () => {
    const m = mother('ai');
    const s = twoSeatState({ aiBattlefield: [m], activePlayer: 'ai', priorityPlayer: 'ai' });
    const item = abilityItem(m, tapOf(m), 'ai', { targetCardId: 'ai_gone' });
    const r = resolve({ ...s, stack: [item] }, item);
    expect(r.state.stack).toEqual([]);
    expect(r.state.logHistory.at(-1)).toMatch(/\[Fizzle\] "Mother of Runes Ability" resolves with no legal targets and does nothing/);
    expect(r.state.aiBattlefield.every(c => !c.tempProtection)).toBe(true);
  });
});

describe("Commander's Plate and the Swords", () => {
  it("the Plate grants protection from each colour outside the controller's commander identity", () => {
    const s = twoSeatState({ playerBattlefield: [bear('player', 'b'), plate('player', { attachedTo: 'player_b' })],
      playerCommandZone: { commander: commander('player', ['R', 'W']), taxCount: 0, inZone: false } });
    const statics = computeStatics(s);
    expect(statics.get('player_b').keywordParams.protection).toEqual(['blue', 'black', 'green']);
    expect(statics.get('player_b').powerDelta).toBe(3);
    const host = s.playerBattlefield[0];
    expect(protectionFrom(host, statics)).toEqual(['blue', 'black', 'green']);
    expect(canTarget(rancor('player'), 'player', host, 'player', statics)).toBe(false);
    expect(canTarget(bolt('ai'), 'ai', host, 'player', statics)).toBe(true);
  });
  it('with no commander the Plate grants protection from every colour', () => {
    const s = twoSeatState({ playerBattlefield: [bear('player', 'b'), plate('player', { attachedTo: 'player_b' })] });
    expect(computeStatics(s).get('player_b').keywordParams.protection).toEqual(['white', 'blue', 'black', 'red', 'green']);
  });
  it('the report no longer names a carried protection as a dropped restriction, and still names one nobody reads', () => {
    expect(unclaimedStaticRestriction(feast('player'))).toBeNull();
    expect(unclaimedStaticRestriction(plate('player'))).toBeNull();
    // EDHREC cluster 359 — "hexproof from monocolored" is read now; a quality
    // targeting.js does not read is still named.
    expect(unclaimedStaticRestriction(perm('player', 'x', 'Test Blade', 'Artifact — Equipment', { rulesText: 'Equipped creature gets +2/+2 and has hexproof from monocolored.\nEquip {2}' }))).toBeNull();
    expect(unclaimedStaticRestriction(perm('player', 'x', 'Test Blade', 'Artifact — Equipment', { rulesText: 'Equipped creature gets +2/+2 and has hexproof from Dragons.\nEquip {2}' })))
      .toBe('Equipped creature gets +2/+2 and has hexproof from Dragons');
    const s = twoSeatState({ playerBattlefield: [bear('player', 'b'), feast('player', { attachedTo: 'player_b' })] });
    expect(computeStatics(s).get('player_b').keywordParams.protection).toEqual(['black', 'green']);
  });
});
