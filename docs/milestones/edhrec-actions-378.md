# EDHREC cluster 378 — Scry, proliferate, token and tap payoffs

Payoffs whose event the engine never raised:
- Matoya, Archon Elder: "Whenever you scry or surveil, draw a card.";
- Ezuri, Stalker of Spheres: "Whenever you proliferate, draw a card.";
- Staff of the Storyteller: "Whenever you create one or more creature tokens,
  put a story counter on this artifact.";
- Treebeard, Gracious Host: "Whenever you gain life, put that many +1/+1
  counters on target Halfling or Treefolk.";
- Kilo, Apogee Mind: "Whenever Kilo becomes tapped, proliferate.".

**Reads.** A scry or a surveil is now an event of the player who did it,
whether the engine seat's policy or the human's own order settles it (an
explore's look is not one). Each proliferate is an event too, before its
choices, so "proliferate twice" draws Ezuri's controller two cards. A batch
of tokens marks its first creature token, so "one or more creature tokens"
triggers once for the batch and not for a Treasure. "Put that many … counters
on target …" takes a target. Kilo's own tap, by its name, is recorded as it
happens, as the self-tap damage triggers are.

**Validation.** 15 focused tests at three engine seats:
- Matoya drawing for its controller's scry 1 and surveil 2, and not for an
  opponent's scry;
- Ezuri drawing two for two proliferates that grow a Grizzly Bears twice;
- Staff of the Storyteller's one story counter for two Soldier tokens, and
  none for a Treasure;
- Treebeard putting three counters on itself for 3 life gained;
- Kilo attacking and proliferating a Grizzly Bears' two counters to three.

The browser drive `scripts/drive-keywords-369-378.mjs` adds two flows:
- the human's Raise the Alarm giving Staff of the Storyteller one story
  counter;
- the human's Revitalize and Treebeard's three counters on itself.

The full suite passes 16,405 tests plus one expected failure across 935 files.
A fresh four-seat Practice game finishes in 181 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,398 to 4,400
executable buckets and from 8,890 to 8,895 served rows.

Not yet served: expend (Wandertale Mentor, Trailtracker Scout), Vexing
Puzzlebox's dice, Dream Devourer's foretell, Alandra's fifth card, and the
lord-granted triggers (Danny Pink, Dionus, Unctus).

This is the tenth and last cluster toward 0.78.0. Arbitrary valid Commander
deck support remains in progress.
