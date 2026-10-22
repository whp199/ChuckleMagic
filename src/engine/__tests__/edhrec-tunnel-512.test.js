// EDHREC cluster 512 — Secret Tunnel: "{4}, {T}: Two target creatures you
// control that share a creature type can't be blocked this turn." Real
// Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tunnel-512.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { zoneTargetCandidates, sharedTypeTargetSteps } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { isUnblockableAttacker } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_st_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const tunnelAbility = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'fixedTargets');
const board = (who, names) => {
  const tunnel = card('Secret Tunnel', who), cards = names.map(n => card(n, who));
  return { tunnel, cards, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [tunnel, ...cards], [who + 'ManaPool']: pool({ C: 4 }) } };
};
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const unblockable = (s, seat, c) => isUnblockableAttacker(on(s, seat, c));
// The stack item the table's activation puts up for the human (Tabletop's finalizeAbilityActivation).
const humanItem = (s, tunnel, ids) => ({ instanceId: 'stack_tunnel', controller: 'player', isAbility: true, countered: false, targetCardId: ids[0], targetCardIds: ids,
  fixedTargetRefs: ids.map(cardId => ({ cardId, enteredAt: s.playerBattlefield.find(c => c.instanceId === cardId)?.enteredAt ?? null })),
  card: { name: 'Secret Tunnel Ability', typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${tunnel.instanceId}_ability`, isAbility: true, originalCard: tunnel, ability: tunnelAbility(tunnel) } });

describe('Secret Tunnel (EDHREC cluster 512)', () => {
  it('reads two creatures you control that share a creature type, made unblockable, as a pair of targets', () => {
    const ab = tunnelAbility(card('Secret Tunnel', 'ai'));
    expect(ab.effects).toMatchObject([{ kind: 'fixedTargets', action: 'grantKeywords', min: 2, max: 2, ownSideOnly: true, sharedCreatureType: true, keywords: ['unblockable'] }]);
    expect(triggerTargetSpec(ab)).toMatchObject({ zone: 'battlefield', min: 2, max: 2, ownSideOnly: true, sharedCreatureType: true });
  });

  it.each(ENGINE)('%s: an engine seat picks Craw Wurm and Woodland Changeling (a Changeling shares every type), and neither can be blocked', who => {
    const { s, tunnel, cards: [wurm, changeling, bears, giant] } = board(who, ['Craw Wurm', 'Woodland Changeling', 'Grizzly Bears', 'Hill Giant']);
    const pick = aiSingleTargetFor(s, who, tunnelAbility(tunnel), tunnel);
    expect([...pick.targetCardIds].sort()).toEqual([wurm.instanceId, changeling.instanceId].sort());
    const action = { type: 'ACTIVATE_ABILITY', cardId: tunnel.instanceId, abilityId: tunnelAbility(tunnel).id, targetCardIds: pick.targetCardIds };
    expect(validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok).toBe(true);
    const done = drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
    expect([wurm, changeling, bears, giant].map(c => unblockable(done, who, c))).toEqual([true, true, false, false]);
    expect([on(done, who, tunnel).tapped, done[who + 'ManaPool'].C]).toEqual([true, 0]);
  });

  it.each(ENGINE)('%s: the validator refuses a pair that shares no creature type, and an opponent\'s creature', who => {
    const { s, tunnel, cards: [elves, bears] } = board(who, ['Llanowar Elves', 'Grizzly Bears', 'Elvish Mystic', 'Grizzly Bears']);
    const foe = SEATS.find(x => x !== who), theirs = card('Elvish Mystic', foe);
    const t = { ...s, [foe + 'Battlefield']: [theirs] };
    const ask = ids => validateAiAction(viewFor(t, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: tunnel.instanceId, abilityId: tunnelAbility(tunnel).id, targetCardIds: ids }, who, 'ai'));
    expect(ask([elves.instanceId, bears.instanceId])).toMatchObject({ ok: false, reason: expect.stringMatching(/must share a creature type/) });
    expect(ask([elves.instanceId, theirs.instanceId]).ok).toBe(false);
    expect(aiSingleTargetFor(board(who, ['Grizzly Bears', 'Hill Giant']).s, who, tunnelAbility(tunnel), tunnel)).toBe(null);
  });

  it('the human picks one at a time: the second offered only beside the first; their Elves both slip through', () => {
    const { s, tunnel, cards: [elves, mystic, bears, giant] } = board('player', ['Llanowar Elves', 'Elvish Mystic', 'Grizzly Bears', 'Hill Giant']);
    const steps = sharedTypeTargetSteps({ ...triggerTargetSpec(tunnelAbility(tunnel)), sourceCard: tunnel });
    expect(zoneTargetCandidates(s, steps[0], 'player').map(c => c.name)).toEqual(['Llanowar Elves', 'Elvish Mystic']);
    expect(zoneTargetCandidates(s, { ...steps[1], excludeIds: [elves.instanceId] }, 'player').map(c => c.name)).toEqual(['Elvish Mystic']);
    const withChangeling = { ...s, playerBattlefield: [...s.playerBattlefield, card('Woodland Changeling', 'player')] };
    expect(zoneTargetCandidates(withChangeling, { ...steps[1], excludeIds: [bears.instanceId] }, 'player').map(c => c.name)).toEqual(['Woodland Changeling']);
    const h = human(s, 'player');
    const done = drain({ ...h, stack: [humanItem(h, tunnel, [elves.instanceId, mystic.instanceId])] });
    expect([elves, mystic, bears, giant].map(c => unblockable(done, 'player', c))).toEqual([true, true, false, false]);
  });

  it('one target gone before it resolves: the other still can\'t be blocked (CR 608.2b)', () => {
    const { s, tunnel, cards: [elves, mystic] } = board('player', ['Llanowar Elves', 'Elvish Mystic']);
    const h = human(s, 'player'), item = humanItem(h, tunnel, [elves.instanceId, mystic.instanceId]);
    const done = drain({ ...h, playerBattlefield: h.playerBattlefield.filter(c => c.instanceId !== elves.instanceId), playerHand: [elves], stack: [item] });
    expect(unblockable(done, 'player', mystic)).toBe(true);
    // A target that left and came back is a new object, no longer the target.
    const back = drain({ ...h, playerBattlefield: h.playerBattlefield.map(c => c.instanceId === elves.instanceId ? { ...c, enteredAt: 999 } : c), stack: [item] });
    expect([unblockable(back, 'player', elves), unblockable(back, 'player', mystic)]).toEqual([false, true]);
  });

  it('two that no longer share a creature type are both illegal: it does nothing', () => {
    const { s, tunnel, cards: [elves, mystic] } = board('player', ['Llanowar Elves', 'Elvish Mystic']);
    const h = human(s, 'player'), item = humanItem(h, tunnel, [elves.instanceId, mystic.instanceId]);
    const done = drain({ ...h, playerBattlefield: h.playerBattlefield.map(c => c.instanceId === mystic.instanceId ? { ...c, typeLine: 'Creature — Giant' } : c), stack: [item] });
    expect([unblockable(done, 'player', elves), unblockable(done, 'player', mystic), done.stack.length]).toEqual([false, false, 0]);
    expect(done.logHistory.some(l => /\[Fizzle\] "Secret Tunnel Ability" has no legal targets/.test(l))).toBe(true);
  });
});
