// EDHREC cluster 132a — the activation locks: the type locks (Cursed Totem,
// Null Rod, Collector Ouphe, Stony Silence, Damping Matrix, Clarion
// Conqueror, Linvala, Keeper of Silence, Karn, the Great Creator), The
// Immortal Sun's loyalty lock, Pithing Needle's and Sorcerous Spyglass's named
// lock that spares mana abilities, and Grand Abolisher's ability half moved
// onto the same stamp. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-stax-132.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, handActivatableAbilities } from '../abilities';
import { computeStatics, activationForbiddenBySource } from '../statics';
import { validateCosts } from '../abilityCosts';
import { equipActivationError } from '../equipment';
import { activationLockError, activationProhibitionOf, isManaAbility } from '../namedActivations';
import { asEntersChoice, cardNameOptions } from '../asEnters';
import { getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { respondableOptions } from '../priority';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const activated = c => compileAbilities(c).find(a => a.kind === 'activated' && !isManaAbility(a));
const manaOf = c => compileAbilities(c).find(a => isManaAbility(a));
const loyalty = c => compileAbilities(c).find(a => a.kind === 'loyalty');
const pool = { W: 5, U: 5, B: 5, R: 5, G: 5, C: 5 };
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', playerManaPool: { ...pool }, aiManaPool: { ...pool }, ...over });
const produces = (s, c, side = 'player') => getManaProduction(c, { staticsMap: computeStatics(s), battlefield: s[side + 'Battlefield'] });
const reason = (s, c, ability, side = 'player') => validateCosts(ability, c, s, side).reason || '';

describe('the lock texts', () => {
  it('read the type, the opponents qualifier and the scope', () => {
    expect(activationProhibitionOf("Activated abilities of creatures can't be activated.")).toEqual({ types: ['creature'], opponentsOnly: false, scope: 'all' });
    expect(activationProhibitionOf("Activated abilities of artifacts and creatures can't be activated unless they're mana abilities.")).toEqual({ types: ['artifact', 'creature'], opponentsOnly: false, scope: 'nonmana' });
    expect(activationProhibitionOf("Activated abilities of artifacts, creatures, and planeswalkers can't be activated unless they're mana abilities.").types).toEqual(['artifact', 'creature', 'planeswalker']);
    expect(activationProhibitionOf("Activated abilities of creatures your opponents control can't be activated.")).toMatchObject({ opponentsOnly: true });
    expect(activationProhibitionOf("Players can't activate planeswalkers' loyalty abilities.")).toEqual({ types: ['planeswalker'], opponentsOnly: false, scope: 'loyalty' });
    expect(activationProhibitionOf("Activated abilities of creatures can't be activated until end of turn.")).toBeNull();
  });
});

describe('Cursed Totem: creatures, mana abilities included', () => {
  const s = () => board({ aiBattlefield: [card('Cursed Totem', 'ai')], playerBattlefield: [card('Llanowar Elves'), card('Prodigal Sorcerer'), card("Smuggler's Copter")],
    playerHand: [card('Angel of the Ruins')] });
  it('stops the Elves making mana and the Sorcerer pinging, naming the Totem', () => {
    const st = s(), elves = st.playerBattlefield[0], sorcerer = st.playerBattlefield[1];
    expect(produces(st, elves)).toBeNull();
    expect(solveManaPayment(parseManaCost('{G}'), {}, st.playerBattlefield, 0, { staticsMap: computeStatics(st), battlefield: st.playerBattlefield }).ok).toBe(false);
    expect(reason(st, sorcerer, activated(sorcerer))).toBe(`"Cursed Totem": Activated abilities of creatures can't be activated.`);
  });
  it('leaves an uncrewed Vehicle (an artifact) and a creature card in hand alone', () => {
    const st = s(), copter = st.playerBattlefield[2];
    expect(activationLockError(copter, computeStatics(st), activated(copter))).toBeNull();
    const angel = st.playerHand[0];
    const cycling = handActivatableAbilities(angel)[0];
    expect(cycling).toBeTruthy();
    expect(activationLockError(angel, computeStatics(st), cycling)).toBeNull();
  });
  it('releases the lock when the Totem phases out or leaves', () => {
    const phased = board({ aiBattlefield: [card('Cursed Totem', 'ai', { phasedOut: true })], playerBattlefield: [card('Llanowar Elves')] });
    expect(produces(phased, phased.playerBattlefield[0])).not.toBeNull();
  });
  it('mana floated before the Totem arrived is still spent', () => {
    const elves = card('Llanowar Elves', 'player', { tapped: true, floatingFrom: { G: 1 } });
    const st = board({ aiBattlefield: [card('Cursed Totem', 'ai')], playerBattlefield: [elves], playerManaPool: { G: 1 } });
    const paid = solveManaPayment(parseManaCost('{G}'), st.playerManaPool, st.playerBattlefield, 0, { staticsMap: computeStatics(st), battlefield: st.playerBattlefield });
    expect(paid.ok).toBe(true);
  });
});

describe('Stony Silence and Damping Matrix', () => {
  it("Stony Silence stops crew, equip and an artifact's mana", () => {
    const greaves = card('Lightning Greaves'), copter = card("Smuggler's Copter"), stone = card('Mind Stone'), bears = card('Grizzly Bears');
    const st = board({ aiBattlefield: [card('Stony Silence', 'ai')], playerBattlefield: [greaves, copter, stone, bears] });
    expect(reason(st, copter, activated(copter))).toContain('Stony Silence');
    expect(equipActivationError(st, greaves, 'player', bears.instanceId)).toContain('Stony Silence');
    expect(produces(st, stone)).toBeNull();
  });
  it('Damping Matrix spares mana abilities: Mind Stone taps, its draw is refused; the Elves still make mana', () => {
    const stone = card('Mind Stone'), elves = card('Llanowar Elves'), sorcerer = card('Prodigal Sorcerer');
    const st = board({ aiBattlefield: [card('Damping Matrix', 'ai')], playerBattlefield: [stone, elves, sorcerer] });
    expect(produces(st, stone)).not.toBeNull();
    expect(produces(st, elves)).not.toBeNull();
    expect(activationLockError(stone, computeStatics(st), manaOf(stone))).toBeNull();
    expect(reason(st, stone, activated(stone))).toContain('Damping Matrix');
    expect(reason(st, sorcerer, activated(sorcerer))).toContain('Damping Matrix');
  });
});

describe('the opponents-only locks', () => {
  it('Linvala, Keeper of Silence locks only the opponents', () => {
    const mine = card('Prodigal Sorcerer', 'ai'), theirs = card('Prodigal Sorcerer');
    const st = board({ aiBattlefield: [card('Linvala, Keeper of Silence', 'ai'), mine], playerBattlefield: [theirs] });
    expect(reason(st, theirs, activated(theirs))).toContain('Linvala');
    expect(activationLockError(mine, computeStatics(st), activated(mine))).toBeNull();
  });
  it("Karn, the Great Creator locks the opponents' artifacts, not its controller's", () => {
    const mine = card('Sol Ring', 'ai'), theirs = card('Sol Ring');
    const st = board({ aiBattlefield: [card('Karn, the Great Creator', 'ai'), mine], playerBattlefield: [theirs] });
    expect(produces(st, theirs)).toBeNull();
    expect(produces(st, mine, 'ai')).not.toBeNull();
  });
});

describe('the loyalty locks', () => {
  it("The Immortal Sun stops every seat's loyalty abilities, its controller's too; its extra draw compiles", () => {
    const teferi = card('Teferi, Time Raveler', 'ai'), sun = card('The Immortal Sun', 'ai');
    const st = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [sun, teferi] });
    expect(reason(st, teferi, loyalty(teferi), 'ai')).toContain('The Immortal Sun');
    const draw = compileAbilities(sun).find(a => /draw step/i.test(a.trigger || ''));
    expect(draw.effects).toEqual([expect.objectContaining({ kind: 'draw', amount: 1, who: 'you' })]);
  });
  it("Clarion Conqueror (no mana exception) refuses a loyalty ability and an artifact's mana", () => {
    const teferi = card('Teferi, Time Raveler'), ring = card('Sol Ring');
    const st = board({ aiBattlefield: [card('Clarion Conqueror', 'ai')], playerBattlefield: [teferi, ring] });
    expect(reason(st, teferi, loyalty(teferi))).toContain('Clarion Conqueror');
    expect(produces(st, ring)).toBeNull();
  });
});

