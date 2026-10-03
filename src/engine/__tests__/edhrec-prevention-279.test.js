import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prevention-279.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compiledSpellEffects, compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { collectReplacements } from '../replacements';
import { answerResolutionChoice } from '../resolutionChoices';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { findPermanent } from '../seats';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pv_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 30 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id);
const plus = (s, id) => normalizeCounters(on(s, id)?.card || {})['+1/+1'] || 0;
// Cast a Lightning Bolt from `caster` at `target` (a seat or a permanent) and resolve it.
const zap = (s, caster, target) => {
  const b = card('Lightning Bolt', caster);
  const t = { ...s, [caster + 'Hand']: [...(s[caster + 'Hand'] || []), b], [caster + 'ManaPool']: pool({ R: 1 }), activePlayer: caster, priorityPlayer: caster };
  return drain(act(t, caster, { type: 'CAST_SPELL', cardId: b.instanceId, targetCardId: target }));
};

describe('the reads (EDHREC cluster 279)', () => {
  it('reads the preventions and their payoffs', () => {
    const vigor = card('Vigor', 'ai'), skinner = card('The Mindskinner', 'ai'), squire = card('Selfless Squire', 'ai');
    const reps = collectReplacements(board('ai', { aiBattlefield: [vigor, skinner, squire] }));
    expect(reps).toEqual(expect.arrayContaining([
      expect.objectContaining({ source: 'Vigor', mode: 'preventAll', scope: 'toOwnOtherCreatures', reward: { kind: 'countersOnTarget', counterType: '+1/+1' } }),
      expect.objectContaining({ source: 'The Mindskinner', mode: 'preventAll', scope: 'fromOwnSourcesToOpponentPlayers', reward: { kind: 'opponentsMill' } }),
      expect.objectContaining({ source: 'Selfless Squire', mode: 'preventionWatch' })]));
    const spell = name => compiledSpellEffects(card(name, 'ai'))[0]?.effects;
    expect(spell('Comeuppance')).toEqual([expect.objectContaining({ kind: 'combatShield', allDamage: true, scope: 'toYouAndPlaneswalkersFromOthers', reward: { kind: 'reflect' } })]);
    expect(spell('Deflecting Palm')).toEqual([expect.objectContaining({ kind: 'chosenSourceShield', reward: { kind: 'reflect', toController: true, consume: true } })]);
    expect(spell('Mutational Advantage').map(e => e.kind)).toEqual(['massGrant', 'shieldCounteredPermanents', 'proliferate']);
    expect(compileAbilities(squire).find(a => /is prevented/.test(a.trigger || ''))?.effects[0]).toMatchObject({ kind: 'counter', xFrom: { kind: 'eventAmount' } });
  });
});

describe('Vigor and The Mindskinner (EDHREC cluster 279)', () => {
  it.each(ENGINE)("%s: Vigor turns damage to its controller's other creatures into counters; The Mindskinner's damage becomes mills", who => {
    const foe = foeOf(who), vigor = card('Vigor', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [vigor, bears] });
    const shot = zap(s, foe, bears.instanceId);
    expect(on(shot, bears.instanceId)).toBeTruthy();
    expect(plus(shot, bears.instanceId)).toBe(3);
    expect(on(shot, bears.instanceId).card.damageMarked || 0).toBe(0);
    // Vigor itself is not "another creature".
    const self = zap(s, foe, vigor.instanceId);
    expect(on(self, vigor.instanceId).card.damageMarked).toBe(3);
    const skinner = card('The Mindskinner', who);
    const t = board(who, { [who + 'Battlefield']: [skinner] });
    const milled = zap(t, who, foe);
    expect(milled[foe + 'Life']).toBe(40);
    for (const x of SEATS.filter(x => x !== who)) expect(milled[x + 'Library']).toHaveLength(7);
    expect(milled[who + 'Library']).toHaveLength(10);
    // Combat: its unblocked attack mills each opponent ten.
    const attacked = { ...t, activePlayer: who, currentPhase: 'declareBlockers', blocksDeclared: true,
      [who + 'Battlefield']: [{ ...skinner, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] }] };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    expect(hit[foe + 'Life']).toBe(40);
    for (const x of SEATS.filter(x => x !== who)) expect(hit[x + 'Library']).toHaveLength(10 - 10);
  });
});

describe('Comeuppance (EDHREC cluster 279)', () => {
  it.each(ENGINE)('%s: damage from a creature goes back to the creature, from a noncreature source to its controller', who => {
    const foe = foeOf(who), come = card('Comeuppance', who), giant = card('Hill Giant', foe);
    const s = board(who, { [who + 'Hand']: [come], [who + 'ManaPool']: pool({ W: 1, C: 3 }), [foe + 'Battlefield']: [giant] });
    const shielded = drain(act(s, who, { type: 'CAST_SPELL', cardId: come.instanceId }));
    expect(shielded.combatPreventionEffects).toEqual([expect.objectContaining({ scope: 'toYouAndPlaneswalkersFromOthers', reward: expect.objectContaining({ kind: 'reflect' }) })]);
    const attacked = { ...shielded, activePlayer: foe, currentPhase: 'declareBlockers', blocksDeclared: true,
      [foe + 'Battlefield']: [{ ...giant, attacking: true, tapped: true, attackingPlayer: who, blockedBy: [] }] };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    expect(hit[who + 'Life']).toBe(40);
    expect(on(hit, giant.instanceId)).toBeFalsy();
    const burned = zap(shielded, foe, who);
    expect(burned[who + 'Life']).toBe(40);
    expect(burned[foe + 'Life']).toBe(37);
  });
});

