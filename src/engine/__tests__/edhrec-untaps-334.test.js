import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-untaps-334.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleModalClause, triggerTargetSpec, collapsedModeAbility } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { declareAttackers } from '../attackers';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_un_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));

describe('the reads (EDHREC cluster 334)', () => {
  it('reads each untap', () => {
    expect(loyalty(card('Tezzeret the Seeker', 'ai'))[0].effects).toMatchObject([{ kind: 'fixedTargets', action: 'untap', min: 0, max: 2, types: ['artifact'] }]);
    expect(loyalty(card('Teferi, Temporal Archmage', 'ai'))[1].effects).toMatchObject([{ kind: 'fixedTargets', action: 'untap', min: 0, max: 4, types: ['permanent'] }]);
    const [plus, minus] = loyalty(card('Teferi, Hero of Dominaria', 'ai'));
    expect(plus.effects).toMatchObject([{ kind: 'draw', amount: 1 }, { kind: 'delayedUntapLands', amount: 2 }]);
    expect(minus.effects).toMatchObject([{ kind: 'tuckTarget', target: 'nonland permanent', depth: 3 }]);
    expect(triggerTargetSpec(loyalty(card('Tezzeret the Seeker', 'ai'))[0])).toMatchObject({ min: 0, max: 2, untapping: true });
    expect(soleModalClause(card('Siege Smash', 'ai'))).toBeTruthy();
    const betor = compileAbilities(card('Betor, Kin to All', 'ai')).find(a => a.kind === 'triggered');
    expect(betor).toMatchObject({ interveningIf: { kind: 'boardTrigger', condition: 'totalToughness', params: { min: 10 } } });
    expect(betor.effects.map(e => e.kind)).toEqual(['draw', 'conditional', 'conditional']);
    expect(compileAbilities(card('Pip-Boy 3000', 'ai'))[0]).toMatchObject({ kind: 'triggered', announcedModes: true, collapseModes: true, confidence: 'parsed' });
  });
});

