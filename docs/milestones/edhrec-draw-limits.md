# EDHREC draw limits and draw-dependent payoffs

Narset, Parter of Veils limits each opponent to one actual draw per turn.
The draw loop checks the prohibition before replacements and empty-library
losses; earlier draws count even when Narset arrived later. Phased, silenced,
removed, and eliminated sources impose no limit. Optional draw instructions
that cannot be performed are declined, including Mask of Memory's draw-two
and discard. These interactions follow the [War of the Spark release notes](https://magic.wizards.com/en/news/feature/war-spark-release-notes-2019-04-19).

Narset's loyalty ability pays two loyalty, looks at four cards, optionally
reveals and takes a noncreature nonland card, and randomly bottoms the rest.
Cards below those four keep their order. Taking the card is not a draw. Human
and AI filters agree, and the executor itself now rejects a second loyalty
activation that turn alongside the existing validator.

Cut a Deal resolves opponents' draws in APNAP order, then counts the opponents
whose actual draw ledger advanced. A doubled draw counts once; a prohibited
or replaced draw counts zero. Its continuation waits through first-draw reveals
and empty-library replacements, with exact capture/restore support. See the
[Commander Legends: Battle for Baldur's Gate release notes](https://media.wizards.com/2022/wpn/w22/EN_MTGCLB_ReleaseNotes_04282022.pdf).

Validation: 18 new behavioral tests, 96 focused tests, and five real browser
scenarios. The full suite passes 9,621 tests plus one expected failure across
512 files. Lint and build pass with standing warnings. The fixed corpus has
880 executable card buckets and 1,547/1,764 served effect rows; 176 cards retain
gaps. Version remains 0.14.0; no release has been cut.
