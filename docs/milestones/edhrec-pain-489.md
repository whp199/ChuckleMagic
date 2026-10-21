# EDHREC cluster 489 — Pain for all

Pain for All: "When this Aura enters, enchanted creature deals damage equal
to its power to any other target."

**Choice.** The power damage of Terror of the Peaks' trigger (0.6.0 E7b)
reads an Aura's entry: the creature it enchants as the trigger resolves
deals damage equal to its power, and is not among the targets. The human
chooses the target; an engine seat chooses as for Terror of the Peaks.
With "Whenever enchanted creature is dealt damage, it deals that much
damage to each opponent", every line of Pain for All is served.

**Validation.** 5 focused tests at three engine seats:
- the entry read with the enchanted creature as the source of the damage;
- Pain for All on Craw Wurm: 6 damage to an opponent, none to its
  controller or the Wurm;
- the human offered every other target, never Craw Wurm itself.

The browser drive `scripts/drive-keywords-489-498.mjs` (scenario
`keywords-489-498`) adds one flow: the human enchants Craw Wurm, which deals
6 to an opponent; the Wurm is not offered as a target.

The full suite passes 17,470 tests plus one expected failure across 1,046
files. A fresh four-seat Practice game finishes in 106 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,637 to 5,638 served
rows (Pain for All); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 9,204 to 9,205 served rows; its 4,545
executable buckets are unchanged.

This is the first of ten clusters toward 0.90.0. Arbitrary valid Commander
deck support remains in progress.
