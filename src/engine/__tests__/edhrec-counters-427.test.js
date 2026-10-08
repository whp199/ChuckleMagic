// EDHREC cluster 427 — "each player may put two +1/+1 counters on a creature
// they control": Agitator Ant goads each creature that got them; Orzhov
// Advokist keeps each player who took them from attacking its controller or
// their planeswalkers until its controller's next turn. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counters-427.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { computeStatics } from '../statics';
import { canAttackSeat } from '../attackers';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const fire = (s, type, who) => drain(emitEvent(s, { type, controller: who }, { forceStackTriggers: true }).state);
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
// Every seat a Grizzly Bears and a Hill Giant; the source's controller its own card too.
const board = (who, source) => {
  const bodies = Object.fromEntries(SEATS.map(seat => [seat, [card('Grizzly Bears', seat), card('Hill Giant', seat)]]));
  return { s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'end' }),
    ...Object.fromEntries(SEATS.map(seat => [seat + 'Battlefield', seat === who ? [source, ...bodies[seat]] : bodies[seat]])) }, bodies };
};

describe('each player may put counters (EDHREC cluster 427)', () => {
  it.each(ENGINE)('%s: Agitator Ant — every seat puts two counters on its Hill Giant, and each Giant is goaded by the Ant\'s controller', who => {
    const ant = card('Agitator Ant', who);
    const { s, bodies } = board(who, ant);
    const done = fire(s, 'endStep', who);
    for (const seat of SEATS) {
      const [bears, giant] = bodies[seat].map(c => live(done, c));
      expect([giant.counters?.['+1/+1'], bears.counters?.['+1/+1'] ?? 0]).toEqual([2, 0]);
      expect((giant.goads || []).map(g => g.controller)).toEqual([who]);
    }
  });

  it.each(ENGINE)('%s: Orzhov Advokist — the players who took counters can\'t attack its controller until its next turn', who => {
    const advokist = card('Orzhov Advokist', who);
    const { s, bodies } = board(who, advokist);
    const done = fire({ ...s, currentPhase: 'upkeep' }, 'upkeep', who);
    const [foe, other] = SEATS.filter(seat => seat !== who);
    const giant = live(done, bodies[foe][1]);
    expect(giant.counters?.['+1/+1']).toBe(2);
    const statics = computeStatics(done);
    expect([canAttackSeat(giant, who, statics), canAttackSeat(giant, other, statics)]).toEqual([false, true]);
    // One lock for each player who took them; once its turn comes, none holds.
    expect(done.attackLocks.map(l => l.seat).sort()).toEqual(SEATS.filter(seat => seat !== who).sort());
    const lapsed = { ...done, attackLocks: done.attackLocks.map(l => ({ ...l, untilOrdinal: -1 })) };
    expect(canAttackSeat(giant, who, computeStatics(lapsed))).toBe(true);
  });

  it('the human declines the Ant\'s counters: the engine seats still take theirs', () => {
    const ant = card('Agitator Ant', 'ai');
    const { s, bodies } = board('ai', ant);
    const asked = fire({ ...s, seats: { ...fourSeatState().seats, player: { kind: 'human' } } }, 'endStep', 'ai');
    expect(asked.pendingResolutionChoice?.kind).toBe('cards');
    const done = drain(answerResolutionChoice(asked, []));
    expect(live(done, bodies.player[1]).counters?.['+1/+1'] ?? 0).toBe(0);
    expect(['ai', 'ai2', 'ai3'].map(seat => live(done, bodies[seat][1]).counters?.['+1/+1'])).toEqual([2, 2, 2]);
  });
});
