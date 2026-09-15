# EDHREC cluster 59 — hand-to-battlefield puts

Sneak Attack, Elvish Piper, Quicksilver Amulet and Through the Breach now
play their printed put. "You may put a creature card from your hand onto the
battlefield" is a decision (CR 603.3c), so the atom emits nothing and the put
rung (`src/engine/resolution.js`, helpers in `src/engine/handPuts.js`) asks
it: the human sees the hand pick over the creature cards in hand (declining
is an answer when the text says "may"), and the practice seat takes the
costliest card, the hardest hitter among equals — a put cheats mana, so the
card that costs most is the one worth cheating. The chosen card enters
through the applier's PUT_FROM_HAND with the pick named, so every entry rule
(triggers, landfall, as-enters choices) runs as it does for any arrival.

Sneak Attack's riders — "That creature gains haste. Sacrifice the creature at
the beginning of the next end step." — compile as riders folded onto the put
atom directly before them (a rider with no put before it re-reads as
unparsed, as the token riders do) and ride the put onto the ENTRY path
(`src/engine/mutations.js`): the permanent is stamped `putHaste` (read by
`hasKeyword`, the dash stamp's twin) and `putId`, and a delayed-departure
record names THIS object for a sacrifice at the beginning of the next end
step through the records dash and unearth use. A creature that left and came
back is a new object (CR 400.7) and stays; a put made in an opponent's turn
is sacrificed at that turn's end step. Elvish Piper's and Quicksilver
Amulet's puts carry neither rider. Through the Breach is the same put as a
spell: its "Splice onto Arcane" line is a casting option this engine does not
offer and now reads as a property line, so the spell's own text stands (the
same reading serves Desperate Ritual's "Add {R}{R}{R}"). The practice seat
activates Sneak Attack only in its own first main phase, for a creature that
hits for four or more, and the Piper or the Amulet for a four-drop or better.
Rules reference: [official Comprehensive Rules](https://magic.wizards.com/en/rules).

Twenty-nine focused tests cover the compile (the riders folded, refused
alone, the splice property, the spell escape), the practice pick, the put from
all four seats (the stamps, haste, the record, the end-step sacrifice with its
log line, the new-object case, the opponent's-turn case), the empty-hand
decline and the validator's acceptance, the human's hand pick with the riders
applied by Tabletop's pick handler, capture round trips, the practice
activation policy, Elvish Piper's rider-less put, Quicksilver Amulet's value,
and Through the Breach from every seat and as the human's pick. Four browser
cases play the human's activation and pick, the hasty attack and the end-step
sacrifice, the declined pick and the Piper's put, and the practice seat's own
Sneak Attack turn.

The full suite passes 10,699 tests plus one expected failure across 568
files. Lint/build pass with the standing warnings. All five precons retain
zero classified gaps across 353 unique cards. Sneak Attack, Elvish Piper,
Quicksilver Amulet and Through the Breach each audit 1/1 (none is in the
fixed top-1,000 list); Desperate Ritual, which is, moves from spellRefused to
spellExecutes. The shared top-1,000 and pod numbers are in the
[cluster 60 milestone](edhrec-graveyard-exile.md), landed in the same
checkpoint.

Kodama of the East Tree's conditional put ("a permanent card with equal or
lesser mana value"), Last March of the Ents' "any number of creature cards",
and Mox Diamond's entry replacement are outside this cluster.

Harnesses: `src/engine/__tests__/edhrec-hand-puts.test.js`,
`src/engine/handPuts.js` and `scripts/drive-hand-puts.mjs` with
`scenarios/hand-puts.json`.
