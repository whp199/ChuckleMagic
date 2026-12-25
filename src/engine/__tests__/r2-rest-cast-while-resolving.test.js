// Conduit of Worlds: "you may cast that card" is an offer while the ability resolves, at the card's own cost, and not a
// permission for the rest of the turn (CR 608.2g). Who takes it casts nothing more this turn.
import { it, expect } from 'vitest';
import { table, card, names, activate, cast, human } from './r2-rest.fixture';
import { resolutionCastAllowed } from '../resolutionCastPermission';
import { finishResolutionCast } from '../resolutionCast';
import { resolveScriptedItem } from '../resolution';
import { abilityItem } from '../unreadEffects';
import { compileAbilities, canCastFree } from '../abilities';

const board = (over = {}, more = {}) => table({ ai: { bf: ['Conduit of Worlds'], gy: ['Hill Giant'], hand: ['Memnite'], ...more } }, over);
const use = s => activate(s, 'Conduit of Worlds', /Choose/, { targetCardId: s.aiGraveyard[0].instanceId });

it('a computer seat casts the card it aimed at, pays for it and casts no more this turn', () => {
  const s = board(), after = use(s);
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Conduit of Worlds', 'Hill Giant']);
  expect(after.aiManaPool.R).toBeLessThan(s.aiManaPool.R);
  expect(after.pendingResolutionCast).toBeFalsy();
  expect(() => cast(after, 'Memnite')).toThrow(/can't cast additional spells this turn/);
});

it('a card nobody can pay for stays, may not be cast later, and binds nobody', () => {
  const after = use(board({ aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 0 } }));
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Conduit of Worlds']);
  expect(after.aiGraveyard.map(c => [c.name, !!c.castPermission])).toEqual([['Hill Giant', false]]);
  expect(names(cast(after, 'Memnite'), 'ai', 'Battlefield')).toContain('Memnite');
});

it('no offer after another spell this turn', () => {
  const after = use(cast(board(), 'Memnite'));
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Conduit of Worlds', 'Memnite']);
});

it('a person is asked while the ability resolves, at the printed cost, and the offer ends with it', () => {
  const giant = card('Hill Giant', 'player'), conduit = card('Conduit of Worlds', 'player');
  const ability = compileAbilities(conduit).find(a => a.kind === 'activated');
  const item = abilityItem(conduit, ability, { controller: 'player', targetCardId: giant.instanceId, zoneTargetAnnounced: true });
  const s = human({ ...table({}), playerBattlefield: [conduit], playerGraveyard: [giant], stack: [item] }, 'player');
  const asked = resolveScriptedItem(s, item, {}).state;
  expect(asked.pendingResolutionCast).toMatchObject({ controller: 'player', cardIds: [giant.instanceId], ownCost: true });
  expect([resolutionCastAllowed(asked, giant, 'player'), canCastFree(giant, asked, 'player')]).toEqual([true, false]);
  const declined = finishResolutionCast(asked);
  expect([declined.playerGraveyard.map(c => c.name), !!declined.pendingResolutionCast, resolutionCastAllowed(declined, giant, 'player'), declined.castLockThisTurn || []])
    .toEqual([['Hill Giant'], false, false, []]);
});
