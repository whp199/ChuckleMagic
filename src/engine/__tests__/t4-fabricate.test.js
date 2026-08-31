// 0.7.4 T4 — Fabricate N is a CHOICE, asked for real.
//
// Reported live: "Marionette Master did not ask me which fabricate trigger I
// wanted." The reminder text is the only place the keyword's rules meaning
// is written, and stripReminder deletes it — so the bare line compiled as
// unparsed spell text, no compiled ETB existed, and the raw-text ETB scanner
// minted a generic wrapper the LLM enactor answered by picking a branch
// itself. Fabricate now expands at classify time into the real two-option
// chooseOne ETB, served by the existing Z5 machinery. Same card, reverse
// direction: Marionette's drain trigger classified perfectly and NEVER
// fired, because observesDies demanded the literal word "dies" and this is
// the corpus's one card printing only the long templating.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleChoiceAtom, toMutations } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';

const MASTER_TEXT = 'Fabricate 3 (When this creature enters, put three +1/+1 counters on it or create three 1/1 colorless Servo artifact creature tokens.)\nWhenever an artifact you control is put into a graveyard from the battlefield, target opponent loses life equal to this creature\'s power.';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `t4_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Human', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 1, toughness: over.toughness ?? 3, ...over
});

const master = (over = {}) => card('Marionette Master', {
  typeLine: 'Creature — Human Artificer', rulesText: MASTER_TEXT, cmc: 6, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

describe('T4 — the compile shape', () => {
  it('Fabricate 3 compiles to a triggered ETB carrying one two-option choice', () => {
    const fab = compileAbilities(master()).find(a => a.keyword === 'fabricate');
    expect(fab).toBeTruthy();
    expect(fab.kind).toBe('triggered');
    expect(fab.confidence).toBe('exact');
    const choice = soleChoiceAtom(fab);
    expect(choice).toBeTruthy();
    expect(choice.options).toHaveLength(2);
    expect(choice.labels[0]).toMatch(/\+1\/\+1/);
    expect(choice.labels[1]).toMatch(/Servo/);
  });

  it('the token option mints ARTIFACT Servos — the drain must be able to count them', () => {
    const fab = compileAbilities(master()).find(a => a.keyword === 'fabricate');
    const tokenAtom = soleChoiceAtom(fab).options[1][0];
    expect(tokenAtom.typeLine).toMatch(/Artifact/);
    const muts = toMutations({ effects: soleChoiceAtom(fab).options[1] },
      { controller: 'player', sourceCard: master(), targetId: null, state: baseState() });
    const mint = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(mint?.amount).toBe(3);
    expect(mint?.typeLine).toMatch(/Artifact/);
  });

  it('the counter option lands three +1/+1 counters on the source itself', () => {
    const m0 = master();
    const fab = compileAbilities(m0).find(a => a.keyword === 'fabricate');
    const muts = toMutations({ effects: soleChoiceAtom(fab).options[0] },
      { controller: 'player', sourceCard: m0, targetId: null, state: baseState({ playerBattlefield: [m0] }) });
    const add = muts.find(mm => mm.type === 'ADD_COUNTER');
    expect(add?.cardId).toBe(m0.instanceId);
    expect(add?.amount ?? add?.count ?? 0).toBeGreaterThanOrEqual(3);
  });
});

describe('T4 — the ask', () => {
  it('the funnel refuses inline (a choice cannot be auto-taken) and the ETB stacks', () => {
    const m0 = master();
    expect(compiledTriggerMutations(m0, 'etb',
      { controller: 'player', state: baseState(), subject: m0 })).toHaveLength(0);
    const res = emitEvent(baseState({ playerBattlefield: [m0] }),
      { type: 'etb', controller: 'player', subject: m0 }, {});
    expect(res.stacked).toContain('Marionette Master');
  });

  it('resolution hands the PLAYER a chooseOne request with both printed options', () => {
    const m0 = master();
    const res = emitEvent(baseState({ playerBattlefield: [m0] }),
      { type: 'etb', controller: 'player', subject: m0 }, {});
    const item = res.state.stack[res.state.stack.length - 1];
    const rr = resolveScriptedItem(res.state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.requests?.[0]?.type).toBe('chooseOne');
    expect(rr.requests[0].labels).toHaveLength(2);
  });

  it('the AI takes option 0 — the printed first option, counters', () => {
    const m0 = master({ owner: 'ai' });
    const res = emitEvent(baseState({ aiBattlefield: [m0], activePlayer: 'ai' }),
      { type: 'etb', controller: 'ai', subject: m0 }, {});
    const item = res.state.stack[res.state.stack.length - 1];
    const rr = resolveScriptedItem(res.state, item, {});
    expect(rr.handled).toBe(true);
    const after = rr.state.aiBattlefield.find(c => c.instanceId === m0.instanceId);
    expect(after?.counters === 3 || after?.counters?.['+1/+1'] === 3).toBe(true);
  });
});

describe('T4 — the drain trigger finally wakes', () => {
  it('an artifact dying on Marionette\'s side stacks the death trigger', () => {
    const m0 = master();
    const relic = card('Talisman of Dominance', {
      typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Add {C}.\n{T}, Pay 1 life: Add {U} or {B}.'
    });
    const res = emitEvent(baseState({ playerBattlefield: [m0] }),
      { type: 'dies', controller: 'player', subject: relic }, {});
    expect([...res.stacked, ...res.fired]).toContain('Marionette Master');
  });
});
