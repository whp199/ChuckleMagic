// EDHREC cluster 546 — the turn's record of which permanent dealt damage to
// which creature or player, for "a creature dealt damage by this creature this
// turn dies" (Bushi Tenderfoot, Sengir Vampire) and "target creature that dealt
// damage to you this turn" (Reciprocate). Both damage paths note their hits
// here before any casualty leaves: the noncombat applier (mutations.js) and
// the combat damage step (combatDamage.js). The turn wrap clears it. A leaf.
const same = (a, b) => a.sourceId === b.sourceId && a.sourceEnteredAt === b.sourceEnteredAt && a.targetId === b.targetId && a.targetEnteredAt === b.targetEnteredAt && a.seat === b.seat;

/** The ledger with these hits' source-and-creature pairs added, or the same ledger. */
export const noteCreatureDamage = (ledger, hits) => {
  let next = ledger;
  for (const hit of hits || []) {
    if (!(hit?.amount > 0) || !hit.source?.instanceId) continue;
    const player = hit.targetKind === 'player';
    if (player ? !hit.targetSide : !hit.target?.instanceId) continue;
    const row = player ? { sourceId: hit.source.instanceId, sourceEnteredAt: hit.source.enteredAt ?? null, seat: hit.targetSide, ...(/\bcreature\b/i.test(hit.source.typeLine || '') ? { creature: true } : {}) }
      : { sourceId: hit.source.instanceId, sourceEnteredAt: hit.source.enteredAt ?? null, targetId: hit.target.instanceId, targetEnteredAt: hit.target.enteredAt ?? null };
    if (!(next || []).some(r => same(r, row))) next = [...(next || []), row];
  }
  return next;
};

/** Did `source` deal damage to `target` this turn, as those objects? */
export const dealtDamageThisTurn = (state, source, target) => !!source?.instanceId && !!target?.instanceId &&
  (state?.creatureDamageThisTurn || []).some(r => same(r, { sourceId: source.instanceId, sourceEnteredAt: source.enteredAt ?? null, targetId: target.instanceId, targetEnteredAt: target.enteredAt ?? null }));

/** Did `source` deal damage to anything this turn, or to the player in `seat`? */
export const hasDealtDamage = (state, source, seat = null) => !!source?.instanceId &&
  (state?.creatureDamageThisTurn || []).some(r => r.sourceId === source.instanceId && r.sourceEnteredAt === (source.enteredAt ?? null) && (!seat || r.seat === seat));