describe('Pithing Needle and Sorcerous Spyglass', () => {
  it('may name a land, and spare mana abilities', () => {
    expect(asEntersChoice(card('Pithing Needle'))).toEqual({ kind: 'cardName', nonland: false, exceptMana: true });
    expect(asEntersChoice(card('Sorcerous Spyglass'))).toEqual({ kind: 'cardName', nonland: false, exceptMana: true });
    expect(asEntersChoice(card('Phyrexian Revoker'))).toEqual({ kind: 'cardName', nonland: true });
  });
  it('naming Mind Stone keeps its mana and refuses its draw', () => {
    const stone = card('Mind Stone');
    const st = board({ aiBattlefield: [card('Pithing Needle', 'ai', { chosenCardName: 'Mind Stone' })], playerBattlefield: [stone] });
    expect(produces(st, stone)).not.toBeNull();
    expect(reason(st, stone, activated(stone))).toContain('Pithing Needle');
  });
  it('the policy names an activation that is not a mana ability', () => {
    const st = board({ playerBattlefield: [card('Sol Ring'), card('Prodigal Sorcerer')] });
    const names = cardNameOptions(st, 'ai', { nonland: false, exceptMana: true });
    expect(names.indexOf('Prodigal Sorcerer')).toBeLessThan(names.indexOf('Sol Ring'));
  });
});

