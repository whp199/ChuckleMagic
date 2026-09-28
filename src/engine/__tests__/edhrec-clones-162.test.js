// EDHREC cluster 162 — clones, becoming a copy, and activation conditions:
// Mirrormade's "artifact or enchantment", Masterwork of Ingenuity's
// Equipment, Chameleon's kept name, Sakashima of a Thousand Faces' kept
// abilities, Imposter Mech's crewed Vehicle copy of an opponent's creature,
// Mirage Mirror's typed list; and "Activate only if …" for Rivendell,
// Weathered Wayfarer, Barad-dûr (with its Amass Orcs X), Glint-Horn
// Buccaneer, Kitsa, Endless Atlas, Mox Jasper, Leechridden Swamp, Mirrex and
// Resonating Lute. Every oracle string is real Scryfall text
// (fixtures/edhrec-clones-162.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-clones-162.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, cloneShapeOf, triggerTargetSpec } from '../abilities';
import { applyCloneOnto, cloneCandidates, enterBattlefield } from '../mutations';
import { activationConditionHolds, validateCosts } from '../abilityCosts';
import { turnOrdinal } from '../phases';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const activated = (c, re = /./) => compileAbilities(c).filter(a => a.kind === 'activated' || a.kind === 'mana').find(a => re.test(a.raw || ''));
const holds = (c, state, side, re) => activationConditionHolds(activated(c, re).activationCondition, state, side, c).ok;
const enter = (s, c, side) => { const r = enterBattlefield(s, c, side, {}); return r.state ?? r; };

describe('the clones', () => {
  it('read their subjects, filters and riders', () => {
    expect(cloneShapeOf(card('Mirrormade', 'player'))).toMatchObject({ filter: 'artifact or enchantment', scope: 'any' });
    expect(cloneShapeOf(card('Masterwork of Ingenuity', 'player'))).toMatchObject({ filter: 'equipment' });
    expect(cloneShapeOf(card('Chameleon, Master of Disguise', 'player'))).toMatchObject({ scope: 'own', keepName: true });
    expect(cloneShapeOf(card('Sakashima of a Thousand Faces', 'player'))).toMatchObject({ another: true, scope: 'own', keepOtherAbilities: true });
    expect(cloneShapeOf(card('Imposter Mech', 'player'))).toMatchObject({ scope: 'opponent', vehicleCrew: 3 });
  });
  it('offer only what their filters and scopes name', () => {
    const ring = card('Sol Ring', 'ai'), study = card('Rhystic Study', 'ai2'), bear = card('Grizzly Bears', 'ai'), boots = card('Swiftfoot Boots', 'player');
    const mine = card('Serra Angel', 'player');
    const s = fourSeatState({ playerBattlefield: [boots, mine], aiBattlefield: [ring, bear], ai2Battlefield: [study] });
    const ids = (name) => { const c = card(name, 'player'); return cloneCandidates(s, c, 'player', cloneShapeOf(c)).map(x => x.name).sort(); };
    expect(ids('Mirrormade')).toEqual(['Rhystic Study', 'Sol Ring', 'Swiftfoot Boots']);
    expect(ids('Masterwork of Ingenuity')).toEqual(['Swiftfoot Boots']);
    expect(ids('Imposter Mech')).toEqual(['Grizzly Bears']);
    expect(ids('Chameleon, Master of Disguise')).toEqual(['Serra Angel']);
  });
  it('Chameleon keeps its own name; Sakashima keeps its other abilities; Imposter Mech is a crew 3 Vehicle', () => {
    const angel = card('Serra Angel', 'player'), dragon = card('Shivan Dragon', 'ai');
    const chameleon = card('Chameleon, Master of Disguise', 'player');
    const asAngel = applyCloneOnto(chameleon, angel, cloneShapeOf(chameleon));
    expect(asAngel).toMatchObject({ name: 'Chameleon, Master of Disguise', power: angel.power, toughness: angel.toughness });
    expect(asAngel.rulesText).toMatch(/Flying/);
    const sakashima = card('Sakashima of a Thousand Faces', 'player');
    const asBears = applyCloneOnto(sakashima, card('Grizzly Bears', 'player'), cloneShapeOf(sakashima));
    expect(asBears.name).toBe('Grizzly Bears');
    expect(asBears.rulesText).toMatch(/legend rule/);
    expect(asBears.rulesText).not.toMatch(/enter as a copy/);
    const mech = card('Imposter Mech', 'player');
    const asDragon = applyCloneOnto(mech, dragon, cloneShapeOf(mech));
    expect(asDragon.typeLine).toBe('Artifact — Vehicle');
    expect(asDragon.rulesText).toMatch(/Crew 3/);
    expect(Number(asDragon.power)).toBe(5);
  });
  it('an engine seat\'s Chameleon enters as its best creature, still named Chameleon', () => {
    const angel = card('Serra Angel', 'player');
    const s = fourSeatState({ playerBattlefield: [angel, card('Grizzly Bears', 'player')] });
    const chameleon = card('Chameleon, Master of Disguise', 'player');
    const done = enter(s, chameleon, 'player');
    const entered = done.playerBattlefield.find(c => c.instanceId === chameleon.instanceId);
    expect(entered).toMatchObject({ name: 'Chameleon, Master of Disguise', cloneOf: 'Serra Angel' });
  });
});

