import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-players-343.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleTargetPlayersEach } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { chooseZoneTriggerTarget } from '../zoneTargets';
import { aiSingleTargetFor } from '../sequencedTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, extra = {}) => ({ name: 'Soldier Token', typeLine: 'Token Creature — Soldier', power: '1', toughness: '1', rulesText: '', isToken: true, instanceId: `${owner}_tk_${++seq}`, owner, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 12 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const upkeep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const activated = c => compileAbilities(c).find(a => a.kind === 'activated' && soleTargetPlayersEach(a));
// The engine seat's own aim, as its decision flow names it on the action.
const activateAimed = (s, who, source) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: activated(source).id,
  ...(aiSingleTargetFor(s, who, activated(source), source) || {}) }));
const triggered = c => compileAbilities(c).find(a => a.kind === 'triggered' && soleTargetPlayersEach(a));

describe('the reads (EDHREC cluster 343)', () => {
  it('reads each "target players each"', () => {
    const court = triggered(card('Court of Cunning', 'ai'));
    expect(soleTargetPlayersEach(court)).toMatchObject({ min: 0, each: [{ kind: 'mill', amount: 2 }] });
    expect(court.conditionBranches[0]).toMatchObject({ condition: 'monarch', instead: true, effects: [{ kind: 'targetPlayersEach', each: [{ kind: 'mill', amount: 10 }] }] });
    expect(soleTargetPlayersEach(activated(card('Priest of Forgotten Gods', 'ai')))).toMatchObject({ min: 0,
      each: [{ kind: 'loseLife', amount: 2 }, { kind: 'sacrifice', filter: 'creature' }], then: [{ kind: 'mana', produces: '{B}{B}' }, { kind: 'draw', amount: 1 }] });
    expect(soleTargetPlayersEach(activated(card('Gleaming Splendor', 'ai')))).toMatchObject({ min: 2, max: 2, each: [{ kind: 'draw', amount: 1 }] });
  });
});

describe('target players each (EDHREC cluster 343)', () => {
  it.each(ENGINE)('%s: Court of Cunning mills each opponent two cards, and ten for the monarch', who => {
    const s = upkeep(board(who, { currentPhase: 'upkeep', [who + 'Battlefield']: [card('Court of Cunning', who)] }));
    othersOf(who).forEach(seat => expect(s[seat + 'Graveyard']).toHaveLength(2));
    expect(s[who + 'Graveyard']).toHaveLength(0);
    const t = upkeep(board(who, { currentPhase: 'upkeep', monarch: who, [who + 'Battlefield']: [card('Court of Cunning', who)] }));
    othersOf(who).forEach(seat => expect(t[seat + 'Graveyard']).toHaveLength(10));
  });

  it.each(ENGINE)("%s: Priest of Forgotten Gods drains each opponent 2 and makes each sacrifice a creature, then adds {B}{B} and draws", who => {
    const priest = card('Priest of Forgotten Gods', who), fodder = [token(who), token(who)];
    const foes = othersOf(who), bears = Object.fromEntries(foes.map(f => [f, card('Grizzly Bears', f)]));
    const s = activateAimed(board(who, { [who + 'Battlefield']: [priest, ...fodder], ...Object.fromEntries(foes.map(f => [f + 'Battlefield', [bears[f]]])) }), who, priest);
    foes.forEach(f => {
      expect(s[f + 'Life']).toBe(38);
      expect(s[f + 'Battlefield'].some(c => c.instanceId === bears[f].instanceId)).toBe(false);
    });
    expect(s[who + 'Life']).toBe(40);
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(s[who + 'ManaPool'].B).toBe(2);
  });

  it.each(ENGINE)('%s: Gleaming Splendor draws a card for itself and one other player', who => {
    const splendor = card('Gleaming Splendor', who);
    const s = activateAimed(board(who, { [who + 'Battlefield']: [splendor, card('Plains', who), card('Plains', who), card('Plains', who)] }), who, splendor);
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(othersOf(who).reduce((n, seat) => n + s[seat + 'Hand'].length, 0)).toBe(1);
  });
});

describe('the human decides (EDHREC cluster 343)', () => {
  it("chooses Court of Cunning's players", () => {
    const s = human(board('player', { currentPhase: 'upkeep', playerBattlefield: [card('Court of Cunning', 'player')] }), 'player');
    const asked = beginPhaseTriggers({ ...s, phaseTriggersFiredFor: null }, { forceStackTriggers: true });
    expect(asked.pendingZoneTarget).toBeTruthy();
    const chosen = drain(chooseZoneTriggerTarget(asked, ['ai', 'ai3']));
    expect(chosen.aiGraveyard).toHaveLength(2);
    expect(chosen.ai3Graveyard).toHaveLength(2);
    expect(chosen.ai2Graveyard).toHaveLength(0);
    expect(chosen.playerGraveyard).toHaveLength(0);
  });
});
