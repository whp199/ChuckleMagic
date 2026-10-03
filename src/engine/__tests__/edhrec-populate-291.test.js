import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-populate-291.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_pp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, power, toughness, extra = {}) => ({ instanceId: `${owner}_tok_${++seq}`, owner, name, typeLine: `Token Creature — ${name.replace(/ Token$/, '')}`, power, toughness, isToken: true, rulesText: '', counters: {}, enteredAt: seq, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const tokensNamed = (s, who, name) => s[who + 'Battlefield'].filter(c => c.isToken && c.name === name);
const kinds = name => compileAbilities(card(name, 'ai')).map(a => (a.modes ? a.modes.flatMap(m => m.effects) : a.effects || []).map(e => e.kind).join('+'));

describe('the reads (EDHREC cluster 291)', () => {
  it('reads populate and its riders', () => {
    expect(kinds('Rootborn Defenses')).toContain('populate+massGrant');
    expect(kinds('Determined Iteration')).toContain('populate+lastTokenKeywords+lastTokenAtNextEndStep');
    expect(kinds("Druid's Deliverance")).toContain('combatShield+populate');
    expect(kinds("Trostani, Selesnya's Voice")).toContain('populate');
    expect(kinds('Growing Ranks')).toContain('populate');
    expect(kinds('Cayth, Famed Mechanist')).toContain('populate+proliferate');
  });
});

describe('populate (EDHREC cluster 291)', () => {
  it.each(ENGINE)('%s: Rootborn Defenses copies the biggest token, then everything is indestructible; nothing to copy is said', who => {
    const soldier = token(who, 'Soldier Token', 1, 1), zombie = token(who, 'Zombie Token', 2, 2), defenses = card('Rootborn Defenses', who);
    const s = drain(act(board(who, { [who + 'Battlefield']: [soldier, zombie], [who + 'Hand']: [defenses], [who + 'ManaPool']: pool({ W: 1, C: 2 }) }), who, { type: 'CAST_SPELL', cardId: defenses.instanceId }));
    expect(tokensNamed(s, who, 'Zombie Token')).toHaveLength(2);
    expect(tokensNamed(s, who, 'Soldier Token')).toHaveLength(1);
    const st = computeStatics(s);
    expect(tokensNamed(s, who, 'Zombie Token').every(c => hasKeywordWithStatics(c, 'indestructible', st))).toBe(true);
    const defenses2 = card('Rootborn Defenses', who);
    const none = drain(act(board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who)], [who + 'Hand']: [defenses2], [who + 'ManaPool']: pool({ W: 1, C: 2 }) }), who, { type: 'CAST_SPELL', cardId: defenses2.instanceId }));
    expect(none.logHistory.some(l => /controls no creature token to copy/.test(l))).toBe(true);
  });

  it.each(ENGINE)("%s: Growing Ranks at upkeep, Nesting Dovehawk at combat, Trostani's activation and Cayth's mode", who => {
    const soldier = token(who, 'Soldier Token', 1, 1);
    const g = step(board(who, { [who + 'Battlefield']: [card('Growing Ranks', who), soldier] }), 'upkeep', who);
    expect(tokensNamed(g, who, 'Soldier Token')).toHaveLength(2);
    // Nesting Dovehawk: populate, and the new token puts a counter on it.
    const hawk = card('Nesting Dovehawk', who);
    const n = step(board(who, { [who + 'Battlefield']: [hawk, soldier] }), 'beginCombat', who);
    expect(tokensNamed(n, who, 'Soldier Token')).toHaveLength(2);
    expect(n[who + 'Battlefield'].find(c => c.instanceId === hawk.instanceId).counters['+1/+1']).toBe(1);
    // Trostani, Selesnya's Voice: {1}{G}{W}, {T}: Populate.
    const trostani = card("Trostani, Selesnya's Voice", who);
    const ability = compileAbilities(trostani).find(a => a.kind === 'activated');
    const t = drain(act(board(who, { [who + 'Battlefield']: [trostani, soldier], [who + 'ManaPool']: pool({ G: 1, W: 1, C: 1 }) }), who, { type: 'ACTIVATE_ABILITY', cardId: trostani.instanceId, abilityId: ability.id }));
    expect(tokensNamed(t, who, 'Soldier Token')).toHaveLength(2);
    // Cayth: the populate mode.
    const cayth = card('Cayth, Famed Mechanist', who), modal = compileAbilities(cayth).find(a => a.kind === 'activated' && a.modes);
    const c0 = act(board(who, { [who + 'Battlefield']: [cayth, soldier], [who + 'ManaPool']: pool({ C: 2 }) }), who, { type: 'ACTIVATE_ABILITY', cardId: cayth.instanceId, abilityId: modal.id });
    const c1 = drain({ ...c0, stack: [...c0.stack.slice(0, -1), { ...c0.stack.at(-1), chosenModes: [0] }] });
    expect(tokensNamed(c1, who, 'Soldier Token')).toHaveLength(2);
  });

  it.each(ENGINE)("%s: Determined Iteration's copy gains haste and is sacrificed at the end step; Druid's Deliverance", who => {
    const zombie = token(who, 'Zombie Token', 2, 2, { enteredAt: 1 });
    const d = step(board(who, { [who + 'Battlefield']: [card('Determined Iteration', who), zombie] }), 'beginCombat', who);
    const copy = tokensNamed(d, who, 'Zombie Token').find(c => c.instanceId !== zombie.instanceId);
    expect(copy).toBeTruthy();
    expect(hasKeywordWithStatics(copy, 'haste', computeStatics(d))).toBe(true);
    const ended = step(d, 'end', who);
    expect(tokensNamed(ended, who, 'Zombie Token').map(c => c.instanceId)).toEqual([zombie.instanceId]);
    // Druid's Deliverance: the fog and a copy.
    const deliverance = card("Druid's Deliverance", who);
    const f = drain(act(board(who, { [who + 'Battlefield']: [zombie], [who + 'Hand']: [deliverance], [who + 'ManaPool']: pool({ G: 1, C: 1 }) }), who, { type: 'CAST_SPELL', cardId: deliverance.instanceId }));
    expect(tokensNamed(f, who, 'Zombie Token')).toHaveLength(2);
    expect((f.combatPreventionEffects || []).some(p => p.audience === 'you' && p.controller === who)).toBe(true);
  });
});

describe('the human chooses (EDHREC cluster 291)', () => {
  it('asks which of several creature tokens to copy, and finishes the instruction after it', () => {
    const soldier = token('player', 'Soldier Token', 1, 1), zombie = token('player', 'Zombie Token', 2, 2);
    const s0 = human(board('player', { playerBattlefield: [soldier, zombie] }), 'player');
    const asked = applyMutations(s0, [{ type: 'POPULATE', controller: 'player', sourceName: 'Rootborn Defenses' },
      { type: 'GRANT_TEMP', cardIds: [zombie.instanceId], flags: ['indestructible'] }], 'player', {});
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'populate', kind: 'cards' });
    expect(asked.pendingResolutionChoice.cards.map(c => c.instanceId).sort()).toEqual([soldier.instanceId, zombie.instanceId].sort());
    const answered = answerResolutionChoice(asked, [soldier.instanceId]);
    expect(answered.pendingResolutionChoice).toBeFalsy();
    expect(tokensNamed(answered, 'player', 'Soldier Token')).toHaveLength(2);
    expect(answered.playerBattlefield.find(c => c.instanceId === zombie.instanceId).tempGrants || []).toContain('indestructible');
  });
});
