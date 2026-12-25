// "You may tap or untap target creature" says "may" about the tapping, not about
// the target: without a creature the ability cannot be activated (CR 601.2c,
// 602.2b). The person paid for it and got nothing. "Up to one target" is asked
// before that check and may go without.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { card, table } from './r3-person.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { legalTargetsForSpec } from '../resolution';

const aim = (name) => { const c = { ...card(name), instanceId: 'x' }; return triggerTargetSpec(compileAbilities(c).find(a => a.kind === 'activated'), c); };

describe('an ability that may tap or untap its target', () => {
  it('Puppet Strings needs a creature', () => {
    const spec = aim('Puppet Strings');
    expect(spec.min).not.toBe(0);
    expect(legalTargetsForSpec(table({ player: { bf: ['Puppet Strings', 'Forest'] } }), spec, card('Puppet Strings'), 'player')).toEqual([]);
    expect(legalTargetsForSpec(table({ ai: { bf: ['Hill Giant'] } }), spec, card('Puppet Strings'), 'player')).toHaveLength(1);
  });
  it('Yawgmoth\'s "up to one target creature" does not', () => {
    expect(aim('Yawgmoth, Thran Physician').min).toBe(0);
  });
  it('the table asks "up to one" first and refuses every other without a legal target', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const free = source.indexOf('if (abilitySpec?.min===0 && !targetCardId) {'), from = source.indexOf('if (abilitySpec && !targetCardId) {', free);
    expect(free).toBeGreaterThan(-1);
    expect(from).toBeGreaterThan(free);
    const none = source.slice(source.indexOf('if (legal.length === 0) {', from), source.indexOf('} else {', from));
    expect(none).toMatch(/there is no legal target for that ability[^;]*;\s*return;\s*$/);
  });
});