describe('Deflecting Palm (EDHREC cluster 279)', () => {
  it.each(ENGINE)("%s: in response to a Lightning Bolt, the Bolt is its source; the damage goes to the Bolt's controller", who => {
    const foe = foeOf(who), palm = card('Deflecting Palm', who), b = card('Lightning Bolt', foe);
    const s = board(foe, { [foe + 'Hand']: [b], [foe + 'ManaPool']: pool({ R: 1 }), [who + 'Hand']: [palm], [who + 'ManaPool']: pool({ R: 1, W: 1 }) });
    const cast = act(s, foe, { type: 'CAST_SPELL', cardId: b.instanceId, targetCardId: who });
    const responded = act({ ...cast, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: palm.instanceId });
    expect(responded.stack.map(i => i.card.name)).toEqual(['Lightning Bolt', 'Deflecting Palm']);
    const done = drain(responded);
    expect(done[who + 'Life']).toBe(40);
    expect(done[foe + 'Life']).toBe(37);
    // Used up: the next damage from that source is not prevented (a new Bolt is a new source).
    expect(done.combatPreventionEffects || []).toHaveLength(0);
  });

  it('a human chooses the source, and the choice survives a save', async () => {
    const { canRestorePendingRequests } = await import('../../services/captureEligibility');
    const palm = card('Deflecting Palm', 'player'), giant = card('Hill Giant', 'ai'), bears = card('Grizzly Bears', 'ai2');
    const s = human(board('player', { playerHand: [palm], playerManaPool: pool({ R: 1, W: 1 }), aiBattlefield: [giant], ai2Battlefield: [bears] }), 'player');
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: palm.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'chosenSourceShield', kind: 'cards', min: 1, max: 1 });
    expect(asked.pendingResolutionChoice.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(canRestorePendingRequests(JSON.parse(JSON.stringify(asked)))).toBe(true);
    const chose = answerResolutionChoice(asked, [giant.instanceId]);
    expect(chose.combatPreventionEffects).toEqual([expect.objectContaining({ scope: 'fromChosenSourceToYou', chosenSourceId: giant.instanceId })]);
    const attacked = { ...chose, activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true,
      aiBattlefield: [{ ...giant, attacking: true, tapped: true, attackingPlayer: 'player', blockedBy: [] }],
      ai2Battlefield: [{ ...bears, attacking: true, tapped: true, attackingPlayer: 'player', blockedBy: [] }] };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    // The Giant's 3 is prevented and dealt to the AI; the Bears' 2 is not.
    expect(hit.playerLife).toBe(38);
    expect(hit.aiLife).toBe(37);
  });
});

describe('Mutational Advantage and Selfless Squire (EDHREC cluster 279)', () => {
  it.each(ENGINE)('%s: permanents with counters are shielded and proliferated; the Squire grows by the damage prevented', who => {
    const foe = foeOf(who), adv = card('Mutational Advantage', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), plain = card('Serra Angel', who);
    const s = board(who, { [who + 'Hand']: [adv], [who + 'ManaPool']: pool({ G: 1, U: 1, C: 1 }), [who + 'Battlefield']: [bears, plain] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: adv.instanceId }));
    expect(done.stack).toHaveLength(0);
    expect(plus(done, bears.instanceId)).toBe(2);
    const live = on(done, bears.instanceId).card;
    expect(live.tempGrants).toEqual(expect.arrayContaining(['hexproof', 'indestructible']));
    expect(on(done, plain.instanceId).card.tempGrants || []).not.toContain('hexproof');
    const pinged = zap(done, foe, plain.instanceId);
    expect(on(pinged, plain.instanceId).card.damageMarked).toBe(3);
    // The shielded Bears take nothing (applied as a damage mutation: hexproof keeps a Bolt off it).
    const shielded = applyMutations(done, [{ type: 'DAMAGE_CREATURE', cardId: bears.instanceId, amount: 5, sourceName: 'Test', sourceSide: foe }], foe);
    expect(on(shielded, bears.instanceId).card.damageMarked || 0).toBe(0);
    const squire = card('Selfless Squire', who);
    const t = board(who, { [who + 'Battlefield']: [squire] });
    const shieldedPlayer = applyMutations(t, [{ type: 'PREVENT_COMBAT_DAMAGE', controller: who, source: 'Selfless Squire', audience: 'you', allDamage: true }], who);
    const grown = zap(shieldedPlayer, foe, who);
    expect(grown[who + 'Life']).toBe(40);
    expect(plus(grown, squire.instanceId)).toBe(3);
  });
});
