// EDHREC cluster 516 — Galadriel's Dismissal: "Kicker {2}{W} … Target
// creature phases out. If this spell was kicked, each creature target player
// controls phases out instead." Kicked, its one target is the player (CR
// 601.2c); what is attached to those creatures phases out with them (CR
// 702.26g). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-dismissal-516.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { zoneTargetCandidates } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_gd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name).sort();
// The engine seat's own plan on its view, applied as it would be, read back in real seats.
const planned = (s, who) => swapAction(generateDummyActions(viewFor(s, who)).actions.find(a => a.type === 'CAST_SPELL'), who, 'ai');
const apply = (s, who, action) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who));
// Two opponents: `foe` with Bears (wearing Rancor), Craw Wurm, Dryad Arbor and a Sol Ring; `other` with a Hill Giant.
const table = (who, mana) => {
  const [foe, other] = SEATS.filter(s => s !== who);
  const dismissal = card("Galadriel's Dismissal", who), bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe);
  const rancor = card('Rancor', foe, { attachedTo: bears.instanceId });
  return { foe, other, dismissal, bears, wurm, rancor, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [card('Hill Giant', who)], [who + 'Hand']: [dismissal], [who + 'ManaPool']: pool(mana),
    [foe + 'Battlefield']: [bears, wurm, rancor, card('Dryad Arbor', foe), card('Sol Ring', foe)], [other + 'Battlefield']: [card('Hill Giant', other)] } };
};
const humanItem = (c, targetCardId, isKicked) => ({ instanceId: 'stack_dismissal', controller: 'player', countered: false, targetCardId, card: { ...c, isKicked } });

