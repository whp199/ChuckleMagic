# EDHREC cluster 454 — Taps that hold

Tamiyo, Field Researcher's −2: "Tap up to two target nonland permanents.
They don't untap during their controller's next untap step.".

**Reads.** The counted-target tap (Elder Deep-Fiend's cast trigger,
cluster 245) reads "They don't untap during their controller's next untap
step" after it, the flag riding each tap. On an activation the targets are
announced with it, up to two nonland permanents (the untap of cluster 334
has the same session, mirrored); an engine seat picks an opponent's most
valuable untapped ones, never a land or its own.

**Validation.** 7 focused tests:
- the −2 read with its kept-tapped flag and its own target spec;
- an opponent's Sol Ring and Hill Giant tapped and marked to skip their
  next untap, Tamiyo at 2 loyalty (three engine seats);
- an engine seat's picks: the opponent's Serra Angel and Hill Giant, not
  their Island, their tapped Sol Ring or its own (three engine seats).

The browser drive `scripts/drive-keywords-449-458.mjs` (scenario
`keywords-449-458`) adds one flow: the human's −2 taps AI's Sol Ring and
Hill Giant, which skip AI's next untap step; the Island is untouched.

The full suite passes 17,255 tests plus one expected failure across 1,011
files. A fresh four-seat Practice game finishes in 135 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,627 to 5,628 served
rows (Tamiyo, Field Researcher); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,155 to 9,156 served
rows; its 4,531 executable buckets are unchanged.

Not yet served: Tamiyo's +1, which draws a card until her controller's next
turn whenever either chosen creature deals combat damage.

This is the sixth of ten clusters toward 0.86.0. Arbitrary valid Commander
deck support remains in progress.
