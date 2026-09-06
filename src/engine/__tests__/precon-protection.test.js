// Printed rulings: https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19
import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { computeStatics } from '../statics';
import { canTarget } from '../targeting';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { blockPairError, resolveCombatSide } from '../../services/combat';
import { collectReplacements } from '../replacements';

describe('Forces of the Imperium protection', () => {
  it.each(seats)('Praetor protects only %s’s commanders from targets, damage, blocks and attachments', side => {
    const s = podState(); const cmd = creature(`${side}_cmd`, { owner: side, isCommander: true, toughness: '7' });
    const other = creature(`${side}_other`); const praetor = card('Vexilus Praetor', side);
    const sword = card('Sword of Hours', side, { attachedTo: cmd.instanceId });
    const aura = card('Fiendlash', side, { name: 'Flying Aura', typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature', attachedTo: cmd.instanceId });
    s[`${side}Battlefield`] = [cmd, other, praetor, sword, aura];
    const statics = computeStatics(s); const source = card('Sol Ring');
    expect(canTarget(source, side, cmd, side, statics)).toBe(false);
    expect(canTarget(source, 'ai3', other, side, statics)).toBe(true);
    expect(blockPairError(cmd, creature('blocker'), statics)).toMatch(/protection/);
    const done = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: cmd.instanceId, amount: 100,
      sourceCard: source }], 'ai3');
    expect(done[`${side}Battlefield`].find(c => c.instanceId === cmd.instanceId)?.damageMarked || 0).toBe(0);
    expect(done[`${side}Battlefield`].find(c => c.instanceId === sword.instanceId)?.attachedTo).toBeUndefined();
    expect(done[`${side}Graveyard`].some(c => c.instanceId === aura.instanceId)).toBe(true);
    const removed = { ...done, [`${side}Battlefield`]: done[`${side}Battlefield`].filter(c => c.instanceId !== praetor.instanceId) };
    expect(canTarget(source, side, cmd, side, computeStatics(removed))).toBe(true);
  });

  it('protection does not stop an untargeted destruction effect', () => {
    const s = podState(); const cmd = creature('cmd', { isCommander: true });
    s.ai2Battlefield = [cmd, card('Vexilus Praetor')];
    const done = applyMutations(s, [{ type: 'DESTROY_ALL', filter: 'creature' }], 'ai3');
    expect(done.ai2Battlefield).toEqual([]);
    expect(done.ai2Graveyard.some(c => c.instanceId === cmd.instanceId)).toBe(true);
  });

  it.each([0, 3, 4])('Titan protection checks source mana value %s for all four restrictions', mv => {
    const s = podState(); const titan = card('Reaver Titan', 'ai3', { typeLine: 'Artifact Creature — Vehicle' });
    const source = creature('source', { cmc: mv, manaCost: `{${mv}}`, power: '2', toughness: '20', owner: 'ai2' });
    const equip = card('Sword of Hours', 'ai3', { cmc: mv, manaCost: `{${mv}}`, attachedTo: titan.instanceId });
    s.ai2Battlefield = [source]; s.ai3Battlefield = [titan, equip];
    const statics = computeStatics(s);
    expect(canTarget(source, 'ai2', titan, 'ai3', statics)).toBe(mv > 3);
    expect(!!blockPairError(titan, source, statics)).toBe(mv <= 3);
    const done = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: titan.instanceId, amount: 2, sourceCard: source }], 'ai2');
    expect(done.ai3Battlefield.find(c => c.instanceId === titan.instanceId).damageMarked || 0).toBe(mv > 3 ? 2 : 0);
    const clean = runStateBasedActions(s);
    expect(!!clean.ai3Battlefield.find(c => c.instanceId === equip.instanceId).attachedTo).toBe(mv > 3);
  });

  it('Titan reads X on a spell but uses the printed mana value of an ability’s source', () => {
    const titan = card('Reaver Titan');
    const spell = { name: 'Light Up the Night', typeLine: 'Sorcery', manaCost: '{X}{R}', cmc: 1, xValue: 3 };
    expect(canTarget(spell, 'ai3', titan, 'ai2')).toBe(true);
    expect(canTarget({ ...spell, xValue: 2 }, 'ai3', titan, 'ai2')).toBe(false);
    expect(canTarget({ isAbility: true, originalCard: { ...spell, typeLine: 'Artifact' } }, 'ai3', titan, 'ai2')).toBe(false);
  });

  it('combat damage prevention also reduces lifelink and does not stop unprotected return damage', () => {
    const s = podState(); const titan = card('Reaver Titan', 'ai3', { typeLine: 'Artifact Creature — Vehicle', blocking: 'attacker' });
    const attacker = creature('attacker', { owner: 'ai2', attacking: true, blockedBy: [titan.instanceId], power: '3', toughness: '20', cmc: 3, keywords: ['Lifelink'] });
    s.ai2Battlefield = [attacker]; s.ai3Battlefield = [titan];
    const result = resolveCombatSide({ attackers: [attacker], defenders: [titan], statics: computeStatics(s),
      attackerSide: 'ai2', defenderSide: 'ai3', damageReplacements: collectReplacements(s) });
    expect(result.damageHits.filter(hit => hit.target?.instanceId === titan.instanceId)).toEqual([]);
    expect(result.attackerLifeGain).toBe(0);
    expect(result.damageHits.some(hit => hit.target?.instanceId === attacker.instanceId && hit.amount === 10)).toBe(true);
  });
});
