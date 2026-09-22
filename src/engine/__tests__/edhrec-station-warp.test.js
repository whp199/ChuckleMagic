// EDHREC cluster 119 — Station and Warp (Edge of Eternities). Station taps
// another creature for charge counters equal to its power, as a sorcery; each
// "N+ |" band is abilities the permanent has only from N charge counters, and
// a Spacecraft is an artifact creature from its creature band. Warp casts a
// card from the hand for its warp cost; the permanent is exiled at the
// beginning of the next end step and its owner may cast it from exile on a
// later turn. Every oracle string is the fixture's Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-station-warp.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, abilityIsLive, activatableAbilities, orphanedManaAbilities, warpCostOf, castableFromExile, stageReachable } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { declareAttackers } from '../attackers';
import { computeStatics } from '../statics';
import { effectiveTypeLine, hasReplacementEffect } from '../replacements';
import { validateAiAction } from '../../services/aiValidation';
import { hasKeyword, hasKeywordWithStatics, getManaProduction, canDeclareAttacker, parseManaCost, getStats } from '../../services/rules';
import { getExtraLandAllowance } from '../../services/triggers';
import { liveStationText, stationIsCreature, stationThresholds, hasStationBands } from '../station';
import { toScenario, loadScenario } from '../../services/scenario';

const ctx = { forceStackTriggers: true };
let seq = 0;
const card = (name, side, extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`missing fixture card ${name}`);
  return { ...printed, instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const charged = (name, side, n, extra = {}) => card(name, side, { counters: { charge: n }, ...extra });
const table = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'main1',
  ...Object.fromEntries(SEATS.map(s => [`${s}Library`, ['Island', 'Forest', 'Plains', 'Swamp', 'Mountain'].map(n => card(n, s))])), ...over });
const act = (state, side, action) => fromView(applyAiAction(viewFor(state, side), swapAction(action, side, 'ai'), ctx).state, side);
const validate = (state, side, action) => validateAiAction(viewFor(state, side), swapAction(action, side, 'ai'));
const resolveTop = state => { const r = resolveScriptedItem(state, state.stack.at(-1), ctx); expect(r.handled).toBe(true); return r.state; };
const drain = state => { let s = state; for (let i = 0; i < 10 && s.stack.length; i++) s = resolveTop(s); return s; };
const onField = (s, side, id) => s[`${side}Battlefield`].find(c => c.instanceId === id);
const stationOf = c => compileAbilities(c).find(a => a.keyword === 'station');
const stationAct = (s, side, source, tapped) => act(s, side, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: stationOf(source).id, costChoices: { 0: [tapped.instanceId] } });
const endStep = (s, side) => emitEvent({ ...s, currentPhase: 'end', activePlayer: side, priorityPlayer: side }, { type: 'endStep', controller: side }, ctx).state;
const nextTurn = (s, side) => ({ ...s, activePlayer: side, priorityPlayer: side, currentPhase: 'main1', turnNumber: s.turnNumber + 1 });

