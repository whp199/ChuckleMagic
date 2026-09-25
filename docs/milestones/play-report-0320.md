# The 0.32.0 play report — a parked queue, and the opponent's reanimation

A four-seat game on 0.32.0 froze in an engine seat's main phase. The freeze
was reproduced from the game's debug capture and then through the real table
before it was fixed. Alongside it: The Beamtown Bullies' ability, which
resolved as something other than what it prints, and Illusionist's Bracers,
whose copy did not compile.

**The freeze.** An engine seat asked its model for its main phase; while the
request was in flight the human activated an ability, so the plan arrived
with something on the stack and parked behind it (the busy-stack guard, which
waits for the resolution to wake it through `resumeAiQueueIfIdle`). The
ability resolved through the graveyard pick — and the pick's completion was
the one answering handler that never called `resumeAiQueueIfIdle`. The seat
stayed flagged executing with its plan parked; the priority loop answered
"queue owns it"; the phase automation will not ask a seat with a parked queue
for a fresh decision; nothing was on the stack and no question was open. The
game sat there until it was abandoned. The may-gate and pay-gate answers had
the same omission.

- The pick's completion, its close (which now logs "returns nothing"), the
  may-gate and the pay-gate answers resume a parked queue.
- The graveyard pick gates the priority loop (`COMPONENT_PROMPTS` `gates`):
  the resolution that opened it is not over until it is answered. Ungated, the
  loop walked an engine seat's turn on while the human was still choosing.
- **The backstop.** After every commit, Tabletop looks for a queue nothing
  will wake: entries parked, no run in flight, no wake-up armed, an empty
  stack and no question open anywhere. It arms the resume through the same
  single slot (a no-op when a handler already armed it) and records the rescue
  in the debug capture. An executing flag with an empty queue and no run is
  cleared the way `resumeAiQueueIfIdle` clears it.

`scripts/drive-opponent-reanimation.mjs` casts Necromancy at instant speed in
an engine seat's main phase with that seat's plan parked, and answers the
pick in the modal: the seat's parked pass runs and the turn walks on. Against
the 0.32.0 Tabletop the same drive times out waiting for that pass.

**The Beamtown Bullies.** "{T}: Target opponent whose turn it is puts target
nonlegendary creature card from your graveyard onto the battlefield under
their control. It gains haste. Goad it. At the beginning of the next end
step, exile it." The generic reanimation entry claimed the ability wrapper on
its "puts … creature card from your graveyard onto the battlefield" and
returned the card to its OWNER's battlefield with haste, goad and the exile
dropped: the over-claim direction, a card that looks like it works.

- `engine/opponentReanimationShape.js` reads the whole sentence group as one
  rung-only atom, `opponentReanimate`. The graveyard card is the ability's
  target, chosen at activation from the activator's own graveyard and followed
  as that object (a card that left and came back is a new object). The player
  is the opponent whose turn it is — at most one seat — so it is never asked:
  the atom hoists an activation condition (`activeOpponentTarget`) that
  `validateCosts` enforces on every surface, and a hexproof opponent cannot be
  the target.
- `engine/opponentReanimation.js` re-checks both targets as it resolves and
  puts the card under that opponent's control through the put riders Sneak
  Attack's put already uses: `putHaste`, and a delayed exile keyed to this
  object at the next end step (into its owner's exile). The goad is the
  activator's, until the activator's next turn.
- The reanimation entry refuses a recursion sentence that reads "under their
  control"; in the cached card pool that is the Bullies alone.

**Illusionist's Bracers.** "Whenever an ability of equipped creature is
activated, if it isn't a mana ability, copy that ability. You may choose new
targets for the copy." Battlemage's Bracers' paid copy was served; the free
form did not compile. `equippedAbilityCopyOf` reads both — the free copy is
not optional, so only its targets are asked. With the Bullies the copy takes
another creature card: the opponent gets two.

The drive's second board activates the Bullies wearing the Bracers in an
engine seat's main phase: the legendary creature card is not offered, the
copy asks only its target, the seat takes both creatures hasty and goaded
(they attacked another opponent, not the goader), its parked plan resumes,
and both are exiled into the human's exile at the end step.

**Not done.** Most of the drawback creatures an ability like the Bullies'
exists to hand over are still unserved: Ebonblade Reaper's halving triggers
and morph, Phyrexian Negator's sacrifice, Eater of Days' skipped turns,
Bronze Bombshell's control trigger, the opponents' puts of Tempting Wurm and
Hunted Wumpus, Worldgorger Dragon, Master of Cruelties, Breaker of Armies,
Leveler and Inverter of Truth among them.
