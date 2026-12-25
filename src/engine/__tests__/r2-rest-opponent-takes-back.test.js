// "Return target card from your graveyard to your hand, then choose an opponent. That player returns a card from their
// graveyard to their hand": the opponent is chosen as the ability resolves, not aimed at, and that player picks the card
// (CR 608.2c, 608.2d).
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, human } from './r2-rest.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';

const board = more => table({ player: { bf: ['Skullwinder'], gy: ['Shock', 'Forest'] }, ai: { hand: ['Skullwinder'], gy: ['Shock'] }, ai2: { gy: ['Hill Giant', 'Craw Wurm'] }, ...more });
const trigger = s => {
  const originalCard = s.playerBattlefield[0], ability = compileAbilities(originalCard).find(a => a.kind === 'triggered');
  return { instanceId: 'tr', controller: 'player', card: { instanceId: 'trc', name: 'Skullwinder ETB Trigger', isTrigger: true, typeLine: 'Triggered Ability', rulesText: ability.raw, originalCard, ability } };
};

describe('Skullwinder', () => {
  it('gives its controller a card and one opponent a card, and nobody else', () => {
    const after = cast(board(), 'Skullwinder');
    expect(after.unread).toBeUndefined();
    expect(names(after, 'ai', 'Hand')).toEqual(['Shock']);
    const back = ['player', 'ai2', 'ai3'].flatMap(seat => names(after, seat, 'Hand'));
    expect(back.length).toBeLessThanOrEqual(1);
  });

  it('asks a person for the card, then for the opponent, who picks for himself', () => {
    const s = human(board(), 'player'), item = trigger(s);
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).requests[0];
    expect(asked.type).toBe('graveyardPick');
    const chosen = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.playerGraveyard[0].instanceId, to: 'hand' }, ...asked.afterMutations], 'player', {});
    expect(chosen.pendingPlayerChoice).toMatchObject({ among: ['ai', 'ai2', 'ai3'], prompt: '"Skullwinder" — choose an opponent' });
    const done = resumeRequest(chosen, chosen.pendingPlayerChoice, 'ai2', {});
    const after = done.state || done;
    expect(names(after, 'player', 'Hand')).toEqual(['Shock']);
    expect(names(after, 'ai2', 'Hand')).toEqual(['Craw Wurm']);
    expect(names(after, 'ai', 'Graveyard')).toEqual(['Shock']);
  });

  it('lets a person who was chosen pick the card, and that person must take one', () => {
    const s = human(board(), 'player'), effects = trigger(s).card.ability.effects.slice(1);
    const muts = toMutations({ effects }, { controller: 'ai', sourceCard: card('Skullwinder', 'ai'), state: s, chosenSeat: 'player' });
    expect(applyMutations(s, muts, 'ai', {}).pendingCardPick).toMatchObject({ zone: 'playerGraveyard', action: 'toHand', count: 1, min: 1 });
  });

  it('and a word more is not read as this', () => {
    const text = 'When this creature enters, return target card from your graveyard to your hand, then choose an opponent. That player returns two cards from their graveyard to their hand.';
    const [ability] = compileAbilities({ ...card('Skullwinder'), rulesText: text }).filter(a => a.kind === 'triggered');
    expect(ability.effects.some(e => e.kind === 'unparsed')).toBe(true);
  });
});