describe('Station compiles as a sorcery-speed tap of another creature, its bands as stages', () => {
  it('Station is an activated ability: tap another creature you control, sorcery timing, the charge effect', () => {
    const evendo = card('Evendo, Waking Haven', 'ai');
    const station = stationOf(evendo);
    expect(station).toMatchObject({ kind: 'activated', timing: 'sorcery', costs: [{ kind: 'tapOther', amount: 1, filter: 'creature' }], effects: [{ kind: 'stationCharge' }] });
    expect(station.effectText).toMatch(/turn on at 12\+ charge counters/);
    expect(stageReachable(station)).toBe(true);
  });
  it('every line after the first band header belongs to that band, with the header struck', () => {
    const craft = card('Uthros Research Craft', 'ai');
    const staged = compileAbilities(craft).filter(a => a.stage);
    expect(staged.map(a => [a.stage.kind, a.stage.n])).toEqual([['station', 3], ['station', 12], ['station', 12]]);
    expect(staged.every(a => !/^\d+\+/.test(a.raw))).toBe(true);
    expect(staged.every(a => stageReachable(a))).toBe(true);
    expect(stationThresholds(craft)).toEqual([3, 12]);
    expect(stationThresholds(card('Exploration Broodship', 'ai'))).toEqual([3, 8]);
  });
  it('a d20 table row ("15+ | …", Wyll\'s Reversal) is not a band: only a card printing Station has bands', () => {
    const wyll = { name: "Wyll's Reversal", typeLine: 'Instant', counters: {}, rulesText: 'Choose target spell or ability with one or more targets. Roll a d20 and add the greatest power among creatures you control.\n1—14 | You may choose new targets for that spell or ability.\n15+ | You may choose new targets for that spell or ability. Then copy it. You may choose new targets for the copy.' };
    expect(hasStationBands(wyll)).toBe(false);
    expect(liveStationText(wyll)).toBe(wyll.rulesText);
    expect(compileAbilities(wyll).some(a => a.stage?.kind === 'station')).toBe(false);
  });
  it('a band is live from its charge count, and not a counter before', () => {
    const band = compileAbilities(card('Evendo, Waking Haven', 'ai')).find(a => a.stage?.n === 12);
    expect(abilityIsLive(charged('Evendo, Waking Haven', 'ai', 11), band)).toBe(false);
    expect(abilityIsLive(charged('Evendo, Waking Haven', 'ai', 12), band)).toBe(true);
    expect(liveStationText(charged('Evendo, Waking Haven', 'ai', 0))).not.toMatch(/for each creature/);
    expect(liveStationText(charged('Evendo, Waking Haven', 'ai', 12))).toMatch(/^\{G\}, \{T\}: Add \{G\} for each creature you control\.$/m);
  });
});

describe('Station puts charge counters equal to the tapped creature\'s power', () => {
  it.each(SEATS)('%s: taps the chosen creature and charges the Planet by its power', side => {
    const evendo = card('Evendo, Waking Haven', side), dragon = card('Shivan Dragon', side, { summoningSickness: true });
    const s = table(side, { [`${side}Battlefield`]: [evendo, dragon] });
    const pending = stationAct(s, side, evendo, dragon);
    expect(pending.stack).toHaveLength(1);
    expect(onField(pending, side, dragon.instanceId).tapped).toBe(true);
    const done = resolveTop(pending);
    expect(onField(done, side, evendo.instanceId).counters).toEqual({ charge: 5 });
  });
  it('reads the power as the creature last existed when it has left before resolution', () => {
    const craft = card('Uthros Research Craft', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const pending = stationAct(table('ai', { aiBattlefield: [craft, dragon] }), 'ai', craft, dragon);
    expect(pending.stack.at(-1).costPaid.tappedPowers).toEqual({ [dragon.instanceId]: 5 });
    const gone = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: dragon.instanceId, to: 'graveyard' }], 'ai', ctx);
    expect(onField(resolveTop(gone), 'ai', craft.instanceId).counters.charge).toBe(5);
  });
  it('is a sorcery: not with something on the stack, not on another seat\'s turn, and never with the Station itself or a tapped creature', () => {
    const evendo = card('Evendo, Waking Haven', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiBattlefield: [evendo, bears] });
    const action = { type: 'ACTIVATE_ABILITY', cardId: evendo.instanceId, abilityId: stationOf(evendo).id, costChoices: { 0: [bears.instanceId] } };
    expect(validate(s, 'ai', action).ok).toBe(true);
    expect(validate({ ...s, activePlayer: 'ai2' }, 'ai', action).ok).toBe(false);
    expect(validate({ ...s, stack: [{ instanceId: 'x', card: { name: 'Spell' }, controller: 'ai2' }] }, 'ai', action).ok).toBe(false);
    expect(validate({ ...s, aiBattlefield: [evendo, { ...bears, tapped: true }] }, 'ai', action).ok).toBe(false);
    // The only creature is a Spacecraft charging itself: "another creature" refuses it.
    const ship = charged('Exploration Broodship', 'ai', 8);
    const own = { type: 'ACTIVATE_ABILITY', cardId: ship.instanceId, abilityId: stationOf(ship).id };
    expect(validate(table('ai', { aiBattlefield: [ship] }), 'ai', own).ok).toBe(false);
  });
  it('the engine seat taps its BIGGEST creature for it', () => {
    const evendo = card('Evendo, Waking Haven', 'ai'), bears = card('Grizzly Bears', 'ai'), dragon = card('Shivan Dragon', 'ai');
    const s = table('ai', { aiBattlefield: [evendo, bears, dragon] });
    const done = act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: evendo.instanceId, abilityId: stationOf(evendo).id });
    expect(onField(done, 'ai', dragon.instanceId).tapped).toBe(true);
    expect(onField(done, 'ai', bears.instanceId).tapped).toBe(false);
  });
  it('Loading Zone doubles the charge counters on a Planet or Spacecraft, and every kind on a creature — not on another artifact', () => {
    const zone = card('Loading Zone', 'ai'), evendo = card('Evendo, Waking Haven', 'ai'), dragon = card('Shivan Dragon', 'ai'), ring = card('Sol Ring', 'ai');
    const s = table('ai', { aiBattlefield: [zone, evendo, dragon, ring] });
    expect(hasReplacementEffect(zone)).toBe(true);
    expect(onField(resolveTop(stationAct(s, 'ai', evendo, dragon)), 'ai', evendo.instanceId).counters.charge).toBe(10);
    const placed = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: dragon.instanceId, counterType: '+1/+1', amount: 1 },
      { type: 'ADD_COUNTER', cardId: ring.instanceId, counterType: 'charge', amount: 1 }], 'ai', ctx);
    expect(onField(placed, 'ai', dragon.instanceId).counters['+1/+1']).toBe(2);
    expect(onField(placed, 'ai', ring.instanceId).counters.charge).toBe(1);
  });
});

