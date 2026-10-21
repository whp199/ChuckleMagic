# EDHREC cluster 494 — Colours among the legends

Sisay, Weatherlight Captain's two abilities:
- "Sisay gets +1/+1 for each color among other legendary permanents you
  control.";
- "{W}{U}{B}{R}{G}: Search your library for a legendary permanent card with
  mana value less than Sisay's power, put that card onto the battlefield,
  then shuffle.".

**Reads.** The count of colours among permanents (Faeburrow Elder's, 0.8.0)
reads "other legendary permanents": Sisay's own colour does not count, a
nonlegendary permanent's does not either. The search's cap is "less than
Sisay's power", read as the search resolves: Sisay's power then, or as it
last existed, and one below it.

**Validation.** 7 focused tests at every seat:
- Sisay 2/2 alone, 3/3 beside white Isamaru, 4/4 beside Isamaru and red
  Ragavan, with Grizzly Bears adding nothing;
- at power 4 the search finds Thalia, Guardian of Thraben (mana value 2),
  never Emrakul nor the Bears; at power 2, nothing.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: beside Isamaru and Ragavan, the human's
4/4 Sisay finds Thalia, and Emrakul is not offered.

The full suite passes 17,501 tests plus one expected failure across 1,051
files. A fresh four-seat Practice game finishes in 147 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,547 to 4,548
executable buckets and from 9,209 to 9,211 served rows.

This is the sixth of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
