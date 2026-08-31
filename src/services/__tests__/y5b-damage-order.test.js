// 0.4.2 — combat damage assignment order, from a reported game.
//
// The player attacked with Lathril (2/3, menace) into a 0/4 Wall of Blossoms
// and a 1/1 Springbloom Druid. Both blocked. The engine dealt BOTH points to
// the Wall, killed nothing, and gave the player no way to choose otherwise:
//
//   Combat: "Lathril, Blade of the Elves" deals 2 damage to blocker "Wall of Blossoms".
//
// CR 510.1c gives the ATTACKING player the damage assignment order and this
// engine never asked — it used whatever order the blocks were declared in.
// Ordering by ascending lethal requirement is still the engine choosing, but
// it is the assignment a player almost always wants, and it cannot do worse
// than declaration order.

import { describe, it, expect } from 'vitest';
import { resolveCombatSide } from '../combat';

const attacker = (over = {}) => ({
  instanceId: 'L', name: 'Lathril, Blade of the Elves',
  typeLine: 'Legendary Creature — Elf Noble', power: '2', toughness: '3',
  rulesText: 'Menace', attacking: true, ...over
});
const wall = { instanceId: 'W', name: 'Wall of Blossoms', typeLine: 'Creature — Wall', power: '0', toughness: '4', rulesText: 'Defender' };
const druid = { instanceId: 'D', name: 'Springbloom Druid', typeLine: 'Creature — Elf Druid', power: '1', toughness: '1', rulesText: '' };

describe('the reported board', () => {
  it('kills the 1/1 rather than feeding all damage to the 0/4 wall', () => {
    const r = resolveCombatSide({ attackers: [attacker({ blockedBy: ['W', 'D'] })], defenders: [wall, druid] });
    expect(r.deadDefenders).toContain('D');
  });

  it('does the same regardless of the order the blocks were declared in', () => {
    const r = resolveCombatSide({ attackers: [attacker({ blockedBy: ['D', 'W'] })], defenders: [wall, druid] });
    expect(r.deadDefenders).toContain('D');
  });

  it('still dumps the leftover into the toughest blocker', () => {
    const r = resolveCombatSide({ attackers: [attacker({ blockedBy: ['W', 'D'] })], defenders: [wall, druid] });
    const toWall = r.events.find(e => /deals \d+ damage to blocker "Wall of Blossoms"/.test(e));
    expect(toWall).toMatch(/deals 1 damage/);
  });
});

describe('what the ordering must not break', () => {
  it('a lone blocker still takes everything', () => {
    const r = resolveCombatSide({ attackers: [attacker({ blockedBy: ['D'] })], defenders: [druid] });
    expect(r.deadDefenders).toEqual(['D']);
  });

  it('trample still carries the excess to the player', () => {
    const trampler = attacker({ instanceId: 'T', name: 'Trampler', power: '5', toughness: '5', rulesText: 'Trample', blockedBy: ['D'] });
    const r = resolveCombatSide({ attackers: [trampler], defenders: [druid] });
    expect(r.damageToDefender).toBe(4);
    expect(r.deadDefenders).toContain('D');
  });

  it('an unblocked attacker is untouched by any of this', () => {
    const r = resolveCombatSide({ attackers: [attacker({ blockedBy: [] })], defenders: [wall, druid] });
    expect(r.damageToDefender).toBe(2);
  });

  it('deathtouch spreads one damage each and kills both', () => {
    const dt = attacker({ power: '2', rulesText: 'Deathtouch', blockedBy: ['W', 'D'] });
    const r = resolveCombatSide({ attackers: [dt], defenders: [wall, druid] });
    expect(r.deadDefenders).toEqual(expect.arrayContaining(['W', 'D']));
  });
});
