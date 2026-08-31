# 0.6.2 — "Precon Truth" (SHIPPED 2026-08-23, milestone prefix G)

**THE SENTENCE REFUSAL — a guard, and it moves no number, which is the
honest result.** The preset figures below are unchanged by it.

A template's capture group takes the rest of the sentence, so a sentence
joining two effects lands entirely inside one atom's field. The atom runs its
first half and the rest is gone — silently, reported as a working card. This is
**0.6.0 E1's lesson one level down**: a claim that drops a sibling is not
coverage, and E1 applied it to statics while sentences went unchecked.

**Swept before written.** Every captured string field on every compiled atom
across the seven preset decks AND the playtest decks, looking for a
conjunction. **Nine hits, and they split five/four** — which is exactly what
makes this a discriminator rather than a ban on "and":

| Swallowed a clause — must refuse | Merely a list — must keep working |
|---|---|
| Alibou: `"any target and you scry X…"` | Plague Spitter: `"each creature and each player"` |
| Karazikar: `"…that player controls and goad it"` | Magmaquake: `"each creature without flying and each planeswalker"` |
| Palantír of Orthanc: `"Palantír of Orthanc and scry 2"` | Hornet Queen: `keywords "flying and deathtouch"` |
| Out of the Tombs: `"this enchantment, then mill cards…"` | |
| Y'shtola Rhul: `"…, then return it to the battlefield…"` | |

**The rule: a new clause starts with a subject pronoun or an effect VERB; a
continued list starts with a determiner or a noun.** The verb list is closed,
like every other vocabulary in that file, and grows by measurement.

**One place, at the atom-build site**, not inside each template — so a template
added later inherits the guard instead of having to remember it. Four unrelated
atom kinds reach it in the tests.

**Nothing was lost.** Y'shtola Rhul has a named registry entry, which outranks
the compiler, so refusing her text costs nothing. Plague Spitter still reads
2/2. Alibou and Karazikar were already unreachable, so the preset numbers do
not move at all — **the value here is that when an attack event is eventually
added, those two will refuse properly instead of firing half of themselves.**

---

**THE COMBAT-SCOPED CLUSTER — two of the four land, and the other two
uncovered a live bug that made three cards silently do nothing.**

| Deck | CARDS | ABILITIES |
|---|---|---|
| Golgari Elves (house) | 87.2% | **80.3%** |
| Simic Ramp (house) | 79.5% | **71.6%** |
| Lorehold Legacies | 64.6% | **64.1%** |
| Forces of the Imperium | 62.7% | **62.3%** |
| Mind Flayarrrs | 58.5% | **52.5%** |
| Draconic Rage | 57.3% | **59.9%** |
| Planar Portal | 52.0% | **50.0%** |

**`combatDamageBatch` — Grim Hireling and Grazilaxx.** The bus already had
`combatDamageToPlayer`, but it is SUBJECT-scoped: one firing per attacking
creature, with the listener asked about that creature. These two ask about the
BATCH — one trigger however many attackers connected — and no amount of
per-creature firing produces that. Driven: two attackers connect, exactly two
Treasures.

**Alibou and Karazikar were NOT given an attack event, deliberately.** Both
compile to an atom that has swallowed half the sentence:

- Alibou → `damage` with `amount: "X"` and `target: "any target and you scry X,
  where X is the number of tapped artifacts you control"`. The scry is gone.
- Karazikar → `tapTarget` with `target: "creature that player controls and goad
  it"`. The goad is gone.

Giving them an event would have made them fire and do a partial, wrong thing.
They are blocked by their COMPILER dropping a clause, not by a missing event,
and that is a different milestone.

**The live bug that fell out: `amount: "X"` became `CHANGE_LIFE` with NaN**,
which the applier's own `!amount` guard swallowed — so the card reported
executable and did **nothing**. A sweep of every preset for non-finite mutation
amounts found **three reachable cards** in that state: **Scourge of Valkas,
Chain Reaction and Magmaquake — two of them board wipes that have never dealt a
point of damage.** An amount the compiler cannot compute is not a number and no
longer becomes a mutation, so all three now read honestly as not executable.
That is what pulls Draconic Rage down 4 points and Lorehold 1.3, and it is the
pass condition, not a regression.

