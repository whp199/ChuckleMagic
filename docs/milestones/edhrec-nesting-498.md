# EDHREC cluster 498 — A quote inside a quote

Nesting Dragon: "Landfall — Whenever a land you control enters, create a
0/2 red Dragon Egg creature token with defender and "When this token dies,
create a 2/2 red Dragon creature token with flying and '{R}: This token
gets +1/+0 until end of turn.'""

**Reads.** A token's quoted ability (cluster 142) may hold a token with a
quoted ability of its own, printed in single marks: the inner token reads
it as the line it is, and the Egg's line keeps its own end. The Egg has
defender; when it dies, a 2/2 flying Dragon with firebreathing is made.
With its flying, every line of Nesting Dragon is served.

**Validation.** 5 focused tests at every seat:
- the Egg read with defender and its death trigger, the inner quote kept;
- a land makes a 0/2 Egg with defender; it dies, and a 2/2 flying Dragon
  with "{R}: This token gets +1/+0 until end of turn." takes its place.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human's Mountain makes a Dragon Egg;
it dies to AI's Lightning Bolt and a 2/2 flying Dragon hatches.

The full suite passes 17,522 tests plus one expected failure across 1,055
files. A fresh four-seat Practice game finishes in 178 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,550 to 4,551
executable buckets and from 9,215 to 9,216 served rows.

This is the last of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
