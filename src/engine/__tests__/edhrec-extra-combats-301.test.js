import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-extra-combats-301.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { declareAttackers } from '../attackers';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_xc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const COMBAT = ['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat'];
const stepsFrom = (state, n) => { const out = []; let s = state; for (let i = 0; i < n; i++) { s = progressPhase(s); out.push(s.currentPhase); } return { steps: out, state: s }; };
const enter = (s, who, c) => drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
const tappedOf = (s, who) => s[who + 'Battlefield'].filter(c => c.tapped).map(c => c.name);

describe('the reads (EDHREC cluster 301)', () => {
  const effectsOf = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.kind) || re.test(a.raw || '') || re.test(a.trigger || '')).effects;
  it('reads the untaps and the additional combats', () => {
    expect(effectsOf('Full Throttle', /two additional/)).toMatchObject([{ kind: 'extraCombat', after: 'mainPhase', count: 2 }]);
    expect(effectsOf('Full Throttle', /each combat this turn/)).toMatchObject([{ kind: 'combatUntapThisTurn', filter: 'attacked' }]);
    expect(effectsOf('Fear of Missing Out', /attacks/)).toMatchObject([{ kind: 'tapTarget', untap: true }, { kind: 'extraCombat', after: 'phase' }]);
    expect(compileAbilities(card('Fear of Missing Out', 'ai')).find(a => /attacks/.test(a.trigger || '')).interveningIf).toMatchObject({ kind: 'boardTrigger', condition: 'delirium' });
    expect(effectsOf('All-Out Assault', /enters/)).toMatchObject([{ kind: 'extraCombat', main: true }, { kind: 'nextAttackUntapThisTurn' }]);
    expect(effectsOf('Tifa, Martial Artist', /power 7/)).toMatchObject([{ kind: 'untapAll', filter: 'creatures' }, { kind: 'conditional', condition: { kind: 'firstCombatOfYourTurn' } }]);
    expect(effectsOf('Akki Battle Squad', /modified/)).toMatchObject([{ kind: 'untapAll', filter: 'modified' }, { kind: 'extraCombat' }]);
    expect(effectsOf("Grim Reaper's Sprint", /enters/)).toMatchObject([{ kind: 'untapAll' }, { kind: 'conditional', condition: { kind: 'yourMainPhase' } }]);
  });
});