describe('becoming a copy', () => {
  it('Mirage Mirror aims at an artifact, creature, enchantment or land, until end of turn', () => {
    const mirror = card('Mirage Mirror', 'player');
    const ability = activated(mirror);
    const spec = triggerTargetSpec(ability, mirror);
    for (const name of ['Sol Ring', 'Grizzly Bears', 'Rhystic Study', 'Forest']) expect(spec.legal(card(name, 'ai')), name).toBe(true);
    const study = card('Rhystic Study', 'ai');
    const s = fourSeatState({ playerBattlefield: [mirror], aiBattlefield: [study] });
    expect(toMutations(ability, { state: s, controller: 'player', sourceCard: mirror, targetId: study.instanceId }))
      .toEqual([expect.objectContaining({ type: 'BECOME_COPY', cardId: mirror.instanceId, sourceId: study.instanceId, untilEndOfTurn: true })]);
  });
});

describe('activation conditions', () => {
  const lands = (side, name, n) => Array.from({ length: n }, () => card(name, side));
  it('Rivendell: a legendary creature; Weathered Wayfarer: an opponent with more lands', () => {
    const riv = card('Rivendell', 'player');
    expect(holds(riv, fourSeatState({ playerBattlefield: [riv] }), 'player', /Scry/)).toBe(false);
    expect(holds(riv, fourSeatState({ playerBattlefield: [riv, card('Isamaru, Hound of Konda', 'player')] }), 'player', /Scry/)).toBe(true);
    const way = card('Weathered Wayfarer', 'player');
    expect(holds(way, fourSeatState({ playerBattlefield: [way, ...lands('player', 'Plains', 2)], aiBattlefield: lands('ai', 'Swamp', 2) }), 'player', /Search/)).toBe(false);
    expect(holds(way, fourSeatState({ playerBattlefield: [way, ...lands('player', 'Plains', 2)], aiBattlefield: lands('ai', 'Swamp', 3) }), 'player', /Search/)).toBe(true);
  });
  it('Barad-dûr: a creature died this turn, and it amasses X', () => {
    const tower = card('Barad-dûr', 'player');
    expect(holds(tower, fourSeatState({ playerBattlefield: [tower] }), 'player', /Amass/)).toBe(false);
    expect(holds(tower, fourSeatState({ playerBattlefield: [tower], creaturesDiedThisTurn: 1 }), 'player', /Amass/)).toBe(true);
    const muts = toMutations(activated(tower, /Amass/), { state: fourSeatState({ playerBattlefield: [tower] }), controller: 'player', sourceCard: tower, xValue: 2 });
    expect(muts).toEqual([expect.objectContaining({ type: 'AMASS', amount: 2 })]);
  });
  it('Glint-Horn Buccaneer while attacking; Kitsa at power 3; Mirrex the turn it entered', () => {
    const glint = card('Glint-Horn Buccaneer', 'player');
    expect(holds(glint, fourSeatState({ playerBattlefield: [glint] }), 'player', /Draw/)).toBe(false);
    const attacking = { ...glint, attacking: true };
    expect(holds(attacking, fourSeatState({ playerBattlefield: [attacking] }), 'player', /Draw/)).toBe(true);
    const kitsa = card('Kitsa, Otterball Elite', 'player');
    expect(holds(kitsa, fourSeatState({ playerBattlefield: [kitsa] }), 'player', /Copy/)).toBe(false);
    const big = { ...kitsa, counters: { '+1/+1': 2 } };
    expect(holds(big, fourSeatState({ playerBattlefield: [big] }), 'player', /Copy/)).toBe(true);
    const base = fourSeatState();
    const fresh = card('Mirrex', 'player', { enteredTurn: turnOrdinal(base) }), old = card('Mirrex', 'player', { enteredTurn: turnOrdinal(base) - 4 });
    expect(holds(fresh, { ...base, playerBattlefield: [fresh] }, 'player', /any color/)).toBe(true);
    expect(holds(old, { ...base, playerBattlefield: [old] }, 'player', /any color/)).toBe(false);
  });
  it('Endless Atlas: three lands with one name; Leechridden Swamp: two black permanents; Resonating Lute: seven cards', () => {
    const atlas = card('Endless Atlas', 'player');
    expect(holds(atlas, fourSeatState({ playerBattlefield: [atlas, ...lands('player', 'Island', 2), card('Forest', 'player')] }), 'player', /Draw/)).toBe(false);
    expect(holds(atlas, fourSeatState({ playerBattlefield: [atlas, ...lands('player', 'Island', 3)] }), 'player', /Draw/)).toBe(true);
    const leech = card('Leechridden Swamp', 'player');
    const black = { ...card('Grizzly Bears', 'player'), colors: ['B'], color: 'black', manaCost: '{1}{B}' };
    expect(holds(leech, fourSeatState({ playerBattlefield: [leech, black] }), 'player', /loses/)).toBe(false);
    expect(holds(leech, fourSeatState({ playerBattlefield: [leech, black, { ...black, instanceId: 'b2' }] }), 'player', /loses/)).toBe(true);
    const lute = card('Resonating Lute', 'player');
    expect(holds(lute, fourSeatState({ playerBattlefield: [lute], playerHand: lands('player', 'Island', 6) }), 'player', /Draw/)).toBe(false);
    expect(holds(lute, fourSeatState({ playerBattlefield: [lute], playerHand: lands('player', 'Island', 7) }), 'player', /Draw/)).toBe(true);
  });
  it('validateCosts refuses the activation the condition refuses', () => {
    const riv = card('Rivendell', 'player');
    const s = fourSeatState({ playerBattlefield: [riv, card('Island', 'player')] });
    expect(validateCosts(activated(riv, /Scry/), riv, s, 'player').ok).toBe(false);
  });
  it('Mox Jasper taps for mana only beside a Dragon', () => {
    const mox = card('Mox Jasper', 'player');
    expect(getManaProduction(mox, { battlefield: [mox] })).toBe(null);
    expect(getManaProduction(mox, { battlefield: [mox, card('Shivan Dragon', 'player')] })).not.toBe(null);
  });
});
