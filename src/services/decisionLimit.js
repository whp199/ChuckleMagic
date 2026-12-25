// How long a computer seat may think about one decision.
//
// A plan is found by trying: a play against the table's own checks, a payment
// for each spell, the turn again with the mana an ability would make. Each of
// those searches ends by itself, and this is the net under them: the tries of
// one decision are counted, never timed, so that a decision is the same on
// every computer. Past the limit the seat stops looking and goes on with what
// it has; past twice the limit the search is broken off and the seat makes the
// best plan it had found, or passes. The game log is never told: that a seat
// had much to think about says something about its hand.

/** The tries after which a seat stops looking. */
export const DECISION_LIMIT = 2000;

let open = null;   // the decision being made: { tries, best }
let most = 0;

/** The most tries a decision has taken since this was last asked. */
export const takeMostTries = () => { const tries = most; most = 0; return tries; };

class DecisionBrokenOff extends Error {}

/** One more try of the decision being made. Outside of one it counts nothing. */
export const countTry = () => {
  if (open && ++open.tries > DECISION_LIMIT * 2) throw new DecisionBrokenOff('This decision was tried too often.');
};

/** May the seat go on looking for something better? */
export const mayLookFurther = () => !open || open.tries <= DECISION_LIMIT;

/**
 * Makes one decision. `decide(keep)` looks for the plan and may keep the best
 * one it has so far; `otherwise` gives the plan of a seat that found none. A
 * decision made while another is made (the turn planned again with more mana)
 * is part of that one, and its plans are not plans for the table as it is.
 */
export const makeDecision = (decide, otherwise) => {
  if (open) return decide(() => {});
  open = { tries: 0, best: null };
  try {
    return decide(plan => { open.best = plan; });
  } catch (error) {
    if (!(error instanceof DecisionBrokenOff)) throw error;
    return open.best || otherwise();
  } finally {
    const { tries } = open;
    open = null;
    most = Math.max(most, tries);
    if (tries > DECISION_LIMIT) console.warn(`A computer seat stopped looking for a better play after ${tries} tries.`);
  }
};
