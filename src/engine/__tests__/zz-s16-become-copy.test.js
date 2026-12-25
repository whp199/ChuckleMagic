// 0.8.4 S16 — a permanent that BECOMES a copy of a target, in place:
// Thespian's Stage ("… target land, except it has this ability"), The
// Mycosynth Gardens ("… target nontoken artifact you control with mana value
// X") and Shifting Woodland ("… target permanent card in your graveyard until
// end of turn", gated by delirium).
//
// Every oracle string below is the printing in .scryfall-cache. Note what the
// cache says against the folk versions: the Gardens has NO "except it has
// this ability" rider and prints a second mana line; the Woodland's copy is
// UNTIL END OF TURN and the land enters tapped unless you control a Forest.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, toMutations, triggerTargetSpec, decisionServedActivated,
  soleBecomeCopyFromGraveyard, xBoundToTargetMv, parseEffectAtoms, activatableAbilities
} from '../abilities';
import { applyMutations, distinctCardTypes } from '../mutations';
import { legalTargetsForSpec, resolveScriptedItem } from '../resolution';
import { validateCosts, activationConditionHolds } from '../abilityCosts';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';
import { stripUntilEndOfTurn } from '../temporary';
import { getManaProduction } from '../../services/rules';
import { canRespond } from '../priority';

const card = (id, name, typeLine, rulesText, over = {}) => ({
  instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false,
  owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over
});
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, ...over
});
const ctx = { tokensData: [] };

const STAGE = "{T}: Add {C}.\n{2}, {T}: This land becomes a copy of target land, except it has this ability.";
const GARDENS = "{T}: Add {C}.\n{1}, {T}: Add one mana of any color.\n{X}, {T}: This land becomes a copy of target nontoken artifact you control with mana value X.";
const WOODLAND = "This land enters tapped unless you control a Forest.\nDelirium — {2}{G}{G}: This land becomes a copy of target permanent card in your graveyard until end of turn. Activate only if there are four or more card types among cards in your graveyard.\n{T}: Add {G}.";

const stage = (id = 'p_stage') => card(id, "Thespian's Stage", 'Land', STAGE, { cmc: 0, manaCost: '', keywords: [] });
const gardens = (id = 'p_gardens') => card(id, 'The Mycosynth Gardens', 'Land — Sphere', GARDENS, { cmc: 0, manaCost: '', keywords: [] });
const woodland = (id = 'p_wood') => card(id, 'Shifting Woodland', 'Land', WOODLAND, { cmc: 0, manaCost: '', keywords: ['Delirium'] });
const forest = (id = 'p_forest') => card(id, 'Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { cmc: 0, manaCost: '' });
const solRing = (id = 'p_sol') => card(id, 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { cmc: 1, manaCost: '{1}' });
const rock = (id = 'p_rock') => card(id, 'Rock', 'Artifact', '{T}: Add one mana of any color.', { cmc: 3, manaCost: '{3}' });
const treasure = (id = 'p_treasure') => card(id, 'Treasure', 'Token Artifact — Treasure', '{T}, Sacrifice this token: Add one mana of any color.', { cmc: 0, isToken: true });
const bear = (id = 'p_bear') => card(id, 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 });
const copyAbility = (c) => compileAbilities(c).find(a => a.kind === 'activated');