describe('untaps (EDHREC cluster 334)', () => {
  it.each(ENGINE)("%s: Tezzeret the Seeker's +1 untaps two of its controller's tapped artifacts", who => {
    const tezzeret = card('Tezzeret the Seeker', who, { counters: { loyalty: 4 } });
    const ring = card('Sol Ring', who, { tapped: true }), stone = card('Mind Stone', who, { tapped: true }), thopter = card('Ornithopter', who);
    const s0 = board(who, { [who + 'Battlefield']: [tezzeret, ring, stone, thopter] });
    const plus = loyalty(tezzeret)[0];
    const pick = aiSingleTargetFor(s0, who, plus, tezzeret);
    expect([...pick.targetCardIds].sort()).toEqual([ring.instanceId, stone.instanceId].sort());
    const s = activate(s0, who, tezzeret, plus, pick);
    expect(on(s, who, ring).tapped).toBe(false);
    expect(on(s, who, stone).tapped).toBe(false);
    expect(on(s, who, tezzeret).counters.loyalty).toBe(5);
    // Nothing tapped, nothing to activate it for.
    expect(aiSingleTargetFor(board(who, { [who + 'Battlefield']: [card('Tezzeret the Seeker', who), card('Sol Ring', who)] }), who, plus, tezzeret)).toBeNull();
  });

  it.each(ENGINE)("%s: Teferi, Temporal Archmage's −1 untaps up to four permanents", who => {
    const teferi = card('Teferi, Temporal Archmage', who, { counters: { loyalty: 5 } });
    const lands = Array.from({ length: 5 }, () => card('Island', who, { tapped: true }));
    const s0 = board(who, { [who + 'Battlefield']: [teferi, ...lands] });
    const minus = loyalty(teferi)[1];
    const s = activate(s0, who, teferi, minus, { targetCardIds: lands.slice(0, 4).map(c => c.instanceId) });
    expect(lands.filter(c => !on(s, who, c).tapped)).toHaveLength(4);
    expect(on(s, who, teferi).counters.loyalty).toBe(4);
  });

  it.each(ENGINE)("%s: Teferi, Hero of Dominaria's +1 draws, then untaps two lands at the next end step", who => {
    const teferi = card('Teferi, Hero of Dominaria', who, { counters: { loyalty: 4 } });
    const lands = Array.from({ length: 3 }, () => card('Plains', who, { tapped: true }));
    const s0 = board(who, { [who + 'Battlefield']: [teferi, ...lands] });
    const s = activate(s0, who, teferi, loyalty(teferi)[0]);
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(lands.every(c => on(s, who, c).tapped)).toBe(true);
    const ended = step(s, 'end', who);
    expect(lands.filter(c => !on(ended, who, c).tapped)).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Teferi, Hero of Dominaria's −3 puts an opponent's permanent third from the top of its owner's library", who => {
    const foe = foeOf(who), teferi = card('Teferi, Hero of Dominaria', who, { counters: { loyalty: 4 } }), arena = card('Phyrexian Arena', foe);
    const s0 = board(who, { [who + 'Battlefield']: [teferi], [foe + 'Battlefield']: [arena] });
    const s = activate(s0, who, teferi, loyalty(teferi)[1], { targetCardId: arena.instanceId });
    expect(on(s, foe, arena)).toBeUndefined();
    expect(s[foe + 'Library'][2].name).toBe('Phyrexian Arena');
    expect(on(s, who, teferi).counters.loyalty).toBe(1);
  });

  it.each(ENGINE)("%s: Betor draws at 10 total toughness, untaps its controller's creatures at 20, and halves each opponent's life at 40", who => {
    const foe = foeOf(who), others = SEATS.filter(s => s !== who);
    const run = (creatures, life = 40) => step(board(who, { [who + 'Battlefield']: creatures, ...Object.fromEntries(others.map(s => [s + 'Life', life])) }), 'end', who);
    expect(run([card('Betor, Kin to All', who)])[who + 'Hand']).toHaveLength(0);
    const ten = run([card('Betor, Kin to All', who), card('Hill Giant', who, { tapped: true })]);
    expect(ten[who + 'Hand']).toHaveLength(1);
    expect(ten[who + 'Battlefield'].find(c => c.name === 'Hill Giant').tapped).toBe(true);
    const twenty = run([card('Betor, Kin to All', who), card('Ancient Brontodon', who, { tapped: true }), card('Grizzly Bears', who, { tapped: true }), card('Hill Giant', who)]);
    expect(twenty[who + 'Hand']).toHaveLength(1);
    expect(twenty[who + 'Battlefield'].every(c => !c.tapped)).toBe(true);
    expect(twenty[foe + 'Life']).toBe(40);
    const forty = run([card('Betor, Kin to All', who), ...Array.from({ length: 4 }, () => card('Ancient Brontodon', who))], 35);
    expect(others.map(s => forty[s + 'Life'])).toEqual([17, 17, 17]);
  });

  it.each(ENGINE)("%s: Quest for Renewal untaps its controller's creatures at another player's untap step from four quest counters", who => {
    const order = ['player', 'ai', 'ai2', 'ai3'];
    const ender = order.filter(s => order[(order.indexOf(s) + 1) % 4] !== who && s !== who)[0];
    const quest = card('Quest for Renewal', who, { counters: { quest: 4 } }), bears = card('Grizzly Bears', who, { tapped: true });
    const next = progressPhase({ ...board(ender, { [who + 'Battlefield']: [quest, bears] }), currentPhase: 'end', turnNumber: 6 });
    expect(next.activePlayer).not.toBe(who);
    expect(on(next, who, bears).tapped).toBe(false);
    const three = card('Quest for Renewal', who, { counters: { quest: 3 } }), giant = card('Hill Giant', who, { tapped: true });
    const later = progressPhase({ ...board(ender, { [who + 'Battlefield']: [three, giant] }), currentPhase: 'end', turnNumber: 6 });
    expect(on(later, who, giant).tapped).toBe(true);
  });

  it.each(ENGINE)("%s: Pip-Boy 3000's announced mode resolves as its equipped creature attacks", who => {
    const bears = card('Grizzly Bears', who), boy = card('Pip-Boy 3000', who, { attachedTo: bears.instanceId });
    const s0 = { ...board(who, { [who + 'Battlefield']: [bears, boy], [who + 'Hand']: [card('Island', who)] }), currentPhase: 'declareAttackers' };
    const s = drain(act(s0, who, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: bears.instanceId, defender: foeOf(who) }] }));
    expect(s.stack).toHaveLength(0);
    expect(s.logHistory.some(l => /\[Mode\].*Pip-Boy 3000/.test(l))).toBe(true);
    expect(s.logHistory.some(l => /\[Enactor\]/.test(l))).toBe(false);
  });

  it.each(ENGINE)('%s: Siege Smash resolves either mode', who => {
    const foe = foeOf(who), smash = card('Siege Smash', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Hand']: [smash], [who + 'Battlefield']: [giant], [who + 'ManaPool']: pool({ R: 1, C: 1 }) });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: smash.instanceId, chosenModes: [1], targetCardIds: [giant.instanceId] }));
    expect(Number(on(s, who, giant).tempPower)).toBe(3);
    expect(hasKeywordWithStatics(on(s, who, giant), 'trample', computeStatics(s))).toBe(true);
    const ring = card('Sol Ring', foe), smash2 = card('Siege Smash', who);
    const t0 = board(who, { [who + 'Hand']: [smash2], [foe + 'Battlefield']: [ring], [who + 'ManaPool']: pool({ R: 1, C: 1 }) });
    const t = drain(act(t0, who, { type: 'CAST_SPELL', cardId: smash2.instanceId, chosenModes: [0], targetCardIds: [ring.instanceId] }));
    expect(on(t, foe, ring)).toBeUndefined();
  });
});

