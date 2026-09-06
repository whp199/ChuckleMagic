import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { castableFromExile, castCostUnderPermission, compiledSpellTargetSpec } from '../abilities';
import { canCastNow, parseManaCost } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';
import { windowExpiry, turnOrdinal } from '../phases';
import { applyMutations } from '../mutations';

const setup = (side = 'ai2') => {
  const s = podState(); s.activePlayer = side;
  const owner = seats[(seats.indexOf(side) + 1) % seats.length];
  const target = card('Sun Titan', owner);
  s[`${owner}Battlefield`] = [target];
  s.stack = [{ instanceId: 'hurl', controller: side, card: card('Hurl Through Hell', side), targetCardId: target.instanceId, castFrom: 'hand' }];
  return { s, owner, target };
};
const resolve = s => {
  const r = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(r.handled).toBe(true); return r.state;
};

describe('Hurl Through Hell’s timed casting permission', () => {
  it.each(seats)('%s exiles the target to its owner and pays its mana cost using other colors', side => {
    const { s, owner, target } = setup(side);
    const exiled = resolve(s);
    expect(exiled[`${owner}Battlefield`]).toEqual([]);
    expect(exiled[`${side}Graveyard`].map(c => c.name)).toEqual(['Hurl Through Hell']);
    const stolen = exiled[`${owner}Exile`][0];
    expect(stolen.castPermission).toMatchObject({ by: side, free: false, anyColor: true, anyType: false,
      expiresAfterTurn: windowExpiry(s, side, 'endOfNextTurn') });
    expect(castableFromExile(stolen, exiled, side)).toBe(true);
    expect(castableFromExile(stolen, exiled, owner)).toBe(false);
    exiled[`${side}ManaPool`] = { R: 6 };
    const viewed = viewFor(exiled, side);
    const action = swapAction({ type: 'CAST_SPELL', cardId: target.instanceId }, side, 'ai');
    expect(generateDummyActions(viewed).actions).toContainEqual(action);
    const cast = fromView(applyAiAction(viewed, action).state, side);
    expect(cast.stack.at(-1).card.name).toBe('Sun Titan');
    expect(cast.stack.at(-1).card.owner).toBe(owner);
    expect(cast.stack.at(-1).controller).toBe(side);
    expect(cast.stack.at(-1).castFrom).toBe('exile');
    expect(cast[`${owner}Exile`]).toEqual([]);
    expect(cast[`${side}ManaPool`].R).toBe(0);
  });

  it('does not waive the six mana cost or permit sorcery-speed casting outside normal timing', () => {
    const { s, owner, target } = setup('ai'); const exiled = resolve(s);
    exiled.aiManaPool = { R: 5 };
    const refused = applyAiAction(exiled, { type: 'CAST_SPELL', cardId: target.instanceId }).state;
    expect(refused.stack).toEqual([]);
    expect(refused[`${owner}Exile`]).toHaveLength(1);
    expect(refused.aiManaPool).toEqual({ R: 5 });
    expect(canCastNow(exiled[`${owner}Exile`][0], { ...exiled, currentPhase: 'end' }, 'ai').ok).toBe(false);
  });

  it('expires at the end of the caster’s next turn, including when cast on another player’s turn', () => {
    const { s, owner } = setup(); s.activePlayer = 'ai3';
    const exiled = resolve(s); const stolen = exiled[`${owner}Exile`][0];
    const due = stolen.castPermission.expiresAfterTurn;
    expect(due - turnOrdinal(s)).toBe(3);
    // turnOrdinal is a turn sequence; turnNumber advances after the last chair.
    const atNextTurn = { ...exiled, activePlayer: 'ai2', turnNumber: s.turnNumber + 1 };
    expect(turnOrdinal(atNextTurn)).toBe(due);
    expect(castableFromExile(stolen, atNextTurn, 'ai2')).toBe(true);
    expect(castableFromExile(stolen, { ...atNextTurn, activePlayer: 'ai3' }, 'ai2')).toBe(false);
  });

  it('never grants permission when the target has left or is protected', () => {
    const { s, owner } = setup(); s[`${owner}Battlefield`] = [];
    expect(resolve(s)[`${owner}Exile`]).toEqual([]);
    const protectedState = setup(); protectedState.s[`${protectedState.owner}Battlefield`][0].keywords = ['Hexproof'];
    const noTarget = resolve(protectedState.s);
    expect(noTarget[`${protectedState.owner}Exile`]).toEqual([]);
  });

  it('requires an actual creature target and grants nothing to a token after it ceases to exist', () => {
    const { s, owner } = setup();
    const spec = compiledSpellTargetSpec(s.stack[0].card);
    expect(spec.legal(card('Sun Titan'))).toBe(true);
    expect(spec.legal(card('Sol Ring'))).toBe(false);
    s[`${owner}Battlefield`][0].isToken = true;
    expect(resolve(s)[`${owner}Exile`]).toEqual([]);
  });

  it('ends permission when the card leaves exile and preserves true colorless requirements', () => {
    const { s, owner } = setup(); const exiled = resolve(s); const stolen = exiled[`${owner}Exile`][0];
    const printed = parseManaCost('{2}{C}{W}{U}');
    const folded = castCostUnderPermission(stolen, exiled, 'ai2', printed);
    expect(folded.generic).toBe(4); expect(folded.pips.C).toBe(1);
    const anyType = { ...stolen, castPermission: { ...stolen.castPermission, anyType: true } };
    expect(castCostUnderPermission(anyType, { ...exiled, [`${owner}Exile`]: [anyType] }, 'ai2', printed).pips.C).toBe(0);
    const gone = applyMutations(exiled, [{ type: 'MOVE_CARD', cardId: stolen.instanceId, to: 'hand' }], 'ai2');
    expect(castableFromExile(stolen, gone, 'ai2')).toBe(false);
    expect(castCostUnderPermission(stolen, gone, 'ai2', printed)).toBe(printed);
  });
});
