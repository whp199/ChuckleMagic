# EDHREC cluster 519 — Every mode of a Fungus and a Bow

Insidious Fungus: "{2}, Sacrifice this creature: Choose one — • Destroy
target artifact. • Destroy target enchantment. • Draw a card. Then you may
put a land card from your hand onto the battlefield tapped." Bow of Nylea:
"{1}{G}, {T}: Choose one — • Put a +1/+1 counter on target creature. • Bow
of Nylea deals 2 damage to target creature with flying. • You gain 3 life.
• Put up to four target cards from your graveyard on the bottom of your
library in any order."

**Reads.** Both resolve through the modal ability rung that already served
Cankerbloom (0.8.1): the mode is chosen as the ability resolves, the human
through the mode prompt and the click-to-target, an engine seat taking the
first mode it can act on. A mode a rung serves whole now resolves through
that rung: the Fungus's draw, then the land the human picks from the hand
after it (or none; an engine seat puts one), and the Bow's graveyard cards,
picked as it resolves, put on the bottom of the library in the order picked
with no shuffle (cluster 439's pick). "With flying" now restricts a target
(it restricted nothing: Plummet accepted a Hill Giant), so the Bow's 2
damage, and Sunset Strikemaster's 6, reach only fliers; a human's target
that does not fit the chosen mode is refused at the click and does nothing
as the ability resolves. An engine seat aims each mode by the aim policy:
the +1/+1 counter on its own creature, the destroy and the damage only at
an opponent's.

**Validation.** 25 focused tests at three engine seats:
- both abilities and every mode read, each mode with its own target;
- an engine seat destroys an opponent's Sol Ring, never its own; with only
  its own artifact and enchantment it draws and puts its Island tapped;
- the Bow's counter goes on its own Grizzly Bears, its 2 damage kills an
  opponent's Wind Drake beside a Hill Giant, and with no creature it gains
  3 life; Sunset Strikemaster is aimed at the Drake, the Giant refused;
- the human is asked for the mode, then the land after the draw; a
  creature named for the artifact mode, or the Giant for the flier, does
  nothing; four graveyard cards at most go to the bottom in the order picked;
- the same modes on a modal trigger, a modal spell or a "choose two"
  ability still refuse.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: the human sacrifices Insidious Fungus,
chooses the draw, draws Forest and puts it onto the battlefield tapped;
then Bow of Nylea's 2 damage refuses AI's Hill Giant and kills its Wind
Drake.

The full suite passes 17,738 tests plus one expected failure across 1,076
files. A fresh four-seat Practice game finishes in 196 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,858 to 2,859 executable
buckets and from 5,647 to 5,649 served rows (Insidious Fungus, Bow of Nylea);
the fixed top 1,000, the presets and the supplied corpus are unchanged. The
top 5,000 goes from 4,568 to 4,569 executable buckets and from 9,239 to 9,242
served rows.

This is the first of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