---

**THE MISSING EVENTS — six abilities that were already built and simply
unreachable now fire.** Orphaned triggers: **17 → 11**.

| Deck | CARDS | ABILITIES |
|---|---|---|
| Golgari Elves (house) | 87.2% | **80.3%** |
| Simic Ramp (house) | 79.5% | **71.6%** |
| Lorehold Legacies | 65.9% | **64.7%** |
| Forces of the Imperium | 62.7% | **62.3%** |
| Draconic Rage | 61.3% | **61.8%** |
| Mind Flayarrrs | 57.3% | **51.9%** |
| Planar Portal | 50.7% | **49.3%** |

Four events, each one CATALOG row plus one emission point:

- **`draw`** — Chasm Skulker, Psychosis Crawler. Fires PER CARD, so a spell
  that draws three triggers Psychosis Crawler three times.
- **`discard`** — Nath of the Gilt-Leaf and Wharf Infiltrator, the same event
  from opposite sides, so it is `observed` and each ability's own scope
  decides. The discarded CARD is the subject, which is what makes "a creature
  card" a real restriction instead of decoration.
- **`playFromExile`** — **Prosper's Pact Boon.** Driven end to end: his end
  step exiles a card, casting it from exile produces a Treasure. **The Planar
  Portal deck's whole reason for existing works for the first time.**
- **`tokenEnters`** — Marneus Calgar. Tokens never went through
  `enterBattlefield` (CREATE_TOKEN inserts them directly), so no etb event had
  ever fired for one; this is the first. Once per BATCH, which is what "one or
  more" means.

**One shared-function change:** `triggerScopeOf` now reads "whenever YOU …" as
own-side. Without it Wharf Infiltrator fell to `any` and would have fired on
the opponent's discards too — a trigger the card does not have.

**Eleven remain, and they are eleven separate problems, not one.** Each wants
its own event and most want more than that: "becomes the target of a spell an
opponent controls", "a source you control deals 5 or more damage", cycling,
"cards put into exile from your library and/or graveyard", "becomes untapped",
"at the beginning of your first main phase", and three combat-scoped variants
of triggers the bus has in creature-scoped form. There is no cheap batch left.

---

**THE AUDIT — the ability measure was audited against the engine, and both
measures came down.** Every number in this document above this line is
pre-audit. The corrected baseline:

| Deck | CARDS | ABILITIES |
|---|---|---|
| Golgari Elves (house) | 85.9% (67/78) | **79.5%** (93/117) |
| Simic Ramp (house) | 79.5% (62/78) | **71.6%** (96/134) |
| Lorehold Legacies | 65.9% (54/82) | **64.7%** (99/153) |
| Forces of the Imperium | 61.4% (51/83) | **61.7%** (100/162) |
| Draconic Rage | 61.3% (46/75) | **61.8%** (97/157) |
| Mind Flayarrrs | 54.9% (45/82) | **50.6%** (80/158) |
| Planar Portal | 50.7% (38/75) | **48.6%** (72/148) |

**The headline: 17 compiled triggers in the shipped decks can never fire.**
They parse, they emit, and no event on the bus reaches them — the Vrondiss bug
generalised. `classify` had been counting them as working cards since 0.3.3.
Two of them matter a lot:

- **Prosper's Pact Boon** — "whenever you play a card from exile, create a
  Treasure". **Planar Portal's entire Treasure plan has never worked.** G1 made
  Mystic Arcanum exile a card every end step, and playing it produces nothing.
  Prosper reads 2/3 now.
- **Chasm Skulker's "whenever you draw a card"** compiles to a clean
  ADD_COUNTER and there is no draw event at all.

`triggerReachable` lives in `events.js` and asks the CATALOG, per ability —
asking per card would have called Pact Boon reachable because Prosper's *other*
ability is an end-step trigger, which is exactly the mistake being caught.

**Three false NEGATIVES in the new measure, all found and fixed:**
1. **Squad counted twice and wrongly** — the compiled `Squad {2}` line scored
   dead while a synthetic row scored served, so six cards in Forces of the
   Imperium carried a phantom dead ability each.
2. **`Equip {0}` and "no maximum hand size"** read as dead; `equipment.js` and
   `handSize.js` own them. Asked by RUNNING the rung now, not by matching a
   phrase, so a rewording cannot make them dead again.
