// "Enchanted creature can't be the target of spells or abilities your
// opponents control": "your" is the Aura's controller (CR 109.5), whoever
// controls the creature.
import { describe, it, expect } from 'vitest';
import { card, table } from './r2-triggers.fixture';
import { computeStatics } from '../statics';
import { canTarget } from '../targeting';

const who = (aura, side) => {
  const bear = card('Grizzly Bears', side), worn = card(aura, 'ai', { attachedTo: bear.instanceId }), other = card('Hill Giant', side);
  const s = table({ ai: { bf: side === 'ai' ? [bear, other, worn] : [worn] }, ...(side === 'ai' ? {} : { [side]: { bf: [bear, other] } }) });
  const by = target => ['ai', 'ai2', 'ai3'].filter(seat => canTarget(card('Murder', seat), seat, target, side, computeStatics(s)));
  expect(by(other)).toEqual(['ai', 'ai2', 'ai3']);
  return by(bear);
};

describe('a creature shielded from the opponents of an Aura\'s controller', () => {
  for (const aura of ['Shielding Plax', 'Canopy Cover']) it(aura, () => {
    expect(who(aura, 'ai')).toEqual(['ai']);
    expect(who(aura, 'ai2')).toEqual(['ai']);
  });
  it('hexproof of an Equipment goes by the creature\'s controller (CR 702.11b)', () => {
    expect(who('Swiftfoot Boots', 'ai')).toEqual(['ai']);
    expect(who('Swiftfoot Boots', 'ai2')).toEqual(['ai2']);
  });
});
