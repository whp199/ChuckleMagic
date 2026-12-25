// The promised gift is given before the spell's other effects, whatever carries them out, and an "if the gift was promised"
// asks the promise (CR 702.174).
import { it, expect } from 'vitest';
import { table, card, cast, names } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { matchEffect } from '../effects';

const play = (name, more, take = 1, gy = ['Craw Wurm', 'Hill Giant']) => {
  const s = table({ ai: { hand: [name], gy }, ai2: { lib: ['Shock', 'Forest'] }, ai3: { lib: ['Forest'] } });
  return cast(s, name, { targets: s.aiGraveyard.slice(0, take).map(c => c.instanceId), ...more });
};
const board = s => s.aiBattlefield.map(c => [c.name, Number(c.power), Number(c.toughness), !!c.isToken]);

it('Peerless Recycling returns two cards, and the opponent it was promised to draws one first', () => {
  const s = play('Peerless Recycling', { giftPromised: 'ai2' }, 2);
  expect([names(s, 'ai', 'Hand').sort(), names(s, 'ai2', 'Hand'), names(s, 'ai3', 'Hand')]).toEqual([['Craw Wurm', 'Hill Giant'], ['Shock'], []]);
  const said = s.logHistory.join('\n');
  expect(said.indexOf('AI2 draws')).toBeLessThan(said.indexOf('"Craw Wurm" moves'));
});

it('Coiling Rebirth copies the creature as a 1/1 for the promise', () => {
  const s = play('Coiling Rebirth', { giftPromised: 'ai2' });
  expect([s.unread, board(s), names(s, 'ai2', 'Hand')]).toEqual([undefined, [['Craw Wurm', 6, 4, false], ['Craw Wurm', 1, 1, true]], ['Shock']]);
});

it('but copies no legendary creature, and without a promise nobody gets anything', () => {
  const legend = play('Coiling Rebirth', { giftPromised: 'ai2' }, 1, ['Kunoros, Hound of Athreos']);
  expect([board(legend).length, names(legend, 'ai2', 'Hand')]).toEqual([1, ['Shock']]);
  for (const more of [{}, { giftPromised: false }]) {
    const s = play('Coiling Rebirth', more);
    expect([board(s), names(s, 'ai2', 'Hand')]).toEqual([[['Craw Wurm', 6, 4, false]], []]);
  }
  expect(names(play('Peerless Recycling', {}), 'ai2', 'Hand')).toEqual([]);
});

it("nor a creature that may not enter from a graveyard (Grafdigger's Cage)", () => {
  let s = table({ ai: { hand: ['Coiling Rebirth'], gy: ['Craw Wurm'] }, ai2: { lib: ['Shock'] }, ai3: { bf: ["Grafdigger's Cage"] } });
  s = cast(s, 'Coiling Rebirth', { targets: [s.aiGraveyard[0].instanceId], giftPromised: 'ai2' });
  expect([board(s), names(s, 'ai', 'Graveyard').sort(), names(s, 'ai2', 'Hand')]).toEqual([[], ['Coiling Rebirth', 'Craw Wurm'], ['Shock']]);
});

it('and a promise that does something else is not read as this copy', () => {
  const rebirth = card('Coiling Rebirth'), other = { ...rebirth, rulesText: rebirth.rulesText.replace("isn't legendary", 'is legendary') };
  expect([!!matchEffect(rebirth), !!matchEffect(other)]).toEqual([true, false]);
  expect(compileAbilities(other).flatMap(a => a.effects).some(e => e.kind === 'unparsed')).toBe(true);
});
