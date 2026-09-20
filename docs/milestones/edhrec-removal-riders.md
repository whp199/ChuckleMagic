# EDHREC cluster 105 — the removal riders

Two spells whose removal was readable and whose rider refused the card.

**Tear Asunder** (rank 860) prints "Exile target artifact or enchantment. If
this spell was kicked, exile target nonland permanent instead." The kicked
sentence now folds onto the exile atom as its kicked target, and the spell's
target spec reads the fold off the cast card's `isKicked`: a hand card, and
every seat that never kicks, aims at an artifact or enchantment; a kicked cast
aims at any nonland permanent, and the stack card carries the flag so the
resolution exiles the creature it was aimed at. The human's kicker question,
which had been asked for Grow from the Ashes alone and by name, is now asked
for every printed Kicker line, before targets — because a kicked spell can aim
differently — with the card's own kicker cost and its kicked sentence in the
prompt.

**Sundering Eruption // Volcanic Fissure** (rank 750) prints "Destroy target
land. Its controller may search their library for a basic land card, put it
onto the battlefield tapped, then shuffle. Creatures without flying can't block
this turn." The destruction and the victim's optional search were already the
search rung's; the block lock was unparsed. "Creatures without flying can't
block this turn" compiles to a table-wide `cantBlock` grant for the turn that
skips every creature with the named keyword — the same grant "target creature
can't block this turn" makes — and the search rung now carries a mass grant as
a rider beside the removal riders: applied with the destruction before the
victim's search opens (a human victim's request carries both as its pre-atoms;
an AI victim fetches by policy after them). A grant that finds no creature to
mark emits nothing and is not a refusal, unlike a removal rider that emitted
nothing.

Thirteen tests: both compiles whole; the printed and kicked target specs; each
seat's kicked and unkicked casts; the grant's reach across seats; each seat
casting the eruption at another seat's land, with the land dead, the tapped
basic fetched and the ground unable to block while a flyer still can; and the
human victim asked after the land is gone and the lock is on.

The fixed audit after cluster 106: 962 executable buckets, 1,748/1,830
served rows, 62 gap cards (958 / 1,745 / 65 before clusters 105–106); the seven
presets and the supplied corpus are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-removal-riders.test.js`.
