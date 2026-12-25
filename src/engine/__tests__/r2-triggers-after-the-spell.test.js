// What a spell's resolution triggers is put on the stack, and aimed, after the
// spell has finished and lies in its owner's graveyard (CR 603.3, 608.2n).
import { describe, it, expect } from 'vitest';
import { table, settle, human, offered, names, named, cast, idOf, waiting } from './r2-triggers.fixture';
import { resolveSpell } from './play-table.fixture';

const flicker = seat => {
  const s = table({ [seat]: { bf: ['Archaeomancer', 'Forest'], hand: ['Ghostly Flicker'], gy: ['Hill Giant'] } }, { activePlayer: seat });
  const refs = ['Archaeomancer', 'Forest'].map(n => named(s, seat, n)[0]);
  return resolveSpell(seat === 'player' ? human(s, seat) : s, 'Ghostly Flicker', { targetCardId: refs[0].instanceId, targetCardIds: refs.map(c => c.instanceId),
    fixedTargetRefs: refs.map(c => ({ cardId: c.instanceId, enteredAt: c.enteredAt })) }, seat);
};

describe('a trigger caused by a resolving spell may aim at that spell in the graveyard', () => {
  it('Archaeomancer, returned by Ghostly Flicker, takes the Flicker back', () => {
    const s = table({ ai: { bf: ['Archaeomancer', 'Forest'], hand: ['Ghostly Flicker'] } });
    const done = settle(cast(s, 'Ghostly Flicker', { targets: [idOf(s, 'Archaeomancer'), idOf(s, 'Forest')] }));
    expect([names(done, 'ai', 'hand'), names(done, 'ai', 'gy')]).toEqual([['Ghostly Flicker'], []]);
  });
  it('a person is offered the Flicker, and only the instant', () => {
    const s = flicker('player');
    expect(waiting(s)).toEqual(['Archaeomancer']);
    expect(offered(s)).toEqual(['Ghostly Flicker']);
    expect(s.spellResolving).toBeUndefined();
  });
  it.each(['Ruin Rat', 'Leonin of the Lost Pride'])('%s, killed by an opponent\'s Murder, exiles the Murder', name => {
    const s = table({ ai: { bf: [name] }, ai2: { hand: ['Murder'] } }), done = resolveSpell(s, 'Murder', { targetCardId: idOf(s, name) }, 'ai2');
    expect([names(done, 'ai2', 'gy'), names(done, 'ai2', 'ex')]).toEqual([[], ['Murder']]);
  });
  it('Ruin Rat, killed by its own player\'s Murder, finds no card of an opponent', () => {
    const s = table({ ai: { bf: ['Ruin Rat'], hand: ['Murder'] } }), done = settle(cast(s, 'Murder', { targets: [idOf(s, 'Ruin Rat')] }));
    expect(names(done, 'ai', 'gy').sort()).toEqual(['Murder', 'Ruin Rat']);
    expect(done.logHistory.join('\n')).toContain('"Ruin Rat" has no legal target');
  });
  it('Offalsnout, returned by Boomerang, exiles the Boomerang', () => {
    const s = table({ ai: { bf: ['Offalsnout'], hand: ['Boomerang'] } }), done = settle(cast(s, 'Boomerang', { targets: [idOf(s, 'Offalsnout')] }));
    expect([names(done, 'ai', 'gy'), names(done, 'ai', 'ex')]).toEqual([[], ['Boomerang']]);
  });
  it('a creature card is still no instant or sorcery card for Archaeomancer', () => {
    const s = table({ ai: { gy: ['Hill Giant'], hand: ['Archaeomancer'] } }), done = settle(cast(s, 'Archaeomancer'));
    expect(names(done, 'ai', 'gy')).toEqual(['Hill Giant']);
  });
});
