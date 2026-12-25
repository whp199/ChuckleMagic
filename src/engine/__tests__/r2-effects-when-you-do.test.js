// "You may pay …. When you do, …" (CR 603.12): the price is asked for, and what was paid for happens. A price
// that no part of the engine asks for is told, not passed over.
import { describe, it, expect } from 'vitest';
import { table, card, cast, human, names, named, size, settle } from './r2-effects-table.fixture';
import { emitEvent } from '../events';
import { declareAttackers } from '../attackers';
import { resolveCombatDamageStep } from '../combatDamage';
import { fireUpkeepEndTriggers, advanceSagas } from '../mutations';
import { phaseTriggerEventFor } from '../phases';
import { compileAbilities, decisionServedTrigger, unservedGate } from '../abilities';
import { isUnreadItem } from '../unreadEffects';

const LANDS = ['Plains', 'Plains', 'Mountain', 'Mountain', 'Island', 'Island', 'Forest', 'Forest'];
const board = (seat, bf, zones = {}, over = {}) => {
  const s = table({ [seat]: { bf: [...bf, ...LANDS], lib: ['Forest', 'Shock', 'Island', 'Forest'], ...zones }, ai2: { bf: ['Grizzly Bears', 'Craw Wurm'], lib: ['Forest'] } }, { activePlayer: seat, priorityPlayer: seat, ...over });
  s[`${seat}Battlefield`] = s[`${seat}Battlefield`].map(c => ({ ...c, summoningSickness: false }));
  return s;
};
const step = (s, phase) => settle(fireUpkeepEndTriggers({ ...s, currentPhase: phase }, phaseTriggerEventFor(phase), s.activePlayer).state);
const attack = (seat, bf) => { const s = board(seat, bf, {}, { currentPhase: 'declareAttackers' });
  return settle(declareAttackers(seat === 'player' ? human(s, 'player') : s, seat, [{ cardId: s[`${seat}Battlefield`][1].instanceId, defender: 'ai2' }], {}).state); };
const asked = s => (s.requests || []).map(r => [r.type, r.costLabel]);

describe('the payoff counts something, or moves or taps its target', () => {
  it('Go-Shintai of Ancient Wars deals a damage, and that of Boundless Vigor puts a counter, for each Shrine', () => {
    const s = step(board('ai', ['Go-Shintai of Ancient Wars', 'Go-Shintai of Boundless Vigor']), 'end');
    expect([120 - s.playerLife - s.ai2Life - s.ai3Life, s.unread]).toEqual([2, undefined]);
    expect(s.aiBattlefield.filter(c => /Shrine/.test(c.typeLine)).map(c => c.counters?.['+1/+1'] || 0).sort()).toEqual([0, 2]);
  });
  it('a person is asked for the price of Go-Shintai, once', () => {
    expect(asked(step(human(board('player', ['Go-Shintai of Ancient Wars']), 'player'), 'end'))).toEqual([['payGate', 'pay {1}']]);
  });
  it('Awaken the Honored Dead III returns the creature for the discarded card', () => {
    const s = board('ai', ['Awaken the Honored Dead'], { hand: ['Shock'], gy: ['Hill Giant'] });
    s.aiBattlefield[0] = { ...s.aiBattlefield[0], counters: { lore: 2 } };
    const after = advanceSagas(s, 'ai'), z = settle(after.state || after);
    expect([names(z, 'ai', 'Hand'), names(z, 'ai', 'Graveyard').sort()]).toEqual([['Hill Giant'], ['Awaken the Honored Dead', 'Shock']]);
  });
  it('Quantum Entanglement: the creature leaves and enters again', () => {
    const s = step(board('ai', ['Quantum Entanglement', 'Solemn Simulacrum']), 'end');
    expect([named(s, 'ai', 'Solemn Simulacrum').length, named(s, 'ai', 'Forest').length]).toEqual([1, 3]);
  });
  it('Wildborn Preserver grows by the X that was paid, and by nothing when nothing can be paid', () => {
    const enters = lands => { const s = board('ai', ['Wildborn Preserver'], { hand: ['Hill Giant'] });
      s.aiManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
      s.aiBattlefield = s.aiBattlefield.map(c => /Land/.test(c.typeLine) && !lands ? { ...c, tapped: true } : c);
      const giant = card('Hill Giant', 'ai');
      return settle(emitEvent({ ...s, aiBattlefield: [...s.aiBattlefield, giant] }, { type: 'etb', controller: 'ai', subject: giant }, {}).state); };
    expect([size(enters(true), 'Wildborn Preserver'), size(enters(false), 'Wildborn Preserver')]).toEqual(['10/10', '2/2']);
  });
});

