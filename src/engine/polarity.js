// 0.7.15 ZL — WHICH SIDE a targeted effect should be aimed at.
//
// The AI aimed every targeted mode at the OPPONENT's board without asking
// whether the mode was removal or a gift: `dummyAi` built its candidate list
// from `playerBattlefield` alone, named `threats`, before anything had looked
// at what the mode DOES. The measured landmine is Boros Charm mode 2 — "target
// creature gains double strike" — which is spec-legal on the player's creature
// and would hand it to them. Printed order was the only thing keeping it out of
// reach, which is not a guard.
//
// THIS IS A PREFERENCE, NOT A RULE, AND THE DISTINCTION IS LOAD-BEARING.
// `aimOrder` returns an ORDERING of both sides and never removes one. A
// restriction here would be wrong twice over: `legalTargetsForSpec` is the
// LEGALITY answer and is shared with the human's click-to-target UI, where
// making your opponent's creature unblockable is a legal (if odd) play the
// suite already pins; and for the AI, letting a gift fall through to the
// opponent is what lets `modeVeto` refuse it with a stated reason rather than
// having it silently disappear. The PRINTED restrictions on the spec
// (`opponentOnly` / `ownSideOnly`) are the only thing that narrows.
//
// THE TABLE IS COMPLETE BY MEASUREMENT, not by hope. Every atom carrying a
// `target` across all 760 cached cards was enumerated; the shapes that can
// reach a spec are exactly the ones below. That is what makes this an IR
// classifier rather than another closed prose list like `DETRIMENTAL_AURA`.
//
// Wave-3 3E (§0.4 M17) — `aimSeats(spec, effects, controller, state)` is the
// N-seat form: LIVE seats in the aim order, "the opponent" expanded to EVERY
// live opponent in cyclic turn order after the controller (`opponentsOf`).
// It is a PREFERENCE OF SIDES, not a ranking of opponents: the consumer
// (dummyAi's modal aims, 3C) takes every seat on the list and the veto
// behind it decides — a threat ranking belongs to `chooseOpponent`, which
// the resolution arms that WANT one call themselves. The contract is the
// shared fixture `__tests__/aim-seats.fixture.js`, pinned from both ends
// (3C's consumer, this module); its expected lists ARE the order. `aimOrder`
// stays the two-seat preference every existing pin reads, and `aimFieldKeys`
// is a thin wrapper over `aimSeats` returning battlefield keys.

import { opponentsOf, zoneKey } from './seats';

export const POLARITY = Object.freeze({ GIFT: 'gift', HARM: 'harm', UNKNOWN: 'unknown' });

// Measured, not assumed. The counter types that occur on an aimable atom are
// +1/+1 (22 cards) and then one card each of charge, gold, influence, quest,
// slime and storage. Only +1/+1 is unambiguously a gift; `slime` is a DEBUFF
// (Sludge Monster makes a non-Horror a 2/2 with no abilities) and the rest are
// resource bookkeeping on the source. Everything not named here is UNKNOWN,
// which means "aim it the way we always did".
const GIFT_COUNTERS = new Set(['+1/+1']);

/**
 * Does landing this atom make the permanent it hits BETTER or WORSE?
 */
