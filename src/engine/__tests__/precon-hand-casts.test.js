import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { finishResolutionCast } from '../resolutionCast';
import { resolutionCastAllowed, resolutionCastCandidates } from '../resolutionCastPermission';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';

const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};
const expertise = side => {
  const s = podState(); s.activePlayer = side;
  s[`${side}Battlefield`] = [creature('bear', { owner: side, power: '2' })];
  s[`${side}Library`] = [card('Forest', side), card('Anger', side), card('Island', side)];
  s.stack = [{ instanceId: 'expertise', controller: side, card: card("Rishkar's Expertise", side), castFrom: 'hand' }];
  return s;
};
const librarian = (side, human = false) => {
  const s = podState(); s.currentPhase = 'declareAttackers'; s.activePlayer = side;
  if (human) s.seats[side].kind = 'human';
  const source = card('Epistolary Librarian', side, { attacking: 'ai3' });
  s[`${side}Battlefield`] = [source, creature('attacker', { owner: side, attacking: 'ai3' })];
  s[`${side}Hand`] = [card('Sol Ring', side), card('Anger', side), card('Forest', side)];
  return emitEvent(s, { type: 'attack', controller: side, subject: source, defender: 'ai3' }, {}).state;
};

describe('free casting from hand during resolution', () => {
  it.each(seats)('%s draws first with Rishkar’s Expertise and casts a newly drawn spell without paying', side => {
    const done = resolve(expertise(side));
    expect(done.stack.map(i => i.card.name)).toEqual(['Anger']);
    expect(done.stack[0].castFrom).toBe('hand');
    expect(done.stack[0].controller).toBe(side);
    expect(done[`${side}Hand`].map(c => c.name)).toEqual(['Forest']);
    expect(done[`${side}Library`].map(c => c.name)).toEqual(['Island']);
    expect(done[`${side}Graveyard`].map(c => c.name)).toEqual(["Rishkar's Expertise"]);
    expect(done.pendingResolutionCast).toBeNull();
  });

  it('draws using current power and still lets a human decline casting after drawing', () => {
    const s = expertise('player'); s.seats.player.kind = 'human';
    s.playerBattlefield[0].tempPower = 1;
    s.playerBattlefield.push(creature('phased giant', { power: '20', phasedOut: true }));
    s.playerHand = [card('Sol Ring', 'player'), card('Skyline Despot', 'player')];
    const pending = resolve(s);
    expect(pending.playerHand).toHaveLength(5);
    expect(pending.playerDeckedOut).not.toBe(true);
    expect(resolutionCastCandidates(pending).map(c => c.name)).toEqual(['Sol Ring', 'Anger']);
    expect(pending.stack.map(i => i.card.name)).toEqual(["Rishkar's Expertise"]);
    const done = finishResolutionCast(pending);
    expect(done.playerHand).toEqual(pending.playerHand);
    expect(done.stack).toEqual([]);
    expect(done.playerGraveyard[0].name).toBe("Rishkar's Expertise");
  });

  it('can cast with no creatures, and a copied Expertise ceases without a graveyard copy', () => {
    const s = expertise('player'); s.seats.player.kind = 'human'; s.playerBattlefield = [];
    s.playerHand = [card('Anger', 'player')]; s.stack[0].card.isCopy = true;
    const pending = resolve(s);
    expect(pending.playerLibrary).toHaveLength(3);
    const done = fromView(applyAiAction(viewFor(pending, 'player'), swapAction({ type: 'CAST_SPELL', cardId: 'player_Anger' }, 'player', 'ai')).state, 'player');
    expect(done.stack.map(i => i.card.name)).toEqual(['Anger']);
    expect(done.playerGraveyard).toEqual([]);
  });

  it.each(seats)('%s’s Epistolary Librarian casts an eligible spell during combat', side => {
    const done = resolve(librarian(side));
    expect(done.stack.map(i => i.card.name)).toEqual(['Sol Ring']);
    expect(done.stack[0].controller).toBe(side);
    expect(done[`${side}Hand`].map(c => c.name)).toEqual(['Anger', 'Forest']);
  });

  it('counts attackers at resolution and never counts idle creatures', () => {
    const s = librarian('player', true);
    s.playerHand = [card('Arcane Signet', 'player'), card('Sol Ring', 'player')];
    s.playerBattlefield[1].attacking = false;
    s.ai3Battlefield = [creature('other', { owner: 'ai3' })];
    const pending = resolve(s);
    expect(resolutionCastCandidates(pending).map(c => c.name)).toEqual(['Sol Ring']);
    expect(pending.pendingResolutionCast.maxManaValueExclusive).toBe(2);
    expect(resolutionCastAllowed(pending, s.playerHand[0], 'player')).toBe(false);
  });

  it('still charges additional costs and X is zero when casting a spell for free', () => {
    const s = expertise('player'); s.seats.player.kind = 'human'; s.playerBattlefield = [];
    s.playerHand = [{ name: 'Tormenting Voice', instanceId: 'player_Tormenting Voice', owner: 'player', typeLine: 'Sorcery', manaCost: '{1}{R}',
      rulesText: 'As an additional cost to cast this spell, discard a card.\nDraw two cards.' }, card('Magmaquake', 'player')];
    const pending = resolve(s);
    const checked = fromView(applyAiAction(viewFor(pending, 'player'), swapAction({ type: 'CAST_SPELL', cardId: 'player_Tormenting Voice', discardIds: ['player_Magmaquake'] }, 'player', 'ai')).state, 'player');
    expect(checked.playerHand).toEqual([]);
    // The discard pays the new spell's cost before the parent spell finishes resolving.
    expect(checked.playerGraveyard.map(c => c.name)).toEqual(['Magmaquake', "Rishkar's Expertise"]);
    expect(checked.stack[0].card.name).toBe('Tormenting Voice');
    const xState = { ...pending, playerHand: [card('Magmaquake', 'player')] };
    const xCast = fromView(applyAiAction(viewFor(xState, 'player'), swapAction({ type: 'CAST_SPELL', cardId: 'player_Magmaquake', xValue: 5 }, 'player', 'ai')).state, 'player');
    expect(xCast.stack[0].card.xValue).toBe(0);
  });

  it('countering the Librarian trigger prevents its cast and does not consume a card', () => {
    const s = librarian('player', true); s.stack.at(-1).countered = true;
    const done = resolve(s);
    expect(done.playerHand).toEqual(s.playerHand);
    expect(done.pendingResolutionCast).toBeUndefined();
  });

  it('losing the hand card after the choice opens invalidates its permission', () => {
    const s = expertise('player'); s.seats.player.kind = 'human';
    const pending = resolve(s); const candidate = pending.playerHand.find(c => c.name === 'Anger');
    const removed = applyMutations(pending, [{ type: 'DISCARD', controller: 'player', amount: 1, cardIds: [candidate.instanceId] }], 'player');
    expect(resolutionCastAllowed(removed, candidate, 'player')).toBe(false);
  });
});
