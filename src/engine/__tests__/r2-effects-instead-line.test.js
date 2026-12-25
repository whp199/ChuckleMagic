// CR 614.15: "If …, instead …" on a line of its own takes the place of the line above it.
// CR 113.6m: what returns from the graveyard works there, and for an Aura also when what it enchants leaves the battlefield.
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, named } from './r2-effects-table.fixture';

describe('"instead" on a line of its own', () => {
  const sledge = (cards, toughness = 12) => cast(table({ ai: { hand: ["Kamahl's Sledge"], gy: Array(cards).fill('Forest') }, ai2: { bf: [card('Craw Wurm', 'ai2', { toughness })] } }), "Kamahl's Sledge", { targets: ['Craw Wurm'] });
  it("Kamahl's Sledge deals its 4 damage once, with threshold and without, and only then to the controller", () => {
    expect([7, 6].map(n => { const s = sledge(n); return [named(s, 'ai2', 'Craw Wurm')[0].damageMarked, s.ai2Life, s.aiLife]; })).toEqual([[4, 36, 40], [4, 40, 40]]);
  });
  it('the controller is hit too when the creature dies of it', () => {
    const s = sledge(7, 4);
    expect([names(s, 'ai2', 'Graveyard'), s.ai2Life]).toEqual([['Craw Wurm'], 36]);
  });
});

describe('an Aura that comes back from the graveyard', () => {
  const kills = (aura, on, spell, which) => { const s = table({ ai: { bf: [on, 'Craw Wurm', aura], hand: [spell] } });
    s.aiBattlefield[2].attachedTo = s.aiBattlefield[0].instanceId;
    return cast(s, spell, { targetCardId: s.aiBattlefield[which].instanceId }); };
  it('Screams from Within returns when its own creature dies, not when another does', () => {
    const own = kills('Screams from Within', 'Hill Giant', 'Murder', 0), other = kills('Screams from Within', 'Hill Giant', 'Murder', 1);
    expect([names(own, 'ai', 'Battlefield').sort(), names(own, 'ai', 'Graveyard').sort()]).toEqual([['Craw Wurm', 'Screams from Within'], ['Hill Giant', 'Murder']]);
    expect(named(own, 'ai', 'Screams from Within')[0].attachedTo).toBe(named(own, 'ai', 'Craw Wurm')[0].instanceId);
    expect([names(other, 'ai', 'Battlefield').sort(), names(other, 'ai', 'Graveyard').sort()]).toEqual([['Hill Giant', 'Screams from Within'], ['Craw Wurm', 'Murder']]);
  });
});