export const atomPolarity = (e) => {
  switch (e?.kind) {
    // 0.8.5 S19 — `becomeVanillaCreature` is Oko's +1: a permanent that
    // loses everything it printed.
    // EDHREC cluster 474 — and a creature made a Treasure (Vraska's −2).
    case 'destroy': case 'destroyAndLoseStats': case 'destroyOrExileType': case 'exileTarget': case 'bounce': case 'tuckTarget':
    case 'gainControl': case 'wipe': case 'becomeVanillaCreature': case 'becomeTreasure': case 'cantBlockWhileControlled': case 'detain':
      return POLARITY.HARM;
    // The compiler writes `untap` as a BOOLEAN on the same atom kind, and
    // reading the kind alone gets Thousand-Year Elixir ("Untap target
    // creature") exactly backwards — a pure gift classified as removal.
    case 'tapTarget':
      return e.untap ? POLARITY.GIFT : POLARITY.HARM;
    case 'counter':
      return GIFT_COUNTERS.has(e.counterType) ? POLARITY.GIFT : POLARITY.UNKNOWN;
    // Both keyword sets in the corpus are gifts (double strike, unblockable).
    // A negative grant would have to arrive as a keyword, so the sign test
    // belongs on `pump`, below, where the corpus actually puts it.
    case 'fixedTargets':
      // EDHREC cluster 245 — tapping (and stunning) them is aimed at an opponent's.
      // EDHREC cluster 563 — detaining them is aimed at an opponent's.
      return e.action==='grantKeywords'?(e.keywords.includes('cantBlock')?POLARITY.HARM:POLARITY.GIFT):['tap','detain'].includes(e.action)?POLARITY.HARM:POLARITY.UNKNOWN;
    // EDHREC cluster 535 — a creature bound to block, or barred from
    // blocking, the ability's source (Torchling, Kozilek's Pathfinder).
    case 'blockBind':
      return POLARITY.HARM;
    // …and a lure for the turn goes on the caster's own creature (Roar of Challenge).
    case 'lure':
      return POLARITY.GIFT;
    // EDHREC cluster 557 — the one creature Avatar's Wrath spares.
    case 'airbendAll':
      return POLARITY.GIFT;
    // EDHREC cluster 130 — a regeneration shield is protection.
    // …and a grant of "can't block", "can't attack" or "attacks if able" is none.
    case 'targetGrant':
      return e.mustAttack || (e.keywords || []).some(k => ['cantBlock', 'cantAttack'].includes(k)) ? POLARITY.HARM : POLARITY.GIFT;
    case 'targetAnimation':
    case 'regenerateTarget':
      return POLARITY.GIFT;
    // EDHREC — a fight is removal aimed at their creature; the power sweep is
    // aimed at the caster's own creature (its spec already says so).
    case 'fight':
      return POLARITY.HARM;
    case 'targetPowerSweep':
      return POLARITY.GIFT;
    // Chittering Witch (-2/-2) and Virtue of Persistence (-3/-3) share this
    // kind with Pia Nalaar (+1/+0). The numbers decide, not the name.
    case 'pump':
      return ((e.power ?? 0) < 0 || (e.toughness ?? 0) < 0) ? POLARITY.HARM : POLARITY.GIFT;
    // EDHREC cluster 137 — the X-sized pumps by their sign, a doubled power
    // as a gift, and damage aimed at a creature as harm (Kabira Takedown).
    case 'pumpX':
      return (e.sign ?? 1) < 0 ? POLARITY.HARM : POLARITY.GIFT;
    case 'targetPumpGrant': {
      const sign = h => h === 'X' ? 1 : Number(h) || 0;
      const p = e.power === 'X' ? (e.powerSign ?? 1) : sign(e.power), t = e.toughness === 'X' ? (e.toughnessSign ?? 1) : sign(e.toughness);
      return p < 0 || t < 0 ? POLARITY.HARM : POLARITY.GIFT;
    }
    case 'doublePower':
      return POLARITY.GIFT;
    // EDHREC cluster 525 — a shield on damage dealt TO the target (Eiganjo Castle).
    // EDHREC cluster 536 — and a shield read as printed: damage dealt TO its
    // target is a gift, damage dealt BY it a harm (engine/shieldShape.js).
    case 'combatShield':
      return e.scope === 'toObject' || e.aim === 'to' ? POLARITY.GIFT : e.aim === 'by' ? POLARITY.HARM : POLARITY.UNKNOWN;
    // EDHREC cluster 536 — a redirection: the target it takes damage FROM is
    // spared, the target the damage is dealt TO instead is harmed.
    case 'redirectShield':
      return e.from === 'target' ? POLARITY.GIFT : POLARITY.HARM;
    case 'damage':
      return POLARITY.HARM;
    // Rite of Replication's copy belongs to the CASTER, so the best aim is the
    // biggest creature ANYWHERE and opponent-first is already right. Deliberate
    // UNKNOWN rather than a fourth verdict nothing else would use.
    default:
      return POLARITY.UNKNOWN;
  }
};

/**
 * The polarity of the atoms in `effects` that actually carry a target.
 * Atoms that aim at nothing say nothing; disagreement is UNKNOWN, because a
 * mode that both helps and hurts its target has no single right side.
 */
export const aimedPolarity = (effects) => {
  const seen = new Set((effects || [])
    .filter(e => e && e.target)
    .map(atomPolarity)
    .filter(p => p !== POLARITY.UNKNOWN));
  if (seen.size !== 1) return POLARITY.UNKNOWN;
  return [...seen][0];
};

/**
 * The LIVE seats to consider, in the aim order — the N-seat form of
 * `aimOrder`. Never fewer than the caller had before — see the header. The
 * opponents come in `opponentsOf`'s order (cyclic turn order after the
 * controller, an eliminated seat absent); at one opponent that opponent, so
 * a two-seat state (seated or not) reads exactly `aimOrder`. Printed
 * restrictions are RULES and outrank the preference entirely. A caller with
 * no veto behind it should take only the FIRST entry and say so — and a
 * caller that wants the biggest threat first asks `chooseOpponent`, not
 * this (the shared fixture pins the turn order, from both ends).
 */
export const aimSeats = (spec, effects, controller, state = null) => {
  const opponents = opponentsOf(state, controller);
  if (spec?.opponentOnly) return opponents;
  if (spec?.ownSideOnly) return [controller];
  return aimedPolarity(effects) === POLARITY.GIFT
    ? [controller, ...opponents]
    : [...opponents, controller];
};

/**
 * The battlefields to consider, best first — the two-seat preference (the
 * one opponent is the other side of the pair). Kept for its pins and its
 * state-less callers; `aimSeats` is the same answer over a table.
 *
 * Wave-4 note (the verifier's PROBLEM 4, recorded rather than changed): with
 * NO state, `opponentsOf(null, seat)` reads an unknown anchor as "every live
 * seat of the default order", so a state-less call for a controller that is
 * neither `player` nor `ai` — `aimOrder(null, HARM, 'ai2')` — answers
 * `['player', 'ai', 'ai2']` where 0.9.0 answered `['player', 'ai2']`. The one
 * production consumer of this module (`dummyAi.js`) always passes `'ai'` and
 * a real view, so nothing reads the changed answer; a state-less caller for a
 * pod seat should pass the state and use `aimSeats`.
 */
export const aimOrder = (spec, effects, controller) => aimSeats(spec, effects, controller, null);

/** `aimSeats` as battlefield state keys, in the same order. */
export const aimFieldKeys = (spec, effects, controller, state = null) =>
  aimSeats(spec, effects, controller, state).map(seat => zoneKey(seat, 'Battlefield'));
