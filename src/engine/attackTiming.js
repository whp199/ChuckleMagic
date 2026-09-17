// Faceoff 2026-09-15 — an attack declared from the seat's own main phase.
//
// Thirty-two of one game's eighty-three refusals were DECLARE_ATTACK actions a
// model issued in its main phase, where the engine declares nothing: it
// refused them and asked again in the declare-attackers step, and the
// models mostly attacked then — a wasted round trip per turn per seat. A
// declaration from the seat's own precombat main (or beginning of combat)
// with an empty stack means "go to combat and attack with these": the
// executor advances one step at a time until the declare-attackers step, so
// a beginning-of-combat trigger still parks the queue, and validates the
// declaration where it belongs. A main-2 declaration (combat is over) or one
// on another seat's turn stays refused.
import { normalizeStep } from './phases';

/** In the acting seat's VIEW (it is `ai`): does this DECLARE_ATTACK want the game moved to combat first? */
export const attackWantsCombat = (view) => {
  if (!view || view.activePlayer !== 'ai') return false;
  if ((view.stack || []).length > 0) return false;
  const step = normalizeStep(view.currentPhase);
  if (['main1', 'beginCombat'].includes(step)) return true;
  // EDHREC cluster 61 — a second main phase with an additional combat phase
  // granted after it (Aggravated Assault, Relentless Assault): the walk goes
  // to THAT combat, which is the next step.
  return step === 'main2' && (view.extraCombats || []).some(g => g.after === 'main2');
};
