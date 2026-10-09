# EDHREC cluster 473 — Compleated

Compleated (CR 702.150): "{G/P} can be paid with {G} or 2 life. For each
{G/P} paid with life, this planeswalker enters with two fewer loyalty
counters." Served for Vraska, Betrayal's Sting and Nissa, Ascended Animist,
with Nissa's other abilities:
- "+1: Create an X/X green Phyrexian Horror creature token, where X is
  Nissa's loyalty.";
- "−7: Until end of turn, creatures you control get +1/+1 for each Forest
  you control and gain trample.".

**Reads.** A cast records how many Phyrexian symbols it paid with life, on
both the human's and an engine seat's payment. A compleated planeswalker
enters with two fewer loyalty counters for each, and the record is used up
as it enters. "Nissa's loyalty" is a count of the source's loyalty
counters, read as the ability resolves. The −7's count of Forests is read
as it resolves, then the trample grant.

**Validation.** 12 focused tests at three engine seats:
- Nissa entering with 7 loyalty paid in mana, and with 3 once 4 life pays
  for both {G/P}, the record gone;
- Vraska, Betrayal's Sting entering with 4 loyalty with its {B/P} paid with
  life;
- Nissa's +1 at loyalty 3 making a 4/4 Phyrexian Horror;
- Nissa's −7 with three Forests: Grizzly Bears at 5/5 with trample.

The browser drive `scripts/drive-keywords-469-478.mjs` (scenario
`keywords-469-478`) adds one flow: the human casts Nissa with five mana,
pays 4 life for both {G/P}, and she enters with 3 loyalty.

The full suite passes 17,378 tests plus one expected failure across 1,030
files. A fresh four-seat Practice game finishes in 285 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,628 to 5,629 served
rows (Nissa, Ascended Animist); the fixed top 1,000, the presets and the
supplied corpus are unchanged. The top 5,000 goes from 9,179 to 9,183 served
rows; its 4,540 executable buckets are unchanged.

Not yet served: Vraska, Betrayal's Sting's −2, which turns a creature into
a Treasure.

This is the fifth of ten clusters toward 0.88.0. Arbitrary valid Commander
deck support remains in progress.
