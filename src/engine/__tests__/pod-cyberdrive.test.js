import { describe, it, expect } from 'vitest';
import { fourSeatState, SEATS, perm, abilityItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { stripUntilEndOfTurn } from '../temporary';
import { computeStatics } from '../statics';
import { canDeclareAttacker, hasKeywordWithStatics } from '../../services/rules';
import { toScenario, loadScenario } from '../../services/scenario';

const awakening = seat => perm(seat, 'cyber', 'Cyberdrive Awakener', 'Artifact Creature — Construct', {
  power: '4', toughness: '4', keywords: ['Flying'],
  rulesText: 'Flying\nOther artifact creatures you control have flying.\nWhen this creature enters, each noncreature artifact you control becomes a 4/4 artifact creature until end of turn.'
});

describe('the local pod’s Cyberdrive trigger', () => {
  it.each(SEATS)('%s animates its current noncreature artifacts through the engine', async seat => {
    const source = awakening(seat), other = SEATS.find(s => s !== seat);
    const rock = perm(seat, 'rock', 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.' });
    const fresh = perm(seat, 'fresh', 'Thought Vessel', 'Artifact', { summoningSickness: true });
    const vehicle = perm(seat, 'vehicle', 'Weatherlight', 'Legendary Artifact — Vehicle', { power: '4', toughness: '5' });
    const phased = perm(seat, 'phased', 'Phased Rock', 'Artifact', { phasedOut: true });
    const creature = perm(seat, 'creature', 'Construct', 'Artifact Creature — Construct', { power: '8', toughness: '8' });
    const land = perm(seat, 'land', 'Seat of the Synod', 'Artifact Land');
    const item = abilityItem(source, compileAbilities(source).find(a => a.kind === 'triggered'), seat);
    const s = fourSeatState({ activePlayer: seat, [seat + 'Battlefield']: [source, rock, fresh, vehicle, phased, creature, land], [other + 'Battlefield']: [perm(other, 'rock', 'Rival Rock', 'Artifact')], stack: [item] });
    const result = resolveScriptedItem(s, item, { forceStackTriggers: true });
    expect(result.handled).toBe(true);
    expect(result.requests).toBeUndefined();
    expect(result.state.stack).toEqual([]);
    const field = result.state[seat + 'Battlefield'];
    for (const id of ['rock', 'fresh', 'vehicle', 'land']) {
      const card = field.find(c => c.instanceId === seat + '_' + id);
      expect(card.typeLine).toMatch(/Creature/);
      expect(card.power).toBe(4); expect(card.toughness).toBe(4);
      expect(hasKeywordWithStatics(card, 'flying', computeStatics(result.state))).toBe(true);
      expect(canDeclareAttacker(card).ok).toBe(id !== 'fresh');
    }
    expect(field.find(c => c.instanceId === land.instanceId).typeLine).toMatch(/Land/);
    expect(field.find(c => c.instanceId === phased.instanceId)).toEqual(phased);
    expect(field.find(c => c.instanceId === creature.instanceId)).toEqual(creature);
    expect(result.state[other + 'Battlefield'][0].typeLine).toBe('Artifact');
    const saved = await loadScenario(JSON.parse(JSON.stringify(toScenario(result.state, { mode: 'capture' }))));
    const restoredRock = stripUntilEndOfTurn(saved.state[seat + 'Battlefield'].find(c => c.instanceId === rock.instanceId));
    expect(restoredRock.typeLine).toBe('Artifact'); expect(restoredRock.power).toBeUndefined();
    const restoredVehicle = stripUntilEndOfTurn(field.find(c => c.instanceId === vehicle.instanceId));
    expect(restoredVehicle.typeLine).toBe(vehicle.typeLine); expect(restoredVehicle.toughness).toBe('5');
  });
  it('handles a trigger after its source left, including an empty affected set', () => {
    const source = awakening('ai2'), item = abilityItem(source, compileAbilities(source).find(a => a.kind === 'triggered'), 'ai2');
    const result = resolveScriptedItem(fourSeatState({ stack: [item] }), item, {});
    expect(result.handled).toBe(true); expect(result.state.stack).toEqual([]);
  });
});