3. **"Enchant creature"** read as dead on every Aura; `auras.js` enforces it.

**And the real gaps the audit confirmed, for the next scoping pass:** the
`{R}: this creature gets +1/+0` pump does not compile at all (two cards);
Tainted Wood's "activate only if you control a Swamp" restriction **is not
enforced** — `isUsableManaSource` returns true either way, the same class as
0.3.1 B3's Cavern of Souls; and multikicker, evoke, miracle and basic
landcycling are all genuinely unserved alternative costs.

**`--abilities "<card name>"`** prints one card's breakdown, rung by rung. It
was written for this audit and is the tool for the next one.

---

**G6 — the per-ABILITY count. Added during execution, because the metric
flattered the engine four times in five milestones.** Not in the original plan;
it exists because G1, G3, G4 and G5 each ended with the same footnote — a card
counts once even when half of it is dead.

`coverage-report` now prints two numbers per deck. Steer by the second:

| Deck | CARDS | ABILITIES | gap |
|---|---|---|---|
| Golgari Elves (house) | 87.2% | **80.3%** | −6.8 |
| Simic Ramp (house) | 79.5% | **71.6%** | −7.8 |
| Lorehold Legacies | 68.3% | **65.4%** | −2.9 |
| Draconic Rage | 64.0% | **62.4%** | −1.6 |
| Forces of the Imperium | 62.7% | **60.1%** | −2.5 |
| Mind Flayarrrs | 58.5% | **51.9%** | −6.6 |
| Planar Portal | 53.3% | **50.0%** | −3.3 |

**The two HOUSE decks have the biggest gap, and that is the finding.** They
were tuned against the card metric over five releases, so they are the decks it
flatters most: Golgari Elves loses 6.8 points and Simic Ramp 7.8, against 1.6
to 3.3 for three of the five precons. Optimising for a number optimises for its
blind spot.

**It also produces the list the card metric could not: HALF-WORKING cards** —
counted executable, partly dead, sorted by how dead. Vrondiss 1/2 (Enrage,
exactly as G3 said), Captain N'ghathrod 1/3, Osgir 1/3, Space Marine Devastator
1/3. That list is a better roadmap than any bucket count, because every line on
it is a card already in a deck, already half-built.

**The recurring trap bit the new measure on its FIRST run**, which is the most
useful thing that happened here: it filed `Equip {0}` and "you have no maximum
hand size" as dead, because `equipment.js` and `handSize.js` own those clauses
and nothing had asked them. Both are asked now by RUNNING the rung rather than
by matching a phrase, so a rewording cannot silently make them dead again. That
is the eleventh time this project has been bitten by a measure not knowing
which rung owns a clause, and the first time the measure caught it the same day
it was written.

**`classify` is untouched.** The card number keeps its trend across every
release since 0.3.3; the ability number is new and starts here.

---

**G4 landed, and it was SIZED before it was built — which changed what it
was.** Mind Flayarrrs goes **47 → 48**, silent 24 → 23.

**The measurement inverted the plan's premise.** There are exactly four modal
abilities across the seven decks, and only **one** has modes the compiler can
read:

| Card | Deck | Blocked on |
|---|---|---|
| **Hullbreaker Horror** | Mind Flayarrrs | — both modes compile |
| Tectonic Giant | Draconic Rage | mode 2 is G1's shape plus a pick |
| Primaris Eliminator | Forces | mode 2 is a mass −2/−2 |
| Skemfar Shadowsage | Golgari Elves | both modes need "creature type in common" |

The other three are blocked on a **mode effect**, not on the plumbing. And
Hullbreaker's first mode targets a **spell**, which nothing in the targeting
flow could select — so the plumbing alone would have landed nothing at all.
That is why G4 shipped with stack targeting attached rather than as planned.

**Two pre-existing bugs fell out of it, both older than this milestone:**
- **"target nonland permanent" matched NO permanent.** `legalForFilter`
  scanned for a type word, and `nonland` contains `land`: the filter resolved
  to type `land`, then rejected every non-land for not being a land and every
  land for being one. Any card using that wording had been unable to find a
  legal target for several releases.
