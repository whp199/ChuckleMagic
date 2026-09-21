# EDHREC cluster 107 — the shared searches

Four cards whose search the rung could not place: a search every player
makes, a search for any number of cards, a search followed by a hand-over,
and a search that reads two zones.

**Field of Ruin** (rank 706): "Destroy target nonbasic land an opponent
controls. Each player searches their library for a basic land card, puts it
onto the battlefield, then shuffles." The second sentence compiles to the
search atom addressed to every player, and the search rung walks the live
seats in APNAP order. A seat the engine answers for searches by policy
through a new mutation, so that its search can ride a human's own search
request as a pre-atom — the table applies a rung's request and never its
state — after the destruction the removal rider already carried; with no
human at the table the policy searches resolve inline. The policy is the
one the rung's inline search has always used (lands prefer a name not
already on the field), now in one module the rung and the applier share.

**The World Tree** (rank 862): "Search your library for any number of God
cards, put them onto the battlefield, then shuffle." "Any number of" is a
count the filter parser strips and the search parser keeps as an amount; a
human's picker slot is sized to the legal cards in the library, a seat the
engine answers for takes every one. God joins the tutor vocabulary.

**Wishclaw Talisman** (rank 723): "This artifact enters with three wish
counters on it" was refused by the entry seeder's name guard — "wish" begins
"Wishclaw" — which now compares the counter type to the name's first word.
"An opponent gains control of this artifact" is an after-search effect: the
opponent is the controller's choice, settled before the search opens (a
human's question parks with the item on the stack, as the rung's other
player choices do; a seat the engine answers for hands it to its weakest
opponent; the sole opponent at two seats needs no question), stamped on the
atom, and applied once the tutored card is in hand. "Activate only during
your turn" was already read.

**Finale of Devastation** (rank 611): "Search your library and/or graveyard
for a creature card with mana value X or less and put it onto the
battlefield. If you search your library this way, shuffle. If X is 10 or
more, creatures you control get +X/+X and gain haste until end of turn." The
mana-value cap now ends at "and" as well as at punctuation (it had read
through to the verb); the graveyard is a second pool for the same pick — a
human's picker offers the graveyard's cards beside the library, badged, and
the completion lifts a pick out of whichever zone held it; a seat the engine
answers for takes the biggest legal creature from either. The threshold pump
is the spell's own X gated on the printed minimum and rides after the search,
so the fetched creature is pumped too; below the threshold it logs and grants
nothing, and an empty board before the search is no longer a refusal.

**Last March of the Ents** (cluster 106) was served and scored dead: the
per-ability measure had not been taught the draw-then-put shape. Report
fix only.

Eighteen tests: each compile whole; Field of Ruin at a table the engine
plays alone (the land dies, four seats fetch) and with a human (the request's
pre-atoms carry the destruction and the three policy searches, applied
before the picker); a seat with no basic finds nothing and shuffles; The
World Tree's policy and each engine seat taking both Gods, the human's slot
sized to two; the Talisman's three counters, its two-seat hand-over, the
pod's weakest-opponent policy and the human's parked choice re-entering
stamped; Finale's library pick at X=3 with no pump, its graveyard pick at
X=10 with +10/+10 and haste on the fetched creature, and the human's
graveyard pick through the completion.

Driven in the browser through the real controls
(`scripts/drive-shared-searches.mjs`, `scenarios/shared-searches.json`): the
human's Field of Ruin (the three engine seats' basics on the board before the
picker opens), The World Tree (both Gods through one picker), Wishclaw
Talisman (the opponent chosen, the card tutored, the Talisman handed over with
two counters left) and Finale at X=10 (the graveyard cards badged in the
picker, the Behemoth taken from the graveyard, the board at +12/+12 with
haste — Finale's ten and the Behemoth's own entry trigger).

The fixed audit after cluster 107: 964 executable buckets, 1,754/1,830
served rows, 57 gap cards (962 / 1,748 / 62 after cluster 106); the seven
presets and the supplied corpus are unchanged, with no regressions.

Harness: `src/engine/__tests__/edhrec-shared-searches.test.js`.
