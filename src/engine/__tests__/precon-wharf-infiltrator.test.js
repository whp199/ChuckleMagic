import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { isEliminated } from '../seats';

const setup = (side = 'ai2') => {
  const s = podState(); const source = card('Wharf Infiltrator', side); s[side + 'Battlefield'] = [source];
  s[side + 'Library'] = [card('Phyrexian Rager', side)]; s[side + 'ManaPool'] = { C:2 };
  return s;
};
const connect = (s, side = 'ai2') => emitEvent(s, { type:'combatDamageToPlayer', controller:side,
  subject:s[side + 'Battlefield'][0], defender:seats.find(x => x !== side), payload:{ damage:1 } }).state;
const resolve = s => resolveScriptedItem(s, s.stack.at(-1), {});
const choose = (s, choice = 0) => resumeRequest(s, resolve(s).requests[0], choice, {}).state;

describe('Wharf Infiltrator', () => {
  it.each(seats)('%s loots, discards a creature, then pays for its separate Eldrazi trigger', side => {
    let s = connect(setup(side), side); expect(s.stack).toHaveLength(1);
    expect(s[side + 'Hand']).toHaveLength(0);
    s = resolve(s).state;
    expect(s[side + 'Hand']).toHaveLength(0); expect(s[side + 'Graveyard'][0].name).toBe('Phyrexian Rager');
    expect(s.stack).toHaveLength(1); expect(s[side + 'ManaPool'].C).toBe(2);
    s = resolve(s).state;
    const token = s[side + 'Battlefield'].find(c => c.isToken);
    expect(token).toMatchObject({ power:3, toughness:2, owner:side });
    expect(token.typeLine).toMatch(/Eldrazi Horror/); expect(s[side + 'ManaPool'].C).toBe(0);
  });
  it('lets a human decline without drawing or discarding', () => {
    const s = setup('player'); s.seats.player.kind = 'human'; s.playerHand = [card('Anger', 'player')];
    const next = choose(connect(s, 'player'), 1);
    expect(next.playerHand[0].name).toBe('Anger'); expect(next.playerLibrary).toHaveLength(1); expect(next.playerGraveyard).toHaveLength(0);
  });
  it('draws before the human chooses a discard, and only creature discards create the payment trigger', () => {
    const s = setup('player'); s.seats.player.kind = 'human'; s.playerHand = [card('Forest', 'player')];
    const looted = choose(connect(s, 'player'));
    expect(looted.playerHand.map(c => c.name)).toEqual(['Forest', 'Phyrexian Rager']);
    expect(looted.pendingDiscardRequest.count).toBe(1); expect(looted.stack).toHaveLength(0);
    const land = resumeRequest(looted, looted.pendingDiscardRequest, ['player_Forest'], {}).state;
    expect(land.stack).toHaveLength(0); expect(land.playerHand[0].name).toBe('Phyrexian Rager');
    const creature = resumeRequest(looted, looted.pendingDiscardRequest, ['player_Phyrexian Rager'], {}).state;
    expect(creature.stack).toHaveLength(1); expect(resolve(creature).requests[0]).toMatchObject({ type:'payGate', manaCost:'{2}' });
  });
  it('still emits the discard trigger when the drawn card is the human’s entire hand', () => {
    const s = setup('player'); s.seats.player.kind = 'human';
    const next = choose(connect(s, 'player'));
    expect(next.pendingDiscardRequest).toBeUndefined(); expect(next.playerHand).toHaveLength(0);
    expect(next.stack).toHaveLength(1); expect(next.playerGraveyard[0].name).toBe('Phyrexian Rager');
  });
  it('a countered loot trigger neither draws nor discards', () => {
    const s = connect(setup()); s.stack[0].countered = true;
    const next = resolve(s).state; expect(next.ai2Library).toHaveLength(1); expect(next.ai2Graveyard).toHaveLength(0);
  });
  it('resolves the loot after its source leaves, without triggering that absent source on discard', () => {
    let s = connect(setup());
    s = applyMutations(s, [{ type:'MOVE_CARD', cardId:'ai2_Wharf Infiltrator', to:'exile' }], 'ai2');
    const next = resolve(s).state; expect(next.ai2Graveyard[0].name).toBe('Phyrexian Rager'); expect(next.stack).toHaveLength(0);
  });
  it('waits for a pending discard before checking an empty-library loss', () => {
    const s = setup('player'); s.seats.player.kind = 'human'; s.playerLibrary = [];
    s.playerHand = [card('Anger', 'player'), card('Forest', 'player')];
    const looted = choose(connect(s, 'player'));
    expect(looted.playerDeckedOut).toBe(true); expect(isEliminated(looted, 'player')).toBe(false);
    expect(looted.pendingDiscardRequest).toBeTruthy();
    const next = resumeRequest(looted, looted.pendingDiscardRequest, ['player_Forest'], {}).state;
    expect(isEliminated(next, 'player')).toBe(true);
    expect(next.logHistory.some(l => l.includes('discards 1 card(s)'))).toBe(true);
  });
});
