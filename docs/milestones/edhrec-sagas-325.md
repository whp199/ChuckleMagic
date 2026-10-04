# EDHREC cluster 325 — Saga chapters

Saga chapters that parsed but did nothing:
- One Ring to Rule Them All III: "Each opponent loses 1 life for each
  creature card in that player's graveyard.";
- Phyrexian Scriptures III: "Exile all opponents' graveyards.";
- The Mending of Dominaria III: "Return all land cards from your graveyard
  to the battlefield, then shuffle your graveyard into your library.";
- Dion, Bahamut's Dominant's Saga (Bahamut, Warden of Light) I and II: "Put
  a +1/+1 counter on each other creature you control. Those creatures gain
  flying until end of turn.";
- Jin-Gitaxias's Saga (The Great Synthesis) II: "Return all non-Phyrexian
  creatures to their owners' hands.";
- Summon: Leviathan I: "Return each creature that isn't a Kraken,
  Leviathan, Merfolk, Octopus, or Serpent to its owner's hand."

**Reads.** Each opponent's loss may be counted off their own graveyard.
"All opponents' graveyards" is each opponent's. A shuffle of the
graveyard after a return from it in the same ability is read as it
applies, so the returned lands stay on the battlefield. "Those creatures"
after a counter on each other creature are the same creatures. A mass
bounce may spare one subtype or a list of them. A grant to "each
creature you control" or "each other creature you control" now reaches
them: the grant read its "each" as a filter no creature passed, so every
such grant did nothing before.

**Validation.** 17 focused tests, most at three engine seats:
- the reads;
- One Ring's drain of 2 for one opponent's two creature cards and none for
  the others;
- Phyrexian Scriptures exiling an opponent's graveyard and not its own;
- The Mending of Dominaria's returned Forest and the Grizzly Bears
  shuffled into the library;
- Bahamut's counter and flying on its controller's other creature;
- the non-Phyrexian bounce sparing a Phyrexian, and Summon: Leviathan
  sparing an Octopus and itself;
- a human losing 3 to an engine seat's One Ring.

The browser drive `scripts/drive-keywords-324-328.mjs` adds two flows:
- the human's One Ring to Rule Them All reaches its third chapter at their
  main phase and drains the AI for its graveyard's two creature cards;
- the human's Summon: Leviathan returns the AI's Hill Giant and spares
  their Octoprophet.

The full suite passes 15,329 tests plus one expected failure across 882 files.
A fresh four-seat Practice game finishes in 121 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,227 to 4,228
executable buckets and from 8,512 to 8,517 served rows.

Not yet served: the other Saga chapters of the top 5,000 (The Eldest
Reborn's reanimation from any graveyard, Elspeth Conquers Death's return
and tax, Urabrask's burn, Fable of the Mirror-Breaker's rummage), each with
a shape of its own.

This is the second cluster toward 0.69.0. Arbitrary valid Commander deck
support remains in progress.
