# EDHREC cluster 493 — One pump or the other

Pemmin's Aura: "{1}: Enchanted creature gets +1/-1 or -1/+1 until end of
turn."

**Choice.** The two pumps are a choice made as the ability resolves (the
chooseOne rung of Lunar Avenger, cluster 247). The human chooses either; an
engine seat takes the strongest one that leaves the enchanted creature
alive, its toughness counted past the damage on it. With the Aura's untap,
flying and shroud, every line of Pemmin's Aura is served.

**Validation.** 5 focused tests at three engine seats:
- the two pumps read as a choice;
- on Grizzly Bears an engine seat takes +1/-1 (3/1); on Llanowar Elves,
  which +1/-1 would kill, -1/+1 (0/2);
- the human asked either.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human pays {1} and chooses -1/+1 for
the enchanted Grizzly Bears.

The full suite passes 17,494 tests plus one expected failure across 1,050
files. A fresh four-seat Practice game finishes in 135 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,638 to 5,639 served
rows (Pemmin's Aura); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,208 to 9,209 served rows; its 4,547
executable buckets are unchanged.

This is the fifth of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
