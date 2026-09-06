import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { manuallyActivatedAbilities, graveyardActivatableAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { viewFor, fromView, swapAction } from '../mirror';
import { respondableOptions } from '../priority';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitPermanentLeft } from '../events';
import { resolveCombatDamageStep } from '../combatDamage';

const actionFor = source => ({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId,
  abilityId: graveyardActivatableAbilities(source)[0].id });
const activate = (s, source, side) => fromView(applyAiAction(viewFor(s, side),
  swapAction(actionFor(source), side, 'ai'), {}).state, side);
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};

describe('graveyard activations in the included decks', () => {
  it.each(seats.flatMap(side => ['Death Tyrant', 'Drownyard Temple'].map(name => [side, name])))('%s returns %s tapped after paying and passing priority', (side, name) => {
    const s = podState(); const source = card(name, side); s[`${side}Graveyard`] = [source];
    s[`${side}ManaPool`] = name === 'Death Tyrant' ? { C: 5, B: 1 } : { C: 3 };
    s.landsPlayedThisTurn = 1; s.priorityPlayer = side;
    const activated = activate(s, source, side);
    expect(activated.stack).toHaveLength(1); expect(activated.stack[0].card.isAbility).toBe(true);
    expect(activated[`${side}Graveyard`]).toHaveLength(1);
    expect(Object.values(activated[`${side}ManaPool`]).reduce((a, b) => a + b, 0)).toBe(0);
    const done = resolve(activated);
    expect(done[`${side}Graveyard`]).toEqual([]);
    expect(done[`${side}Battlefield`]).toHaveLength(1);
    expect(done[`${side}Battlefield`][0]).toMatchObject({ name, tapped: true });
    expect(done.landsPlayedThisTurn).toBe(1);
  });

  it('offers affordable graveyard activations during another player’s turn', () => {
    const s = podState(); const source = card('Drownyard Temple', 'ai3'); s.ai3Graveyard = [source];
    s.currentPhase = 'endStep'; s.ai3ManaPool = { C: 3 };
    expect(respondableOptions(s, 'ai3').abilities.map(o => o.card.name)).toEqual(['Drownyard Temple']);
    expect(respondableOptions({ ...s, ai3ManaPool: { C: 2 } }, 'ai3').abilities).toEqual([]);
    const unaffordable = activate({ ...s, ai3ManaPool: { C: 2 } }, source, 'ai3');
    expect(unaffordable.stack).toEqual([]); expect(unaffordable.ai3Graveyard).toHaveLength(1);
  });

  it('refuses the wrong zone, another player’s graveyard, and an explicit wrong ability id', () => {
    const s = podState(); const source = card('Death Tyrant', 'ai'); const action = actionFor(source);
    s.aiBattlefield = [source]; expect(manuallyActivatedAbilities(source)).toEqual([]);
    expect(validateAiAction(s, action).ok).toBe(false);
    s.aiBattlefield = []; s.ai3Graveyard = [source]; expect(validateAiAction(s, action).ok).toBe(false);
    s.ai3Graveyard = []; s.aiGraveyard = [source]; s.priorityPlayer = 'ai';
    expect(validateAiAction(s, { ...action, abilityId: 'wrong' }).ok).toBe(false);
    expect(validateAiAction(s, action).ok).toBe(true);
  });

  it.each(['countered', 'exiled'])('a %s graveyard activation does not return its source', response => {
    const s = podState(); const source = card('Drownyard Temple'); s.ai2Graveyard = [source]; s.ai2ManaPool = { C: 3 };
    let pending = activate(s, source, 'ai2');
    if (response === 'countered') pending.stack[0].countered = true;
    else pending = applyMutations(pending, [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'exile' }], 'ai3');
    const done = resolve(pending); expect(done.ai2Battlefield).toEqual([]); expect(done.stack).toEqual([]);
    expect(done.ai2Graveyard.length + done.ai2Exile.length).toBe(1);
  });

  it('the practice opponent proposes paying for a graveyard return', () => {
    const s = podState(); s.activePlayer = 'ai'; s.priorityPlayer = 'ai'; s.aiCommandZone = { inZone: false, commander: null };
    s.aiGraveyard = [card('Drownyard Temple', 'ai')]; s.aiManaPool = { C: 3 };
    expect(generateDummyActions(s).actions).toContainEqual(actionFor(s.aiGraveyard[0]));
  });
});

describe('Death Tyrant’s combat deaths', () => {
  it.each(seats)('%s observes its attackers and all three opponents’ blockers only', side => {
    const s = podState(); s[`${side}Battlefield`] = [card('Death Tyrant', side)];
    for (const owner of seats) for (const role of ['attacking', 'blocking', 'neither']) {
      const dead = creature('dead', { owner, [role]: true });
      const next = emitPermanentLeft(s, dead, owner).state;
      const triggers = owner === side ? role === 'attacking' : role === 'blocking';
      expect(next.stack).toHaveLength(triggers ? 1 : 0);
      if (triggers) {
        const tokens = resolve(next)[`${side}Battlefield`].filter(c => c.isToken);
        expect(tokens).toHaveLength(1);
        expect(tokens[0]).toMatchObject({ power: 2, toughness: 2, color: 'black', typeLine: 'Token Creature — Zombie' });
      }
    }
  });

  it('triggers for itself dying while attacking, but not blocking', () => {
    for (const role of ['attacking', 'blocking']) {
      const s = podState(); const source = card('Death Tyrant', 'ai2', { [role]: true }); s.ai2Battlefield = [source];
      const dead = applyMutations(s, [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'graveyard' }], 'ai2');
      expect(dead.stack).toHaveLength(role === 'attacking' ? 1 : 0);
      if (role === 'attacking') expect(resolve(dead).ai2Battlefield.filter(c => c.isToken)).toHaveLength(1);
    }
  });

  it('creates two Zombies for an attacker and opposing blocker dying simultaneously in combat', () => {
    const s = podState(); s.currentPhase = 'declareBlockers';
    s.ai2Battlefield = [card('Death Tyrant'), creature('attacker', { owner: 'ai2', attacking: true, attackingPlayer: 'ai3', blockedBy: ['blocker'] })];
    s.ai3Battlefield = [creature('blocker', { owner: 'ai3', blocking: 'attacker' })];
    const dead = resolveCombatDamageStep(s); expect(dead.stack).toHaveLength(2);
    expect(resolve(resolve(dead)).ai2Battlefield.filter(c => c.isToken)).toHaveLength(2);
  });
});
