# EDHREC cluster 139 — the casualty ledger

Fumigate, Decree of Pain, Blood Money, Bane of Progress, Terastodon, Winds of
Abandon (and its overload), Settle the Wreckage, Starfall Invocation and Rise
of the Witch-king: effects that read what their own removal took "this way".
Noxious Gearhulk's life and Demonic Junker's counters, which were paid even
when the destroy failed, now read the same record.

## One record of what left

An effect's removal writes a ledger as it applies: every permanent that
actually left, as it last existed (`engine/lastKnown.js`): its power and
toughness with every anthem that applied, its type line, mana value, token
flag, controller, owner, the verb that removed it and where it went. A
permanent that survived was not taken: an indestructible one, or one saved by
a regeneration shield (unless the effect says it can't be regenerated). A
permanent that Rest in Peace exiled instead of dying WAS destroyed (Fumigate
counts it, as Culling Ritual always did), but it was not "put into a
graveyard this way" (Terastodon and Starfall do not count it). A destroyed
token was put into a graveyard, then ceased to exist.

The ledger belongs to one batch of mutations and is never passed down: a
death trigger resolving in the middle of a wipe, state-based actions or a
nested count start their own, so nothing they remove is counted. When the
batch pauses (a draw's reveal, an entry choice, a human's question), the
count still to come carries the records it reads.

## The counts

"You gain 1 life for each creature destroyed this way" (Fumigate), "Draw a
card for each …" (Decree of Pain), "For each nontoken creature destroyed this
way, you create a tapped Treasure token" (Blood Money) and "Put a +1/+1
counter on this creature for each permanent destroyed this way" (Bane of
Progress) are read as the effect applies, from the removal printed before
them in the same ability. The phrase is not part of the shared count
vocabulary: a sentence that reads it anywhere else, or with no removal before
it, is unparsed.

## Per controller, and after an exile

- Terastodon: "you may destroy up to three target noncreature permanents. For
  each permanent put into a graveyard this way, its controller creates a 3/3
  green Elephant creature token." One announced target session; each
  controller of a permanent that reached a graveyard makes its Elephants.
- Winds of Abandon: one target is Path to Exile with a search that is not
  optional. Overloaded, each creature its caster does not control is exiled
  and each opponent fetches a tapped basic land per creature it lost.
- Settle the Wreckage aims at a player: that player's attacking creatures are
  exiled and that player may fetch that many basic lands.

An exile cannot fail, so the searches are sized before the human's search
opens.

## Returns

- Starfall Invocation, the gift promised: a creature card of the caster's own
  that the wipe put into their graveyard returns under their control. The
  human picks when there is a choice; an engine seat takes the biggest.
- Rise of the Witch-king: each player sacrifices a creature; if the caster
  sacrificed one, they may return another permanent card from their
  graveyard. The return rides the edict's seat-by-seat walk.

## Game bugs fixed

- Noxious Gearhulk gained the target's toughness before the destroy was
  tried: a Darksteel Colossus paid out eleven life. It now pays only for a
  creature it destroyed, at its last toughness.
- Demonic Junker grew for an own creature that survived its destroy.
- An overloaded Damn destroyed ONE creature: a named registry entry matched
  its printed "destroy target creature" before the overloaded text was read.
  An overloaded spell now always resolves as its mass form.

## The three seats

- The practice seat casts a sweep (an untargeted spell's wipe, or a
  permanent's entry wipe such as Bane of Progress) only when it takes more
  from the table than from itself, its payoff counted: a card per draw, a
  quarter per life, half per Treasure or counter. The seat used to cast a
  Wrath into its own three creatures against one. The sweep is read with the
  wipe applier's own filter (`wipeTakes`), not a whole resolution.
- It aims Terastodon only at an opponent's nonland permanent of mana value 4
  or more (each target becomes its controller's 3/3), never at lands.
- It holds Settle the Wreckage for an opponent's attack and casts it, in that
  combat, at the player attacking it — only against a real attack (two Bears,
  or one five-power creature) and only at a player it may target.
- It promises Starfall's gift only when one of its own creature cards would
  come back.
- A model's proposed removal can no longer carry the engine's ledger key or
  the wipe riders (Deadly Tempest's life, Culling Ritual's mana).

## Also

"You don't control" in a wipe is every other seat. That also serves
Vandalblast's overload and Plague Wind. The audit now credits a gift-gated row
only when its promised form does something too.

## The review

Three reviewers (the ledger, the parser and audit, the seats) found:

- the overloaded Damn above, and Vandalblast's overload (newly offered) with
  the same single-target resolution;
- the engine seat's Terastodon aimed at opponents' lands, handing them
  Elephants;
- the sweep veto costing a whole resolution per decision (up to three
  seconds on a busy board), and blind to Decree of Pain's draws and Blood
  Money's Treasures;
- Settle spent on a lone 1/1, or aimed at a player with hexproof;
- a count bound to the last removal of any kind rather than the one it
  names, keys shared by two abilities of one source in one batch, a count
  nested in a condition that parsed and did nothing, and "For each …, you
  create" swallowing a condition — no card prints these shapes, all closed;
- a hand-edited save could put any card type into the return's pattern;
- the engine seat returning an Aura with nothing to enchant, a gift promised
  with only an indestructible creature at risk, a Lander token counted as a
  land, and log wording.

All are fixed with tests. The audit also demotes Wildfire Howl (not in the
top 3,000): its promised form does not parse, so a promised cast fizzles.

## Not done

- A creature's stats read after a sacrifice cost or a resolution-time
  sacrifice (Fling, Birthing Pod, Neoform, Disciple of Bolas): cluster 140.
- "That many" after a count of cards moved in the same effect (Scapeshift,
  Dark Deal, Winds of Change, Teferi's Puzzle Box).
- The practice seat and the model never cast a spell overloaded.
- Blasphemous Act and the other mass-damage sweeps are not weighed by the
  practice seat's veto.
- Wildfire Howl's promised form ("… 1 damage to any target and 2 damage to
  each creature").

## Validation

12,206 passing tests plus one expected failure across 664 files (41 new).
The live top 3,000 reads 2,372/3,000 and 4,692/5,935 (+9 cards, +9 rows, no
regression); the fixed top 1,000 is unchanged at 976/1,000 and 1,781/1,825;
the supplied corpus gains Terastodon (294/310, 533/586); the presets are
unchanged. Seven scenes were driven through the table
(`scripts/drive-casualties-139.mjs`). Four-seat Practice pods passed in 79 s,
100 s and 106 s with no stalls, refusals or fallbacks.