describe('the bands', () => {
  it('Evendo\'s 12+ mana ability is there only from twelve charge counters', () => {
    const low = charged('Evendo, Waking Haven', 'ai', 11), high = charged('Evendo, Waking Haven', 'ai', 12);
    expect(orphanedManaAbilities(low).some(a => a.stage)).toBe(false);
    expect(orphanedManaAbilities(high).some(a => a.stage?.n === 12)).toBe(true);
    // Susur Secundi's 12+ draw is an ordinary activated ability, gated the same way.
    expect(activatableAbilities(charged('Susur Secundi, Void Altar', 'ai', 11)).filter(a => a.stage)).toEqual([]);
    expect(activatableAbilities(charged('Susur Secundi, Void Altar', 'ai', 12)).filter(a => a.stage)).toHaveLength(1);
  });
  it('The Eternity Elevator taps for {C}{C}{C} until 20+, then also for that many mana of one colour', () => {
    const low = getManaProduction(charged('The Eternity Elevator', 'ai', 19), { battlefield: [] });
    expect(low.options.map(o => o.bundle)).toEqual([expect.objectContaining({ C: 3 })]);
    const high = getManaProduction(charged('The Eternity Elevator', 'ai', 20), { battlefield: [] });
    expect(high.options.some(o => o.bundle.G === 20)).toBe(true);
  });
  it('Exploration Broodship grants its extra land drop from 3+, and not before', () => {
    expect(getExtraLandAllowance([charged('Exploration Broodship', 'ai', 2)])).toBe(0);
    expect(getExtraLandAllowance([charged('Exploration Broodship', 'ai', 3)])).toBe(1);
  });
  it('a band keyword is the permanent\'s only from its band: The Seriema flies from 7+', () => {
    expect(hasKeyword(charged('The Seriema', 'ai', 6), 'flying')).toBe(false);
    expect(hasKeyword(charged('The Seriema', 'ai', 7), 'flying')).toBe(true);
    // The statics scan reads the same band: from 7+, other TAPPED legendary creatures have indestructible.
    const legend = { ...card('Shivan Dragon', 'ai', { tapped: true }), typeLine: 'Legendary Creature — Dragon' };
    const untapped = { ...card('Shivan Dragon', 'ai'), typeLine: 'Legendary Creature — Dragon' };
    const at = n => computeStatics(table('ai', { aiBattlefield: [charged('The Seriema', 'ai', n), legend, untapped] }));
    expect(hasKeywordWithStatics(legend, 'indestructible', at(6))).toBe(false);
    expect(hasKeywordWithStatics(legend, 'indestructible', at(7))).toBe(true);
    expect(hasKeywordWithStatics(untapped, 'indestructible', at(7))).toBe(false);
  });
  it('Uthros Research Craft draws and charges itself for an artifact spell from 3+, and not at 2', () => {
    const run = n => {
      const craft = charged('Uthros Research Craft', 'ai', n), ring = card('Sol Ring', 'ai');
      const s = table('ai', { aiBattlefield: [craft], aiHand: [ring], aiManaPool: { C: 1 } });
      return { craft, done: drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: ring.instanceId })) };
    };
    const off = run(2);
    expect(onField(off.done, 'ai', off.craft.instanceId).counters.charge).toBe(2);
    expect(off.done.aiHand).toHaveLength(0);
    const on = run(3);
    expect(onField(on.done, 'ai', on.craft.instanceId).counters.charge).toBe(4);
    expect(on.done.aiHand).toHaveLength(1);
    expect(on.done.aiBattlefield.map(c => c.name)).toContain('Sol Ring');
  });
});

