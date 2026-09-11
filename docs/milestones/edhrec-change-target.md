# EDHREC gaps through the change-the-target rung

The fifth pass over the cached top 1,000's unserved rows: the spells that
point another spell somewhere else. "Change the target of target spell or
ability with a single target" (Bolt Bend; Imp's Mischief for spells only,
with its life loss) and "You may choose new targets for target spell or
ability" (Deflecting Swat) share one rung and one cast-time spec.

- **The spec.** The spell aims at the STACK exactly as a counterspell does
  (`counterFilter`, so the human's picker, the AI validator and the
  practice planner all treat it as a zone target); "with a single target"
  is a legality rule read off the item's own target count, "or ability"
  admits triggered and activated items, and a countered object is never
  legal. The human's cast path now judges a filtered stack target on the
  stack ITEM (abilities included when the filter admits them) and, with
  more than one legal object, opens the zone picker graveyard targets use —
  a counterspell facing two spells is chosen the same way. The AI cast
  validator checks a named stack target against the spec; an action naming
  none is still the executor's top-of-stack pick.
- **The rung** (`engine/changeTarget.js`). At resolution the original's
  target slots come from the copy rung's slot reader and the candidates
  from its candidate reader — the new target must be legal for the
  ORIGINAL as its controller cast it (CR 115.7), so a spell that says "an
  opponent controls" never lands on its own caster's permanent. One
  occurrence is changed per resolution, written with the copy rung's patch,
  and the becomes-the-target listeners hear it. The human chooses from a
  list (a keep option on the optional printing); the AI by polarity — harm
  to the most valuable target that is not its own, the original
  controller's permanents first, a gift home to its own most valuable
  permanent. A target that has left the stack fizzles the redirect; a
  target with nothing else legal resolves with the line and nothing
  changed. Imp's Mischief's life rider is applied after the change, sized
  by the spell still on the stack.
- **The practice opponent** casts a change-the-target spell in response to
  harm aimed at its permanent when the original has somewhere else to go.
- **Bolt Bend's discount** ("costs {3} less to cast if you control a
  creature with power 4 or greater") reads live power, and the printed
  line is a property of the spell rather than an effect.

The implementation follows [CR 115.7, 601.2c, 608.2b and 701.15](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **10 new behavioral tests** cover the compiled shapes and their riders,
  the stack spec's legality (single-target, spells-only, abilities,
  targetless, countered), Bolt Bend's live-power discount, the AI's
  redirect of harm at two seats and at four (the original controller's
  permanent before another opponent's, never back to the redirecting
  seat), the human's list and its answer, Imp's Mischief's life loss,
  Deflecting Swat's gift and its no-op on a targetless spell, the fizzle,
  the AI cast validator's stack binding and the practice opponent's
  response.
- **Two real-browser cases** (`scripts/drive-change-target.mjs`,
  `scenarios/change-target.json`): the practice opponent casts Feed the
  Swarm at the human's creature; the human casts Bolt Bend at it for {R}
  (one Mountain tapped, the discount) and the new-target modal sends it at
  a third seat's creature — the caster's own creature is never offered;
  then Imp's Mischief does the same and costs the human 2 life.
- The full suite passes **9,055 tests plus one expected failure across 471 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **132 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallback in its 1,112-line log.
- The cached top 1,000 is **798/1000 executable card buckets** (from 795) and **1425/1774 served effect rows** (from 1422; Bolt Bend's cost line
  left the count as a property), 296 cards with unserved rows (from 299):
  Deflecting Swat, Bolt Bend and Imp's Mischief became executable. The seven
  presets and the merged corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Redirect Lightning's additional cost ("pay 5 life or pay {2}") is a
  mana-or-life choice the cast flow does not pay, so the card refuses
  whole; Return the Favor's Spree modes and Hydroelectric Specimen's
  entry-time redirect to itself are other shapes.
- One target occurrence is changed per resolution; a spell with several
  targets is offered one change at a time.
- The candidates a spell admits are read as the original's spec reads
  them; an original whose target structure the copy rung cannot read is
  left to manual resolution.