- **"target spell" was treated as "target permanent".** The type scan found no
  permanent type in "spell you don't control" and fell through to its
  permissive default, so that mode would have bounced anything on the board.
  Target specs carry a `zone` now, and `legalTargetsForSpec` reads it.

**The plumbing itself is two existing flows, not a new one:** the modes are
chosen through the `modal` request the spell rung already raises, and a chosen
mode that targets returns `handled: false` — the same reply E7's targeted
triggers use to hand the question to the ask-flow. A modal ability compiles as
a real `triggered` ability, because `matchTriggeredAbilities` finds triggers by
`kind` and a bare `modal` clause would have been unreachable from the bus no
matter how well its modes read.

Driven end to end: cast Ponder, Hullbreaker's trigger stacked, the mode prompt
offered both modes, choosing the permanent mode opened targeting with the right
banner, and Grizzly Bears went back to its owner's hand.

---

**G3 landed — and it found a bug that had Vrondiss draining his own
controller.** Draconic Rage goes **47 → 48**, exactly the +1 the post-G1 sizing
predicted. The number is not the point; the commander is.

**"Deal 1 damage to ITSELF" was hitting the player's life total.** Vrondiss's
dice ability compiled its target correctly — `target: 'itself'` — and then
`toMutations` emitted `CHANGE_LIFE` on the CONTROLLER, because it read every
damage target that was not an opponent or a player as "the controller". So the
deck's own engine card would have drained its controller one life per roll.
**Nothing could see it before G3, because the trigger had no event to fire on**
— the ability was compiled, emittable, and unreachable. Pinned as a test.

**Three separate things wear the name "dice":** the ROLL (`rollDie` beside
`shuffle` in gameEngine — one source of randomness, not two), the OUTCOME
TABLE it indexes, and the EVENT permanents trigger off. Only the third is what
Vrondiss needed.

**The table is assembled at CARD level, not inside a clause.** The rows print
as their own lines ("1—9 | Put a component counter on this artifact.") and so
compile as their own abilities; the roll and its consequences are separate
abilities that only mean anything together. **A table with a hole in it is
refused whole** — a d20 that does nothing on a 12 and reports success doing it
is worse than one the engine admits it cannot run.

**The roll is logged with its result BEFORE anything resolves off it.** That is
part of the rung, not decoration: a roll whose number never appears is an
outcome the player cannot check, and against an AI opponent that is
indistinguishable from cheating.

**Refused by name, each pinned:**
- **Chaos Channeler** — RETIRED in 0.7.3 S4: an impulse row is tagged
  (`selfImpulse`) and the dice rung hands it to the same `selfImpulseMutation`
  the G1 trigger rung uses, so it is never resolved as plain mutations —
  which was the reason this pin existed. The exiles join the 0.7.2 ghost hand.
- **Earth-Cult Elemental** — "each player sacrifices a permanent of their
  choice" needs a decision rung that does not exist. Still pinned.
- **Chaos Dragon** (compare rolls between players), **Maddening Hex** (damage
  equal to the result, then a random re-attach), **Barbarian Class** (a
  replacement that changes how many dice you roll).

**Vrondiss is half-fixed and this says so:** he rolls, he takes the damage, and
then nothing happens, because **Enrage still compiles to `unparsed`**. "Whenever
~ is dealt damage" has no event on the bus and the 5/4 token carries its own
embedded ability. That is the other half of this commander and it is a named
follow-up, not something G3 quietly delivered.

---

**G5 landed — and it is the first thing in 0.6.2 to move a PRECON.**
Forces of the Imperium goes **48 → 52 (57.8% → 62.7%)**, silent 23 → 19. Six
cards in that deck carry Squad and it was the single most common shape in it.

**+4, not +6, and that is the report being right.** Ultramarines Honour Guard
and Vanguard Suppressor were already executable through other rungs (a static
anthem and a combat-damage trigger), so squad did not buy them a second time.

**Squad has no IR clause to compile.** The whole meaning of the keyword lives
in reminder text, which the compiler strips, leaving `Squad {2}` and nothing
else. So it is read off the rules text like kicker — `getSquadCost` in
`rules.js` beside `getKickerCost` — rather than through the ability compiler,
and `repeatCost` repeats the parsed cost rather than multiplying a generic
number, so a coloured or hybrid squad cost would repeat its pips correctly.

