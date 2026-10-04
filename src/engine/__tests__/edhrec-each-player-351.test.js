import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-each-player-351.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { beginPhaseTriggers, enterBattlefield } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ep_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const step = (s, active, phase) => drain(beginPhaseTriggers({ ...s, activePlayer: active, priorityPlayer: active, currentPhase: phase, phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const triggered = c => compileAbilities(c).find(a => a.kind === 'triggered');

describe('the reads (EDHREC cluster 351)', () => {
  it('reads each effect on each player', () => {
    expect(triggered(card('Seizan, Perverter of Truth', 'ai')).effects).toMatchObject([{ kind: 'subjectControllerLifeLoss', amount: 2 }, { kind: 'draw', amount: 2, who: 'subjectController' }]);
    expect(triggered(card('Fevered Visions', 'ai')).effects).toMatchObject([{ kind: 'draw', who: 'subjectController' }, { kind: 'damageStepOwnerIf', amount: 2, minHand: 4, opponentOnly: true }]);
    expect(triggered(card('Braids, Cabal Minion', 'ai')).effects).toMatchObject([{ kind: 'keepSacrifice', sacrifice: 1, filter: 'artifact or creature or land' }]);
    expect(triggered(card('Ichor Rats', 'ai')).effects).toMatchObject([{ kind: 'poison', amount: 1, who: 'each' }]);
    expect(compiledSpellEffects(card('Burning Inquiry', 'ai'))[0].effects).toMatchObject([{ kind: 'draw', amount: 3, who: 'each' }, { kind: 'randomDiscardEach', amount: 3 }]);
    expect(compileAbilities(card('Heartless Hidetsugu', 'ai')).find(a => a.kind === 'activated').effects).toMatchObject([{ kind: 'damage', halfLife: true }]);
    expect(compileAbilities(card('Meathook Massacre II', 'ai')).find(a => /enters/.test(a.trigger || '')).effects).toMatchObject([{ kind: 'keepSacrifice', sacrificeFrom: 'entryX' }]);
  });
});

describe('each player (EDHREC cluster 351)', () => {
  it.each(ENGINE)("%s: Seizan drains and draws for whoever's upkeep it is, its controller's too", who => {
    const foe = foeOf(who);
    const s = step(board(who, { [who + 'Battlefield']: [card('Seizan, Perverter of Truth', who)] }), foe, 'upkeep');
    expect(s[foe + 'Life']).toBe(38);
    expect(s[foe + 'Hand']).toHaveLength(2);
    const t = step(board(who, { [who + 'Battlefield']: [card('Seizan, Perverter of Truth', who)] }), who, 'upkeep');
    expect(t[who + 'Life']).toBe(38);
    expect(t[who + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Fevered Visions burns an opponent holding four cards after its draw, not its controller", who => {
    const foe = foeOf(who);
    const hand = seat => [card('Island', seat), card('Island', seat), card('Island', seat)];
    const s = step(board(who, { [who + 'Battlefield']: [card('Fevered Visions', who)], [foe + 'Hand']: hand(foe) }), foe, 'end');
    expect(s[foe + 'Hand']).toHaveLength(4);
    expect(s[foe + 'Life']).toBe(38);
    const t = step(board(who, { [who + 'Battlefield']: [card('Fevered Visions', who)], [who + 'Hand']: hand(who) }), who, 'end');
    expect(t[who + 'Hand']).toHaveLength(4);
    expect(t[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)("%s: Braids makes the upkeep's player sacrifice an artifact, creature or land, its controller on its own upkeep", who => {
    const foe = foeOf(who), ring = card('Sol Ring', foe);
    const s = step(board(who, { [who + 'Battlefield']: [card('Braids, Cabal Minion', who)], [foe + 'Battlefield']: [ring] }), foe, 'upkeep');
    expect(s[foe + 'Battlefield']).toHaveLength(0);
    const forest = card('Forest', who), braids = card('Braids, Cabal Minion', who);
    const t = step(board(who, { [who + 'Battlefield']: [braids, forest, card('Hill Giant', who)] }), who, 'upkeep');
    expect(t[who + 'Battlefield']).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Ichor Rats poisons every player; Heartless Hidetsugu halves every life total", who => {
    const s = drain(enterBattlefield(board(who), card('Ichor Rats', who), who, { forceStackTriggers: true }));
    SEATS.forEach(seat => expect(s.playerCounters?.[seat]?.poison).toBe(1));
    const hidetsugu = card('Heartless Hidetsugu', who);
    const ability = compileAbilities(hidetsugu).find(a => a.kind === 'activated');
    const t = drain(act(board(who, { [who + 'Battlefield']: [hidetsugu], [foeOf(who) + 'Life']: 25 }), who, { type: 'ACTIVATE_ABILITY', cardId: hidetsugu.instanceId, abilityId: ability.id }));
    expect(t[who + 'Life']).toBe(20);
    expect(t[foeOf(who) + 'Life']).toBe(13);
  });

  it.each(ENGINE)("%s: Burning Inquiry draws three and discards three at random for every player", who => {
    const s = drain(pushSpellToStack(board(who), spellItem(card('Burning Inquiry', who), who)).state);
    SEATS.forEach(seat => { expect(s[seat + 'Hand']).toHaveLength(0); expect(s[seat + 'Graveyard'].filter(c => c.name === 'Island')).toHaveLength(3); });
  });

  it.each(ENGINE)("%s: Meathook Massacre II cast for X = 2 makes each player sacrifice two creatures", who => {
    const foe = foeOf(who);
    const s = drain(enterBattlefield(board(who, { [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Grizzly Bears', foe)] }),
      card('Meathook Massacre II', who, { xValue: 2 }), who, { forceStackTriggers: true, castEntry: true }));
    expect(s[foe + 'Battlefield'].filter(c => /Creature/.test(c.typeLine))).toHaveLength(1);
  });
});

describe('the human decides (EDHREC cluster 351)', () => {
  it("chooses what Braids takes at their upkeep", () => {
    const s = human(board('ai', { aiBattlefield: [card('Braids, Cabal Minion', 'ai')], playerBattlefield: [card('Sol Ring', 'player'), card('Forest', 'player')] }), 'player');
    const asked = beginPhaseTriggers({ ...s, activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'upkeep', phaseTriggersFiredFor: null }, { forceStackTriggers: true });
    const r = resolveScriptedItem(asked, asked.stack.at(-1));
    const req = r.requests?.[0] || r.state?.pendingResolutionChoice;
    expect(req).toBeTruthy();
  });
});
