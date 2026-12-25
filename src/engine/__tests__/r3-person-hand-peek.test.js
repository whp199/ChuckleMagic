// Oildeep Gearhulk: "look at target player's hand … that player discards that
// card, then draws a card". A person could not name themselves, and whoever
// discarded, the first opponent drew the card.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { table, fires, resolve, names } from './r3-person.fixture';
import { discardThenDrawAnswer } from '../cardPick';
import { applyMutations } from '../mutations';

const board = () => table({ player: { bf: ['Oildeep Gearhulk'], hand: ['Forest'], lib: ['Hill Giant'] }, ai: { hand: ['Island'], lib: ['Shock'] }, ai2: { hand: ['Grizzly Bears'], lib: ['Craw Wurm'] } });

describe('the hand a person looks into', () => {
  it('may be any player\'s, their own too (CR 115.1)', () => {
    const asked = resolve(fires(board(), 'Oildeep Gearhulk')).state.pendingPlayerChoice;
    expect(asked.among).toEqual(['player', 'ai', 'ai2', 'ai3']);
  });
  it.each([['player', 'Hill Giant'], ['ai', 'Shock'], ['ai2', 'Craw Wurm']])('%s discards and %s is the card that player draws', (seat, drawn) => {
    const s = board(), zone = `${seat}Hand`;
    const { mutations, note } = discardThenDrawAnswer({ zone, draw: 1 }, s[zone]);
    const done = applyMutations(s, mutations, 'player');
    expect(names(done[zone])).toEqual([drawn]);
    expect(done[`${seat}Graveyard`]).toHaveLength(1);
    expect(['player', 'ai', 'ai2'].filter(x => x !== seat).every(x => done[`${x}Library`].length === 1)).toBe(true);
    expect(note).toMatch(/^discarded; \S+ draws a card$/);
  });
  it('the table answers by that', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const at = source.indexOf("req.action === 'discardThenDraw'");
    expect(source.slice(at, at + 200)).toContain('discardThenDrawAnswer(req, picked)');
  });
});
