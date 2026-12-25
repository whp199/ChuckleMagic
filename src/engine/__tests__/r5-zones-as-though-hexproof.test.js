// "… can be the targets of spells and abilities as though they didn't have hexproof" (CR 702.11b with 101.3):
// one reader answers the table's click and the computer seats, so both may aim at the same creatures.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { allowed, announce, card, settle, table } from './r5-zones.fixture';
import { computeStatics } from '../statics';
import { canTarget, hexproofBlocks } from '../targeting';

const RUN = 'Nowhere to Run', BOGLE = 'Slippery Bogle';
const board = (bf, theirs = [BOGLE]) => table({ ai: { bf, hand: ['Murder', 'Swords to Plowshares'] }, ai2: { bf: theirs } });
const stopped = (s, by) => hexproofBlocks(s.ai2Battlefield[0], card(by, 'ai'), computeStatics(s));
const aim = (s, name) => ({ type: 'CAST_SPELL', cardId: s.aiHand.find(c => c.name === name).instanceId, targetCardId: s.ai2Battlefield[0].instanceId, targetCardIds: [s.ai2Battlefield[0].instanceId] });

describe('Nowhere to Run', () => {
  it("lets its controller aim at an opponent's hexproof creature, and nobody without it", () => {
    expect([stopped(board([RUN]), 'Murder'), stopped(board([]), 'Murder')]).toEqual([false, true]);
    const s = board([RUN]);
    expect([allowed(s, aim(s, 'Murder')), allowed(board([]), aim(board([]), 'Murder'))]).toEqual([true, false]);
    const { targetCardId } = aim(s, 'Murder');
    expect(settle(announce(s, 'ai', 'Murder', { targetCardId, targetCardIds: [targetCardId] })).ai2Battlefield).toEqual([]);
  });

  it('works on "hexproof from white" as well, which stops white alone', () => {
    const knight = bf => board(bf, ['Knight of Malice']);
    expect([stopped(knight([]), 'Swords to Plowshares'), stopped(knight([]), 'Murder'), stopped(knight([RUN]), 'Swords to Plowshares')]).toEqual([true, false, false]);
  });

  it("does nothing for the creatures of its own controller, nor against shroud", () => {
    const mine = table({ ai: { bf: [RUN, BOGLE] }, ai2: { hand: ['Murder'] } });
    expect(canTarget(card('Murder', 'ai2'), 'ai2', mine.aiBattlefield[1], 'ai', computeStatics(mine))).toBe(false);
    const giant = card('Hill Giant', 'ai2'), s = table({ ai: { bf: [RUN] }, ai2: { bf: [giant, card('Lightning Greaves', 'ai2', { attachedTo: giant.instanceId })] } });
    expect(canTarget(card('Murder', 'ai'), 'ai', giant, 'ai2', computeStatics(s))).toBe(false);
  });

  it('the click at the table asks the same reader', () => {
    const src = readFileSync('src/components/Tabletop.jsx', 'utf8');
    expect(src).toMatch(/targetSide !== 'player' && hexproofBlocks\(targetCard, srcCard, targetStatics\)/);
    expect(src).not.toMatch(/\bhasHexproof\b/);
  });
});