describe('"that creature" and "it" are the creature the first trigger was about', () => {
  it('Halana: the creature that entered deals damage equal to its own power', () => {
    const s = cast(board('ai', ['Halana, Kessig Ranger'], { hand: ['Craw Wurm'] }), 'Craw Wurm');
    expect(names(s, 'ai2', 'Graveyard')).toHaveLength(1);
    expect(s.logHistory.some(l => /deals 6 damage/.test(l))).toBe(true);
  });
  it('Anointer of Valor: the counter goes on the attacker', () => {
    const s = attack('ai', ['Anointer of Valor', 'Goblin Piker']);
    expect([size(s, 'Goblin Piker'), size(s, 'Anointer of Valor'), s.unread]).toEqual(['3/2', '3/5', undefined]);
  });
  it('Ancestral Katana goes to a Warrior that attacks alone, and stays where it is for another creature', () => {
    expect([size(attack('ai', ['Ancestral Katana', 'Goblin Piker']), 'Goblin Piker'), size(attack('ai', ['Ancestral Katana', 'Hill Giant']), 'Hill Giant')]).toEqual(['4/2', '3/3']);
    expect(asked(attack('player', ['Ancestral Katana', 'Goblin Piker']))).toEqual([['payGate', 'pay {1}']]);
  });
});

describe('the price is something else than mana', () => {
  it('General Traag gives up an artifact and deals 4 damage; with none to give up he deals nothing', () => {
    const enters = bf => cast(board('ai', bf, { hand: ['General Traag, Heart of Stone'] }), 'General Traag, Heart of Stone');
    expect([names(enters(['Mind Stone']), 'ai', 'Graveyard'), names(enters(['Mind Stone']), 'ai2', 'Graveyard').length, names(enters([]), 'ai2', 'Graveyard')]).toEqual([['Mind Stone'], 1, []]);
  });
  it('The Fire Nation Drill taps itself', () => {
    const s = cast(board('ai', [], { hand: ['The Fire Nation Drill'] }), 'The Fire Nation Drill');
    expect([named(s, 'ai', 'The Fire Nation Drill')[0].tapped, names(s, 'ai2', 'Graveyard')]).toEqual([true, ['Grizzly Bears']]);
  });
  it('Oros: "if you do" is not read as part of the damage; only creatures that are not white are hit', () => {
    const s = board('ai', ['Oros, the Avenger', 'Savannah Lions'], {}, { currentPhase: 'declareAttackers' });
    const z = settle(declareAttackers(s, 'ai', [{ cardId: s.aiBattlefield[0].instanceId, defender: 'ai2' }], {}).state);
    const hit = settle(resolveCombatDamageStep({ ...z, currentPhase: 'combatDamage' }, {}, {}));
    expect([names(hit, 'ai2', 'Graveyard'), named(hit, 'ai', 'Savannah Lions').length]).toEqual([['Grizzly Bears'], 1]);
  });
});

describe('a price that nobody asks for', () => {
  it('Flameblast Dragon counts as unread, and the table says so instead of passing over it', () => {
    const ability = compileAbilities(card('Flameblast Dragon', 'ai')).find(a => a.kind === 'triggered');
    expect([unservedGate(ability), decisionServedTrigger(ability)]).toEqual([true, false]);
    const s = attack('ai', ['Forest', 'Flameblast Dragon']);
    expect([s.unread, s.stack.length, isUnreadItem(s, s.stack[0])]).toEqual(['Flameblast Dragon', 1, true]);
  });
  it('a price that is asked for does not', () => {
    for (const name of ['Go-Shintai of Ancient Wars', 'Halana, Kessig Ranger', 'Undead Butler', 'Young Necromancer', 'Leyline Tyrant'])
      expect(compileAbilities(card(name, 'ai')).some(unservedGate), name).toBe(false);
  });
});
