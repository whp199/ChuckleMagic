// 0.4.2 Y2 — the pass that ate the log line.
//
// `passPriorityFor` derives its next state from `gameStateRef` (a SNAPSHOT)
// and, on the hand-over path, assigned it plainly:
//
//     setGameState(state);
//
// `addLog` is a functional update. React applies the functional update first
// and then the plain assignment REPLACES it, so every log line written
// immediately before a priority pass was silently destroyed. The visible
// symptom: "AI passes priority." never once appeared in the game log — the AI
// thought for ten seconds against a live model and said nothing, which is
// precisely the invisible-priority failure PROJECT_STATE §6 exists to prevent.
//
// The RESOLVE branch had already been fixed for exactly this reason, and
// carries a comment saying so. The other two branches were missed — the same
// shape as the 0.3.2 `progressPhase` clobber, and architecture rule 11.
//
// This test pins the COMPOSITION property rather than the component: a pass
// must be expressible as a patch onto the freshest state, never as a snapshot
// that overwrites it.

import { describe, it, expect } from 'vitest';
import { passPriority, PASS_RESULT } from '../priority';

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

const baseState = (over = {}) => ({
  playerHand: [], aiHand: [],
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  stack: [],
  currentPhase: 'end',
  activePlayer: 'player',
  priorityPlayer: 'ai',
  passedInSuccession: 0,
  logHistory: ['earlier line'],
  ...over
});

/**
 * What `passPriorityFor`'s hand-over branch now does: take only the priority
 * fields off the computed state and patch them onto whatever `prev` React
 * hands us — which, in the real component, already carries a queued addLog.
 */
const applyAsPatch = (prev, computed) => ({
  ...prev,
  priorityPlayer: computed.priorityPlayer,
  passedInSuccession: computed.passedInSuccession,
  holdingPriority: false
});

describe('Y2 — a priority pass composes with a concurrent log write', () => {
  it('keeps a log line appended between reading the snapshot and applying it', () => {
    const snapshot = baseState();

    // The pass is computed from the SNAPSHOT, as the component does.
    const { state: computed, action } = passPriority(snapshot);
    expect(action).toBe(PASS_RESULT.HAND_OVER);

    // Meanwhile addLog runs, producing a newer `prev`.
    const prevWithLog = { ...snapshot, logHistory: [...snapshot.logHistory, 'AI passes priority.'] };

    // The OLD behaviour — assigning the snapshot — loses the line.
    expect(computed.logHistory).not.toContain('AI passes priority.');

    // The new behaviour keeps it, and still moves priority.
    const next = applyAsPatch(prevWithLog, computed);
    expect(next.logHistory).toContain('AI passes priority.');
    expect(next.priorityPlayer).toBe('player');
    expect(next.passedInSuccession).toBe(1);
  });

  it('a patch carries every priority field the pass decided', () => {
    const snapshot = baseState({ priorityPlayer: 'player', passedInSuccession: 1, holdingPriority: true });
    const { state: computed } = passPriority({ ...snapshot, holdingPriority: false });
    const next = applyAsPatch({ ...snapshot, logHistory: ['newer'] }, computed);

    expect(next.priorityPlayer).toBe(computed.priorityPlayer);
    expect(next.passedInSuccession).toBe(computed.passedInSuccession);
    expect(next.holdingPriority).toBe(false);
    expect(next.logHistory).toEqual(['newer']);
  });

  it('does not disturb the rest of the board', () => {
    const bear = { instanceId: 'p1', name: 'Grizzly Bears', typeLine: 'Creature — Bear' };
    const snapshot = baseState({ playerBattlefield: [bear] });
    const { state: computed } = passPriority(snapshot);
    const next = applyAsPatch(snapshot, computed);
    expect(next.playerBattlefield).toEqual([bear]);
    expect(next.currentPhase).toBe('end');
  });
});