describe('untaps and additional combats (EDHREC cluster 301)', () => {
  it.each(ENGINE)('%s: Full Throttle makes two combats after its main phase and untaps the attackers as each combat begins', who => {
    const throttle = card('Full Throttle', who), bears = card('Grizzly Bears', who, { tapped: true });
    const s0 = board(who, { [who + 'Hand']: [throttle], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ R: 2, C: 4 }),
      attackedCreatureRefsThisTurn: [{ cardId: bears.instanceId, enteredAt: bears.enteredAt }] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: throttle.instanceId }));
    expect(s.extraCombats).toMatchObject([{ after: 'main1', count: 2 }]);
    const { steps, state } = stepsFrom({ ...s, priorityPlayer: null }, 16);
    expect(steps).toEqual([...COMBAT, ...COMBAT, ...COMBAT, 'main2']);
    const first = progressPhase({ ...s, priorityPlayer: null });
    expect(first.currentPhase).toBe('beginCombat');
    expect(tappedOf(first, who)).not.toContain('Grizzly Bears');
    expect(state.combatOrdinal).toBe(3);
  });

  it.each(ENGINE)('%s: Vitalize and Village Bell-Ringer untap the creatures their controller controls', who => {
    const foe = foeOf(who), vitalize = card('Vitalize', who), giant = card('Hill Giant', who, { tapped: true }), foeGiant = card('Hill Giant', foe, { tapped: true });
    const s = drain(act(board(who, { [who + 'Hand']: [vitalize], [who + 'Battlefield']: [giant], [foe + 'Battlefield']: [foeGiant], [who + 'ManaPool']: pool({ G: 1 }) }), who,
      { type: 'CAST_SPELL', cardId: vitalize.instanceId }));
    expect(tappedOf(s, who)).toEqual([]);
    expect(tappedOf(s, foe)).toEqual(['Hill Giant']);
    const ringer = card('Village Bell-Ringer', who), bears = card('Grizzly Bears', who, { tapped: true });
    const r = enter(board(who, { [who + 'Hand']: [ringer], [who + 'Battlefield']: [bears] }), who, ringer);
    expect(tappedOf(r, who)).toEqual([]);
  });

  it.each(ENGINE)('%s: Fear of Missing Out with delirium untaps a creature and adds a combat; without it, nothing', who => {
    const foe = foeOf(who), fomo = card('Fear of Missing Out', who, { attacking: true, attackingPlayer: foe, tapped: true });
    const yard = [card('Island', who), card('Lightning Bolt', who), card('Sol Ring', who), card('Hill Giant', who)];
    const attackOf = s => drain(emitEvent(s, { type: 'attack', controller: who, subject: fomo, payload: { defender: foe, firstAttackThisTurn: true } }, { forceStackTriggers: true }).state);
    const s = attackOf(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [fomo], [who + 'Graveyard']: yard }));
    expect(s.extraCombats).toMatchObject([{ after: 'combat' }]);
    expect(tappedOf(s, who)).toEqual([]);
    const none = attackOf(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [fomo], [who + 'Graveyard']: yard.slice(0, 3) }));
    expect(none.extraCombats || []).toEqual([]);
    expect(tappedOf(none, who)).toEqual(['Fear of Missing Out']);
  });

  it.each(ENGINE)('%s: All-Out Assault in a main phase adds a combat and main phase, and its controller\'s creatures untap as they next attack', who => {
    const foe = foeOf(who), assault = card('All-Out Assault', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who, { tapped: true });
    const s = enter(board(who, { [who + 'Hand']: [assault], [who + 'Battlefield']: [bears, giant] }), who, assault);
    expect(s.extraCombats).toMatchObject([{ after: 'main1', main: true }]);
    const declared = declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, [{ cardId: bears.instanceId, defender: foe }]);
    expect(declared.refused).toEqual([]);
    expect(tappedOf(declared.state, who)).toEqual([]);
    expect(declared.state.turnUntapRiders).toEqual([]);
    const late = enter(board(who, { currentPhase: 'end', [who + 'Hand']: [assault] }), who, assault);
    expect(late.extraCombats || []).toEqual([]);
  });

  it.each(ENGINE)('%s: Tifa, Martial Artist untaps and adds a combat when a power-7 creature connects in the first combat', who => {
    const foe = foeOf(who), tifa = card('Tifa, Martial Artist', who), giant = card('Hill Giant', who, { tapped: true, attacking: true, attackingPlayer: foe });
    const at = (power, ordinal) => drain(emitEvent(board(who, { currentPhase: 'combatDamage', combatOrdinal: ordinal, [who + 'Battlefield']: [tifa, giant] }),
      { type: 'combatDamageBatch', controller: who, defender: foe, payload: { defender: foe, attackers: [{ ...giant, combatPower: power }] } }, { forceStackTriggers: true }).state);
    const s = at(7, 1);
    expect(tappedOf(s, who)).toEqual([]);
    expect(s.extraCombats).toMatchObject([{ after: 'combat' }]);
    expect(at(6, 1).extraCombats || []).toEqual([]);
    const second = at(7, 2);
    expect(tappedOf(second, who)).toEqual([]);
    expect(second.extraCombats || []).toEqual([]);
  });

  it.each(ENGINE)("%s: Akki Battle Squad untaps the modified creatures and adds a combat, once each turn; Grim Reaper's Sprint untaps and adds one in a main phase", who => {
    const foe = foeOf(who), squad = card('Akki Battle Squad', who), bears = card('Grizzly Bears', who, { tapped: true, attacking: true, attackingPlayer: foe, counters: { '+1/+1': 1 } }),
      giant = card('Hill Giant', who, { tapped: true, attacking: true, attackingPlayer: foe });
    const declaration = s => drain(emitEvent(s, { type: 'attackDeclared', controller: who,
      payload: { attackers: [bears.instanceId, giant.instanceId], defenders: [foe], attacks: [{ cardId: bears.instanceId, defender: foe, modified: true, subtypes: ['bear'], power: 3 }, { cardId: giant.instanceId, defender: foe, modified: false, subtypes: ['giant'], power: 3 }] } },
    { forceStackTriggers: true }).state);
    const s = declaration(board(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [squad, bears, giant] }));
    expect(tappedOf(s, who)).toEqual(['Hill Giant']);
    expect(s.extraCombats).toMatchObject([{ after: 'combat' }]);
    const again = declaration({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].map(c => ({ ...c, tapped: true })) });
    expect(again.extraCombats).toHaveLength(1);
    const sprint = card("Grim Reaper's Sprint", who), elves = card('Llanowar Elves', who, { tapped: true });
    const g = drain(applyMutations(board(who, { [who + 'Hand']: [sprint], [who + 'Battlefield']: [elves] }),
      [{ type: 'MOVE_CARD', cardId: sprint.instanceId, to: 'battlefield', controller: who, attachTo: elves.instanceId }], who, { forceStackTriggers: true }));
    expect(tappedOf(g, who)).toEqual([]);
    expect(g.extraCombats).toMatchObject([{ after: 'main1', main: false }]);
  });
});
