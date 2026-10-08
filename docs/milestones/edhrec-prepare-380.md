# EDHREC cluster 380 — Prepare

Secrets of Strixhaven's prepare cards: a creature whose card also prints a
spell. "This creature enters prepared." or "… this creature becomes
prepared. (While it's prepared, you may cast a copy of its spell. Doing so
unprepares it.)":
- Studious First-Year (Rampant Growth), Void Extrapolator and Theorix
  Metamage (Omit Variables), Emeritus of Woe (Demonic Tutor): enter prepared;
- Emeritus of Woe also at its controller's end step when two or more
  creatures died this turn;
- Grave Researcher (Reanimate): after its upkeep surveil, with three or more
  creature cards in its controller's graveyard;
- Scheming Silvertongue (Sign in Blood): in its controller's second main
  phase after they gained 2 or more life this turn;
- Harmonized Trio (Brainstorm): "{T}, Tap two untapped creatures you
  control: This creature becomes prepared.";
- Void Extrapolator's and Theorix Metamage's threshold.

**Reads.** A prepared creature carries the flag; while it does, its
controller's exile holds one copy of the spell, castable as any card
castable from exile is, for its own mana cost and with its own timing.
Casting the copy unprepares the creature, and the copy ceases to exist as it
leaves the stack. The copy goes with the creature if the creature leaves the
battlefield or changes control, and the state-based pass keeps the two in
step. A prepare card is its creature everywhere else: it costs its front
face, and a spell named in its full name ("Harmonized Trio // Brainstorm")
no longer resolves the creature or its ability as that spell. Threshold's "as
long as there are seven or more cards in your graveyard" holds its static.
A PREPARED badge marks the creature; a scenario saves and restores the
state.

**Validation.** 22 focused tests at three engine seats:
- the front-face cost, and no registry entry claiming the creature by the
  spell's name;
- Studious First-Year entering prepared, its Rampant Growth copy fetching a
  basic tapped, unpreparing it and ceasing to exist;
- an opponent unable to cast the copy, and the copy leaving with its creature;
- Emeritus of Woe preparing at two creature deaths and not at one;
- Grave Researcher preparing with three creature cards and not with two;
- Harmonized Trio tapping two creatures to prepare and casting its Brainstorm
  copy on an opponent's turn;
- Scheming Silvertongue preparing after 2 life gained, and its Sign in Blood
  copy drawing two;
- the threshold statics at six and seven cards.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Void Extrapolator entering prepared and their Omit Variables
  copy milling three;
- the human's Emeritus of Woe and their Demonic Tutor copy finding Hill Giant.

The full suite passes 16,449 tests plus one expected failure across 937 files.
A fresh four-seat Practice game finishes in 121 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,808 to 2,809 executable
buckets and from 5,542 to 5,545 served rows (Grave Researcher); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,404 to 4,407 executable buckets and from 8,904 to 8,918 served rows.

Not yet served: Stensian Sanguinist's "whenever that creature deals combat
damage to a player this combat", and the modal spells whose modes need two
targets or a search (Bushwhack, Decisive Denial, Abzan Charm).

This is the second of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
