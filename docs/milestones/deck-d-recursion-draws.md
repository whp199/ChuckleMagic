# Deck D: recursion, draws and the land under everything

Nine more of deck D's unserved rows are printed behavior, again through shared
mechanisms rather than card entries.

**The mandatory mill-then-choose.** "Mill five cards, then return a creature
card from your graveyard to the battlefield" (Incarnation Technique and its
demonstrate copy; Tomb Fortress's activation behind its mana, tap and exile
costs) is a new rung, the mandatory twin of the may-gate that already served
Overlord of the Balemurk's optional return. The mill lands first and the pick
is made from the graveyard as it stands, so the milled cards are legal
choices (CR 608.2c). A human gets the graveyard picker straight away; an AI
seat takes the highest mana value; nothing to choose is the mill and a line.

**A counters-sized mill.** Out of the Tombs' upkeep puts two eon counters on
itself, then mills cards equal to the counters on it. The count is read when
the mill applies, after the counter placement and any Doubling Season have
landed; a source that left reads its last known count.

**Draw replacements (CR 614), read per draw event by the one draw loop.**
Out of the Tombs replaces a draw from an empty library with a creature card
returned from the graveyard, or the printed loss when there is none;
Laboratory Maniac (and Jace, Wielder of Mysteries' static) replaces it with
the win. Both park a resolution choice that an AI seat answers at once and a
human answers through the modal, then draw what the loop still owed and run
the batch the draw halted, the way the first-draw reveal already did. Phial
of Galadriel makes a draw with an empty hand two cards; Alhammarret's Archive
and Teferi's Ageless Insight make every draw but the draw step's first two
cards. A doubler applies to an original draw and never to the card it added
(CR 614.5). Nothing replaced is decked out.

**Life-gain doubling.** Phial's "twice that much life while you have 5 or less
life" and the unconditional "twice that much life" (Rhox Faithmender, Boon
Reflection, Alhammarret's Archive) are read by the same three writers the
prohibition uses: the applier, the lifelink hit writer and the combat ledger.
Each source applies once; the prohibition is asked first.

**A creature subtype exclusion on the wipe.** Liliana, Death's Majesty's −7
("Destroy all non-Zombie creatures") is read by the applier with the board's
statics, so a changeling is a Zombie and survives. Subtype exclusions are
allowed only on a creature head noun.

**A board-wide land type grant.** Urborg, Tomb of Yawgmoth (and Yavimaya,
Cradle of Growth) stamp their basic land type on every land on every field.
The type line and the mana rules both read it, so a Forest under Urborg taps
for black; a phased-out or silenced Urborg grants nothing.

**A zone-qualified entry trigger.** The enter event now names where the
permanent came from, stamped by the applier for the arriving card only, so
Flayer of the Hatebound's "whenever this creature or another creature enters
from your graveyard" fires for its own undying return, for a reanimated
creature, and for an opponent reanimating from that graveyard, and not for a
creature from hand or from someone else's graveyard. The existing power-sized
any-target rung deals the damage from the arriving creature.

The implementation follows [CR 608.2c, 614.1–614.5 and 704.5b](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **107 new behavioral tests** across five files cover every path above on
  four-seat boards with a two-seat regression beside each: the shapes and
  their coverage claims, AI and human resolution, empty pools, the demonstrate
  copy, Doubling Season, the draw-step helper, the parked human choice and its
  continuation, the loss and the win, the doublers' once-per-event rule, the
  wipe with a changeling and an indestructible creature, the land grant in the
  type line and the mana rules, and Flayer's five entry cases. Three older
  tests that pinned the replaced refusals now pin the served shapes.
- The full suite passes **8,976 tests plus one expected failure across 465
  files**. Lint and the production build pass with their standing warnings.
- **Three human browser cases** (`scripts/drive-deck-d-recursion.mjs`,
  `scenarios/deck-d-recursion.json`) pass through the real controls:
  Incarnation Technique's demonstrate question declined and its mandatory
  picker after the mill; Tomb Fortress's activation into the same picker and
  Flayer's any-target choice killing an opposing creature; Out of the Tombs
  replacing the draw step's draw from an empty library with a creature-card
  choice.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **92 seconds** with zero stalls or validator refusals; every game and
  chat-audit criterion passes. Its 1,061-line log records **no fallback at
  all**. Incarnation Technique resolved in play through the new rung three
  times in one turn — the original, the player's demonstrate copy and the
  opponent's — each returning a creature card after its mill.
- Deck D is **95/100 executable card buckets** (from 91) and **163/177 served
  effect rows** (from 154), with 11 cards retaining unserved rows (from 18).
  The merged corpus is **284/310 card buckets** and **500/576 effect rows**,
  59 cards with unserved rows (from 66). The cached top 1,000 is **783/1000
  card buckets** and **1384/1775 effect rows** (from 778 and 1378): Laboratory
  Maniac, Alhammarret's Archive, Teferi's Ageless Insight, Urborg and Yavimaya
  gained through the shared readers. The seven presets are unchanged; no card
  or ability regressed in any comparison.

Known limitations, recorded rather than claimed:

- A doubled draw that parks on the first-draw reveal or the empty-library
  replacement re-evaluates the doubler for the card still owed; for Phial that
  cannot re-apply (the hand is no longer empty), for Archive it could double
  once more. An edge of an edge.
- With both Laboratory Maniac and Out of the Tombs out, the win is taken; the
  affected player's choice of order is not offered.
- Deferred entries keep the origin zone; entries minted from nowhere (tokens,
  copies) carry none, which is correct.
