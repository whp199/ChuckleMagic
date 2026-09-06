import { describe, expect, it } from 'vitest';
import { preconCard as card, creature, podState } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';

const setup = (lethal = false) => {
  const s = podState(); const host = creature('host', { owner: 'ai2', power: '3', toughness: lethal ? '1' : '5' });
  s.ai2Battlefield = [host, card('Fiendlash', 'ai2', { attachedTo: host.instanceId })];
  return { s, host };
};
const hit = s => applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'host', amount: 1 }], 'ai3', {});

describe('Fiendlash and the source of damage', () => {
  it.each([false, true])('printed or Equipment-granted lifelink applies after the creature dies (grant: %s)', granted => {
    for (const lethal of [false, true]) {
      const { s } = setup(lethal);
      if (granted) s.ai2Battlefield.push({ name: 'Resurrection Orb', instanceId: 'orb', owner: 'ai2',
        typeLine: 'Artifact — Equipment', manaCost: '{2}', cmc: 2, attachedTo: 'host', keywords: ['Equip'],
        rulesText: "Equipped creature has lifelink.\nWhenever equipped creature dies, return that card to the battlefield under its owner's control at the beginning of the next end step.\nEquip {4}" });
      else s.ai2Battlefield[0] = { ...s.ai2Battlefield[0], keywords: ['Lifelink'] };
      const triggered = hit(s);
      const item = triggered.stack.find(i => i.card.originalCard?.name === 'Fiendlash');
      // The resolver consumes the top item; the Orb's separate death trigger
      // is outside this damage check.
      triggered.stack = [item];
      const done = resolveScriptedItem(triggered, item, {}).state;
      expect(done.ai2Life).toBe(45);
      expect(done.lifeGainedThisTurn.ai2).toBe(5);
    }
  });

  it('a creature’s noncombat deathtouch kills a larger creature but prevention stops both keywords', () => {
    const s = podState(); const source = creature('source', { keywords: ['Deathtouch', 'Lifelink'], manaCost: '{B}' });
    s.ai2Battlefield = [source]; s.ai3Battlefield = [creature('large', { toughness: '20' })];
    const damage = [{ type: 'DAMAGE_CREATURE', cardId: 'large', amount: 1, sourceCard: source }];
    const done = applyMutations(s, damage, 'ai2');
    expect(done.ai3Graveyard.map(c => c.instanceId)).toContain('large');
    expect(done.ai2Life).toBe(41);
    const protectedState = { ...s, ai3Battlefield: [{ ...s.ai3Battlefield[0], tempProtection: ['black'] }] };
    const prevented = applyMutations(protectedState, damage, 'ai2');
    expect(prevented.ai3Graveyard).toEqual([]);
    expect(prevented.ai2Life).toBe(40);
  });

  it.each([false, true])('deals equipped power to a chosen player even if the host dies: %s', lethal => {
    const { s } = setup(lethal);
    const triggered = hit(s);
    expect(triggered.stack).toHaveLength(1);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    expect(['player', 'ai', 'ai3'].map(side => result.state[`${side}Life`]).sort()).toEqual([35, 40, 40]);
  });

  it('reads power again at resolution after a response changes the host', () => {
    const { s } = setup();
    const triggered = hit(s);
    const changed = applyMutations(triggered, [{ type: 'GRANT_TEMP', cardIds: ['host'], tempPower: 3 }], 'ai2', {});
    const done = resolveScriptedItem(changed, changed.stack[0], {}).state;
    expect(['player', 'ai', 'ai3'].map(side => done[`${side}Life`]).sort()).toEqual([32, 40, 40]);
  });

  it('offers players and planeswalkers, and checks targeting against the Equipment', () => {
    const { s } = setup(); s.seats.player.kind = 'human';
    s.playerBattlefield = s.ai2Battlefield.map(c => ({ ...c, owner: 'player' })); s.ai2Battlefield = [];
    s.ai3Battlefield = [creature('bear'), creature('walker', { typeLine: 'Planeswalker — Jace', loyalty: 10, counters: { loyalty: 10 } }),
      creature('protected', { typeLine: 'Planeswalker — Jace', loyalty: 10, counters: { loyalty: 10 }, tempProtection: ['red'] })];
    const triggered = hit(s);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    const req = result.requests[0];
    expect(req.labels.some(l => l.includes('bear'))).toBe(false);
    expect(req.labels.some(l => l.includes('protected'))).toBe(false);
    const i = req.labels.findIndex(l => l.includes('walker'));
    expect(i).toBeGreaterThanOrEqual(0);
    const mutations = req.optionMutations[i];
    expect(mutations[0].sourceCard.instanceId).toBe('host');
    const done = applyMutations({ ...triggered, stack: [] }, mutations, 'player', {});
    expect(done.ai3Battlefield.find(c => c.instanceId === 'walker').counters.loyalty).toBe(5);
  });

  it('does not trigger for another creature being damaged', () => {
    const { s } = setup(); s.ai2Battlefield.push(creature('other'));
    const done = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'other', amount: 1 }], 'ai3', {});
    expect(done.stack).toHaveLength(0);
  });

  it('Terror of the Peaks deals the damage itself using the entering creature’s power', () => {
    const s = podState(); s.seats.player.kind = 'human';
    const terror = creature('terror', { name: 'Terror of the Peaks', owner: 'player', typeLine: 'Creature — Dragon',
      power: '5', toughness: '4', manaCost: '{3}{R}{R}', keywords: ['Flying'],
      rulesText: "Flying\nSpells your opponents cast that target this creature cost an additional 3 life to cast.\nWhenever another creature you control enters, this creature deals damage equal to that creature's power to any target." });
    const entered = creature('entered', { owner: 'player', power: '2' });
    s.playerBattlefield = [terror, entered];
    const triggered = emitEvent(s, { type: 'etb', controller: 'player', subject: entered }, {}).state;
    const req = resolveScriptedItem(triggered, triggered.stack[0], {}).requests[0];
    expect(req.optionMutations[0][0].sourceCard.instanceId).toBe(terror.instanceId);
    expect(req.optionMutations[0][0].amount).toBe(-2);
  });
});