describe('a Spacecraft is an artifact creature from its creature band', () => {
  it('Exploration Broodship at 7 is not a creature and cannot attack; at 8 it is a 4/4 flying artifact creature that can', () => {
    const at = n => { const ship = charged('Exploration Broodship', 'ai', n); const s = table('ai', { aiBattlefield: [ship] }); return { ship, s, map: computeStatics(s) }; };
    const seven = at(7);
    expect(stationIsCreature(seven.ship)).toBe(false);
    expect(effectiveTypeLine(seven.ship, seven.map)).toBe('Artifact — Spacecraft');
    expect(canDeclareAttacker(seven.ship, seven.map).ok).toBe(false);
    const eight = at(8);
    expect(effectiveTypeLine(eight.ship, eight.map)).toBe('Artifact Creature — Spacecraft');
    expect(canDeclareAttacker(eight.ship, eight.map).ok).toBe(true);
    expect(hasKeywordWithStatics(eight.ship, 'flying', eight.map)).toBe(true);
    expect(getStats(eight.ship, eight.map.get(eight.ship.instanceId))).toMatchObject({ power: 4, toughness: 4 });
    // A Planet has no creature band, however charged.
    expect(stationIsCreature(charged('Evendo, Waking Haven', 'ai', 30))).toBe(false);
  });
  it('the printed card elsewhere, and a copy without counters, is what it prints', () => {
    const ship = charged('Exploration Broodship', 'ai', 8);
    expect(ship.typeLine).toBe('Artifact — Spacecraft');
    const copy = { ...ship, instanceId: 'ai_copy', counters: {} };
    const map = computeStatics(table('ai', { aiBattlefield: [ship, copy] }));
    expect(effectiveTypeLine(copy, map)).toBe('Artifact — Spacecraft');
  });
  it('Uthros Research Craft at 12 is a flier with +1/+0 for each artifact its controller has', () => {
    const craft = charged('Uthros Research Craft', 'ai', 12), ring = card('Sol Ring', 'ai');
    const map = computeStatics(table('ai', { aiBattlefield: [craft, ring] }));
    expect(effectiveTypeLine(craft, map)).toBe('Artifact Creature — Spacecraft');
    expect(getStats(craft, map.get(craft.instanceId))).toMatchObject({ power: 2, toughness: 8 });
  });
  it('Dawnsire\'s attack trigger is there from 10+: 100 damage to up to one target creature or planeswalker', () => {
    const run = n => {
      const dawnsire = charged('Dawnsire, Sunstar Dreadnought', 'ai', n), bears = card('Grizzly Bears', 'ai'), dragon = card('Shivan Dragon', 'ai2');
      const s = table('ai', { currentPhase: 'declareAttackers', aiBattlefield: [dawnsire, bears], ai2Battlefield: [dragon] });
      return { dragon, res: declareAttackers(s, 'ai', [{ cardId: bears.instanceId, defender: 'ai2' }], {}) };
    };
    expect(run(9).res.state.stack).toEqual([]);
    const { dragon, res } = run(10);
    expect(res.state.stack).toHaveLength(1);
    const done = drain(res.state);
    expect(onField(done, 'ai2', dragon.instanceId)).toBeUndefined();
    expect(done.ai2Graveyard.map(c => c.name)).toContain('Shivan Dragon');
  });
});

