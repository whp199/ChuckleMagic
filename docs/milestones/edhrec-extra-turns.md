# EDHREC cluster 122 — extra turns

CR 500.7: "Some effects can give a player extra turns. They do this by adding
the turns directly after the specified turn. If a player is given multiple
extra turns, the extra turns are added one at a time … The most recently
created turn will be taken first." Until now no extra-turn sentence compiled.
In the live top 3,000: Trouble in Pairs, Final Fortune, Time Warp, Rise of the
Eldrazi, Teferi, Master of Time, Nexus of Fate, Perch Protection, Temporal
Mastery and Time Sieve.

**The queue** (`engine/phases.js`, `services/gameEngine.js`). A waiting extra
turn is a record on `state.extraTurns` — its seat, who granted it, the source
— added at the front, so the newest is taken first. When a turn ends,
`upcomingTurn` takes the head of the queue: that seat's turn begins in the same
round, and the turn in progress is `state.currentExtraTurn`, which remembers
the normal turn the chain follows (`slot`, `slotSeat`). Once the queue drains,
the turn order resumes with the seat after the slot's seat — whoever took the
extra turns. A queued turn for a seat that has left the game is not taken.

**The clock.** Turns are ordered by a positional ordinal (round × seats + the
active seat's index). An extra turn keeps its slot's ordinal plus
`index / 4096`: strictly after the turn it follows, strictly before the next
normal turn. Normal turns keep their ordinals, so a duration computed before an
extra turn existed still names the turn it named — an impulse window "until
the end of your next turn", granted before an opponent's extra turn, still
lasts through your own next turn. The per-turn keys spelled from the round and
the active seat (the step-trigger latch, the once-per-turn and end-step keys of
a two-seat game, the table's step timers and response windows) carry an
extra-turn tag, so an extra turn of the same player in the same round is a new
turn: its upkeep triggers fire, its once-per-turn abilities reset. "Until your
next turn" grants and goads whose record names the seat end when that seat's
extra turn begins; an impulse window keyed to your next turn is not shortened
by an extra turn of yours — it runs on to your next normal turn.

**The sentences** (abilities.js):

- "Take an extra turn after this one" and "Take two extra turns …" — Nexus of
  Fate, Temporal Mastery (with its self-exile and miracle), Time Sieve, Rise of
  the Eldrazi, Teferi's −10, Capture of Jingzhou, Temporal Manipulation.
- "Target player takes an extra turn after this one" — Time Warp, Time
  Stretch, Beacon of Tomorrows: a player target at cast, the caster included.
- The riders on "that turn", folded onto the extra turn: "At the beginning of
  that turn's end step, you lose the game" (Final Fortune, Last Chance,
  Warrior's Oath) — a delayed trigger on the stack at that turn's first end
  step, its controller losing the game as it resolves; and "Skip the untap step
  of that turn" (Savor the Moment) — nothing untaps or phases in, though the
  turn still ends summoning sickness and "until your next turn" protection.
- "Gift an extra turn" (Perch Protection): the promised opponent takes an extra
  turn after this one; the promised half ("all permanents you control phase
  out, and until your next turn, your life total can't change and you gain
  protection from everything") compiles as Teferi's Protection's two atoms.
- Trouble in Pairs: "If an opponent would begin an extra turn, that player
  skips that turn instead" is read where a turn begins, and its compound draw
  trigger — an opponent attacking you with two or more creatures, drawing their
  second card each turn, or casting their second spell each turn — is one
  trigger on three events (the per-defender attack event now carries how many
  creatures attacked that player).
- Teferi, Master of Time: "You may activate loyalty abilities of Teferi on any
  player's turn any time you could cast an instant" — his loyalty abilities
  take instant timing, and his once-per-turn mark is given back at every
  player's untap step, so he may activate once in each turn.

**Every seat.** The human picks the target player in the cast choice ("Target
you" first); the phase tracker reads "Turn N · Extra turn" and the log
announces "--- Turn N (extra turn): …'s Turn ---". The engine seat aims Time
Warp at itself, never promises an extra turn as a gift, and holds a spell whose
extra turn ends in a lost game. A model seat is told in the phase header when
the turn is an extra one (and whether it ends in a loss) and which extra turns
are waiting; `ADD_EXTRA_TURN` is withheld from its mutations — turn structure
is the engine's alone.

Rise of the Eldrazi's "Target player draws four cards" draws for the caster:
its second target, a player, is not asked for beside the permanent.

Not read: Emrakul, the Promised End's control of a player, Expropriate's vote,
Ichormoon Gauntlet's granted loyalty abilities, Medomai's "can't attack during
extra turns", Lighthouse Chronologist's level up, and Nexus of Fate's (and
Blightsteel Colossus's) shuffle-instead-of-graveyard replacement.

Thirty-three tests (`src/engine/__tests__/edhrec-extra-turns.test.js`, fixture
`edhrec-extra-turns.json`): each printed shape and rider, the queue order, the
chain and its resumption, a departed seat's turn, Trouble in Pairs' skip and
its trigger on each event, the keys and the clock inside an extra turn, the
step timers, "until your next turn" grants and goads, Final Fortune's loss,
Savor the Moment's untap, Time Warp, Temporal Mastery and Perch Protection
resolving, Teferi's timing and untap reset, the engine seat's choices, the
validator, the prompt, the mirror and a scenario capture. Driven in the
browser through the real controls (`scripts/drive-extra-turns.mjs`,
`scenarios/extra-turns.json`), three scenes: the human casts Time Warp at
themselves and takes the extra turn, the tracker saying so, before the next
seat's turn; an engine seat casts Time Warp at itself and takes its extra turn;
the human's Trouble in Pairs skips an engine seat's extra turn.
