import { describe, expect, it } from 'vitest';
import { card, table } from './aim-helpers';
import { blockPairError } from '../../services/combat';
import { computeStatics } from '../statics';
import { canTarget } from '../targeting';
import { declareAttackers } from '../attackers';

const blocks = (attacker, blocker) => {
  const a = card(attacker, 'ai', { attacking: true }), b = card(blocker, 'ai2');
  return blockPairError(a, b, computeStatics(table('ai', { aiBattlefield: [a], ai2Battlefield: [b] }))) === null;
};

describe('who may block whom (CR 509.1b)', () => {
  it('horsemanship: only a creature that has it, and it may block anything (CR 702.31b)', () => {
    expect(blocks('Lu Meng, Wu General', 'Hill Giant')).toBe(false);
    expect(blocks('Lu Meng, Wu General', 'Shu Cavalry')).toBe(true);
    expect(blocks('Hill Giant', 'Shu Cavalry')).toBe(true);
  });
  it('a name before the line changes nothing of it (CR 207.2c)', () => {
    // "Fear Gas — Wraith can't be blocked."
    expect(blocks('Wraith, Vicious Vigilante', 'Hill Giant')).toBe(false);
  });
  it('protection from more than a colour or a type (CR 702.16a, 702.16f)', () => {
    const answers = (attacker, ...blockers) => [attacker, ...blockers.map(b => blocks(attacker, b))];
    expect(answers('Stonecoil Serpent', 'Hill Giant', 'Baleful Strix')).toEqual(['Stonecoil Serpent', true, false]);
    expect(answers('Mistmeadow Skulk', 'Grizzly Bears', 'Hill Giant')).toEqual(['Mistmeadow Skulk', true, false]);
    expect(answers('Tsabo Tavoc', 'Hill Giant', 'Emry, Lurker of the Loch')).toEqual(['Tsabo Tavoc', true, false]);
    expect(answers('Harbinger of Spring', 'Hill Giant', 'Moaning Spirit')).toEqual(['Harbinger of Spring', false, true]);
    expect(answers('Shoreline Raider', 'Hill Giant', 'Kavu Climber')).toEqual(['Shoreline Raider', true, false]);
  });
  it('and it cannot be the target of such a source (CR 702.16b)', () => {
    const serpent = card('Stonecoil Serpent', 'ai2'), statics = computeStatics(table('ai', { ai2Battlefield: [serpent] }));
    const may = name => canTarget(card(name), 'ai', serpent, 'ai2', statics, 'spell');
    expect([may('Murder'), may('Lightning Helix')]).toEqual([true, false]);
  });
});

describe('a creature that has to attack (CR 508.1d)', () => {
  it.each(["Tormentor's Trident", 'Furor of the Bitten', 'Lust for War'])('%s asks it of the creature it is attached to', name => {
    const host = card('Hill Giant'), other = card('Grizzly Bears'), worn = card(name, 'ai', { attachedTo: host.instanceId });
    const attackers = field => declareAttackers({ ...table('ai', { aiBattlefield: field }), currentPhase: 'declareAttackers' }, 'ai', [{ cardId: other.instanceId, defender: 'ai2' }], {}).state
      .aiBattlefield.filter(c => c.attacking).map(c => c.name).sort();
    expect(attackers([host, other, worn])).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(attackers([host, other, { ...worn, attachedTo: other.instanceId }])).toEqual(['Grizzly Bears']);
  });
});
