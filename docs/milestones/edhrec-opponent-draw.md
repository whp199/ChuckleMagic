# EDHREC gaps through the opponent-draw triggers

The thirteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the triggers that watch
an opponent draw. Three cards, three rows, two of them in the top 300.

- **Razorkin Needlehead** — "Whenever an opponent draws a card, this
  creature deals 1 damage to them." The trigger compiled and never emitted:
  "them" named nobody the damage emitter could aim at. On a trigger, "them"
  and "that player" are the event's actor — the seat Sheoldred's "they lose
  2 life" already read — so the drawer takes the damage. A spell has no
  actor here and keeps its own arms.
- **Faerie Mastermind** — "Whenever an opponent draws their second card each
  turn, you draw a card." The draw event now carries the drawer's ordinal
  for the turn, the draw pattern admits the wording, and the matcher reads
  the ordinal off the payload — at emission, where the bus spreads it, and
  on a stacked item's re-match, where it sits under `payload`.
- **Orcish Bowmasters** — "When this creature enters and whenever an
  opponent draws a card except the first one they draw in each of their
  draw steps, this creature deals 1 damage to any target. Then amass Orcs
  1." One trigger on two events, each half with its own scope (the listener
  itself entering; an opponent's draw that is not the first of their draw
  step, a flag the game's draw stamps on the event). "Amass Orcs 1" is one
  applier (`AMASS`): put the counters on an Army you control, minting a 0/0
  black Zombie Army first when there is none, and the Army becomes an Orc
  Army too; the counters go through the CR 614.1c layer. The any-target
  damage is ANNOUNCED as the trigger is stacked — an AI seat's announcement
  pass picks it, a human is asked through the table's target picker — and
  the amass rides whichever target was announced.
- **Two bus corrections underneath.** The draw observer now asks the
  matcher for a listener whose clause carries a qualifier, or it stacked a
  phantom trigger for the enactor on every draw that did not qualify; and
  the inline compiled-trigger match now sees the whole event payload, as
  every other match site does — without it a qualified trigger could never
  apply inline and was stacked for the enactor instead.

The implementation follows [CR 603.3d, 701.47 and 121.1](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **10 new behavioral tests** cover Needlehead's "them" aiming at the
  drawer (and nothing without an actor), Mastermind's ordinal on the event
  and in the matcher (never the listener's own draws), Bowmasters' compound
  reading two events with the draw-step exception and carrying the amass
  rider through the decision predicate and the emitter; through the bus,
  an opponent's draw costing the drawer 1 inline while my own does not, the
  second draw only drawing me a card, the game's draw stamping the ordinal
  and the draw-step flag, an AI seat's Bowmasters announcing a target on a
  qualifying draw, shooting and amassing an Orc Army that grows to two
  counters on the next, a human controller asked to announce the target
  and the announced damage amassing, Doubling Season minting two 0/0
  Armies with doubled counters on one while the other dies to state-based
  actions, the enter half announcing and amassing on entry, and at four
  seats the compound reading each opponent and never the listener's seat.
- **Four real-browser cases** (`scripts/drive-opponent-draw.mjs`,
  `scenarios/opponent-draw.json`): the human draws with two Sensei's
  Divining Tops in its main phase — the practice opponent's Needlehead pings
  it once per draw, its Faerie Mastermind draws it a card on the second draw
  only, its Orcish Bowmasters announces a target on each draw, shoots, and
  amasses an Orc Army that grows to two counters; then the human's own
  Bowmasters enters, the human picks the opponent's creature in the target
  picker, the shot marks it, and the human amasses.
- The full suite passes **9,146 tests plus one expected failure across 479 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **109 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and four fallbacks in its 1,058-line log, all on a precon seat's Wulfgar of Icewind Dale attack trigger, a shape untouched here.
- The cached top 1,000 is **818/1000 executable card buckets** (from 816) and **1460/1773 served effect rows** (from 1457), 264 cards with unserved rows (from 266): Orcish Bowmasters and Razorkin Needlehead became executable, and Faerie Mastermind's trigger row is served. The seven presets and the merged
  corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Razorkin Needlehead's "first strike during your turn" is a conditional
  keyword the statics vocabulary does not read; the row stays refused.
- Amass on a board with two Armies grows the first the scan finds rather
  than asking which; the choice is the controller's by the rules.
