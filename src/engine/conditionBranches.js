// EDHREC cluster 147 — "If you're the monarch, … instead" and "Then if
// you're the monarch, …" (Court of Grace, Court of Ambition): a sentence the
// resolving ability asks as it resolves (CR 608.2c), not an intervening "if"
// — that one opens the effect (", if you're the monarch, draw a card") and is
// read by the trigger compiler. The branch joins the effects, or replaces
// them, and the ability resolves as it is this time through the rungs, as the
// Nth-time branches do (engine/nthResolution.js).
//
// A LEAF: imports nothing.

/** The clause's base sentences and its monarch branch, or null. */
export const conditionBranchClause = (clause) => {
  const m = String(clause || '').match(/^(.*?\.)\s+(?:then )?if you['’]re the monarch, (.+)$/i);
  // One branch, to the end of the clause: a second condition sentence ("If
  // you're not the monarch, …", Court of Vantress) is not read.
  if (!m || /\bif you['’]re (?:not )?the monarch\b/i.test(m[2])) return null;
  let body = m[2].trim(), instead = false;
  if (/^instead,?\s+/i.test(body)) { instead = true; body = body.replace(/^instead,?\s+/i, ''); }
  if (/\s+instead\.?$/i.test(body)) { instead = true; body = body.replace(/\s+instead(\.?)$/i, '$1'); }
  return { baseClause: m[1].trim(), branches: [{ condition: 'monarch', text: body, instead }] };
};

/** Does the branch's condition hold for `controller` now? */
export const conditionHolds = (state, controller, condition) =>
  condition === 'monarch' ? !!controller && state?.monarch === controller : false;

/** The ability as it resolves when its conditions do (or do not) hold (the
 * branches kept as `conditionBranchesKept`, which nothing asks again). */
export const conditionBranchAbility = (ability, holds) => {
  const { conditionBranches, ...base } = ability || {};
  const rest = { ...base, conditionBranchesKept: conditionBranches || [], conditionHolds: !!holds };
  const branches = holds ? (conditionBranches || []) : [];
  if (!branches.length) return rest;
  const instead = branches.some(b => b.instead), extra = branches.flatMap(b => b.effects || []);
  const text = branches.map(b => b.text).join(' ');
  return { ...rest, effects: instead ? extra : [...(rest.effects || []), ...extra],
    effectText: instead ? text : `${rest.effectText || ''} ${text}`.trim() };
};

/** Both ways the ability can resolve. */
export const conditionBranchVariants = (ability) => !ability?.conditionBranches?.length ? null
  : [false, true].map(holds => conditionBranchAbility(ability, holds));