// The land's own line, as the stack item carries it.
const abilityItem = (c, act, over = {}) => ({
  instanceId: `${c.instanceId}_item`, controller: over.controller || 'player', isAbility: true, countered: false,
  targetCardId: over.targetCardId || null, ...(over.xValue !== undefined ? { xValue: over.xValue } : {}),
  card: { name: `${c.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: act.effectText, instanceId: `${c.instanceId}_ability`, isAbility: true, originalCard: c, ability: act }
});

describe('S16 — the sentence and its closed vocabulary', () => {
  it("Thespian's Stage: one aimed atom, keeping its own ability", () => {
    const act = copyAbility(stage());
    expect(act.confidence).toBe('parsed');
    expect(act.effects).toEqual([expect.objectContaining({ kind: 'becomeCopyOfTarget', target: 'land', keepOwnAbility: true, untilEndOfTurn: false })]);
    expect(act.effects[0].xBinding).toBeUndefined();
    const spec = triggerTargetSpec(act);
    expect(spec).toMatchObject({ zone: 'battlefield', ownSideOnly: false, opponentOnly: false });
    expect(spec.legal(forest())).toBe(true);
    expect(spec.legal(bear())).toBe(false);
    expect(xBoundToTargetMv(act)).toBe(false);
    expect(decisionServedActivated(act)).toBe(false);
  });
  it('The Mycosynth Gardens: the X is bound to the target, and a token is not a target', () => {
    const act = copyAbility(gardens());
    expect(act.confidence).toBe('parsed');
    expect(act.costs).toEqual([expect.objectContaining({ kind: 'mana' }), { kind: 'tap' }]);
    expect(act.effects).toEqual([expect.objectContaining({ kind: 'becomeCopyOfTarget', target: 'nontoken artifact you control', xBinding: 'targetMv', keepOwnAbility: false })]);
    expect(xBoundToTargetMv(act)).toBe(true);
    const spec = triggerTargetSpec(act);
    expect(spec).toMatchObject({ ownSideOnly: true });
    const s = base({ playerBattlefield: [gardens(), solRing(), treasure(), bear()], aiBattlefield: [rock('ai_rock')] });
    expect(legalTargetsForSpec(s, spec, gardens(), 'player').map(c => c.instanceId)).toEqual(['p_sol']);
  });
  it('Shifting Woodland: a graveyard pick with a delirium gate, never a battlefield target', () => {
    const acts = compileAbilities(woodland());
    const act = acts.find(a => a.kind === 'activated');
    expect(act.confidence).toBe('parsed');
    expect(act.effects).toEqual([expect.objectContaining({ kind: 'becomeCopyFromGraveyard', filter: 'permanent', untilEndOfTurn: true })]);
    expect(act.activationCondition).toEqual({ kind: 'graveyardCardTypes', min: 4 });
    // CR 602.2b — a card in the graveyard is its target.
    expect(triggerTargetSpec(act)).toMatchObject({ zone: 'graveyard', ownSideOnly: true });
    expect(soleBecomeCopyFromGraveyard(act)).toEqual({ filter: 'permanent', untilEndOfTurn: true, keepOwnAbility: false });
    // the shared answer the coverage report reads
    expect(decisionServedActivated(act)).toBe(true);
    // the mana line and the entry clause are untouched by the fold
    expect(acts.filter(a => a.kind === 'mana')).toHaveLength(1);
    expect(activatableAbilities(woodland())).toHaveLength(1);
  });
  it('refuses a rider outside the vocabulary whole, and a restriction it cannot count', () => {
    const unparsedOnly = (text) => parseEffectAtoms(text).every(e => e.kind === 'unparsed');
    expect(unparsedOnly("This land becomes a copy of target land, except it's a creature in addition to its other types")).toBe(true);
    expect(unparsedOnly('This land becomes a copy of target artifact you control with mana value 3 or less')).toBe(true);
    expect(unparsedOnly('This creature becomes a copy of target creature spell')).toBe(true);
    expect(unparsedOnly('Activate only if there are X or more card types among cards in your graveyard')).toBe(true);
    // a leaked restriction refuses the whole list at the emitter
    expect(toMutations({ kind: 'activated', effects: [{ kind: 'draw', amount: 1 }, { kind: 'activationCondition', condition: { kind: 'graveyardCardTypes', min: 4 } }] }, { controller: 'player' })).toEqual([]);
    // and a leaked graveyard form does too
    expect(toMutations({ kind: 'activated', effects: [{ kind: 'draw', amount: 1 }, { kind: 'becomeCopyFromGraveyard', filter: 'permanent' }] }, { controller: 'player' })).toEqual([]);
  });
});

describe("S16 — Thespian's Stage becomes a Forest, and is still a Stage", () => {
  it('takes the copiable values in place, taps for the copied mana, keeps its own line', () => {
    const st = { ...stage(), tapped: true, counters: { charge: 1 } };
    const s = base({ playerBattlefield: [st], aiBattlefield: [forest('ai_forest')] });
    const act = copyAbility(st);
    const muts = toMutations(act, { controller: 'player', sourceCard: st, targetId: 'ai_forest', state: s });
    expect(muts).toEqual([{ type: 'BECOME_COPY', cardId: 'p_stage', sourceId: 'ai_forest', untilEndOfTurn: false, keepOwnAbilityText: act.raw }]);
    // no target, nothing: the emitter never guesses
    expect(toMutations(act, { controller: 'player', sourceCard: st, targetId: null, state: s })).toEqual([]);
    const after = applyMutations(s, muts, 'player', ctx);
    const became = after.playerBattlefield.find(c => c.instanceId === 'p_stage');
    expect(became).toMatchObject({ name: 'Forest', typeLine: 'Basic Land — Forest', cloneOf: 'Forest', tapped: true, printedName: "Thespian's Stage" });
    expect(became.counters).toEqual({ charge: 1 });
    expect(became.temporaryCopy).toBeUndefined();
    expect(became.rulesText.split('\n')).toEqual(['({T}: Add {G}.)', '{2}, {T}: This land becomes a copy of target land, except it has this ability.']);
    // it taps for the Forest's mana now …
    const prod = getManaProduction(became);
    expect(prod.options.some(o => o.bundle.G === 1)).toBe(true);
    // … and the Stage's own line is still an activatable ability of the copy
    const again = copyAbility(became);
    expect(again.effects[0]).toMatchObject({ kind: 'becomeCopyOfTarget', target: 'land' });
    expect(after.logHistory.at(-1)).toMatch(/"Thespian's Stage" becomes a copy of "Forest", keeping its own ability\./);
    // cleanup has nothing to undo on a permanent copy
    expect(stripUntilEndOfTurn(became).name).toBe('Forest');
  });
  it('resolves through the compiled-ability rung with the target the activation chose', () => {
    const st = stage();
    const act = copyAbility(st);
    const item = abilityItem(st, act, { targetCardId: 'p_forest' });
    const s = base({ playerBattlefield: [st, forest()], stack: [item] });
    const res = resolveScriptedItem(s, item, ctx);
    expect(res.handled).toBe(true);
    expect(res.state.stack).toEqual([]);
    expect(res.state.playerBattlefield.find(c => c.instanceId === 'p_stage').name).toBe('Forest');
  });
});

describe('S16 — The Mycosynth Gardens: X is the target\'s mana value', () => {
  it('emits only when the X charged matches the target, and copies the artifact whole', () => {
    const g = gardens();
    const act = copyAbility(g);
    const s = base({ playerBattlefield: [g, rock()] });
    expect(toMutations(act, { controller: 'player', sourceCard: g, targetId: 'p_rock', state: s, xValue: 1 })).toEqual([]);
    const muts = toMutations(act, { controller: 'player', sourceCard: g, targetId: 'p_rock', state: s, xValue: 3 });
    expect(muts).toEqual([{ type: 'BECOME_COPY', cardId: 'p_gardens', sourceId: 'p_rock', untilEndOfTurn: false, keepOwnAbilityText: null }]);
    const after = applyMutations(s, muts, 'player', ctx);
    const became = after.playerBattlefield.find(c => c.instanceId === 'p_gardens');
    expect(became).toMatchObject({ name: 'Rock', typeLine: 'Artifact', cmc: 3, manaCost: '{3}', rulesText: '{T}: Add one mana of any color.' });
    // no rider: the Gardens' own lines are gone, as printed
    expect(became.rulesText).not.toMatch(/becomes a copy/);
    // the item carries the X the rung hands to the emitter
    const item = abilityItem(g, act, { targetCardId: 'p_rock', xValue: 3 });
    const res = resolveScriptedItem(base({ playerBattlefield: [g, rock()], stack: [item] }), item, ctx);
    expect(res.state.playerBattlefield.find(c => c.instanceId === 'p_gardens').name).toBe('Rock');
    const wrongX = abilityItem(g, act, { targetCardId: 'p_rock', xValue: 1 });
    const res2 = resolveScriptedItem(base({ playerBattlefield: [g, rock()], stack: [wrongX] }), wrongX, ctx);
    expect(res2.state?.playerBattlefield.find(c => c.instanceId === 'p_gardens').name ?? 'The Mycosynth Gardens').toBe('The Mycosynth Gardens');
  });
  it('the AI charges X from the named target and stamps it on the item; the wrong side is refused', () => {
    const g = gardens('ai_gardens');
    const act = copyAbility(g);
    const lands = ['ai_f1', 'ai_f2', 'ai_f3'].map(id => forest(id));
    const s = base({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [g, rock('ai_rock'), ...lands], playerBattlefield: [solRing()] });
    expect(validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: 'ai_gardens', abilityId: act.id, targetCardId: 'p_sol' }).ok).toBe(false);
    expect(validateAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: 'ai_gardens', abilityId: act.id, targetCardId: 'ai_rock' }).ok).toBe(true);
    const { state } = applyAiAction(s, { type: 'ACTIVATE_ABILITY', cardId: 'ai_gardens', abilityId: act.id, targetCardId: 'ai_rock' }, ctx);
    const item = state.stack.find(i => i.isAbility);
    expect(item).toMatchObject({ targetCardId: 'ai_rock', xValue: 3 });
    // X = 3 paid from the three Forests; the Gardens tapped for its own {T}
    expect(state.aiBattlefield.filter(c => c.tapped).map(c => c.instanceId).sort()).toEqual(['ai_f1', 'ai_f2', 'ai_f3', 'ai_gardens']);
    expect(state.logHistory.some(l => /\(X=3\)/.test(l))).toBe(true);
    // and without the mana for X, nothing is charged and nothing stacks
    const poor = base({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [g, rock('ai_rock'), forest('ai_f1')] });
    const blocked = applyAiAction(poor, { type: 'ACTIVATE_ABILITY', cardId: 'ai_gardens', abilityId: act.id, targetCardId: 'ai_rock' }, ctx);
    expect(blocked.state.stack).toEqual([]);
    expect(blocked.state.aiBattlefield.every(c => !c.tapped)).toBe(true);
  });
});

describe('S16 — Shifting Woodland: delirium, the graveyard pick, until end of turn', () => {
  const graveFour = () => [
    card('g_sol', 'Sol Ring', 'Artifact', '{T}: Add {C}{C}.', { cmc: 1, manaCost: '{1}' }),
    card('g_bear', 'Bear', 'Creature — Bear', '', { power: '2', toughness: '2', cmc: 2 }),
    card('g_bolt', 'Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.', { cmc: 1 }),
    card('g_forest', 'Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { cmc: 0 })
  ];
  it('the gate counts card types, and every activation surface asks it', () => {
    const w = woodland();
    const act = copyAbility(w);
    const three = base({ playerBattlefield: [w], playerGraveyard: graveFour().slice(0, 3) });
    const four = base({ playerBattlefield: [w], playerGraveyard: graveFour() });
    expect(distinctCardTypes(graveFour().map(c => c.typeLine))).toEqual(['artifact', 'creature', 'instant', 'land']);
    expect(activationConditionHolds(act.activationCondition, three, 'player')).toMatchObject({ ok: false });
    expect(activationConditionHolds(act.activationCondition, four, 'player').ok).toBe(true);
    expect(activationConditionHolds({ kind: 'somethingElse' }, four, 'player').ok).toBe(false);
    expect(validateCosts(act, w, three, 'player', { manaSolvable: true })).toMatchObject({ ok: false, reason: expect.stringMatching(/4 or more card types .* \(you have 3\)/) });
    expect(validateCosts(act, w, four, 'player', { manaSolvable: true }).ok).toBe(true);
    // the AI validator, through the same gate
    const aiW = woodland('ai_wood');
    const aiAct = copyAbility(aiW);
    const aiThree = base({ aiBattlefield: [aiW], aiGraveyard: graveFour().slice(0, 3).map(c => ({ ...c, owner: 'ai' })) });
    const aiFour = base({ aiBattlefield: [aiW], aiGraveyard: graveFour().map(c => ({ ...c, owner: 'ai' })) });
    expect(validateAiAction(aiThree, { type: 'ACTIVATE_ABILITY', cardId: 'ai_wood', abilityId: aiAct.id })).toMatchObject({ ok: false, reason: expect.stringMatching(/card types/) });
    expect(validateAiAction(aiFour, { type: 'ACTIVATE_ABILITY', cardId: 'ai_wood', abilityId: aiAct.id }).ok).toBe(true);
    // priority's response walk: with mana up and no delirium, the Woodland is not a response
    const mana = ['p_f1', 'p_f2', 'p_f3', 'p_f4'].map(id => forest(id));
    expect(canRespond(base({ playerBattlefield: [w, ...mana], playerGraveyard: graveFour().slice(0, 3), activePlayer: 'ai', priorityPlayer: 'player' }), 'player')).toBe(false);
    expect(canRespond(base({ playerBattlefield: [w, ...mana], playerGraveyard: graveFour(), activePlayer: 'ai', priorityPlayer: 'player' }), 'player')).toBe(true);
  });
  it('the player is asked in the graveyard, permanent cards only; the pick makes the land a copy until end of turn', () => {
    const w = woodland();
    const act = copyAbility(w);
    const item = abilityItem(w, act);
    const s = base({ playerBattlefield: [w], playerGraveyard: graveFour(), stack: [item] });
    const res = resolveScriptedItem(s, item, ctx);
    expect(res.handled).toBe(true);
    expect(res.requests).toEqual([expect.objectContaining({
      type: 'cardPick', zone: 'playerGraveyard', action: 'becomeCopyOf', count: 1, min: 1,
      candidateIds: ['g_sol', 'g_bear', 'g_forest'], rider: { landId: 'p_wood', untilEndOfTurn: true, keepOwnAbilityText: null }
    })]);
    // what Tabletop's completion applies for the pick
    const after = applyMutations({ ...s, stack: [] },
      [{ type: 'BECOME_COPY', cardId: 'p_wood', sourceId: 'g_bear', untilEndOfTurn: true, keepOwnAbilityText: null }], 'player', ctx);
    const became = after.playerBattlefield.find(c => c.instanceId === 'p_wood');
    expect(became).toMatchObject({ name: 'Bear', typeLine: 'Creature — Bear', power: '2', toughness: '2', temporaryCopy: true, cloneOf: 'Bear', originalName: 'Shifting Woodland', originalTypeLine: 'Land' });
    // the card stays in the graveyard: it was copied, not moved
    expect(after.playerGraveyard.map(c => c.instanceId)).toEqual(['g_sol', 'g_bear', 'g_bolt', 'g_forest']);
    // cleanup: the printed Woodland again, its mana line and all
    const back = stripUntilEndOfTurn(became);
    expect(back).toMatchObject({ name: 'Shifting Woodland', typeLine: 'Land', rulesText: WOODLAND });
    expect(back.temporaryCopy).toBeUndefined();
    expect(back.cloneOf).toBeUndefined();
    expect(back.power).toBeUndefined();
    expect(getManaProduction(back).options.some(o => o.bundle.G === 1)).toBe(true);
  });
  it('the AI takes its most expensive permanent card; no candidate is an honest nothing', () => {
    const w = woodland('ai_wood');
    const act = copyAbility(w);
    const item = abilityItem(w, act, { controller: 'ai' });
    const s = base({ aiBattlefield: [w], aiGraveyard: graveFour().map(c => ({ ...c, owner: 'ai' })), stack: [item] });
    const res = resolveScriptedItem(s, item, ctx);
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.find(c => c.instanceId === 'ai_wood')).toMatchObject({ name: 'Bear', temporaryCopy: true });
    const empty = base({ aiBattlefield: [w], aiGraveyard: [card('g_bolt', 'Lightning Bolt', 'Instant', '', { cmc: 1 })], stack: [item] });
    const none = resolveScriptedItem(empty, item, ctx);
    expect(none.state.aiBattlefield.find(c => c.instanceId === 'ai_wood').name).toBe('Shifting Woodland');
    expect(none.state.logHistory.some(l => /no permanent card in the graveyard — nothing happens/.test(l))).toBe(true);
  });
  it('a second copy in the same turn keeps the printed stamps, so cleanup restores the Woodland', () => {
    const w = woodland();
    const s = base({ playerBattlefield: [w], playerGraveyard: graveFour() });
    const once = applyMutations(s, [{ type: 'BECOME_COPY', cardId: 'p_wood', sourceId: 'g_bear', untilEndOfTurn: true }], 'player', ctx);
    const twice = applyMutations(once, [{ type: 'BECOME_COPY', cardId: 'p_wood', sourceId: 'g_sol', untilEndOfTurn: true }], 'player', ctx);
    const became = twice.playerBattlefield.find(c => c.instanceId === 'p_wood');
    expect(became).toMatchObject({ name: 'Sol Ring', originalName: 'Shifting Woodland', originalTypeLine: 'Land', originalPower: null });
    expect(stripUntilEndOfTurn(became)).toMatchObject({ name: 'Shifting Woodland', typeLine: 'Land' });
    // and a PERMANENT copy over a temporary one supersedes it: nothing to restore
    const stageOver = applyMutations(once, [{ type: 'BECOME_COPY', cardId: 'p_wood', sourceId: 'g_forest', untilEndOfTurn: false }], 'player', ctx)
      .playerBattlefield.find(c => c.instanceId === 'p_wood');
    expect(stageOver).toMatchObject({ name: 'Forest', typeLine: 'Basic Land — Forest' });
    expect(stageOver.temporaryCopy).toBeUndefined();
    expect(stripUntilEndOfTurn(stageOver).name).toBe('Forest');
  });
});
