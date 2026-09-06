import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import { hasKeyword } from '../../services/rules';
import { stripUntilEndOfTurn } from '../temporary';
import { CREATURE_TYPES } from '../creatureTypeEffects';
import { creatureTypeOptions } from '../asEnters';

const stack = (s, name, controller) => ({ ...s, stack: [{ instanceId: 'spell', controller, card: card(name, controller) }] });
const resolve = s => {
  const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r;
};
const choose = (s, type) => {
  const r = resolve(s); const req = r.requests[0];
  expect(req.choiceKind).toBe('creatureType');
  const index = req.labels.indexOf(type); expect(index).toBeGreaterThanOrEqual(0);
  return applyMutations({ ...s, stack: [] }, req.optionMutations[index], s.stack[0].controller, { resolvingCard: s.stack[0].card });
};

describe('creature-type choices in the included decks', () => {
  it.each(seats)('%s chooses Horror with Crippling Fear and shrinks every other type across the pod', side => {
    let s = podState();
    s[`${side}Battlefield`] = [creature('own Horror', { owner: side, typeLine: 'Creature — Horror', toughness: '2' })];
    for (const other of seats.filter(x => x !== side)) s[`${other}Battlefield`] = [
      creature(`${other} Elf`, { owner: other, typeLine: 'Creature — Elf', keywords: ['Indestructible', 'Hexproof'], toughness: '3' }),
      creature(`${other} Horror`, { owner: other, typeLine: 'Creature — Horror', toughness: '5' })
    ];
    s = stack(s, 'Crippling Fear', side); const done = resolve(s).state;
    for (const seat of seats) {
      expect(done[`${seat}Battlefield`]).toHaveLength(1);
      expect(done[`${seat}Battlefield`][0].typeLine).toBe('Creature — Horror');
      if (seat !== side) expect(done[`${seat}Graveyard`][0].typeLine).toBe('Creature — Elf');
    }
  });

  it.each(seats)('%s protects all its Astartes and no other player’s matching creatures', side => {
    const s = podState();
    s[`${side}Battlefield`] = [card('Epistolary Librarian', side), card('Grey Knight Paragon', side), card('Sol Ring', side)];
    const opponent = seats.find(x => x !== side);
    s[`${opponent}Battlefield`] = [card('Epistolary Librarian', opponent)];
    const done = resolve(stack(s, 'And They Shall Know No Fear', side)).state;
    for (const c of done[`${side}Battlefield`].filter(c => c.typeLine.includes('Creature'))) {
      expect(c.tempPower).toBe(1); expect(hasKeyword(c, 'indestructible')).toBe(true);
      const clean = stripUntilEndOfTurn(c);
      expect(clean.tempPower).toBeUndefined(); expect(hasKeyword(clean, 'indestructible')).toBe(false);
    }
    expect(done[`${opponent}Battlefield`][0].tempPower).toBeUndefined();
    expect(done[`${side}Battlefield`].find(c => c.name === 'Sol Ring').tempPower).toBeUndefined();
  });

  it('lets a human choose a legal type absent from every deck, without limiting the choice to eight types', () => {
    let s = podState(); s.seats.player.kind = 'human';
    s.playerBattlefield = [creature('Angel', { owner: 'player', typeLine: 'Creature — Angel', toughness: '5' })];
    s = stack(s, 'Crippling Fear', 'player');
    const req = resolve(s).requests[0];
    expect(new Set(req.labels)).toEqual(new Set(CREATURE_TYPES));
    expect(req.labels).toContain('Time Lord'); expect(req.labels).not.toContain('Legendary');
    const done = choose(s, 'Time Lord');
    expect(effectiveStats(done, done.playerBattlefield[0]).toughness).toBe(2);
    expect(creatureTypeOptions(s, 'player', { complete: true })).toContain('Time Lord');
  });

  it('respects changeling, multiword types, and phasing', () => {
    let s = podState(); s.seats.player.kind = 'human';
    s.playerBattlefield = [
      creature('Doctor', { typeLine: 'Creature — Time Lord Doctor', owner: 'player', toughness: '2' }),
      creature('Changeling', { typeLine: 'Creature — Shapeshifter', keywords: ['Changeling'], owner: 'player', toughness: '2' }),
      creature('Phased Bear', { owner: 'player', phasedOut: true, toughness: '2' })
    ];
    s = stack(s, 'Crippling Fear', 'player');
    const done = choose(s, 'Time Lord'); expect(done.playerBattlefield).toHaveLength(3);
    expect(done.playerBattlefield.every(c => c.tempToughness === undefined)).toBe(true);
  });

  it('applies an until-end-of-turn effect to the current creatures, not ones that enter later', () => {
    let s = podState(); s.seats.player.kind = 'human';
    s.playerBattlefield = [card('Epistolary Librarian', 'player')];
    s = stack(s, 'And They Shall Know No Fear', 'player');
    const done = choose(s, 'Astartes');
    const later = applyMutations(done, [{ type: 'CREATE_TOKEN', controller: 'player', name: 'Astartes', typeLine: 'Token Creature — Astartes', power: 2, toughness: 2, amount: 1 }], 'player');
    expect(hasKeyword(later.playerBattlefield[0], 'indestructible')).toBe(true);
    expect(hasKeyword(later.playerBattlefield[1], 'indestructible')).toBe(false);
  });
});
