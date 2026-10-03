# EDHREC cluster 291 — populate

Populate (CR 701.30: "create a token that's a copy of a creature token you
control") was unread, so every card that does it was dead:
- Rootborn Defenses: "Populate. Creatures you control gain indestructible
  until end of turn.";
- Nesting Dovehawk: "At the beginning of combat on your turn, populate.";
- Trostani, Selesnya's Voice: "{1}{G}{W}, {T}: Populate.";
- Determined Iteration: "At the beginning of combat on your turn, populate.
  The token created this way gains haste. Sacrifice it at the beginning of
  the next end step.";
- Druid's Deliverance: "Prevent all combat damage that would be dealt to you
  this turn. Populate.";
- Cayth, Famed Mechanist: "{2}, {T}: Choose one — • Populate. •
  Proliferate.";
- Growing Ranks: "At the beginning of your upkeep, populate."

**Populate.** The token is chosen as the instruction resolves: a human with
several creature tokens is asked which (a question that waits for its answer
and then finishes the rest of the ability, as bolster's does); an engine seat
copies its biggest, the newest of a tie; with none, nothing happens and the
log says so. The copy is the token's copiable values (tokens.js), and the
riders after it — "The token created this way gains haste", "Sacrifice it at
the beginning of the next end step" — ride the copy. A grant printed after
populate ("Creatures you control gain indestructible") reaches the copy.

Druid's Deliverance's "Prevent all combat damage that would be dealt to you
this turn" is read as the prevention its sibling already used.

**Validation.** 11 focused tests:
- the reads;
- at three engine seats: Rootborn Defenses copying the 2/2 Zombie rather
  than the 1/1 Soldier, both indestructible, and saying so with no token;
- at three engine seats: Growing Ranks at upkeep, Nesting Dovehawk at combat
  (and its counter for the new token), Trostani's activation and Cayth's
  populate mode;
- at three engine seats: Determined Iteration's hasty copy sacrificed at the
  end step, and Druid's Deliverance's prevention and copy;
- the human asked which of two tokens to copy, the copy made, and the
  instruction after it finished.

The browser drive `scripts/drive-keywords-289-293.mjs` adds one flow: the
human activates Trostani with a Grizzly Bears token and a Hill Giant token
out and picks the Bears in the populate question.

The practice AI now activates populate, and the new POPULATE verb is listed
among the appliers the language-model enactor may not use (the token is a
choice the engine asks of the human).

The full suite passes 14,709 tests plus one expected failure across
848 files. A fresh four-seat Practice game finishes in 138
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,732 to 2,733
executable buckets and from 5,385 to 5,386 served rows (Rootborn Defenses);
the fixed top 1,000, the presets and the supplied corpus are unchanged. The
top 5,000 goes from 4,080 to 4,084 executable buckets and from 8,248 to
8,255 served rows across the seven cards above.

Not yet served: incubate (Chrome Host Seedshark, Sunfall), the next batch.

This is the third cluster toward 0.62.0. Arbitrary valid Commander deck
support remains in progress.
