// EDHREC cluster 525 — Eiganjo Castle: "{W}, {T}: Prevent the next 2 damage
// that would be dealt to target legendary creature this turn." A shield on
// that creature, used up by the damage it prevents from any sources (CR
// 615.7). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-eiganjo-525.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, activatableAbilities, triggerTargetSpec } from '../abilities';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { computeStatics } from '../statics';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { validateAiAction } from '../../services/aiValidation';
import { solveManaPayment, parseManaCost } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ec_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const shieldOf = c => activatableAbilities(c, computeStatics({})).find(a => a.effects?.[0]?.kind === 'combatShield');
const onField = (s, id) => SEATS.flatMap(x => s[x + 'Battlefield'] || []).find(c => c.instanceId === id);
const marked = (s, c) => Number(onField(s, c.instanceId)?.damageMarked || 0);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const valid = (s, who, a) => validateAiAction(viewFor(s, who), swapAction(a, who, 'ai'));
// `foe` casts a burn spell at the creature, in `foe`'s own main phase.
const burn = (s, foe, name, target) => { const spell = card(name, foe);
  return act({ ...s, activePlayer: foe, priorityPlayer: foe, [foe + 'Hand']: [spell], [foe + 'ManaPool']: pool({ R: 1 }) }, foe, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: target.instanceId }); };
