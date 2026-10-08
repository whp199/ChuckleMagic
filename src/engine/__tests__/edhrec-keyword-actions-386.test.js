// EDHREC cluster 386 — keyword actions sized by a count: a target conniving X
// (Spymaster's Vault, Raffine, Scheming Seer), monstrosity X (Maester Seymour),
// mobilize X (Avenger of the Fallen), proliferate X times and a nontoken entry
// counter (Tromell, Seymour's Butler), endure X (Warden of the Grove), a
// proliferate that waits on the returned permanent's mana value (Serum Snare)
// and a proliferate once per combat, with a corrupted end step (Contaminant
// Grafter). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-keyword-actions-386.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { declareAttackers } from '../attackers';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ka_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const cast = (s, who, spell, extra = {}) => act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), spell] }, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...extra });
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const plus = c => Number(normalizeCounters(c || {})['+1/+1'] || 0);
const abilityOf = (s, c, kind) => activatableAbilities(c, computeStatics(s)).find(a => a.effects?.[0]?.kind === kind);

describe('keyword actions sized by a count (EDHREC cluster 386)', () => {
  it.each(ENGINE)("%s: Spymaster's Vault makes its target connive X for the creatures that died this turn", who => {
    const vault = card("Spymaster's Vault", who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [vault, bears], [who + 'ManaPool']: pool({ B: 1 }), creaturesDiedThisTurn: 2,
      [who + 'Library']: [card('Hill Giant', who), card('Hill Giant', who), card('Island', who)] });
    const activate = st => act(st, who, { type: 'ACTIVATE_ABILITY', cardId: vault.instanceId, abilityId: abilityOf(st, vault, 'connive').id, targetCardId: bears.instanceId });
    const done = activate(s);
    expect(done[who + 'Graveyard'].filter(c => c.name === 'Hill Giant')).toHaveLength(2);
    expect(plus(live(done, bears))).toBe(2);
    // No deaths this turn: connive 0 draws and discards nothing.
    const none = activate({ ...s, creaturesDiedThisTurn: 0 });
    expect([none[who + 'Hand'].length, none[who + 'Graveyard'].length, plus(live(none, bears))]).toEqual([0, 0, 0]);
  });

  it.each(ENGINE)('%s: Raffine makes an attacking creature connive X for the attackers', who => {
    const [foe] = foesOf(who);
    const raffine = card('Raffine, Scheming Seer', who), bears = card('Grizzly Bears', who, { attacking: true, attackingPlayer: foe, tapped: true }),
      giant = card('Hill Giant', who, { attacking: true, attackingPlayer: foe, tapped: true });
    const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [raffine, bears, giant],
      [who + 'Library']: [card('Grizzly Bears', who), card('Island', who), card('Island', who)] });
    const done = drain(emitEvent(s, { type: 'attackDeclared', controller: who, payload: { attackers: [bears.instanceId, giant.instanceId], defenders: [foe],
      attacks: [{ cardId: bears.instanceId, defender: foe, power: 2 }, { cardId: giant.instanceId, defender: foe, power: 3 }] } }, { forceStackTriggers: true }).state);
    expect(done[who + 'Graveyard']).toHaveLength(2);
    expect(done[who + 'Hand']).toHaveLength(0);
    expect(plus(live(done, bears)) + plus(live(done, giant))).toBe(1);
  });

  it.each(ENGINE)("%s: Maester Seymour's monstrosity counts every counter among its controller's creatures", who => {
    const seymour = card('Maester Seymour', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 2 } }), giant = card('Hill Giant', who, { counters: { shield: 1 } });
    const s = board(who, { [who + 'Battlefield']: [seymour, bears, giant], [who + 'ManaPool']: pool({ G: 2, C: 3 }) });
    const done = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: seymour.instanceId, abilityId: abilityOf(s, seymour, 'monstrosity').id });
    expect(plus(live(done, seymour))).toBe(3);
    expect(live(done, seymour).monstrous).toBeTruthy();
  });

  it.each(ENGINE)('%s: Avenger of the Fallen mobilizes a Warrior for each creature card in its graveyard', who => {
    const [foe] = foesOf(who);
    const avenger = card('Avenger of the Fallen', who);
    const s = board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [avenger], [who + 'Graveyard']: [card('Grizzly Bears', who), card('Hill Giant', who), card('Island', who)] });
    const done = drain(declareAttackers(s, who, [{ cardId: avenger.instanceId, defender: foe }]).state);
    expect(done[who + 'Battlefield'].filter(c => c.isToken && /Warrior/.test(c.typeLine) && c.attacking && c.tapped)).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Tromell gives a nontoken creature an extra counter and proliferates once for each that entered this turn', who => {
    const tromell = card("Tromell, Seymour's Butler", who);
    const s = board(who, { [who + 'Battlefield']: [tromell], [who + 'ManaPool']: pool({ G: 1, C: 2 }) });
    const withBears = cast(s, who, card('Grizzly Bears', who));
    const bears = withBears[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears');
    expect(plus(bears)).toBe(1);
    const withToken = applyMutations(withBears, [{ type: 'CREATE_TOKEN', controller: who, amount: 1, name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: 1, toughness: 1, color: 'white' }], who);
    expect(plus(withToken[who + 'Battlefield'].find(c => c.isToken))).toBe(0);
    const done = act(withToken, who, { type: 'ACTIVATE_ABILITY', cardId: tromell.instanceId, abilityId: abilityOf(withToken, tromell, 'proliferate').id });
    expect(plus(live(done, bears))).toBe(2);
  });

  it.each(ENGINE)('%s: Warden of the Grove makes an entering creature endure X — counters on it, a Spirit once it is gone, nothing at 0', who => {
    const warden = card('Warden of the Grove', who, { counters: { '+1/+1': 3 } }), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [warden, bears] });
    const enter = st => emitEvent(st, { type: 'etb', controller: who, subject: bears }, { forceStackTriggers: true }).state;
    expect(plus(live(drain(enter(s)), bears))).toBe(3);
    const pending = enter(s);
    const gone = drain({ ...pending, [who + 'Battlefield']: pending[who + 'Battlefield'].filter(c => c.instanceId !== bears.instanceId) });
    const spirit = gone[who + 'Battlefield'].find(c => c.isToken && /Spirit/.test(c.typeLine));
    expect(effectiveStats(gone, spirit)).toMatchObject({ power: 3, toughness: 3 });
    const bare = drain(enter(board(who, { [who + 'Battlefield']: [card('Warden of the Grove', who), bears] })));
    expect(plus(live(bare, bears))).toBe(0);
    expect(bare[who + 'Battlefield'].some(c => c.isToken)).toBe(false);
  });

  it.each(ENGINE)('%s: Serum Snare proliferates only when the permanent it returned had mana value 3 or less', who => {
    const [foe] = foesOf(who);
    const bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), ring = card('Sol Ring', foe), giant = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [bears], [foe + 'Battlefield']: [ring, giant], [who + 'ManaPool']: pool({ U: 1, C: 1 }) });
    const small = cast(s, who, card('Serum Snare', who), { targetCardId: ring.instanceId });
    expect(small[foe + 'Hand'].some(c => c.instanceId === ring.instanceId)).toBe(true);
    expect(plus(live(small, bears))).toBe(2);
    const big = cast(s, who, card('Serum Snare', who), { targetCardId: giant.instanceId });
    expect(big[foe + 'Hand'].some(c => c.instanceId === giant.instanceId)).toBe(true);
    expect(plus(live(big, bears))).toBe(1);
  });

  it.each(ENGINE)('%s: Contaminant Grafter proliferates once for a combat that hits two players', who => {
    const [foe, other] = foesOf(who);
    const bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } });
    const attacking = (c, at) => ({ ...c, attacking: true, attackingPlayer: at, tapped: true, blockedBy: [] });
    const s = board(who, { currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclaredBy: Object.fromEntries(SEATS.map(x => [x, true])),
      [who + 'Battlefield']: [bears, attacking(card('Contaminant Grafter', who), foe), attacking(card('Hill Giant', who), other)] });
    const done = drain(resolveCombatDamageStep(s));
    expect(done[other + 'Life']).toBe(37);
    expect(plus(live(done, bears))).toBe(2);
  });

  it.each(ENGINE)("%s: Contaminant Grafter's corrupted end step draws and puts a land only while an opponent has three poison counters", who => {
    const [foe] = foesOf(who);
    const s = board(who, { currentPhase: 'end', [who + 'Battlefield']: [card('Contaminant Grafter', who)], [who + 'Library']: [card('Island', who), card('Island', who)] });
    const end = st => drain(emitEvent(st, { type: 'endStep', controller: who }, { forceStackTriggers: true }).state);
    expect(end(s)[who + 'Hand']).toHaveLength(0);
    const poisoned = end({ ...s, playerCounters: { [foe]: { poison: 3 } } });
    expect(poisoned[who + 'Battlefield'].some(c => c.name === 'Island')).toBe(true);
  });
});
