// 0.7.3 S8 — drag-to-arrange support.
//
// THE INVARIANT THIS FILE DEPENDS ON, written down so nobody breaks it by
// accident: battlefield ARRAY ORDER IS PRESENTATION-ONLY. Verified at the
// time of writing: statics accumulate additively per target (statics.js),
// runStateBasedActions is a fixed-point sweep with no positional reads
// (sba.js), solveManaPayment re-sorts sources by its own preference tiers
// ("Card order is a preference, not a correctness rule", rules.js), and
// handSize.js deliberately reads no timestamps. The day CR 613 timestamps or
// the legend rule want an ordering, they must carry their OWN field — never
// this array's index — or a player's cosmetic drag becomes a rules action.
// (0.8.5 S19: the legend rule's newest-duplicate tie-break reads `enteredAt`,
// the entry ordinal enterBattlefield and the token mint stamp — sba.js.)

/**
 * Move `draggedId` so it sits immediately before `beforeId`; a null/missing
 * `beforeId` moves it to the end. Unknown draggedId returns the array
 * untouched. Pure — the caller owns the setGameState.
 */
export const reorderBattlefield = (field, draggedId, beforeId = null) => {
  if (draggedId === beforeId) return field;   // dropped on itself
  const arr = [...(field || [])];
  const fromIdx = arr.findIndex(c => c.instanceId === draggedId);
  if (fromIdx === -1) return field;
  const [moved] = arr.splice(fromIdx, 1);
  const toIdx = beforeId == null ? -1 : arr.findIndex(c => c.instanceId === beforeId);
  if (toIdx === -1) arr.push(moved);
  else arr.splice(toIdx, 0, moved);
  return arr;
};

/**
 * 0.7.13 — move a whole STACK, keeping its members together.
 *
 * A collapsed stack renders as one card but its members are not contiguous in
 * the array (on the reported board the four Zombies sat at indices 4, 9, 14 and
 * 15). Dragging it with `reorderBattlefield` would move only the representative
 * and tear the stack in two — the group would visibly split on a purely
 * cosmetic gesture.
 *
 * Same invariant as above: array order is presentation-only, so gathering
 * members is a display decision and nothing else. A single-member "stack" is
 * exactly `reorderBattlefield`, which is why that is what it delegates to.
 */
export const reorderStack = (field, memberIds, beforeId = null) => {
  const ids = (memberIds || []).filter(Boolean);
  if (ids.length === 0) return field;
  if (ids.length === 1) return reorderBattlefield(field, ids[0], beforeId);

  const idSet = new Set(ids);
  if (idSet.has(beforeId)) return field;          // dropped on itself
  const arr = [...(field || [])];
  const moved = arr.filter(c => idSet.has(c.instanceId));
  if (moved.length === 0) return field;
  const rest = arr.filter(c => !idSet.has(c.instanceId));
  const toIdx = beforeId == null ? -1 : rest.findIndex(c => c.instanceId === beforeId);
  if (toIdx === -1) return [...rest, ...moved];
  return [...rest.slice(0, toIdx), ...moved, ...rest.slice(toIdx)];
};
