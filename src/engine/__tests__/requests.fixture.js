// Test support for requests.test.js (four-seat series, step 1F): a rung-like
// module that registers its resumer AT LOAD, the way resolution.js and
// abilityTriggers.js will (plan §9.4, §0.4 M26). The test resets the module
// graph, round-trips a parked request through JSON and re-imports THIS module
// so that `resumeRequest` finds the key again on the fresh registry — which
// is exactly what happens when a saved game resumes in a fresh app.
//
// Everything the walk needs is rebuilt from the SERIALISABLE request: the
// callbacks record into state (never into module scope), so the assertions
// survive the reset too. Not a test file — vitest collects `*.test.js` only.

import { registerResumer } from '../resumers';

export const FIXTURE_KEY = 'fixtureWalk';

/** Every AI seat picks `<seat>:auto`; a human seat is asked; the settle records the batch into state. */
export const fixtureCallbacks = (request) => ({
  decide: (state, seat) => {
    if (state?.seats?.[seat]?.kind === 'human') {
      return { ask: { type: 'keepSacrifice', sourceCardName: request?.sourceCardName || 'Fixture', filter: 'creature', keep: null, sacrifice: 1 } };
    }
    return `${seat}:auto`;
  },
  settle: (state, batch, info) => ({
    ...state,
    settled: [...(state?.settled || []), batch.map(a => `${a.seat}=${a.answer}`)],
    complete: !!info?.complete
  })
});

registerResumer(FIXTURE_KEY, fixtureCallbacks);
