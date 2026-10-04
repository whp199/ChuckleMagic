// EDHREC cluster 135 — the self-impulse mutation, shared by the resolution
// rungs and the modal spell adapter (abilities.js). A leaf: only the window
// computation is imported.
//
// 0.6.2 G1 — one builder for the self-impulse stamp, shared by the spell rung
// and the trigger rung, so the halves cannot drift; the expiry is the part
// nobody would notice going wrong.
import { windowExpiry } from './phases';

export const selfImpulseMutation = (shape, state, controller, sourceName, amount, sourceId = null) => {
  if (!amount) {
    return { type: 'LOG_MESSAGE', message: `"${sourceName}" exiles nothing.` };
  }
  return {
    type: 'EXILE_TOP',
    from: controller,
    amount,
    // EDHREC cluster 322 — what this source exiled, for "cards exiled with
    // this enchantment" (Valakut Exploration's end step).
    ...(sourceId ? { exiledWith: sourceId } : {}),
    castPermission: {
      by: controller,
      maxMv: null,          // this shape never caps mana value; E12a's does
      free: shape.free,
      includeLands: shape.verb === 'play',
      sourceName,
      // EDHREC cluster 310 — "until you exile another card with this
      // artifact" (Unstable Amulet) has no clock: EXILE_TOP ends the older
      // permission when the same source exiles again.
      ...(shape.duration === 'untilSourceExilesAnother' && sourceId ? { lapsesWithSource: sourceId }
        // EDHREC cluster 322 — "for as long as it remains exiled": no clock.
        : shape.duration === 'unbounded' ? {}
        : { expiresAfterTurn: windowExpiry(state, controller, shape.duration) }),
      // EDHREC cluster 295 — "until your next end step" closes as it begins.
      ...(shape.duration === 'untilNextEndStep' ? { closesAtEndStep: true } : {})
    }
  };
};
