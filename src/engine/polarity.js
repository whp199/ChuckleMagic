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
    case 'destroy': case 'exileTarget': case 'bounce':
    case 'gainControl': case 'wipe': case 'becomeVanillaCreature':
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
    case 'targetGrant':
      return POLARITY.GIFT;
    // Chittering Witch (-2/-2) and Virtue of Persistence (-3/-3) share this
    // kind with Pia Nalaar (+1/+0). The numbers decide, not the name.
    case 'pump':
      return ((e.power ?? 0) < 0 || (e.toughness ?? 0) < 0) ? POLARITY.HARM : POLARITY.GIFT;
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
 * The battlefields to consider, best first. Never fewer than the caller had
 * before — see the header. A caller with no veto behind it should take only
 * the FIRST entry and say so.
 */
export const aimOrder = (spec, effects, controller) => {
  const opponent = controller === 'player' ? 'ai' : 'player';
  // Printed restrictions are RULES and outrank the preference entirely.
  if (spec?.opponentOnly) return [opponent];
  if (spec?.ownSideOnly) return [controller];
  return aimedPolarity(effects) === POLARITY.GIFT
    ? [controller, opponent]
    : [opponent, controller];
};

/** `aimOrder` as battlefield state keys, in the same order. */
export const aimFieldKeys = (spec, effects, controller) =>
  aimOrder(spec, effects, controller)
    .map(side => (side === 'player' ? 'playerBattlefield' : 'aiBattlefield'));
