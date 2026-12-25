// "You may pay {1}. If you do, … target …": the target is chosen as the
// ability goes on the stack (CR 603.3d), the price is asked as it resolves.
import { describe, it, expect } from 'vitest';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { table, card, act, cast, settle, size, has, names, named, human } from './r2-effects-table.fixture';

const LIB = ['Forest', 'Island'];
// `ai` casts Shock at `ai2` with `own` in play.
const shocked = (own, over = {}) => cast(table({ ai: { hand: ['Shock'], bf: [own], lib: LIB }, ai2: { bf: ['Hill Giant'] }, ...over }), 'Shock', { targets: ['ai2'] });

describe('a target behind a price', () => {
  it('Quiet Contemplation taps and holds a creature', () => {
    const giant = named(shocked('Quiet Contemplation'), 'ai2', 'Hill Giant')[0];
    expect([giant.tapped, giant.skipNextUntap]).toEqual([true, true]);
  });
  it('Shu Yun, the Silent Tempest; Intimidator Initiate', () => {
    expect(has(shocked('Shu Yun, the Silent Tempest'), 'Shu Yun, the Silent Tempest', 'double strike')).toBe(true);
    expect(named(shocked('Intimidator Initiate'), 'ai2', 'Hill Giant')[0].tempGrants).toContain('cantBlock');
  });
  it('Equilibrium, Nurturer Initiate, Hematite Talisman', () => {
    const bounced = cast(table({ ai: { hand: ['Grizzly Bears'], bf: ['Equilibrium'] }, ai2: { bf: ['Hill Giant'] } }), 'Grizzly Bears');
    expect([names(bounced, 'ai2', 'Hand'), names(bounced, 'ai2', 'Battlefield')]).toEqual([['Hill Giant'], []]);
    const grown = cast(table({ ai: { hand: ['Giant Growth'], bf: ['Nurturer Initiate'] } }), 'Giant Growth', { targets: ['Nurturer Initiate'] });
    expect(size(grown, 'Nurturer Initiate')).toBe('5/5');
    const untapped = shocked(card('Hematite Talisman', 'ai', { tapped: true }));
    expect(named(untapped, 'ai', 'Hematite Talisman')[0].tapped).toBe(false);
  });
  it('one player loses life, not each', () => {
    const s = cast(table({ ai: { hand: ['Bump in the Night'], bf: ['Smolder Initiate'] } }), 'Bump in the Night', { targets: ['ai2'] });
    const lost = ['player', 'ai2', 'ai3'].map(q => 40 - s[`${q}Life`]);
    expect(lost.reduce((n, x) => n + x)).toBe(3 + 1);
    expect(s.aiLife).toBe(40);
  });
  it('without a legal target nothing is paid', () => {
    const s = shocked('Quiet Contemplation', { ai2: { bf: ['Forest'] } });
    expect(s.aiManaPool.C + s.aiManaPool.U).toBe(40);
    expect(s.logHistory.some(l => /pays \{1\}/.test(l))).toBe(false);
  });
});

describe('a person', () => {
  const at = (own, spell) => {
    const s = human(table({ ai: { hand: [spell], bf: [own], lib: LIB }, ai2: { bf: ['Hill Giant'] } }), 'ai');
    return act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardId: 'ai2' });
  };
  it('chooses the target, then is asked the price, and pays for just that target', () => {
    const cast = settle(at('Quiet Contemplation', 'Shock')), giant = cast.ai2Battlefield[0].instanceId;
    expect([cast.requests, cast.pendingZoneTarget]).toMatchObject([undefined, { controller: 'ai', sourceCardName: 'Quiet Contemplation' }]);   // the target comes first
    const aimed = settle(chooseZoneTriggerTarget(cast, giant));
    expect(aimed.requests).toMatchObject([{ type: 'payGate', manaCost: '{1}', thenEffects: [], payoffMutations: [{ type: 'TAP_UNTAP_CARD', cardId: giant, skipNextUntap: true }] }]);
  });
  it('names the player of Smolder Initiate', () => {
    expect(settle(at('Smolder Initiate', 'Bump in the Night')).pendingZoneTarget).toMatchObject({ controller: 'ai', sourceCardName: 'Smolder Initiate' });
  });
});

describe('an instruction inside the name of the target', () => {
  it('Viridescent Wisps: green, +1/+0 and a card', () => {
    const s = cast(table({ ai: { hand: ['Viridescent Wisps'], lib: LIB }, ai2: { bf: ['Hill Giant'] } }), 'Viridescent Wisps', { targets: ['Hill Giant'] });
    expect([size(s, 'Hill Giant'), names(s, 'ai', 'Hand')]).toEqual(['4/3', ['Forest']]);
  });
  it.each(['Unified Strike'])('%s stays unread', async name => {
    const { compileAbilities } = await import('../abilities');
    expect(JSON.stringify(compileAbilities(card(name)))).toContain('"unparsed"');
  });
});