describe('the station cards\' other lines', () => {
  it('The Seriema\'s entry finds a LEGENDARY creature card', () => {
    const seriema = card('The Seriema', 'ai');
    const legend = { ...card('Shivan Dragon', 'ai'), name: 'Legendary Dragon', typeLine: 'Legendary Creature — Dragon' };
    const plain = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiHand: [seriema], aiManaPool: { W: 3 }, aiLibrary: [plain, legend, card('Island', 'ai')] });
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: seriema.instanceId }));
    expect(done.aiBattlefield.map(c => c.name)).toContain('The Seriema');
    expect(done.aiHand.map(c => c.name)).toEqual(['Legendary Dragon']);
  });
  it('Adagia\'s 12+ copy is a LEGENDARY token copy of an artifact or enchantment its controller has', () => {
    const adagia = charged('Adagia, Windswept Bastion', 'ai', 12), ring = card('Sol Ring', 'ai');
    const ability = compileAbilities(adagia).find(a => a.stage?.n === 12);
    expect(ability.effects[0]).toMatchObject({ kind: 'tokenCopyOfTarget', target: 'artifact or enchantment you control', legendary: true });
    const s = table('ai', { aiBattlefield: [adagia, ring, card('Plains', 'ai'), card('Plains', 'ai'), card('Plains', 'ai'), card('Plains', 'ai')] });
    const done = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: adagia.instanceId, abilityId: ability.id, targetCardId: ring.instanceId }));
    const token = done.aiBattlefield.find(c => c.isToken);
    expect(token).toMatchObject({ name: 'Sol Ring' });
    expect(token.typeLine).toMatch(/\bLegendary Artifact\b/);
  });
  it('Haliya draws at its controller\'s end step only after 3 or more life gained that turn', () => {
    const run = gained => {
      const haliya = card('Haliya, Guided by Light', 'ai');
      const s = table('ai', { aiBattlefield: [haliya], lifeGainedThisTurn: { player: 0, ai: gained, ai2: 0, ai3: 0 } });
      return drain(endStep(s, 'ai')).aiHand.length;
    };
    expect(run(2)).toBe(0);
    expect(run(3)).toBe(1);
  });
});

