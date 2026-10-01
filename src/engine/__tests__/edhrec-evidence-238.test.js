import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-evidence-238.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, additionalCastCostOptions } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { validateCosts } from '../abilityCosts';
import { getManaProduction } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ev_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const live = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
const board = (who, cards, phase = 'main1') => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: phase }), [who + 'Battlefield']: cards });
const aim = (s, targetId) => ({ ...s, stack: [...s.stack.slice(0, -1), { ...s.stack.at(-1), targetCardId: targetId }] });
const exiledIds = (s, who) => (s[who + 'Exile'] || []).map(c => c.instanceId);

describe('collect evidence', () => {
  it('compiles the cost, the optional additional cost, the gate and the payoff trigger', () => {
    const researcher = compileAbilities(card('Forensic Researcher', 'ai'));
    expect(researcher[1].costs).toEqual([{ kind: 'tap' }, { kind: 'collectEvidence', amount: 3 }]);
    expect(compileAbilities(card('Extract a Confession', 'ai')).find(a => a.kind === 'additionalCost').costs[0])
      .toMatchObject({ kind: 'choice', evidence: true, declined: 1, options: [[{ kind: 'collectEvidence', amount: 6 }], []] });
    expect(compileAbilities(card('Izoni, Center of the Web', 'ai')).find(a => a.kind === 'triggered').effects)
      .toEqual([expect.objectContaining({ kind: 'evidenceGate', amount: 4, then: [expect.objectContaining({ kind: 'token' })] })]);
    expect(compileAbilities(card('Evidence Examiner', 'ai')).map(a => a.trigger)).toContain('Whenever you collect evidence');
  });

  it.each(SEATS)('%s: Forensic Researcher collects evidence 3 to tap a creature, and cannot without it', who => {
    const researcher = card('Forensic Researcher', who), angel = card('Serra Angel', other(who));
    const ability = compileAbilities(researcher)[1];
    const bears = card('Grizzly Bears', who), elves = card('Llanowar Elves', who), forest = card('Forest', who);
    const s = { ...board(who, [researcher]), [other(who) + 'Battlefield']: [angel], [who + 'Graveyard']: [bears, elves, forest] };
    expect(validateCosts(ability, researcher, { ...s, [who + 'Graveyard']: [bears, forest] }, who).ok).toBe(false);
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: researcher.instanceId, abilityId: ability.id, targetCardId: angel.instanceId }));
    expect(live(done, other(who), angel.instanceId).tapped).toBe(true);
    expect(exiledIds(done, who).sort()).toEqual([bears.instanceId, elves.instanceId].sort());
    expect(done[who + 'Graveyard'].map(c => c.instanceId)).toEqual([forest.instanceId]);
  });

  it('Extract a Confession: with evidence each opponent loses its greatest creature; without, a creature of its choice', () => {
    const extract = card('Extract a Confession', 'ai2');
    const big = card('Serra Angel', 'ai'), small = card('Llanowar Elves', 'ai');
    const grave = [card('Serra Angel', 'ai2'), card('Grizzly Bears', 'ai2')];
    const s = { ...board('ai2', []), ai2Hand: [extract], ai2ManaPool: pool({ B: 1, C: 1 }), aiBattlefield: [big, small], ai2Graveyard: grave };
    const collected = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: extract.instanceId, additionalCostChoices: [0] }));
    expect(collected.aiBattlefield.map(c => c.instanceId)).toEqual([small.instanceId]);
    expect(exiledIds(collected, 'ai2').sort()).toEqual(grave.map(c => c.instanceId).sort());
    const plain = drain(act({ ...s, ai2Graveyard: [] }, 'ai2', { type: 'CAST_SPELL', cardId: extract.instanceId, additionalCostChoices: [1] }));
    expect(plain.aiBattlefield).toHaveLength(1);
    expect(plain.aiBattlefield[0].instanceId).not.toBe(undefined);
  });

  it('Crimestopper Sprite: a stun counter only if evidence was collected; Vitu-Ghazi Inspector triggers only then', () => {
    const sprite = card('Crimestopper Sprite', 'player'), angel = card('Serra Angel', 'ai');
    const grave = [card('Serra Angel', 'player'), card('Divination', 'player')];
    const s = { ...board('player', []), playerHand: [sprite], playerManaPool: pool({ U: 1, C: 2 }), aiBattlefield: [angel], playerGraveyard: grave };
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: sprite.instanceId, additionalCostChoices: [0] });
    const entered = drain(cast);
    const withStun = entered.stack.length ? drain(aim(entered, angel.instanceId)) : entered;
    const target = live(withStun, 'ai', angel.instanceId);
    expect(live(withStun, 'player', sprite.instanceId).evidenceCollected).toBe(true);
    expect(target.tapped).toBe(true);
    expect(target.counters?.stun).toBe(1);

    const inspector = card('Vitu-Ghazi Inspector', 'ai3');
    const base = { ...board('ai3', []), ai3Hand: [inspector], ai3ManaPool: pool({ G: 1, C: 1 }) };
    const without = drain(act(base, 'ai3', { type: 'CAST_SPELL', cardId: inspector.instanceId, additionalCostChoices: [1] }));
    expect(without.ai3Life).toBe(base.ai3Life);
    const withEvidence = drain(act({ ...base, ai3Graveyard: [card('Serra Angel', 'ai3'), card('Grizzly Bears', 'ai3')] }, 'ai3',
      { type: 'CAST_SPELL', cardId: inspector.instanceId, additionalCostChoices: [0] }));
    expect(withEvidence.ai3Life).toBe(base.ai3Life + 2);
  });

  it.each(SEATS.filter(s => s !== 'player'))('%s: Izoni collects evidence as it enters and makes two Spiders; with too little, nothing', who => {
    const izoni = card('Izoni, Center of the Web', who);
    const s = { ...board(who, []), [who + 'Hand']: [izoni], [who + 'ManaPool']: pool({ B: 1, G: 1, C: 4 }), [who + 'Graveyard']: [card('Serra Angel', who)] };
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: izoni.instanceId }));
    expect(done[who + 'Battlefield'].filter(c => /Spider/.test(c.name))).toHaveLength(2);
    expect(done[who + 'Graveyard']).toHaveLength(0);
    const poor = drain(act({ ...s, [who + 'Graveyard']: [card('Grizzly Bears', who)] }, who, { type: 'CAST_SPELL', cardId: izoni.instanceId }));
    expect(poor[who + 'Battlefield'].some(c => /Spider/.test(c.name))).toBe(false);
  });

  it('a human answers the gate: choosing none declines, enough mana value collects', () => {
    const izoni = card('Izoni, Center of the Web', 'player'), angel = card('Serra Angel', 'player'), bears = card('Grizzly Bears', 'player');
    const s = { ...board('player', []), playerHand: [izoni], playerManaPool: pool({ B: 1, G: 1, C: 4 }), playerGraveyard: [angel, bears] };
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: izoni.instanceId });
    const entered = resolveScriptedItem(cast, cast.stack.at(-1)).state;
    const asked = drain(human(entered, 'player'));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', threshold: 4, metric: 'manaValue', declinable: true });
    const declined = answerResolutionChoice(asked, []);
    expect(declined.playerBattlefield.some(c => /Spider/.test(c.name))).toBe(false);
    expect(declined.playerGraveyard).toHaveLength(2);
    const short = answerResolutionChoice(asked, [bears.instanceId]);
    expect(short.pendingResolutionChoice).toBeTruthy();
    const collected = answerResolutionChoice(asked, [angel.instanceId]);
    expect(collected.playerBattlefield.filter(c => /Spider/.test(c.name))).toHaveLength(2);
    expect(collected.playerGraveyard.map(c => c.instanceId)).toEqual([bears.instanceId]);
  });

  it('"Whenever you collect evidence": Evidence Examiner investigates and Surveillance Monitor makes a Thopter, for their controller only', () => {
    const examiner = card('Evidence Examiner', 'ai'), monitor = card('Surveillance Monitor', 'ai'), theirs = card('Evidence Examiner', 'ai2');
    const s = { ...board('ai', [examiner, monitor]), ai2Battlefield: [theirs], aiGraveyard: [card('Serra Angel', 'ai')] };
    const collected = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.aiGraveyard[0].instanceId, to: 'exile' },
      { type: 'COLLECT_EVIDENCE', controller: 'ai', amount: 4, cardIds: [s.aiGraveyard[0].instanceId] }], 'ai'));
    expect(collected.aiBattlefield.filter(c => /Clue/.test(c.name))).toHaveLength(1);
    expect(collected.aiBattlefield.filter(c => /Thopter/.test(c.name))).toHaveLength(1);
    expect(collected.ai2Battlefield.some(c => /Clue/.test(c.name))).toBe(false);
  });

  it('Kylox\'s Voltstrider collects evidence 6 to become a creature; Cryptex is no free mana source', () => {
    const vehicle = card("Kylox's Voltstrider", 'ai3');
    const ability = compileAbilities(vehicle).find(a => a.costs?.some(c => c.kind === 'collectEvidence'));
    const done = drain(act({ ...board('ai3', [vehicle]), ai3Graveyard: [card('Serra Angel', 'ai3'), card('Divination', 'ai3')] }, 'ai3',
      { type: 'ACTIVATE_ABILITY', cardId: vehicle.instanceId, abilityId: ability.id }));
    expect(live(done, 'ai3', vehicle.instanceId).typeLine).toMatch(/Creature/);
    expect(getManaProduction(card('Cryptex', 'ai'), {})).toBeNull();
  });

  it('the practice AI collects evidence when its graveyard can pay', () => {
    const extract = card('Extract a Confession', 'ai'), victim = card('Serra Angel', 'ai2');
    const s = { ...board('ai', [card('Swamp', 'ai'), card('Swamp', 'ai')]), aiHand: [extract], ai2Battlefield: [victim],
      aiGraveyard: [card('Serra Angel', 'ai'), card('Grizzly Bears', 'ai')] };
    expect(additionalCastCostOptions(extract, s, 'ai')[0].options.map(o => o.available)).toEqual([true, true]);
    const plan = generateDummyActions(s).actions;
    expect(plan).toContainEqual(expect.objectContaining({ type: 'CAST_SPELL', cardId: extract.instanceId, additionalCostChoices: [0] }));
  });
});