describe('Grand Abolisher on the same stamp', () => {
  const abolisherBoard = over => board({ activePlayer: 'ai', priorityPlayer: 'player', aiBattlefield: [card('Grand Abolisher', 'ai')], ...over });
  it("an opponent's Elves make no mana on the Abolisher's turn, and do on another", () => {
    const elves = card('Llanowar Elves');
    const st = abolisherBoard({ playerBattlefield: [elves] });
    expect(produces(st, elves)).toBeNull();
    expect(activationForbiddenBySource(st, 'player', elves)).toEqual({ name: 'Grand Abolisher', controller: 'ai' });
    const other = { ...st, activePlayer: 'ai2' };
    expect(produces(other, elves)).not.toBeNull();
  });
  it("a creature card's cycling from the hand stays legal (CR 109.2)", () => {
    const angel = card('Angel of the Ruins');
    const st = abolisherBoard({ playerHand: [angel] });
    expect(activationForbiddenBySource(st, 'player', angel)).toBeNull();
    expect(activationLockError(angel, computeStatics(st), handActivatableAbilities(angel)[0])).toBeNull();
  });
});

describe('the engine seat sees the locks', () => {
  it("Cursed Totem: the validator refuses the AI's Sorcerer, the practice seat never proposes it, no response window offers it", () => {
    const sorcerer = card('Prodigal Sorcerer', 'ai');
    const st = board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Cursed Totem')], aiBattlefield: [sorcerer],
      playerLife: 40, aiHand: [] });
    const ability = activated(sorcerer);
    const check = validateAiAction(st, { type: 'ACTIVATE_ABILITY', cardId: sorcerer.instanceId, abilityId: ability.id, targetPlayer: 'player' });
    expect(check.ok).toBe(false);
    expect(check.reason).toContain('Cursed Totem');
    expect((generateDummyActions(st).actions || []).some(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === sorcerer.instanceId)).toBe(false);
    const opts = respondableOptions(st, 'ai');
    expect(JSON.stringify(opts)).not.toContain(sorcerer.instanceId);
  });
});