**The count is chosen against the real solver, on both sides.** The player gets
a prompt offering only affordable counts, probed one payment at a time with the
same `solveManaPayment` that is about to charge them — counting untapped lands
would have offered a number that then failed to pay. The AI takes the most it
can afford without being asked, the same posture as the free-cast branch: more
bodies for mana it would not otherwise spend is not a decision.

**The trap, pinned:** the token copies deliberately carry no `squadCount`. A
copy was never cast, so it made no payments and creates nothing. Without that
one `delete`, a single Space Marine Devastator fills the board.

**KNOWN LIMIT, and it belongs to CREATE_TOKEN rather than to squad:** tokens
made this way do not fire their own ETB, so a copy of a creature with a
separate enters trigger — Devastator's "destroy up to one target artifact" —
does not repeat it. Changing how every token in the engine enters is not
squad's to do.

**Also stated: the +4 is per-CARD.** Devastator's squad works and its
Grav-cannon trigger may not; the card counts once either way. G1 hit the same
wall with Prosper, and it is the third time this milestone that the metric
cannot see half a card working.

Driven end to end: `{3}{W}` plus two squad payments charged as `{7}{W}`, all
eight lands tapped, two token copies on the battlefield.

---

**G2 landed — and it moved the HOUSE deck, which nothing else in this
milestone has.** Golgari Elves goes **66 → 68 (84.6% → 87.2%)**, silent 6 → 4:
Harald, King of Skemfar and Elvish Rejuvenator both work now. The precons are
unchanged, which is the honest result — Belisarius Cawl, the third card in the
plan's list, is refused (below).

**It is not the tutor rung wearing a hat, and that distinction is the work.** A
tutor sees the whole library and SHUFFLES; a look-pick sees exactly N cards and
the leftovers go to the BOTTOM while everything under them keeps its order.
Shuffling here would quietly destroy a scry or an Oracle of Mul Daya setup and
the player would have no way to tell. The picker is reused deliberately — same
modal, handed ONLY the N cards looked at, so nobody is offered the forty cards
underneath — and the completion handler puts the leftovers back rather than
replacing the library.

**Harald cost a change to a SHARED parser, and the existing suite caught the
first attempt.** His filter is "an Elf, Warrior, or Tyvar card" — two creature
types and a legend NAME — and `parseSearchFilter` accepted a list only if every
part came from one vocabulary. The first fix read names by capitalisation,
which broke the E3 test pinning that "a Lhurgoyf card" must still refuse:
Lhurgoyf and Tyvar are both single capitalised words, and there is no way to
tell an unrecognised creature TYPE from a legend NAME by shape. So `TUTOR_NAMES`
is a CLOSED list, like every other vocabulary here, and grows one measured card
at a time. Subtypes and names became one disjunctive pool (the printed filter is
one list); `types` and `basicOnly` stay conjunctive. Narrowed at BOTH consumers
— `matchesSearchFilter` and the picker's own `buildSelectableCheck` — because a
picker that disagrees with the engine offers a card the rung then refuses.

**Refused by name:** Belisarius Cawl. His count is the number of creatures
tapped to pay the cost, which the rung never sees. G1 already paid for learning
that an unread count resolves to a silent zero while reporting success.

**Two lines of copy were lying, and only the drive found them.** The reused
picker still said "Searching Library" and offered "Fail to Find (Shuffle
Only)". A look-pick never shuffles. They read "Looking at the Top of Your
Library" and "Take Nothing (All to the Bottom)" now. Driven end to end through
the real UI: Elvish Rejuvenator cast, picker opens on exactly five cards, the
sixth card (Command Tower) is untouched on top afterwards, Forest enters
tapped, four leftovers on the bottom.

---

