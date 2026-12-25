// Liliana's Triumph: "Each opponent sacrifices a creature of their choice. If you
// control a Liliana planeswalker, each opponent also discards a card." The person
// at the table is asked which creature goes; the discard follows that answer, as
// every instruction of a spell is carried out in the order written (CR 608.2c).
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, idOf, human } from './r5-blind.fixture';
import { resumeRequest } from '../requests';

const ask = (bf) => cast(human(table({ ai: { hand: ["Liliana's Triumph"], bf }, player: { bf: ['Hill Giant', 'Grizzly Bears'], hand: ['Forest', 'Forest'] },
  ai2: { bf: ['Hill Giant'], hand: ['Forest', 'Forest'] }, ai3: { hand: ['Forest'] } }, { aiManaPool: { W: 0, U: 0, B: 2, R: 0, G: 0, C: 0 } }), 'player'), "Liliana's Triumph");
const answered = (s) => { const r = resumeRequest({ ...s, pendingKeepSacrifice: null }, s.pendingKeepSacrifice, [idOf(s, 'Grizzly Bears')]); return r.state || r; };
const loyal = () => [card('Liliana of the Veil', 'ai', { counters: { loyalty: 3 } })];

describe("Liliana's Triumph against a person", () => {
  it('asks for the creature first, and nobody has discarded yet', () => {
    const s = ask(loyal());
    expect(s.pendingKeepSacrifice).toBeTruthy();
    expect([names(s, 'player', 'Hand').length, names(s, 'ai2', 'Hand').length]).toEqual([2, 2]);
  });
  it('then each opponent discards a card, the person by their own choice (CR 701.9b)', () => {
    const s = answered(ask(loyal()));
    expect(names(s, 'player', 'Battlefield')).toEqual(['Hill Giant']);
    expect([names(s, 'ai2', 'Hand').length, names(s, 'ai3', 'Hand').length]).toEqual([1, 0]);
    expect(s.pendingDiscardRequest).toMatchObject({ count: 1 });
  });
  it('and nobody discards without a Liliana', () => {
    const s = answered(ask([]));
    expect(names(s, 'player', 'Battlefield')).toEqual(['Hill Giant']);
    expect([names(s, 'player', 'Hand').length, names(s, 'ai2', 'Hand').length, names(s, 'ai3', 'Hand').length]).toEqual([2, 2, 1]);
    expect(s.pendingDiscardRequest || null).toBe(null);
  });
});
