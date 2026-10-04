# EDHREC cluster 334 — Untaps

Untaps that did nothing:
- Tezzeret the Seeker: "+1: Untap up to two target artifacts.";
- Teferi, Temporal Archmage: "−1: Untap up to four target permanents.";
- Teferi, Hero of Dominaria: "+1: Draw a card. At the beginning of the
  next end step, untap up to two lands." and "−3: Put target nonland
  permanent into its owner's library third from the top.";
- Betor, Kin to All: "At the beginning of your end step, if creatures you
  control have total toughness 10 or greater, draw a card. Then if
  creatures you control have total toughness 20 or greater, untap each
  creature you control. Then if creatures you control have total toughness
  40 or greater, each opponent loses half their life, rounded up.";
- Quest for Renewal: "As long as there are four or more quest counters on
  this enchantment, untap all creatures you control during each other
  player's untap step.";
- Pip-Boy 3000's Check Map: "Untap up to two target lands.";
- Siege Smash, whose split second kept its modes from being read.

**Reads.** An untap of several targets announces none to the printed
number; an engine seat picks its own tapped permanents, the most valuable
first, and holds the ability when none is tapped. A delayed untap of up to
two lands waits for the next end step as a delayed trigger. A tuck may put
the permanent second or third from the top. "Creatures you control have
total toughness N or greater" is a board condition, as the trigger's
intervening if and in each "Then if". A counter threshold may gate an untap
during each other player's untap step. A trigger's mode that untaps several
targets collapses to its announced mode, so its targets are announced with
it. Split second is how a spell is cast, not a second ability.

**Validation.** 26 focused tests, most at three engine seats:
- the reads;
- Tezzeret's +1 on two tapped artifacts, and no activation with none
  tapped;
- Teferi, Temporal Archmage's −1 on four lands;
- Teferi, Hero of Dominaria's draw, then two lands untapped at the end
  step, and its −3 tuck third from the top;
- Betor at 7, 10, 20 and 43 total toughness;
- Quest for Renewal at four quest counters and not at three;
- Pip-Boy 3000's announced mode for an engine seat;
- Siege Smash's pump and its artifact destruction;
- a human choosing Pip-Boy 3000's Check Map and its two lands.

The browser drive `scripts/drive-keywords-334-338.mjs` (scenario
`keywords-334-338`) adds two flows:
- the human's Tezzeret the Seeker untaps their Sol Ring and Mind Stone;
- the human's Siege Smash destroys the AI's Sol Ring.

The full suite passes 15,572 tests plus one expected failure across 891 files.
A fresh four-seat Practice game finishes in 99 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,485 to 5,487 served
rows (Tezzeret the Seeker and Pip-Boy 3000); the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,256 to 4,258
executable buckets and from 8,589 to 8,597 served rows.

Not yet served: Nissa, Vital Force's animation until its controller's next
turn, Teferi, Who Slows the Sunset's three targets, Legolas's Quick
Reflexes' quoted trigger, White Plume Adventurer's initiative, and the
emblems of Teferi, Temporal Archmage and Teferi, Who Slows the Sunset.

This is the first cluster toward 0.71.0. Arbitrary valid Commander deck
support remains in progress.