describe("Galadriel's Dismissal (EDHREC cluster 516)", () => {
  it('reads one phase-out whose kicked form aims at a player instead of the creature', () => {
    const c = card("Galadriel's Dismissal", 'ai');
    expect(compiledSpellEffects(c)).toMatchObject([{ kind: 'spell', effects: [{ kind: 'phaseOut', target: 'target creature', kickedPlayerCreatures: true }] }]);
    expect(compiledSpellTargetSpec(c)).toMatchObject({ hint: 'target creature' });
    expect(compiledSpellTargetSpec({ ...c, isKicked: true })).toMatchObject({ zone: 'players', kickedTarget: true });
  });

  it.each(ENGINE)('%s: with {2}{W} more it kicks, at the opponent with the most creatures — all of them phase out, Rancor with its Bears', who => {
    const { s, foe, other, dismissal } = table(who, { W: 2, C: 2 });
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: dismissal.instanceId, kicked: true, targetCardId: foe });
    expect(validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok).toBe(true);
    const done = apply(s, who, action);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'PhasedOut'])]).toEqual([['Sol Ring'], ['Craw Wurm', 'Dryad Arbor', 'Grizzly Bears', 'Rancor']]);
    expect([names(done[other + 'Battlefield']), names(done[who + 'Battlefield']), done[who + 'ManaPool'].W + done[who + 'ManaPool'].C]).toEqual([['Hill Giant'], ['Hill Giant'], 0]);
    expect(done.logHistory.some(l => /casts "Galadriel's Dismissal" onto the Stack \[Kicked\]/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: with {W} alone it aims unkicked at the opposing creature with the greatest power', who => {
    const { s, foe, wurm, dismissal } = table(who, { W: 1 });
    const action = planned(s, who);
    expect([action.cardId, action.targetCardId, action.kicked]).toEqual([dismissal.instanceId, wurm.instanceId, undefined]);
    const done = apply(s, who, action);
    expect([names(done[foe + 'PhasedOut']), names(done[foe + 'Battlefield'])]).toEqual([['Craw Wurm'], ['Dryad Arbor', 'Grizzly Bears', 'Rancor', 'Sol Ring']]);
  });

  it.each(ENGINE)('%s: held while no opponent controls a creature', who => {
    const { s, foe, other } = table(who, { W: 2, C: 2 });
    expect(planned({ ...s, [foe + 'Battlefield']: [card('Sol Ring', foe)], [other + 'Battlefield']: [] }, who)).toBeUndefined();
  });

  it('the human, kicked, picks a player — never one with hexproof — and that seat\'s creatures phase out until its next turn', () => {
    const { s: base, foe, dismissal } = table('player', { W: 2, C: 2 });
    const s = human({ ...base, aiBattlefield: [...base.aiBattlefield, card('Leyline of Sanctity', 'ai')] }, 'player');
    const spec = { ...compiledSpellTargetSpec({ ...dismissal, isKicked: true }), sourceCard: dismissal };
    expect(zoneTargetCandidates(s, spec, 'player').map(c => c.instanceId)).toEqual(['player', 'ai2', 'ai3']);
    const done = drain({ ...s, stack: [humanItem(dismissal, 'ai2', true)] });
    expect([foe, names(done.ai2Battlefield), names(done.ai2PhasedOut), names(done.aiPhasedOut)]).toEqual(['ai', [], ['Hill Giant'], []]);
    const theirs = drain({ ...s, aiBattlefield: base.aiBattlefield, stack: [humanItem(dismissal, 'ai', true)] });
    expect([names(theirs.aiBattlefield), names(theirs.aiPhasedOut)]).toEqual([['Sol Ring'], ['Craw Wurm', 'Dryad Arbor', 'Grizzly Bears', 'Rancor']]);
    // They phase in as AI's untap step begins, Rancor still on the Bears.
    let n = { ...theirs, currentPhase: 'end' };
    for (let i = 0; i < 200 && !(n.activePlayer === 'ai' && n.currentPhase !== 'untap'); i++) n = progressPhase(n);
    const bears = n.aiBattlefield.find(c => c.name === 'Grizzly Bears');
    expect([names(n.aiBattlefield), n.aiBattlefield.find(c => c.name === 'Rancor').attachedTo]).toEqual([['Craw Wurm', 'Dryad Arbor', 'Grizzly Bears', 'Rancor', 'Sol Ring'], bears.instanceId]);
  });

  it('the human, unkicked, phases out the one creature; kicked at themselves, their own creatures (a wrath dodged)', () => {
    const { s: base, bears, rancor, dismissal } = table('player', { W: 1 });
    const s = human(base, 'player');
    const one = drain({ ...s, stack: [humanItem(dismissal, bears.instanceId, false)] });
    expect([names(one.aiPhasedOut), names(one.aiBattlefield)]).toEqual([['Grizzly Bears', 'Rancor'], ['Craw Wurm', 'Dryad Arbor', 'Sol Ring']]);
    expect(one.aiPhasedOut.find(c => c.instanceId === rancor.instanceId).attachedTo).toBe(bears.instanceId);
    const own = drain({ ...s, stack: [humanItem(dismissal, 'player', true)] });
    expect([names(own.playerBattlefield), names(own.playerPhasedOut), names(own.aiPhasedOut)]).toEqual([[], ['Hill Giant'], []]);
  });

  it('kicked, a target player who gains hexproof before it resolves is illegal: it fizzles (CR 608.2b)', () => {
    const { s: base, dismissal } = table('player', { W: 2, C: 2 });
    const s = human({ ...base, aiBattlefield: [...base.aiBattlefield, card('Leyline of Sanctity', 'ai')] }, 'player');
    const done = drain({ ...s, stack: [humanItem(dismissal, 'ai', true)] });
    expect([names(done.aiPhasedOut), done.playerGraveyard.map(c => c.name)]).toEqual([[], ["Galadriel's Dismissal"]]);
    expect(done.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: the validator holds the kicked cast to a player and the printed one to a creature', who => {
    const { s, foe, wurm, dismissal } = table(who, { W: 2, C: 2 });
    const ask = action => validateAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: dismissal.instanceId, ...action }, who, 'ai'));
    expect(ask({ kicked: true, targetCardId: wurm.instanceId })).toMatchObject({ ok: false, reason: expect.stringMatching(/requires a legal player target/) });
    expect(ask({ kicked: true, targetCardId: foe }).ok).toBe(true);
    expect(ask({ targetCardId: wurm.instanceId }).ok).toBe(true);
    const giant = card('Hill Giant', who);
    expect(validateAiAction(viewFor({ ...s, [who + 'Hand']: [giant] }, who), swapAction({ type: 'CAST_SPELL', cardId: giant.instanceId, kicked: true }, who, 'ai')))
      .toMatchObject({ ok: false, reason: expect.stringMatching(/has no kicker cost/) });
  });
});
