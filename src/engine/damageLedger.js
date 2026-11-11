// EDHREC cluster 546 — the turn's record of which permanent dealt damage to
// which creature, for "a creature dealt damage by this creature this turn
// dies" (Bushi Tenderfoot, Sengir Vampire). Both damage paths note their hits
// here before any casualty leaves: the noncombat applier (mutations.js) and
// the combat damage step (combatDamage.js). The turn wrap clears it. A leaf.
const same = (a, b) => a.sourceId === b.sourceId && a.sourceEnteredAt === b.sourceEnteredAt && a.targetId === b.targetId && a.targetEnteredAt === b.targetEnteredAt;

/** The ledger with these hits' source-and-creature pairs added, or the same ledger. */
export const noteCreatureDamage = (ledger, hits) => {
  let next = ledger;
  for (const hit of hits || []) {
    if (!(hit?.amount > 0) || !hit.source?.instanceId || hit.targetKind === 'player' || !hit.target?.instanceId) continue;
    const row = { sourceId: hit.source.instanceId, sourceEnteredAt: hit.source.enteredAt ?? null, targetId: hit.target.instanceId, targetEnteredAt: hit.target.enteredAt ?? null };
    if (!(next || []).some(r => same(r, row))) next = [...(next || []), row];
  }
  return next;
};

/** Did `source` deal damage to `target` this turn, as those objects? */
export const dealtDamageThisTurn = (state, source, target) => !!source?.instanceId && !!target?.instanceId &&
  (state?.creatureDamageThisTurn || []).some(r => same(r, { sourceId: source.instanceId, sourceEnteredAt: source.enteredAt ?? null, targetId: target.instanceId, targetEnteredAt: target.enteredAt ?? null }));