describe('the human decides (EDHREC cluster 334)', () => {
  it("chooses Pip-Boy 3000's Check Map and untaps two lands", () => {
    const bears = card('Grizzly Bears', 'player'), boy = card('Pip-Boy 3000', 'player', { attachedTo: bears.instanceId });
    const lands = [card('Forest', 'player', { tapped: true }), card('Forest', 'player', { tapped: true }), card('Forest', 'player', { tapped: true })];
    const s0 = human(board('player', { playerBattlefield: [bears, boy, ...lands], currentPhase: 'declareAttackers' }), 'player');
    const declared = declareAttackers(s0, 'player', [{ cardId: bears.instanceId, defender: 'ai' }]).state;
    const item = declared.stack.find(i => i.instanceId === declared.pendingZoneTarget?.stackItemId);
    expect(zoneTargetCandidates(declared, announcedTriggerSpec(item), 'player').map(c => c.modeIndex)).toEqual([0, 1, 2]);
    const chosen = chooseZoneTriggerTarget(declared, 'mode_2');
    const top = chosen.stack.at(-1);
    expect(top.card.ability.modeSlice).toMatchObject({ index: 2 });
    expect(triggerTargetSpec(collapsedModeAbility(compileAbilities(boy)[0], 2))).toMatchObject({ max: 2, untapping: true });
    // The chosen mode's own targets are announced next.
    expect(chosen.pendingZoneTarget?.stackItemId).toBe(top.instanceId);
    const aimed = chooseZoneTriggerTarget(chosen, [lands[0].instanceId, lands[1].instanceId]);
    expect(aimed.stack.at(-1).targetCardIds).toEqual([lands[0].instanceId, lands[1].instanceId]);
    const done = resolveScriptedItem(aimed, aimed.stack.at(-1)).state;
    expect(lands.map(c => on(done, 'player', c).tapped)).toEqual([false, false, true]);
  });
});
