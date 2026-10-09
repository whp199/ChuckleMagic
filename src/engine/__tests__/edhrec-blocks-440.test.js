// EDHREC cluster 440 — a blocker's own triggers. Wall of Frost: "Whenever
// this creature blocks a creature, that creature doesn't untap during its
// controller's next untap step." Shield Sphere: "Whenever this creature
// blocks, put a -0/-1 counter on it." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blocks-440.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';
import { getStats } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
// One attacker of `who` at `foe`, blocked by `blockers` of `foe`.
const combat = (who, attacker, foe, blockers = []) => ({
  ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers' }), blocksDeclared: true,
  [who + 'Battlefield']: [{ ...attacker, attacking: true, tapped: !attacker.vigilant, attackingPlayer: foe, blockedBy: blockers.map(b => b.instanceId) }],
  [foe + 'Battlefield']: blockers.map(b => ({ ...b, blocking: attacker.instanceId }))
});

describe('A blocker\'s own triggers (EDHREC cluster 440)', () => {
  it('reads -0/-1 counters on toughness alone', () => {
    expect(getStats({ power: '0', toughness: '6', counters: { '-0/-1': 2 } })).toEqual({ power: 0, toughness: 4 });
    expect(getStats({ power: '2', toughness: '2', counters: { '+1/+1': 1, '-0/-1': 1 } })).toEqual({ power: 3, toughness: 2 });
  });

  it.each(ENGINE)('%s: Wall of Frost keeps the creature it blocks tapped through its controller\'s next untap step', who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), wall = card('Wall of Frost', foe);
    const done = drain(finishBlockDeclarations(combat(who, giant, foe, [wall])));
    expect([live(done, giant.instanceId).tapped, live(done, giant.instanceId).skipNextUntap]).toEqual([true, true]);
    expect(live(done, wall.instanceId).skipNextUntap).toBeFalsy();
  });

  it.each(ENGINE)('%s: Shield Sphere puts a -0/-1 counter on itself each time it blocks', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), sphere = card('Shield Sphere', foe);
    const done = drain(finishBlockDeclarations(combat(who, bears, foe, [sphere])));
    const after = live(done, sphere.instanceId);
    expect([after.counters?.['-0/-1'], effectiveStats(done, after)]).toEqual([1, expect.objectContaining({ power: 0, toughness: 5 })]);
    expect(live(done, bears.instanceId).counters?.['-0/-1']).toBeUndefined();
  });
});