// `who` controls Eiganjo Castle and Isamaru, Hound of Konda, with {W} floating.
const board = (who, over = {}) => {
  const castle = card('Eiganjo Castle', who), isamaru = card('Isamaru, Hound of Konda', who), bears = card('Grizzly Bears', who);
  return { castle, isamaru, bears, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [castle, isamaru, bears], [who + 'ManaPool']: pool({ W: 1 }), ...over } };
};
const activate = (s, who, castle, target) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: castle.instanceId, abilityId: shieldOf(castle).id, targetCardId: target.instanceId });
// The table's activation for the human (Tabletop's finalizeAbilityActivation).
const humanActivate = (s, castle, target) => ({ ...s, playerManaPool: pool(), playerBattlefield: s.playerBattlefield.map(c => c.instanceId === castle.instanceId ? { ...c, tapped: true } : c),
  stack: [{ instanceId: 'stack_castle', controller: 'player', isAbility: true, countered: false, targetCardId: target.instanceId, targetEnteredAt: onField(s, target.instanceId).enteredAt,
    card: { name: 'Eiganjo Castle Ability', typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${castle.instanceId}_ability`, isAbility: true, originalCard: castle, ability: shieldOf(castle) } }] });

describe('Eiganjo Castle (EDHREC cluster 525)', () => {
  it('reads a shield of the next 2 damage on a target legendary creature, beside its mana ability', () => {
    const abilities = compileAbilities(card('Eiganjo Castle', 'player'));
    expect(abilities.map(a => [a.kind, a.confidence, a.effects.map(e => e.kind)])).toEqual([['mana', 'parsed', ['mana']], ['activated', 'parsed', ['combatShield']]]);
    expect(abilities[1].effects[0]).toEqual(expect.objectContaining({ target: 'legendary creature', scope: 'toObject', allDamage: true, next: 2 }));
    expect(abilities[0].effects[0].produces).toBe('{W}');
  });

  it.each(ENGINE)('%s: shielding its Isamaru, a Lightning Bolt deals it 1 and a Shock after it kills it — the shield is used up', who => {
    const [foe] = SEATS.filter(s => s !== who);
    const { s, castle, isamaru } = board(who);
    const shielded = activate(s, who, castle, isamaru);
    expect([onField(shielded, castle.instanceId).tapped, shielded[who + 'ManaPool'].W, shielded.combatPreventionEffects.map(e => [e.targetCardId, e.remaining])])
      .toEqual([true, 0, [[isamaru.instanceId, 2]]]);
    expect(shielded.logHistory.some(l => /\[Prevention\] "Eiganjo Castle": the next 2 damage that would be dealt to "Isamaru, Hound of Konda" this turn is prevented\./.test(l))).toBe(true);
    const bolted = burn(shielded, foe, 'Lightning Bolt', isamaru);
    expect([marked(bolted, isamaru), bolted.combatPreventionEffects.length]).toEqual([1, 0]);
    expect(bolted.logHistory.some(l => /"Eiganjo Castle": 3 damage becomes 1 \(2 prevented\)/.test(l))).toBe(true);
    const shocked = burn(bolted, foe, 'Shock', isamaru);
    expect([onField(shocked, isamaru.instanceId), shocked[who + 'Graveyard'].map(c => c.name)]).toEqual([undefined, ['Isamaru, Hound of Konda']]);
    expect(fallback(shocked)).toBe(false);
  });

  it.each(ENGINE)("%s: its own target policy aims at its own legendary creature, never the Bears or an opponent's", who => {
    const [foe] = SEATS.filter(s => s !== who);
    const { s, castle, isamaru, bears } = board(who);
    const kenrith = card('Kenrith, the Returned King', foe), mixed = { ...s, [foe + 'Battlefield']: [kenrith] };
    const view = viewFor(mixed, who), pick = aiSingleTargetFor(view, 'ai', shieldOf(castle), view.aiBattlefield[0]);
    expect(view.aiBattlefield.find(c => c.instanceId === pick?.targetCardId)?.name).toBe(isamaru.name);
    expect(valid(mixed, who, { type: 'ACTIVATE_ABILITY', cardId: castle.instanceId, abilityId: shieldOf(castle).id, targetCardId: bears.instanceId }).ok).toBe(false);
    // The mana ability still pays {W} (not {G}).
    expect([parseManaCost('{W}'), parseManaCost('{G}')].map(cost => solveManaPayment(cost, pool(), [castle], 0, { battlefield: [castle] }).ok)).toEqual([true, false]);
  });

  it("the human is offered every seat's legendary creatures, and the 2 is spent across two Shocks", () => {
    const { s, castle, isamaru, bears } = board('player');
    const kenrith = card('Kenrith, the Returned King', 'ai'), h = human({ ...s, aiBattlefield: [kenrith] }, 'player');
    expect(legalTargetsForSpec(h, triggerTargetSpec(shieldOf(castle), castle), castle, 'player').map(c => c.name).sort()).toEqual(['Isamaru, Hound of Konda', 'Kenrith, the Returned King']);
    expect(legalTargetsForSpec(h, triggerTargetSpec(shieldOf(castle), castle), castle, 'player').some(c => c.instanceId === bears.instanceId)).toBe(false);
    const pending = humanActivate(h, castle, isamaru);
    const shielded = resolveScriptedItem(pending, pending.stack[0]).state;
    expect(shielded.combatPreventionEffects.map(e => [e.controller, e.targetCardId, e.remaining])).toEqual([['player', isamaru.instanceId, 2]]);
    const first = burn(shielded, 'ai', 'Shock', isamaru);
    expect([marked(first, isamaru), first.combatPreventionEffects.length]).toEqual([0, 0]);
    expect(first.logHistory.some(l => /"Eiganjo Castle": 2 damage becomes 0 \(2 prevented\)/.test(l))).toBe(true);
    const second = burn(first, 'ai', 'Shock', isamaru);
    expect(onField(second, isamaru.instanceId)).toBe(undefined);
    expect(fallback(second)).toBe(false);
  });

  it("an opponent's Kenrith shielded too: blocked by two Grizzly Bears, it takes 4 and 2 of it is prevented, not 2 from each (CR 615.7)", () => {
    const { s, castle } = board('player');
    const kenrith = card('Kenrith, the Returned King', 'ai', { attacking: true, attackingPlayer: 'player', tapped: true });
    const blockers = [card('Grizzly Bears', 'player'), card('Grizzly Bears', 'player')];
    const combat = { ...s, activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      playerBattlefield: [castle, ...blockers.map(b => ({ ...b, blocking: kenrith.instanceId }))], aiBattlefield: [{ ...kenrith, blockedBy: blockers.map(b => b.instanceId) }] };
    const pending = humanActivate(human(combat, 'player'), castle, kenrith);
    const shielded = resolveScriptedItem(pending, pending.stack[0]).state;
    const done = drain(resolveCombatDamageStep({ ...shielded, currentPhase: 'combatDamage' }));
    expect([marked(done, kenrith), done.combatPreventionEffects.length, done.playerGraveyard.map(c => c.name)]).toEqual([2, 0, ['Grizzly Bears', 'Grizzly Bears']]);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)("%s: a Llanowar Elves blocking its shielded Kenrith spends 1 of the 2; the Shock after it deals 1", who => {
    const [foe] = SEATS.filter(s => s !== who);
    const { s, castle } = board(who);
    const kenrith = card('Kenrith, the Returned King', who), elves = card('Llanowar Elves', foe);
    const shielded = activate({ ...s, [who + 'Battlefield']: [castle, kenrith] }, who, castle, kenrith);
    const attack = { ...shielded, currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      [who + 'Battlefield']: shielded[who + 'Battlefield'].map(c => c.instanceId === kenrith.instanceId ? { ...c, attacking: true, attackingPlayer: foe, tapped: true, blockedBy: [elves.instanceId] } : c),
      [foe + 'Battlefield']: [{ ...elves, blocking: kenrith.instanceId }] };
    const fought = drain(resolveCombatDamageStep({ ...attack, currentPhase: 'combatDamage' }));
    expect([marked(fought, kenrith), fought.combatPreventionEffects.map(e => e.remaining), fought[foe + 'Graveyard'].map(c => c.name)]).toEqual([0, [1], ['Llanowar Elves']]);
    const shocked = burn({ ...fought, currentPhase: 'main2' }, foe, 'Shock', kenrith);
    expect([marked(shocked, kenrith), shocked.combatPreventionEffects.length]).toEqual([1, 0]);
    expect(fallback(shocked)).toBe(false);
  });

  it('"Damage can\'t be prevented" (Sunspine Lynx) spends none of it; a new object is not shielded; the shield ends with the turn', () => {
    const { s, castle, isamaru } = board('ai');
    const kenrith = card('Kenrith, the Returned King', 'ai');
    const lynxed = activate({ ...s, aiBattlefield: [castle, kenrith], ai2Battlefield: [card('Sunspine Lynx', 'ai2')] }, 'ai', castle, kenrith);
    const shocked = burn(lynxed, 'ai2', 'Shock', kenrith);
    expect([marked(shocked, kenrith), shocked.combatPreventionEffects.map(e => e.remaining)]).toEqual([2, [2]]);
    // Isamaru shielded, then flickered (a new object, CR 400.7): the Shock kills it.
    const shielded = activate(s, 'ai', castle, isamaru);
    const flickered = { ...shielded, aiBattlefield: shielded.aiBattlefield.map(c => c.instanceId === isamaru.instanceId ? { ...c, enteredAt: 999 } : c) };
    expect(onField(burn(flickered, 'ai2', 'Shock', isamaru), isamaru.instanceId)).toBe(undefined);
    // Unused, it is gone once the turn ends.
    let n = { ...shielded, currentPhase: 'end' };
    for (let i = 0; i < 40 && n.activePlayer === 'ai'; i++) n = progressPhase(n);
    expect([n.activePlayer, n.combatPreventionEffects]).toEqual(['ai2', undefined]);
  });

  it('a target no longer on the battlefield as it resolves: no shield (CR 608.2b)', () => {
    const { s, castle, isamaru } = board('player');
    const pending = humanActivate(human(s, 'player'), castle, isamaru);
    const gone = { ...pending, playerBattlefield: pending.playerBattlefield.filter(c => c.instanceId !== isamaru.instanceId), playerGraveyard: [isamaru] };
    const done = drain(gone);
    expect([done.stack.length, done.combatPreventionEffects || []]).toEqual([0, []]);
  });
});
