// "Commander creatures you own have "Whenever …"": the ability is the commander's (CR 113.3c). Without one nobody has it,
// the commander that leaves still had it (CR 603.10a), and "this creature" is the commander.
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, named, size, has, settle } from './r2-effects-table.fixture';
import { declareAttackers } from '../attackers';
import { resolveCombatDamageStep } from '../combatDamage';

const board = (background, commander, over = {}) => table({ ai: { bf: [background, card('Hill Giant', 'ai', { isCommander: commander, summoningSickness: false }), 'Craw Wurm'], lib: ['Forest', 'Forest'], ...over.ai }, ai2: { bf: ['Grizzly Bears'] } }, { currentPhase: over.phase || 'declareAttackers' });
const lost = s => [s.aiLife, s.playerLife, s.ai2Life, s.ai3Life].map(n => 40 - n);
const attacks = s => settle(declareAttackers(s, 'ai', [{ cardId: named(s, 'ai', 'Hill Giant')[0].instanceId, defender: 'ai2' }], {}).state);

describe('Agent of the Iron Throne', () => {
  const kills = (commander, victim) => { const s = board('Agent of the Iron Throne', commander, { ai: { hand: ['Murder'] }, phase: 'main1' });
    return cast(s, 'Murder', { targets: [victim] }); };
  it('drains when a creature dies while the commander is there, and when the commander itself dies', () => {
    expect([kills(true, 'Craw Wurm'), kills(true, 'Hill Giant')].map(s => [lost(s), s.unread])).toEqual([[[0, 1, 1, 1], undefined], [[0, 1, 1, 1], undefined]]);
  });
  it('leaves nothing on the stack without a commander', () => {
    const s = kills(false, 'Craw Wurm');
    expect([lost(s), s.unread, s.stack.length]).toEqual([[0, 0, 0, 0], undefined, 0]);
  });
});

describe('"this creature" in the granted ability', () => {
  it('Agent of the Shadow Thieves: the counter, deathtouch and indestructible go to the commander that attacks', () => {
    const s = attacks(board('Agent of the Shadow Thieves', true)), none = attacks(board('Agent of the Shadow Thieves', false));
    expect([size(s, 'Hill Giant'), has(s, 'Hill Giant', 'deathtouch'), has(s, 'Hill Giant', 'indestructible'), named(s, 'ai', 'Agent of the Shadow Thieves')[0].counters?.['+1/+1'] || 0]).toEqual(['4/4', true, true, 0]);
    expect([size(none, 'Hill Giant'), has(none, 'Hill Giant', 'deathtouch')]).toEqual(['3/3', false]);
  });
  it('Sword Coast Sailor: the commander that attacks can\'t be blocked', () => {
    const [s, none] = [true, false].map(c => attacks(board('Sword Coast Sailor', c)));
    expect([s, none].map(z => [!!named(z, 'ai', 'Hill Giant')[0].unblockable, !!named(z, 'ai', 'Sword Coast Sailor')[0].unblockable])).toEqual([[true, false], [false, false]]);
  });
});

it('Feywild Visitor: a Faerie Dragon for combat damage with a commander there, nothing without', () => {
  const hit = commander => settle(resolveCombatDamageStep({ ...attacks(board('Feywild Visitor', commander)), currentPhase: 'combatDamage' }, {}, {}));
  expect([true, false].map(c => { const s = hit(c); return [names(s, 'ai', 'Battlefield').filter(n => /Faerie Dragon/.test(n)).length, s.ai2Life, s.unread]; })).toEqual([[1, 37, undefined], [0, 37, undefined]]);
});
