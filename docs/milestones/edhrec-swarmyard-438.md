# EDHREC cluster 438 — A massacre counted live

Swarmyard Massacre: "Create two 1/1 green Squirrel creature tokens. Then
each creature that isn't an Insect, Rat, Spider, or Squirrel gets -1/-1
until end of turn for each creature you control that's an Insect, Rat,
Spider, or Squirrel.".

**Reads.** The shrink is counted live, after the Squirrels it just made (a
spell's later sentence sees what its earlier one did): every creature of
any controller without one of those creature types — a changeling has them
all — gets -1/-1 for each creature its caster controls with one.

**Validation.** 3 focused tests at three engine seats: with a Giant Spider
and the two new Squirrels, the caster's own Grizzly Bears and an opponent's
Hill Giant get -3/-3 and die, while the Spider and the Squirrels are
untouched.

The browser drive `scripts/drive-keywords-429-438.mjs` (scenario
`keywords-429-438`) adds one flow: with their Giant Spider and the two new
Squirrels, AI's Hill Giant and Grizzly Bears get -3/-3 and die.

The full suite passes 17,183 tests plus one expected failure across 995 files.
A fresh four-seat Practice game finishes in 126 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,849 to 2,850 executable
buckets and from 5,621 to 5,622 served rows (Swarmyard Massacre); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,523 to 4,524 executable buckets and from 9,134 to 9,135 served
rows.

Not yet served: Animist's Awakening's spell mastery, which untaps the lands
it put onto the battlefield.

This is the last of ten clusters toward 0.84.0. Arbitrary valid Commander
deck support remains in progress.
