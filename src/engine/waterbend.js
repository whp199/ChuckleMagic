// EDHREC cluster 557 — waterbend as a cost outside an activation. "While
// paying a waterbend cost, you can tap your artifacts and creatures to help.
// Each one pays for {1}." engine/improvise.js solves the payment (cluster
// 217); this leaf reads the three other places the cost is printed.
//
//   "As an additional cost to cast this spell, [you may] waterbend {N}."
//     More mana on the spell's total cost (CR 601.2f), of which only the
//     waterbend part, `waterbendCap` generic mana, may be paid by tapping
//     helpers. "You may" is a choice made as the spell is cast (CR 601.2b),
//     bargain's shape (abilities.js): the paying branch stamps
//     `additionalCostPaid` on the spell (engine/bargain.js castWaterbendPaid),
//     read by "If this spell's additional cost was paid" and carried by a
//     permanent spell to its entry ("unless her additional cost was paid").
//     "Waterbend {X}" is not read: every card that prints it sizes an effect
//     by that X the engine does not serve.
//   "Ward—Waterbend {N}."   ward's mana, the helpers allowed (wardShape.js).
//   "… unless you waterbend {N}."   a payment its controller may make as
//     the spell resolves (CR 118.12); not paying, the instruction before
//     "unless" happens (abilities.js, the payGate's `otherwise`).
//
// A leaf: abilities.js, wardShape.js and the payers import it.
import { parseManaCost } from '../services/rules';

/** "Waterbend {N}" as a cost a spell, a ward or a gate adds: N generic mana, every one of it helpable. */
export const waterbendCostOf = amount => ({ ...parseManaCost(`{${amount}}`), improvise: true, waterbend: true, waterbendCap: amount });

/** A mana cost with waterbend's help where `waterbend` says so (a gate's or a ward's printed {N}). */
export const withWaterbend = (cost, waterbend) => waterbend ? { ...cost, improvise: true, waterbend: true, waterbendCap: cost.generic || 0 } : cost;

/** "[you may] waterbend {N}" after "As an additional cost to cast this spell,", or null. */
export const waterbendAdditionalCost = text => {
  const m = String(text || '').trim().replace(/\.$/, '').match(/^(you may )?waterbend \{(\d+)\}$/i);
  return m ? { optional: !!m[1], amount: Number(m[2]), cost: waterbendCostOf(Number(m[2])) } : null;
};

/** "Ward—Waterbend {N}." — the ward's N, or null. */
export const waterbendWardCost = text => {
  const m = String(text || '').replace(/\([^)]*\)/g, '').trim().match(/^ward\s*[—–-]\s*waterbend \{(\d+)\}\.?$/i);
  return m ? Number(m[1]) : null;
};
