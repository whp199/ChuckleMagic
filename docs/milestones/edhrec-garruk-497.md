# EDHREC cluster 497 — A loyalty counter for each Garruk

Garruk, Cursed Huntsman's 0: "Create two 2/2 black and green Wolf creature
tokens with "When this token dies, put a loyalty counter on each Garruk you
control.""

**Reads.** A counter sweep's noun may be one capitalised subtype of any
kind, read off the type line as the card and creature types are: "each
Garruk you control" is each permanent its controller controls with the
Garruk subtype. The Wolves carry the death trigger as their own line (the
quoted token abilities of cluster 142). With its −3 and −6, every line of
Garruk is served.

**Validation.** 4 focused tests at three engine seats:
- the Wolves read with their death trigger;
- Garruk's 0 makes two Wolves; one dies, and Garruk goes from 5 loyalty to
  6, a Grizzly Bears beside it given nothing.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: a Wolf from the human's Garruk dies to
AI's Lightning Bolt, and Garruk gains a loyalty counter.

The full suite passes 17,517 tests plus one expected failure across 1,054
files. A fresh four-seat Practice game finishes in 178 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,214 to 9,215
served rows; its 4,550 executable buckets are unchanged.

This is the ninth of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
