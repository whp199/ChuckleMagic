import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-levelup-226.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities, abilityIsLive } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics, getManaProduction } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';
import { isUnblockableAttacker } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lv_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const levelUp = c => compileAbilities(c).find(a => a.keyword === 'level up');

describe('level up', () => {
  it('compiles the level up ability as sorcery-speed; band headers and P/T lines are the frame', () => {
    const student = card('Student of Warfare', 'ai');
    expect(levelUp(student)).toMatchObject({ kind: 'activated', timing: 'sorcery', effects: [{ kind: 'counter', counterType: 'level' }] });
    const rows = compileAbilities(student);
    expect(rows.filter(a => a.property === 'levelBand')).toHaveLength(4);
    expect(rows.find(a => /first strike/i.test(a.raw || ''))?.stage).toEqual({ kind: 'levelBand', min: 2, max: 6 });
  });

  it.each(SEATS)('%s levels Student of Warfare: 1/1, then 3/3 first strike at level 2, then 4/4 double strike at 7', who => {
    let s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const student = card('Student of Warfare', who);
    s[who + 'Battlefield'] = [student]; s[who + 'ManaPool'] = { W: 2, U: 0, B: 0, R: 0, G: 0, C: 0 };
    const st0 = computeStatics(s);
    expect(effectiveStats(s, student)).toMatchObject({ power: 1, toughness: 1 });
    expect(hasKeywordWithStatics(student, 'first strike', st0)).toBe(false);
    s = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: student.instanceId, abilityId: levelUp(student).id }));
    s = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: student.instanceId, abilityId: levelUp(student).id }));
    let st = s[who + 'Battlefield'][0];
    expect(st.counters.level).toBe(2);
    expect(effectiveStats(s, st)).toMatchObject({ power: 3, toughness: 3 });
    expect(hasKeywordWithStatics(st, 'first strike', computeStatics(s))).toBe(true);
    const seven = { ...s, [who + 'Battlefield']: [{ ...st, counters: { level: 7 } }] };
    st = seven[who + 'Battlefield'][0];
    expect(effectiveStats(seven, st)).toMatchObject({ power: 4, toughness: 4 });
    expect(hasKeywordWithStatics(st, 'double strike', computeStatics(seven))).toBe(true);
    expect(hasKeywordWithStatics(st, 'first strike', computeStatics(seven))).toBe(false);
  });

  it('a band\'s activated and static abilities exist only in range (Joraga Treespeaker, Hada Spy Patrol)', () => {
    const jor = card('Joraga Treespeaker', 'ai');
    const tap = compileAbilities(jor).find(a => a.kind === 'mana' || (a.kind === 'activated' && /Add \{G\}\{G\}/.test(a.raw || '')));
    expect(abilityIsLive(jor, tap)).toBe(false);
    expect(abilityIsLive({ ...jor, counters: { level: 1 } }, tap)).toBe(true);
    expect(abilityIsLive({ ...jor, counters: { level: 5 } }, tap)).toBe(false);
    const s = fourSeatState({});
    const hada = card('Hada Spy Patrol', 'ai', { counters: { level: 1 } });
    s.aiBattlefield = [hada];
    expect(isUnblockableAttacker(hada, computeStatics(s))).toBe(true);
    const low = { ...hada, counters: {} };
    expect(isUnblockableAttacker(low, computeStatics({ ...s, aiBattlefield: [low] }))).toBe(false);
  });

  it('the practice AI levels up with spare mana in its main phase', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main2' });
    const student = card('Student of Warfare', 'ai');
    s.aiBattlefield = [student, card('Plains', 'ai'), card('Plains', 'ai')];
    const plan = generateDummyActions(s).actions.filter(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === student.instanceId);
    expect(plan.length).toBeGreaterThan(0);
    expect(typeof getManaProduction).toBe('function');
    expect(activatableAbilities(student, computeStatics(s)).some(a => a.keyword === 'level up')).toBe(true);
  });
});
