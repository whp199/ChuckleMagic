import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-speed-232.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { applyMutations } from '../mutations';
import { validateCosts } from '../abilityCosts';
import { triggerMatches } from '../abilityTriggers';
import { computeStatics, effectiveStats, effectiveCost } from '../statics';
import { speedOf } from '../speed';
import { getManaProduction, hasKeywordWithStatics, parseManaCost } from '../../services/rules';
import { compileGameStatePrompt } from '../../services/gemini';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sp_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 8 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const lose = (s, seat, amount = 2) => runStateBasedActions(applyMutations(s, [{ type: 'CHANGE_LIFE', target: seat, amount: -amount }], seat));
const turnOf = (s, who, n) => ({ ...s, activePlayer: who, priorityPlayer: who, turnNumber: n, lifeLostThisTurn: Object.fromEntries(SEATS.map(p => [p, 0])) });
const at = (who, level) => ({ speed: { [who]: { level } } });

describe('speed', () => {
  it.each(SEATS)('%s: start your engines! starts at 1; an opponent\'s loss on its turn raises it once a turn, to 4 at most, and it stays', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    s[who + 'Battlefield'] = [card('Muraganda Raceway', who)];
    let n = runStateBasedActions(s);
    expect(speedOf(n, who)).toBe(1);
    n = lose(n, other(who));
    expect(speedOf(n, who)).toBe(2);
    n = lose(n, other(who));
    expect(speedOf(n, who)).toBe(2);
    n = lose(turnOf(n, other(who), 6), other(who));
    expect(speedOf(n, who)).toBe(2);
    for (let t = 9; t < 30; t += 4) n = lose(turnOf(n, who, t), other(who));
    expect(speedOf(n, who)).toBe(4);
    const gone = runStateBasedActions({ ...n, [who + 'Battlefield']: [] });
    expect(speedOf(gone, who)).toBe(4);
  });

  it('a loss earlier in the turn, before the seat had speed, does not raise it', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const lost = lose(s, 'ai2');
    const n = runStateBasedActions({ ...lost, aiBattlefield: [card('Muraganda Raceway', 'ai')] });
    expect(speedOf(n, 'ai')).toBe(1);
    expect(speedOf(lose(n, 'ai3'), 'ai')).toBe(2);
    expect(speedOf(runStateBasedActions({ ...s, aiBattlefield: [card('Grizzly Bears', 'ai')] }), 'ai')).toBe(0);
  });

  it.each(SEATS)('%s: a Lightning Bolt at an opponent raises its caster\'s speed', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' });
    const bolt = card('Lightning Bolt', who);
    s[who + 'Battlefield'] = [card('Muraganda Raceway', who)]; s[who + 'Hand'] = [bolt]; s[who + 'ManaPool'] = pool({ R: 1 });
    const started = runStateBasedActions(s);
    const done = runStateBasedActions(drain(act(started, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: other(who) })));
    expect(done[other(who) + 'Life']).toBe(s[other(who) + 'Life'] - 3);
    expect(speedOf(done, who)).toBe(2);
  });

  it('max speed turns the "Max speed —" lines on: mana, statics, a discount, an activation', () => {
    for (const level of [3, 4]) {
      const s = { ...fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'main1' }), ...at('ai3', level) };
      const race = card('Muraganda Raceway', 'ai3'), bot = card('Nesting Bot', 'ai3'), bash = card('Burnout Bashtronaut', 'ai3'), board = card("Racers' Scoreboard", 'ai3'), column = card('Starting Column', 'ai3');
      s.ai3Battlefield = [race, bot, bash, board, column];
      const st = computeStatics(s);
      const max = level === 4;
      expect(getManaProduction(race, { battlefield: s.ai3Battlefield, staticsMap: st }).options.map(o => o.bundle.C)).toEqual(max ? [1, 2] : [1]);
      expect(effectiveStats(s, bot).power).toBe(max ? 2 : 1);
      expect(hasKeywordWithStatics(bash, 'double strike', st)).toBe(max);
      expect(effectiveCost(card('Grizzly Bears', 'ai3'), parseManaCost('{1}{G}'), s, 'ai3').generic).toBe(max ? 0 : 1);
      const draw = compileAbilities(column).find(a => a.maxSpeed);
      expect(validateCosts(draw, column, s, 'ai3').ok).toBe(max);
    }
  });

  it('a "Max speed —" trigger fires only at max speed (Risen Necroregent)', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'end' });
    const necro = card('Risen Necroregent', 'ai');
    s.aiBattlefield = [necro];
    const trigger = compileAbilities(necro).find(a => a.kind === 'triggered' && a.maxSpeed);
    expect(trigger?.trigger).toMatch(/end step/i);
    const ctx = st => ({ state: st, controller: 'ai', stepOwner: 'ai', subjectController: 'ai' });
    const slow = { ...s, ...at('ai', 3) }, fast = { ...s, ...at('ai', 4) };
    expect(triggerMatches(trigger, necro, 'endStep', ctx(slow))).toBe(false);
    expect(triggerMatches(trigger, necro, 'endStep', ctx(fast))).toBe(true);
  });

  it('Vnwxt draws two instead of one only at max speed', () => {
    for (const level of [3, 4]) {
      const s = { ...fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1' }), ...at('ai2', level) };
      s.ai2Battlefield = [card('Vnwxt, Verbose Host', 'ai2')];
      s.ai2Library = Array.from({ length: 6 }, () => card('Island', 'ai2'));
      const drawn = applyMutations(s, [{ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 }], 'ai2');
      expect(drawn.ai2Hand).toHaveLength(level === 4 ? 2 : 1);
    }
  });

  it('Samut, the Driving Force: other creatures get +X/+0 and noncreature spells cost {X} less, X being the speed', () => {
    const s = { ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), ...at('player', 3) };
    const samut = card('Samut, the Driving Force', 'player'), bears = card('Grizzly Bears', 'player');
    s.playerBattlefield = [samut, bears];
    expect(effectiveStats(s, bears)).toMatchObject({ power: 5, toughness: 2 });
    expect(effectiveCost(card('Lightning Bolt', 'player'), parseManaCost('{3}{R}'), s, 'player').generic).toBe(0);
    expect(effectiveCost(card('Grizzly Bears', 'player'), parseManaCost('{1}{G}'), s, 'player').generic).toBe(1);
  });

  it('a model seat is told each seat\'s speed', () => {
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), speed: { ai: { level: 4 }, ai3: { level: 2 } } };
    const prompt = compileGameStatePrompt(s, 'jace');
    expect(prompt).toMatch(/-- SPEED[^\n]*--\nai: 4 \(max speed\)\nai3: 2\n/);
  });
});
