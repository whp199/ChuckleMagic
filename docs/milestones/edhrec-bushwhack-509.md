# EDHREC cluster 509 — Choose one: the fight

Bushwhack: "Choose one — • Search your library for a basic land card,
reveal it, put it into your hand, then shuffle. • Target creature you
control fights target creature you don't control." Decisive Denial:
"Choose one — • Target creature you control fights target creature you
don't control. • Counter target noncreature spell unless its controller
pays {3}."

**Reads.** The fight mode, which left both modal spells refused whole. Its
two targets are chosen with the mode as the spell is cast, in printed
order — one of the caster's creatures, then a creature they don't control —
and each is checked in its own place, at the cast and again as it
resolves. Each creature then deals damage equal to its power to the other
at once. If either target is gone or no longer legal, no damage is dealt
and the spell still resolves; with both gone it fizzles. The human clicks
the two targets one at a time, and a creature on the wrong side is refused;
an engine seat aims by the fight spell's pair policy (a kill its creature
survives) and keeps printed order, so Bushwhack finds a land when there is
one to find. The land search and the {3} tax are the modes already served.

**Validation.** 18 focused tests at three engine seats:
- both read as one served modal, the fight mode with two target slots;
- Bushwhack's fight: Craw Wurm kills an opponent's Hill Giant and keeps 3
  damage; Decisive Denial's: Llanowar Elves dies, the Giant keeps 1;
- Bushwhack's search finds a basic land by policy, and the human picks the
  Forest from the search it asks for; the human's fight asks nothing more;
- targets out of their places, on one side, or one short are refused;
- a fighter gone or now another player's: no damage, the spell resolves;
  both gone: it fizzles;
- the practice seat takes the land first, the fight its creature wins with
  no land to find, and holds the card with neither;
- Decisive Denial's counter mode still counters a tapped-out seat's Opt.

The `edhrec-modal-135.test.js` pin that kept Bushwhack refused now pins it
served.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human chooses Bushwhack's fight, is
refused AI's Hill Giant as the first target, aims it at their Craw Wurm and
then the Giant; the Giant dies and the Wurm keeps 3 damage.

The full suite passes 17,597 tests plus one expected failure across 1,066
files. A fresh four-seat Practice game finishes in 112 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,853 to 2,854 executable
buckets and from 5,640 to 5,641 served rows (Bushwhack, Decisive Denial); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,557 to 4,559 executable buckets and from 9,226 to 9,228
served rows.

This is the first of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
