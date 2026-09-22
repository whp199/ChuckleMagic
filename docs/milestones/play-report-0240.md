# Cluster 116 — the 0.24.0 play report

A four-seat game against three model seats on the 0.24.0 AppImage turned up
five failures. Each was reproduced from the game's debug capture and executed
against the unfixed tree before it was fixed.

**Rhystic Study's "Pay {1}" did nothing.** Every intervention tax — Rhystic
Study, Mystic Remora, Smothering Tithe and the compiled family (Esper
Sentinel) — carries its cost as the partial literal `{ generic: N }`. The
engine seats' path merged the empty parsed cost in by hand; the human's Pay
button handed the literal straight to the mana solver, which spread
`cost.hybrid` (undefined) and threw inside the click handler, so the modal
stayed open and only Decline worked. The solver now completes a partial cost
itself (`completeManaCost`), for every caller. A second defect sat beside it:
the answer handler looked the tax up in the hand-written registry only, so a
COMPILED tax (Esper Sentinel) found nothing and the request was cleared with
neither answer applied. The request now names its listener (`listenerId`) and
the handler compiles the tax back from that card when the registry has no
entry.

**Zombify and Unburial Rites "resolved with no legal targets".** A targeted
reanimation spell is resolved by the `reanimate` rung, which picks its card at
resolution — the human from a graveyard picker, the practice seat the most
expensive. A model seat names its target when it casts, and the fizzle gate
looked for that target on a BATTLEFIELD: every graveyard target read as gone,
so the spell fizzled even when the id was right. The gate now holds a
targeted reanimation spell to the pool its clause reaches (the caster's own
graveyard for "your graveyard", every graveyard for "a graveyard"), the rung
returns the named card when one was named, and the validator refuses a named
target outside that pool — and a cast with no creature card to target at all
(CR 601.2c). The model had named the card by NAME because the prompt listed
graveyards by name only; every graveyard card is now listed with its id, and a
reanimation spell in hand says to pass one.

**Priest of Fell Rites attacked instead of reanimating.** Its "{T}, Pay 3
life, Sacrifice this creature: Return target creature card from your
graveyard to the battlefield" is served, and was refused twice with "Choose a
legal target in the required zone." for the same missing ids. The refusal now
names the ids it would accept, and the ability listing points at the
graveyard section.

**Threefold Thunderhulk made no Gnomes.** "Create a number of 1/1 colorless
Gnome artifact creature tokens equal to its power" did not compile, and the
enactor's answer — the mutation list itself, a bare array — was refused for a
missing wrapper. The token parser now reads "a number of … tokens equal to
<X>" as the where-tail form said the other way round, through the same closed
X vocabulary ("its power" is the source's power, read live), and the enactor
accepts a bare mutation array.

**Deflecting Swat left an Archon of Cruelty trigger aimed at its caster.**
"You may choose new targets for target spell or ability" was served; the
redirect policy read the Archon's "target opponent sacrifices …, discards a
card, and loses 3 life" — one `opponentSequence` atom with no `target` field —
as neither harm nor gift, and so kept the target. The player-aimed harms
(`opponentSequence`, the punisher and mill-player atoms, random discard) and
any slot only an opponent may fill are harm now; a harm aimed at the seat
moves to the biggest threat among the seats it may reach, and a harm aimed at
someone else moves only to a bigger threat. The practice seat's protective
read uses the same polarity, so it now casts the Swat on its own.

The model's stack listing labelled every item "(Top of Stack)"; only the top
is now, the bottom says so, and a seat target reads as the seat — the viewing
seat as YOU — instead of a bare id.

Tests: `src/engine/__tests__/play-report-0240.test.js` (14: the solver's
partial cost, the tax request's listener and the compiled tax, the reanimation
target recognised, refused by name with the ids, returned by id, fizzled when
gone, carried by the executor, Unburial Rites' own pile against Reanimate's
any pile, Priest's refusal and its id, the Gnome count through the X
vocabulary on attack and entry, the Swat moving the Archon's trigger) and
`src/services/__tests__/play-report-0240-prompt.test.js` (3: the graveyard
ids, the stack labels, the bare enactor array). The two-seat prompt snapshots
change by exactly the graveyard section.

Driven in the browser through the real controls
(`scripts/drive-play-report.mjs`, `scenarios/play-report-0240.json`), five
scenes, three runs: the human clicks the modal's real Pay {1} into Rhystic
Study (a third land taps, no card drawn) and Decline into Esper Sentinel (its
controller draws); an engine seat's Zombify naming a card is refused with the
ids and the id returns that creature; the Archon's attack trigger aimed at a
practice seat is Swatted by that seat onto another opponent; Threefold
Thunderhulk attacks with three counters and makes three Gnomes.

Audits: the fixed top 1,000 and the seven presets are unchanged (973
executable buckets, 1,772/1,825 served rows, 41 gap cards); the supplied
corpus gains Threefold Thunderhulk's token trigger (520 → 521/586 rows), with
no regressions.
