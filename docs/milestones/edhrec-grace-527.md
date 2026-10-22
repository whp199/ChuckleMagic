# EDHREC cluster 527 — Not this turn

Angel's Grace: "Split second. You can't lose the game this turn and your
opponents can't win the game this turn. Until end of turn, damage that
would reduce your life total to less than 1 reduces it to 1 instead."

**Reads.** Two records for the turn, both ending at the cleanup step. Its
controller does not lose to 0 or less life, ten poison counters, 21
commander damage, an empty library or "you lose the game", and no
"wins the game" works for the other players; still at 0 or less life when
the turn ends, they lose. Damage, in combat or not, that would take their
life total below 1 takes it to 1 (a total already below 1 stays where it
is); the damage is still dealt, so lifelink and damage counts see all of
it, and life loss is not damage. An engine seat holds it and casts it
when an opposing spell on the stack would deal or drain its life, or when
unblocked attackers would; commander damage, poison and trample are not
foreseen. Model seats may not grant either record themselves.

**Validation.** 13 focused tests at every seat:
- both sentences read; Everybody Lives! and Worship stay refused;
- at 3 life an engine seat answers a Lightning Bolt with Angel's Grace and
  ends at 1;
- unblocked Craw Wurm and Vampire Nighthawk at 5 life: cast, left at 1,
  and the Nighthawk's controller still gains 2;
- held in its own main phase and against a Bolt it survives;
- the human casts it with nothing asked; life loss to -1, ten poison
  counters and "you lose the game" do not end their game, and an
  opponent's "wins the game" does nothing;
- damage at 0 life changes nothing; both records end with the turn, and
  the player then loses.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: at 5 life the human casts it against
AI's attacking Craw Wurm and Hill Giant, and the 9 combat damage leaves
them at 1, still in the game.

The full suite passes 17,855 tests plus one expected failure across 1,084
files. A fresh four-seat Practice game finishes in 96 seconds with zero stalls
or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,862 to 2,863 executable
buckets and from 5,652 to 5,653 served rows (Angel's Grace); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,573 to 4,574 executable buckets and from 9,248 to 9,249 served rows.

This is the ninth of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
