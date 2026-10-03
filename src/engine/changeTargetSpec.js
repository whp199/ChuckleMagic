// EDHREC — the change-the-target SHAPE, as a leaf abilities.js can import:
// "Change the target of target spell or ability with a single target" (Bolt
// Bend, Redirect Lightning; Imp's Mischief, Misdirection and Shunt for
// spells only) and "You may choose new targets for target spell or ability"
// (Deflecting Swat; Redirect for spells only). The cast-time spec is a
// STACK target, gated exactly as a counterspell's is (`counterFilter`, so
// every surface — the human's picker, the AI validator, the practice
// planner — treats it as a zone target); the rung that changes the target
// lives in changeTarget.js.
import { matchesCounterFilter } from './counterTargets';

export const changeTargetShape = (ability) =>
  (ability?.effects || []).find(e => e.kind === 'changeTarget') || null;

/**
 * The compiled spell's change-target atom with its riders (Imp's Mischief's
 * life loss), or null when the card does anything else: the rung applies
 * the riders after the change, and a rider it cannot apply refuses whole.
 */
export const soleChangeTarget = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  const changes = all.filter(e => e.kind === 'changeTarget');
  if (changes.length !== 1) return null;
  const riders = all.filter(e => e.kind !== 'changeTarget');
  if (riders.some(e => e.kind !== 'life')) return null;
  return { atom: changes[0], riders };
};

/** How many target occurrences a stack item carries, read off the item itself. */
export const stackTargetCount = (item) => {
  if (!item) return 0;
  if (Array.isArray(item.damageTargets)) return item.damageTargets.length;
  if (Array.isArray(item.targetGroups)) return item.targetGroups.length;
  if (Array.isArray(item.modeTargets)) return item.modeTargets.length;
  if (Array.isArray(item.targetCardIds)) return item.targetCardIds.length;
  if (item.unannouncedTargetCount) return item.unannouncedTargetCount;
  return item.targetCardId ? 1 : 0;
};

export const changeTargetSpec = (ability, excludeStackId = null) => {
  const atom = changeTargetShape(ability);
  if (!atom) return null;
  // EDHREC cluster 264 — "target instant or sorcery spell" (Hydroelectric Specimen).
  const filter = atom.include ? { include: atom.include } : { any: true, allowAbilities: !!atom.allowAbilities };
  return {
    zone: 'stack', hint: atom.filterText, excludeStackId, counterFilter: filter,
    legal: (item, _statics, state) => !!item && !item.countered && item.instanceId !== excludeStackId &&
      matchesCounterFilter(item, filter, state) &&
      (atom.mode === 'single' ? stackTargetCount(item) === 1 : true)
  };
};