**G1 landed the window — the machinery, Prosper, and one card in a shipped
deck.** 0.6.0 E12a's cast permission had no END; it does now. `engine/phases`
owns the turn ordinal (`turnNumber` counts ROUNDS, so the player's turn 3 and
the AI's turn 3 share a number and cannot be compared), the resolution rung
stamps an expiry, and `progressPhase` sweeps closed windows at the turn
boundary with a log line. `castableFromExile` — the one answer every read site
consults — refuses a lapsed window too, because a stamp can reach a read site
the sweep never saw (a match saved mid-window, a hand-built scenario).

**What moved: Prosper's Mystic Arcanum and Commune with Lava.** The presets go
39 → 40 on Planar Portal, and that +1 undersells it: **Prosper already counted
as executable before this**, because the report scores a CARD and his Pact Boon
half emitted while Mystic Arcanum — the ability the whole deck is built on —
did nothing. A per-card metric cannot see half a commander working.

**The bug this nearly shipped, caught by measuring rather than by the suite:**
`toCount` returns the STRING `'X'`, and Commune with Lava ("exile the top X
cards of your library") is in Planar Portal. Coerced to a number that is NaN,
which slices ZERO cards — the card would have reported `spellExecutes` and
exiled nothing, the exact over-claim this report exists to prevent. X is now
its own member of the shape, narrowed at every consumer: the spell rung reads
the stack item's X, and `decisionServedTrigger` refuses the X member outright
because a trigger has no X to read.

**Sized after G1, and the answer killed it as a milestone.** G1's writeup
called bare cast-keyword lines "a separate, measurable item" with reach beyond
G1. Measured across the seven presets, against the report's own keyword
vocabulary so the probe could not disagree with the thing it was sizing:

- **14** non-executing cards carry a cost-carrying keyword line
  (`Squad {2}` ×4, `Miracle {1}{W}` ×2, `Spectacle {R}`, `Bestow`,
  `Multikicker`, `Mountaincycling`, `Fabricate`, plus four dice lines).
- **2** are blocked by nothing else: **Light Up the Stage** (`Spectacle {R}`)
  and **Zephyrim** (`Squad {2}` + `Miracle {1}{W}`).
- Zephyrim's other two lines are Squad and Miracle, which are **not** no-ops —
  Squad makes token copies (that is G5) and Miracle is a real alternative cast
  mode. Treating either as nothing would be an over-claim, not a fix.

**So the true reach is one card.** Spectacle is the only keyword in this corpus
that is purely an alternative mana cost with no resolution effect, and honestly
no-opping it moves Light Up the Stage alone. That is a footnote, not a
milestone — fold it into whichever milestone is already touching the compiler
and do not build a general keyword-cost mechanism for it. **The other twelve
cards prove the keyword line is not what is stopping them.**

**The same probe re-sized G3 downward, unasked.** All four dice cards
(Chaos Channeler, Chaos Dragon, Earth-Cult Elemental, Maddening Hex) carry
**2–6 further unreadable clauses each**. Dice will make Vrondiss's own second
ability work — which is worth doing for the commander alone, the G1 lesson
again — but it will not move the deck percentage by itself, and the milestone
should say so before it is scoped rather than after.

**Still refused, by name, all pinned as tests:**
- **Light Up the Stage** — blocked on its `Spectacle {R}` line, which compiles
  to `unparsed` and poisons the card. Bare cast-keyword lines (Spectacle,
  Flashback) are a separate, measurable item and not this one; taking them
  silently would claim an alternative cost the engine never offers.
- **Ignite the Future / Apex of Power** — each carries a conditional clause the
  compiler cannot read ("if this spell was cast from a graveyard/your hand"),
  in the same ability and as a sibling ability respectively. Refusing whole is
  the rule; a readable clause does not buy an unreadable one.
- **Tectonic Giant** — "Choose one of them." sits between the halves. Nothing
  serves that pick, so it stays silent rather than granting permission to play
  BOTH exiled cards. It is also a modal trigger, so it wants G4 first.
- **Dream Pillager / Stolen Strategy** — X from combat damage, and "each
  opponent's library". Both are the E12b payload shape rather than this one.

**Driven in the real app, not only in the suite:** Prosper exiles at his end
step, the permission carries through the opponent's turn, and it closes at the
end of the player's next turn with
`[Window] "Sol Ring" can no longer be played from exile`. A land exiled this
way is now playable — `handlePlayerPlayLand` takes the card out of exile as
well as hand, and the exile browser routes lands to it rather than asking
`canCastNow`, which is the wrong question for a land.

---


**Scoped from measurement, not intuition.** 0.6.1 F9 put five official
preconstructed decks in the app and scored fifteen. The house decks — built
against this engine — execute 84.6% and 79.5%. The precons execute **52–68%**.
That gap is this milestone's subject: it is what the engine looks like to a
deck nobody wrote for it, which is every deck a player will actually paste in.

The blocking shapes below come from
`node scripts/coverage-report.mjs --presets` over the shipped seven, ranked by
how many cards each shape blocks. **This is the whole scope.** Nothing is in
this plan because it seemed important; each item names the cards it moves and
the report line it came from.

---

## Where 0.6.1 left the number

| Deck | Executable | Silent |
|---|---|---|
| Golgari Elves (house) | 84.6% (66/78) | 6 |
| Simic Ramp (house) | 79.5% (62/78) | 6 |
| Lorehold Legacies | 68.3% (56/82) | 12 |
| Draconic Rage | 62.7% (47/75) | 14 |
| Forces of the Imperium | 57.8% (48/83) | 23 |
| Mind Flayarrrs | 57.3% (47/82) | 24 |
| Planar Portal | 52.0% (39/75) | 12 |

**Re-measure before and after.** A milestone that does not move these was
mis-scoped *unless it is structural and says so up front* — and the direction
can legitimately be down, because refusing to over-claim always reads as a
regression in this table (0.3.2's lesson, still true).

---

## Milestones

- **G0 — The report can see dice and lore counters.** Before anything is
  built: `coverage-report` must not silently file the new rungs under an old
  bucket. This is the trap the project has now hit six times — *a report
  over-counts whenever it does not know which rung owns a clause* — and every
  milestone below adds a rung. Teach the classifier in the SAME commit as each
  rung, never after. Pass: a card served by a G-rung reports that rung, and a
  card the rung refuses reports `silent`, both verified by direct probe.

- **G1 — Impulse exile grants permission to play** (report line 1, ×4 + ×3
  elsewhere; **the single biggest shape in the shipped decks**). "Until the end
  of your next turn, you may play that card" (Tectonic Giant, Ignite the
  Future, Light Up the Stage) and "Until end of turn, you may cast spells from
  among those exiled cards" (Dream Pillager, Stolen Strategy, Outpost Siege).
  **0.6.0 E12a already built the hard half** — per-card zone-cast permission
  honoured by the cast pipeline, the solver, the AI vocabulary and the hand
  strip. This is the template that stamps it, plus an expiry the stamp does not
  have yet (E12a's permissions are unbounded; these are "this turn" and "your
  next turn"). Pass: the stamp expires on the right turn boundary, and an
  expired card is refused at declaration with a log line, not silently ignored.
  **This is Prosper's own deck theme** — the deck that scored lowest.

- **G2 — Look at the top N, take one, bottom the rest** (lines 4 + 11, ×3/×2).
  Harald King of Skemfar, Elvish Rejuvenator, Belisarius Cawl. **Both Harald
  and Elvish Rejuvenator are silent in the HOUSE Elves deck**, so this lifts
  the baseline as well as the precons. Rides the existing decision channel and
  `LibrarySearchModal`; it is a new request kind, not new machinery. Guard: the
  bottomed remainder goes to the bottom **in a random order** — a deterministic
  order here is a shuffle bug that will not show up for a hundred games.

- **G3 — Dice** (line 6, ×3, and **Vrondiss's second ability**). `roll a d20`,
  `roll N dice`, and the `Whenever you roll one or more dice` trigger event.
  Chaos Channeler, Earth-Cult Elemental, Component Pouch, and the commander of
  Draconic Rage himself. Nothing in `src/` mentions dice today — grep confirms
  the gap is real. Small and self-contained: one RNG helper that goes through
  the same seeded path as `shuffle`, one event kind on the trigger bus, one
  outcome-table shape for `d20` result ranges. Guard: the roll must be logged
  with its result *before* the effect resolves, or an AI-driven roll is
  unauditable.

- **G4 — Modal triggered and activated abilities** (line 3, ×3). Skemfar
  Shadowsage's ETB, Tectonic Giant's trigger, Primaris Eliminator. Modal
  *spells* already work (0.5.2 D1, `modal-targets-052.md`); `abilityTriggers.js`
  has no modal branch at all. Pass: the same `ModalChoiceModal` serves both,
  and the AI picks a mode from a list derived from the card's own text — never
  invents one.

- **G5 — Squad {N}** (line 2, ×4, all of Forces of the Imperium). An additional
  cost paid any number of times at cast, then that many token copies on ETB.
  Contained: it is a cast-time cost multiplier plus a count carried to an ETB
  trigger. Pass: paying squad twice makes exactly two tokens, and declining
  makes none — the decline path is the one that silently breaks.

- **G6 — X-tokens from a board count** (line 9, ×3). Deploy to the Front,
  Martial Coup, Entrapment Maneuver. Z7 `amountRefs` already exist; this is
  widening them to "number of creatures on the battlefield" and "that
  creature's toughness". Template work, no new rung.

- **G7 — Sagas** (lines 16–17, ×2 — STRUCTURAL, and say so). "As this Saga
  enters and after your draw step, add a lore counter" plus "Sacrifice after
  III". Kiora Bests the Sea God is in the **house** Simic deck and Birth of the
  Imperium in Forces of the Imperium, so this is not a precon-only tax. A new
  permanent subsystem: lore counters, chapter abilities keyed to counter
  count, and a sacrifice on the final chapter. **Expect this one not to move
  the percentage much** — two cards — and take it for the structure, or defer
  it by name.

- **G8 — Small modifiers with outsized reach.** (a) "This ability triggers only
  once each turn" (line 10, ×2 — Elvish Warmaster in the **house** deck,
  Losheel): a per-turn latch on the trigger wrapper. (b) "You may play an
  additional land this turn" (line 5, ×3 — Explore, Urban Evolution): the
  registry already carries `statics: { extraLands: 1 }` for *permanents*
  (`services/triggers.js:78`), so the gap is only the one-shot spell form — a
  per-turn allowance counter the registry static also feeds, rather than a
  second mechanism beside it. **Check the existing rung before adding one.**

---

## Deferred by name (with the reason)

- **Fact or Fiction piles** (lines 13–15, ×2 each, and it is in the house Simic
  deck). "An opponent separates those cards into two piles" needs an opponent
  decision the AI has to make well, not just legally — a bad split is a
  non-game. Real work, low card count. Defer until the decision channel has an
  opponent-choice kind with an AI heuristic worth the name.
- **"Choose a creature type"** (line 7, ×3). `LibrarySearchModal` already has
  `fetchSubtypes`, so the pieces exist, but the choice has to be made *before*
  the effect resolves and by whichever player the card says. Small, fiddly,
  and cheap to get subtly wrong; take it once G4 has settled the "ask, then
  resolve" pattern for abilities.
- **"Reveal cards from the top until …"** (line 8, ×3). An unbounded reveal
  loop, which is a different shape from G2's fixed N and needs its own
  termination guard. Not hard, just not the same milestone.
- **Rad counters / Fallout** — Mutant Menace was measured (25 silent, worst in
  the field) and not shipped. Do not build this for a deck the app does not
  carry.
- **Planeswalker commanders** — Built From Scratch (Daretti) has the fewest
  silent cards of all fifteen candidates and is blocked on a path nothing in
  the suite exercises. Drive a planeswalker commander through a real game
  first; that is a scenario, not a milestone.

---

## Standing habits that apply

- **Before treating something as a gap, check whether another rung already
  claims it.** Hit six times now. G8b is in this plan *because* the grep found
  `extraLands` in the registry — the fix is to feed the existing rung, not to
  add a rival.
- **A quantity is a card count, not a line** (§2n). The 101-card presets lived
  for seventeen releases behind a count that was measuring lines.
- **Teach `coverage-report` in the same commit as the rung** (G0). The tenth
  resolves-by-asking rung already had to be back-taught once.
- **Re-measure the seven presets before and after.** `--presets` scores all of
  them now; the two house decks keep the trend and the five precons are the
  untuned number.
- **The next three decks to ship are already measured.** Animated Army (75.0%),
  Food and Fellowship (73.6%) and Blood Rites (71.6%) are the three
  highest-coverage decks in the field and were passed over only because their
  commanders are silent. Reasoning and the full measurement table:
    `docs/PROJECT_STATE.md` (the decklists themselves were third-party
    MTGJSON data and were deleted in 0.7.17).
