# EDHREC cluster 472 — Exiled instead, and a token for it

Two replacements of an opponent's creature's death that leave a token
behind:
- Kalitas, Traitor of Ghet: "If a nontoken creature an opponent controls
  would die, instead exile that card and create a 2/2 black Zombie creature
  token.";
- Nemata, Primeval Warden: "If a creature an opponent controls would die,
  exile it instead. When you do, create a 1/1 green Saproling creature
  token.".

**Reads.** The death replacement of cluster 127 (The Darkness Crystal's
exile and life) reads a token for the replacement's controller, one for each
creature it exiles. A token exiled this way still makes one: it ceases to
exist on the way, and Nemata's "when you do" holds.

**Validation.** 9 focused tests at three engine seats:
- with Kalitas, an opponent's Grizzly Bears exiled and a 2/2 Zombie for
  Kalitas's controller, an opponent's token dying as usual;
- Kalitas's own creatures dying as usual;
- with Nemata, an opponent's Grizzly Bears and token both exiled and two
  1/1 Saprolings.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: with Kalitas, the human's Lightning Bolt
exiles AI's Grizzly Bears instead, and the human gets a 2/2 Zombie.

The full suite passes 17,366 tests plus one expected failure across 1,029
files. A fresh four-seat Practice game finishes in 158 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,178 to 9,179
served rows; its 4,540 executable buckets are unchanged.

This is the fourth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
