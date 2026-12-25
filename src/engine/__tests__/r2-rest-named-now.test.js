// "Enchanted creature … named Legitimate Businessperson" (Witness Protection): whatever asks for a name sees the new one
// and not the printed one (CR 201.2, 613.1c).
import { it, expect } from 'vitest';
import { table, card, size, endStep, cast, names, announce } from './r2-rest.fixture';
import { computeStatics } from '../statics';
import { nowCalled } from '../../components/hoverPreview';

/** The board of `bf`, with the Aura on its n-th permanent. */
const hidden = (bf, n, more = {}, over = {}) => {
  const s = table({ ai: { bf, ...more } }, over), host = s.aiBattlefield[n];
  return { ...s, aiBattlefield: [...s.aiBattlefield, card('Witness Protection', 'ai', { attachedTo: host.instanceId })] };
};

it('Biovisionary: three of the name are not four', () => {
  const four = Array(4).fill('Biovisionary');
  expect(endStep(table({ ai: { bf: four } })).gameOver).toBeTruthy();
  expect(endStep(hidden(four, 0)).gameOver).toBeFalsy();
});

it('Timberpack Wolf counts the wolves that still have the name', () => {
  const pack = Array(3).fill('Timberpack Wolf');
  const sizes = s => s.aiBattlefield.slice(0, 3).map(c => size(s, c));
  expect(sizes(table({ ai: { bf: pack } }))).toEqual(['4/4', '4/4', '4/4']);
  expect(sizes(hidden(pack, 2))).toEqual(['3/3', '3/3', '1/1']);
});

it('Hare Apparent makes no Rabbit for one under another name', () => {
  const made = s => cast(s, 'Hare Apparent').aiBattlefield.filter(c => c.isToken).length;
  expect(made(table({ ai: { bf: ['Hare Apparent', 'Hare Apparent'], hand: ['Hare Apparent'] } }))).toBe(2);
  expect(made(hidden(['Hare Apparent', 'Hare Apparent'], 0, { hand: ['Hare Apparent'] }))).toBe(1);
});

it('Reflector Mage forbids the name the creature had, so its owner may cast the card again', () => {
  const again = aura => {
    const s = table({ ai: { hand: ['Reflector Mage'] }, ai2: { bf: ['Hill Giant'] } }), giant = s.ai2Battlefield[0].instanceId;
    if (aura) s.ai2Battlefield.push(card('Witness Protection', 'ai2', { attachedTo: giant }));
    const bounced = cast(s, 'Reflector Mage', { targets: [giant] });
    expect(names(bounced, 'ai2', 'Hand')).toEqual(['Hill Giant']);
    return () => announce({ ...bounced, currentPhase: 'main1' }, 'ai2', 'Hill Giant');
  };
  expect(again(false)).toThrow(/Reflector Mage/);
  expect(again(true)).not.toThrow();
});

it('the note under the picture says what the card is called now', () => {
  const s = hidden(['Hill Giant', 'Craw Wurm'], 0), statics = computeStatics(s);
  expect(s.aiBattlefield.map(c => nowCalled(c, statics))).toEqual(['“Legitimate Businessperson”, ', '', '']);
});
