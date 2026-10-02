// A leaf shared by the statics scan, mana solver, and activation boundaries.
// A prohibition does not remove abilities or counter an ability already on
// the stack; it only stops announcing another activation of that source.
import { labelFor } from './seats';

const norm = sentence => String(sentence || '').trim().replace(/[‘’]/g, "'");
const NAMED_RE = /^activated abilities of sources with the chosen name can'?t be activated( unless they're mana abilities)?\.?$/i;

export const namedActivationProhibitionServed = sentence => NAMED_RE.test(norm(sentence));

/** EDHREC cluster 132 — the named lock's scope: 'nonmana' with Pithing Needle's rider, else 'all'. */
export const namedActivationScopeOf = sentence => {
  const m = NAMED_RE.exec(norm(sentence));
  return m ? (m[1] ? 'nonmana' : 'all') : null;
};

/**
 * EDHREC cluster 132 — the type locks: "Activated abilities of creatures
 * can't be activated." (Cursed Totem), "…of artifacts…" (Null Rod, Collector
 * Ouphe, Stony Silence), "…of artifacts and creatures can't be activated
 * unless they're mana abilities." (Damping Matrix, Clarion Conqueror adds
 * planeswalkers), "…of creatures your opponents control…" (Linvala, Keeper of
 * Silence), "…of artifacts your opponents control…" (Karn, the Great
 * Creator), and "Players can't activate planeswalkers' loyalty abilities."
 * (The Immortal Sun). -> { types, opponentsOnly, scope } | null.
 */
export const activationProhibitionOf = sentence => {
  const s = norm(sentence);
  const m = /^activated abilities of (artifacts|creatures|artifacts and creatures|artifacts, creatures, and planeswalkers)( your opponents control)? can'?t be activated( unless they're mana abilities)?\.?$/i.exec(s);
  if (m) return {
    types: m[1].toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(t => t.trim().replace(/s$/, '')).filter(Boolean),
    opponentsOnly: !!m[2], scope: m[3] ? 'nonmana' : 'all'
  };
  if (/^players can'?t activate planeswalkers' loyalty abilities\.?$/i.test(s)) return { types: ['planeswalker'], opponentsOnly: false, scope: 'loyalty' };
  return null;
};

/** A mana ability (CR 605.1a) as the compiler shapes it: its kind, or an untargeted "Add …" activation. */
export const isManaAbility = a => a?.kind === 'mana' ||
  (a?.kind === 'activated' && !a.targetSpec && /^add\b/i.test(String(a.effectText || '').trim()));

/**
 * Does `lock` stop `ability`? A lock with no scope is a full lock. A call
 * without an ability (a mana source asked about, or a card before an ability
 * is picked) sees only the full locks: a mana ability is never stopped by a
 * "nonmana" lock, and nothing is known to be a loyalty ability.
 */
export const lockApplies = (lock, ability = null) => {
  const scope = lock?.scope || 'all';
  if (scope === 'all') return true;
  if (scope === 'nonmana') return !!ability && !isManaAbility(ability);
  if (scope === 'loyalty') return ability?.kind === 'loyalty';
  // EDHREC cluster 251 — Serra Bestiary: "its activated abilities with {T} in their costs".
  if (scope === 'tap') return !!ability && (ability.costs || []).some(c => c.kind === 'tap');
  return false;
};

export const activationLockError = (card, staticsMap, ability = null) => {
  const rec = staticsMap?.get?.(card?.instanceId);
  const named = (rec?.namedActivationLockedBy || []).find(l => lockApplies(l, ability));
  if (named) return `"${named.name}" named "${named.chosenCardName}"; activated abilities of "${card.name}" can't be activated.`;
  const typed = (rec?.activationProhibitedBy || []).find(l => lockApplies(l, ability));
  if (!typed) return null;
  if (typed.why === 'turn') return `${labelFor(typed.controller)}'s ${typed.name}: you can't activate abilities of artifacts, creatures, or enchantments during ${labelFor(typed.controller)}'s turn.`;
  return `"${typed.name}": ${typed.text}`;
};

export const namedActivationLockError = activationLockError;

export const activationRestrictionError = (card, staticsMap, ability = null) => {
  if (card?.phasedOut) return 'A phased-out permanent cannot activate abilities.';
  if (card?.activationLocked) return `"${card.name}"'s activated abilities can't be activated this turn.`;
  return activationLockError(card, staticsMap, ability);
};

/** A copy of the statics map with `id`'s locks lifted (a preview of what the source would produce). */
export const withoutActivationLocks = (staticsMap, id) => {
  if (!staticsMap?.get?.(id)) return staticsMap;
  const copy = new Map(staticsMap);
  copy.set(id, { ...staticsMap.get(id), namedActivationLockedBy: [], activationProhibitedBy: [] });
  return copy;
};