describe('Warp', () => {
  const setup = (side, over = {}) => table(side, { [`${side}Hand`]: [card('Exalted Sunborn', side)], [`${side}ManaPool`]: { W: 2 }, ...over });
  const sunbornOf = (s, side) => s[`${side}Battlefield`].find(c => c.name === 'Exalted Sunborn');
  it('reads the warp cost; a card without warp has none', () => {
    expect(warpCostOf(card('Exalted Sunborn', 'ai'))).toEqual(parseManaCost('{1}{W}'));
    expect(warpCostOf(card('Shivan Dragon', 'ai'))).toBeNull();
    expect(compileAbilities(card('Loading Zone', 'ai')).find(a => a.warpCost)).toMatchObject({ kind: 'altCast' });
  });
  it.each(SEATS)('%s: pays the warp cost, is exiled at the next end step, and is castable from exile on a later turn for its mana cost', side => {
    const s = setup(side);
    const hand = s[`${side}Hand`][0];
    const pending = act(s, side, { type: 'CAST_SPELL', cardId: hand.instanceId, warped: true });
    expect(pending.stack).toHaveLength(1);
    expect(pending.stack[0].card.warped).toBe(true);
    expect(Object.values(pending[`${side}ManaPool`]).reduce((n, v) => n + v, 0)).toBe(0);
    const done = resolveTop(pending);
    const sunborn = sunbornOf(done, side);
    expect(typeof sunborn.warpId).toBe('string');
    expect(done.delayedDepartures).toEqual([expect.objectContaining({ controller: side, cardId: sunborn.instanceId, warpId: sunborn.warpId, action: 'exile' })]);
    expect(done.logHistory.some(l => /\[Warp\] "Exalted Sunborn" was cast for its warp cost/.test(l))).toBe(true);
    const stacked = endStep(done, side);
    expect(stacked.stack.map(i => i.card.name)).toEqual(['Exalted Sunborn Warp Exile']);
    const exiled = resolveTop(stacked);
    expect(sunbornOf(exiled, side)).toBeUndefined();
    const inExile = exiled[`${side}Exile`].find(c => c.name === 'Exalted Sunborn');
    expect(inExile.castPermission).toMatchObject({ by: side });
    expect(inExile.castPermission.expiresAfterTurn).toBeUndefined();
    // Not this turn; from the next turn on, and for as long as it stays exiled.
    expect(castableFromExile(inExile, exiled, side)).toBe(false);
    const later = nextTurn({ ...exiled, [`${side}ManaPool`]: { W: 5 } }, side);
    expect(castableFromExile(inExile, later, side)).toBe(true);
    for (const other of SEATS.filter(x => x !== side)) expect(castableFromExile(inExile, later, other)).toBe(false);
    expect(castableFromExile(inExile, nextTurn(later, side), side)).toBe(true);
    // Warp is from the hand only; from exile it is cast for its mana cost.
    expect(validate(later, side, { type: 'CAST_SPELL', cardId: inExile.instanceId, warped: true }).ok).toBe(false);
    const recast = act(later, side, { type: 'CAST_SPELL', cardId: inExile.instanceId });
    expect(recast.stack).toHaveLength(1);
    expect(Object.values(recast[`${side}ManaPool`]).reduce((n, v) => n + v, 0)).toBe(0);
    const again = resolveTop(recast);
    expect(sunbornOf(again, side).warpId).toBeUndefined();
    expect(again.delayedDepartures || []).toEqual([]);
  });
  it('refuses warp on a card without it and one it cannot pay; cast normally, nothing is scheduled', () => {
    const s = setup('ai', { aiHand: [card('Exalted Sunborn', 'ai'), card('Shivan Dragon', 'ai')] });
    expect(validate(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[1].instanceId, warped: true }).ok).toBe(false);
    expect(validate(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, warped: true, dashed: true }).ok).toBe(false);
    expect(act({ ...s, aiManaPool: { W: 1 } }, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, warped: true }).stack).toEqual([]);
    const normal = resolveTop(act({ ...s, aiManaPool: { W: 5 } }, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId }));
    expect(sunbornOf(normal, 'ai').warpId).toBeUndefined();
    expect(normal.delayedDepartures || []).toEqual([]);
  });
  it('a warped permanent that left before the end step is not exiled or granted anything', () => {
    const s = setup('ai');
    const done = resolveTop(act(s, 'ai', { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, warped: true }));
    const sunborn = sunbornOf(done, 'ai');
    const dead = applyMutations(done, [{ type: 'MOVE_CARD', cardId: sunborn.instanceId, to: 'graveyard' }], 'ai', ctx);
    const after = drain(endStep(dead, 'ai'));
    expect(after.aiGraveyard.map(c => c.name)).toContain('Exalted Sunborn');
    expect(after.aiExile || []).toEqual([]);
  });
  it('Anticausal Vestige warped for {4}: the end-step exile is a leave — it draws, then puts a permanent card up to its land count onto the battlefield tapped', () => {
    const vestige = card('Anticausal Vestige', 'ai');
    const lands = [card('Forest', 'ai'), card('Forest', 'ai'), card('Island', 'ai')];
    const dragon = card('Shivan Dragon', 'ai'), ring = card('Sol Ring', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = table('ai', { aiHand: [vestige, dragon, ring], aiBattlefield: lands, aiManaPool: { C: 4 }, aiLibrary: [bears, card('Island', 'ai')] });
    const done = resolveTop(act(s, 'ai', { type: 'CAST_SPELL', cardId: vestige.instanceId, warped: true }));
    const exiled = resolveTop(endStep(done, 'ai'));
    expect(exiled.aiExile.map(c => c.name)).toEqual(['Anticausal Vestige']);
    expect(exiled.stack.map(i => i.card.name)).toEqual([expect.stringMatching(/Anticausal Vestige/)]);
    const after = drain(exiled);
    // Drew the Bears; the Dragon (6) is over the three lands, so the costliest legal card goes in, tapped.
    const put = after.aiBattlefield.find(c => c.name === 'Grizzly Bears') || after.aiBattlefield.find(c => c.name === 'Sol Ring');
    expect(put).toBeTruthy();
    expect(put.tapped).toBe(true);
    expect(after.aiHand.map(c => c.name)).toContain('Shivan Dragon');
    expect(after.aiHand).toHaveLength(2);
  });
  it('a human controller picks among exactly the legal cards of the drawn hand, or declines', () => {
    const vestige = card('Anticausal Vestige', 'player');
    const s = table('player', { seats: { ...fourSeatState().seats, player: { kind: 'human' } },
      playerBattlefield: [vestige, card('Forest', 'player'), card('Forest', 'player')],
      playerHand: [card('Shivan Dragon', 'player'), card('Sol Ring', 'player')], playerLibrary: [card('Grizzly Bears', 'player')] });
    const left = applyMutations(s, [{ type: 'MOVE_CARD', cardId: vestige.instanceId, to: 'exile' }], 'player', ctx);
    expect(left.stack).toHaveLength(1);
    const r = resolveScriptedItem(left, left.stack.at(-1), ctx);
    expect(r.requests).toEqual([expect.objectContaining({ type: 'cardPick', action: 'putToBattlefield', tapped: true, min: 0, count: 1,
      preMutations: [expect.objectContaining({ type: 'DRAW_CARDS' })] })]);
    const legal = r.requests[0].candidateIds.map(id => [...s.playerHand, ...s.playerLibrary].find(c => c.instanceId === id).name).sort();
    expect(legal).toEqual(['Grizzly Bears', 'Sol Ring']);
  });
  it.each(SEATS)('%s: the warp record and stamp survive a capture, and a warped spell keeps its warp on the stack', async side => {
    const s = setup(side);
    const done = resolveTop(act(s, side, { type: 'CAST_SPELL', cardId: s[`${side}Hand`][0].instanceId, warped: true }));
    const restored = (await loadScenario(JSON.parse(JSON.stringify(toScenario(done, { mode: 'capture' }))))).state;
    const sunborn = sunbornOf(restored, side);
    expect(restored.delayedDepartures).toEqual([expect.objectContaining({ action: 'exile', warpId: sunborn.warpId, cardId: sunborn.instanceId })]);
    const exiled = resolveTop(endStep(restored, side));
    expect(exiled[`${side}Exile`].map(c => c.name)).toEqual(['Exalted Sunborn']);
    const fresh = setup(side);
    const pending = act(fresh, side, { type: 'CAST_SPELL', cardId: fresh[`${side}Hand`][0].instanceId, warped: true });
    const restoredStack = (await loadScenario(JSON.parse(JSON.stringify(toScenario(pending, { mode: 'capture' }))))).state;
    expect(restoredStack.stack[0].card.warped).toBe(true);
  });
});
