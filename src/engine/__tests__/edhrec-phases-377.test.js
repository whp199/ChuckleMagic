import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-phases-377.json';
import { fourSeatState, SEATS, triggerItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { emitEvent } from '../events';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_ph_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'beginCombat' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const live = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const plus = c => Number(normalizeCounters(c || {})['+1/+1'] || 0);
// A targeted step trigger on the stack, aimed at `target`, resolved; an
// untargeted one through the step's own event.
const fire = (s, who, source, target = null) => {
  const ability = compileAbilities(source).find(a => a.kind === 'triggered' && /^At the beginning/i.test(a.trigger || ''));
  if (target) return drain({ ...s, stack: [triggerItem(source, ability, who, 'beginCombat', { targetCardId: target.instanceId })] });
  return drain(emitEvent(s, { type: /end step/i.test(ability.trigger) ? 'endStep' : 'beginCombat', controller: who }, { forceStackTriggers: true }).state);
};

describe('combat and end step triggers (EDHREC cluster 377)', () => {
  it.each(ENGINE)("%s: Jenova puts counters equal to its power on another creature and makes it a Mutant", who => {
    const jenova = card('Jenova, Ancient Calamity', who, { counters: { '+1/+1': 2 } }), bears = card('Grizzly Bears', who);
    const done = fire(board(who, { [who + 'Battlefield']: [jenova, bears] }), who, jenova, bears);
    expect(plus(live(done, who, bears))).toBe(3);
    expect(effectiveTypeLine(live(done, who, bears), computeStatics(done))).toMatch(/Mutant/);
  });

  it.each(ENGINE)("%s: Maester Seymour puts counters equal to its power on another creature its controller controls", who => {
    const seymour = card('Maester Seymour', who, { counters: { '+1/+1': 3 } }), giant = card('Hill Giant', who);
    const done = fire(board(who, { [who + 'Battlefield']: [seymour, giant] }), who, seymour, giant);
    expect(plus(live(done, who, giant))).toBe(4);
  });

  it.each(ENGINE)("%s: Wall of Reverence gains its controller life equal to their creature's power", who => {
    const wall = card('Wall of Reverence', who), wurm = card('Craw Wurm', who);
    const done = fire(board(who, { currentPhase: 'end', [who + 'Battlefield']: [wall, wurm] }), who, wall, wurm);
    expect(done[who + 'Life']).toBe(46);
  });

  it.each(ENGINE)("%s: Howlsquad Heavy's Goblin token attacks this combat if able", who => {
    const heavy = card('Howlsquad Heavy', who);
    const done = fire(board(who, { [who + 'Battlefield']: [heavy] }), who, heavy);
    const goblin = done[who + 'Battlefield'].find(c => c.isToken && /Goblin/.test(c.typeLine || c.name));
    expect(goblin).toBeTruthy();
    expect(goblin.mustAttackThisTurn).toBe(true);
  });

  it.each(ENGINE)("%s: Odric shares each listed keyword any of its controller's creatures has", who => {
    const odric = card('Odric, Lunarch Marshal', who), angel = card('Serra Angel', who), hawk = card('Vampire Nighthawk', who), bears = card('Grizzly Bears', who);
    const done = fire(board(who, { [who + 'Battlefield']: [odric, angel, hawk, bears] }), who, odric);
    const map = computeStatics(done);
    for (const kw of ['flying', 'vigilance', 'deathtouch', 'lifelink'])
      for (const c of [odric, angel, hawk, bears]) expect(hasKeywordWithStatics(live(done, who, c), kw, map)).toBe(true);
    expect(hasKeywordWithStatics(live(done, who, bears), 'trample', map)).toBe(false);
  });
});
