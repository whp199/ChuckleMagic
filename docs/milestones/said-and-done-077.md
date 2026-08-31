# 0.7.7 — "Said and Done"

**Milestone prefixes `W`, `I`, `O`, `H`, `P`. Built 2026-08-28, against `v0.7.6`.**

One live report, eight cards, and one root cause underneath a third of it:
**the enactor narrated effects it had no vocabulary to perform.** The log said
"Player mills 4 cards" five times across two cards and the library count never
moved once. Not a model failure — `MILL` was not in the schema it was given,
and `validateEnactorMutations` rejects anything unlisted, so prose was the only
output available to it.

The rest of the release is the same shape one level up: **text that was read
but not honoured, and text that was honoured but should not have been.** A
reminder paragraph became five time counters and a real end-step trigger on a
card the engine does not implement. A filter the parser could not read took the
readable half of its own sentence down with it. A land's printed ETB was eaten
by a gate that only meant to own its tappedness.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.6 | 250/310 (80.6%) | 436/580 (75.2%) |
| **v0.7.7** | **250/310 (80.6%)** | **436/580 (75.2%)** |

**The identical total is a coincidence of two gains and two deliberate drops**,
not a release that changed nothing. Four rows moved, verified by a per-card
diff of the report JSON against a worktree at `v0.7.6`:

| card | v0.7.6 | v0.7.7 | |
|---|---|---|---|
| Cemetery Tampering | 0/2 — both dead | **2/2, decision-served** | the report |
| Overlord of the Balemurk | 0/2 — both dead | **1/2, decision-served** | the report |
| Incarnation Technique | 2/2, registry | **0/2** | rule-9 refusal |
| Metalwork Colossus | 1/2, registry | **0/2** | rule-9 refusal |

The two drops are the accepted trade this project has made since 0.3.2:
correctness lowers the count. Incarnation Technique's "Mill five cards, THEN
return a creature card…" was resolving with the mill dropped on the floor;
Metalwork Colossus's "return THIS card" was being served with a picker over the
wrong cards. Both now fall to a rung that reads the whole clause.

The Overlord's second ability is its `Impending 5—{1}{B}` line, which stays
dead on purpose: the alternative cost is not implemented, so claiming it would
be the over-count this metric exists to prevent.

Presets: **Planar Portal 78 → 79**; **Draconic Rage 96 → 95** — Spit Flame
2/2 → 0/2 (another self-reference refusal, and its old 2/2 was an OVER-count:
the report called both abilities served while the card dealt no damage in play)
against **Haven of the Spirit Dragon 2/3 → 3/3**, a real gain; **Mind
Flayarrrs 91 → 90** (Extract from Darkness, the same mill-dropping shape).

Gates at tag time: **2292 passed + 1 expected fail, 166 files**; lint 0 errors;
build clean. `v0.7.6` checked out into a clean worktree runs 2224 / 157, so
0.7.7 adds **9 files and 68 tests** — measured against the tag, not against
PROJECT_STATE's health-check row, which recorded 2213 / 156 and was stale.

---

## The report, card by card

### W0/W1 — the enactor could not mill, so it narrated milling
`MILL` has had an applier since 0.2.x and was never in the enactor's schema.
Proven from the user's own log by pairing each narration with the `state`
entries bracketing it: five "mills N cards" lines, library and graveyard
unchanged every time. Dumping the ACTUAL prompt that was sent confirmed it —
occurrences of the word `MILL` in the entire prompt: **zero**.

Mapping the whole gap found 11 appliers the enactor had never been told about.
Four are now in the schema and the validator: **MILL, DAMAGE_CREATURE,
EXILE_TOP, EXILE_ZONE**. Six more — ADD_MANA, LOOK_TOP, REVEAL_TOP_ROUTE,
LEVEL_UP, BECOME_CREATURE, PUT_FROM_HAND — are documented in place as
DELIBERATELY withheld, each with the reason, so the next person to read that
list finds an argument rather than an omission. `EXILE_TOP` is rebuilt
field-by-field in the validator so a `castPermission` can never ride in on a
model's say-so.

### W2 — a permanent returning from a graveyard is a new object (CR 400.7)
Sheoldred reanimated the Overlord and it came back with its counters. Entry now
scrubs battlefield residue — counters, damage, temp buffs and grants, combat
flags, control effects. The exclusions are the interesting part and each is
documented where it is made: squad mints its copies *inside* `enterBattlefield`,
an Aura arrives already attached, and an as-enters re-entry keeps the previous
answer as its default.

### W3 — Necromancy attaches itself to what it reanimates
"Put target creature card from a graveyard onto the battlefield under your
control **and attach this enchantment to it**." The attach half had no reader.
It rides the reanimate request and is applied after the move, so the host is on
the battlefield to attach to.

### W4 — the enactor could not return a card it was never shown
The model emitted a `MOVE_CARD` with an invented card id, and the graveyard
still held the card afterwards. It had no choice: graveyards and exile were
rendered to it as BARE NAMES. Both zones now carry `[ID: …]` like the library
section already did, and an unknown id is rejected with a reason rather than
`console.warn`-and-continue.

### W5 — Hideaway N is a real ability
A keyword whose whole meaning lives in reminder text the compiler strips.
Expanded at classification into the three atoms it actually is — look at N,
exile one, bottom the rest — so the existing look-pick rung serves it. The
exiled card is tagged `hideawayOf`, which is what makes the payoff below
findable.

### I1/I2 — Impending's reminder is not the card's ability
`grep -rn "impending" src/` returns zero hits, and yet a normally-cast Overlord
arrived with five time counters and quietly lost one every turn. Two gates read
the RAW oracle string and matched the IMPENDING REMINDER. Both read reminders
**on purpose** — Vanishing and Fading state their counts nowhere else — so the
fix is not "strip reminders":

- `seedEnterCounters` now refuses a CONDITIONAL entry clause. "If you cast this
  spell for its impending cost, it enters with five time counters" is a fact
  about how the spell was cast, which the seeder cannot see. Rule 9.
- The `endStep` scan asks the PRINTED ability first, and falls back to the
  reminder only when the permanent actually carries the counter that reminder
  counts down. It had been putting a real `REMOVE_COUNTER` on the stack — three
  genuine decrements in one logged game, on a permanent with nothing to remove.

The impending ALTERNATIVE COST is still unimplemented and is a milestone, not a
fix: the cast flow knows exactly one alternative cost (overload), and "isn't a
creature until the last is removed" needs a type layer that can REMOVE a type —
`effectiveTypeLine` can only add, and its statics-map argument is null at all
six call sites. This release stops the card being MIS-supported in the meantime.

### O1/O2/O3 — the attack trigger that did nothing, and its three reasons
The trigger was never the defect. `triggerEventsOf` returns `['etb','attack']`
for the compound, both catalog rows accept "this permanent", and the bus
reached the card four times. The effect half was, in three linked places — and
**fixing any one alone is a regression**, which is why they landed together.

- **O1 parse.** "mill four cards, then you may return a non-Avatar creature card
  **or** a planeswalker card from your graveyard to your hand." The regrowth
  template's filter slot is one 3-word run followed immediately by `card`; it
  cannot reach across eight words and an `or`, and there is no backtrack path.
  The failed half took the readable half down with it — the whole clause became
  one `unparsed` atom. The slot now reads a second alternative, joined with
  " or " because `matchesFilter` already splits on `or`; that predicate gains
  `non-<Type>` negation in both oracle spellings ("non-Avatar", "nonland").
- **O2 route.** Widening the regex ALONE is worse than leaving it broken, proven
  by execution before writing it. The scripted `recursion-to-hand` entry matches
  on the recursion phrase alone and runs a rung ABOVE the may-gate: it would
  have served the return, dropped the mill, made the optional return mandatory,
  and built its pool from the PRE-mill graveyard — illegally excluding the four
  cards the mill had just put there. It now refuses a clause carrying a sibling
  it does not perform, narrowly: only a sibling `toMutations` would actually
  EMIT counts, because six corpus cards resolve through the recursion entries
  today with `unparsed`/`conditional` siblings and a predicate written on "more
  than one atom" would silence all six.
- **O3 serve.** Reaching the may-gate is still not enough: `toMutations` has
  never had a case for `regrowth`. The rung would have asked "you may return a
  card", taken yes, and emitted `[]` — the 0.7.1 Q6b class exactly. `regrowth`
  and `reanimate` join `RUNG_ONLY_EFFECT_KINDS`, which their own 0.3.1 comment
  has claimed in prose since they were written. **Stated intent is not a guard.**

### H1/H2/H3 — hideaway's payoff, and the order it has to happen in
The upkeep ability compiled to `[mill(optional), unparsed]`, and one unparsed
atom refuses the whole ability — which is why the perfectly readable mill never
happened either, and why the user was never asked.

- **H1** a condition that can count a GRAVEYARD. There was no graveyard-size
  reader anywhere in the compiler. A FILTERED count still refuses.
- **H2** an effect for "you may play the exiled card without paying its mana
  cost", finding the card by W5's `hideawayOf` tag. The EXPIRY is the part that
  would have gone wrong silently: `permissionLapsed` treats a non-finite expiry
  as NEVER lapsing — correctly, that is Villainous Wealth's shape — so omitting
  it would have parked a free-castable card in the ghost hand for the game.
- **H3** the order, and the half a green suite would not have caught. The mill's
  three cards COUNT toward the twenty. `toMutations` computes a whole list
  against ONE state, so a condition after a mill was judged on the pre-mill
  graveyard — wrong at exactly the boundary the card is printed for.
  `splitAtCondition` emits the head, applies it, then emits the tail.

### H4 — ten lands whose printed ETB was eaten
Mosswort Bridge and Spinerock Knoll are hideaway LANDS, and `isLandEntryOwned`
swallowed their ETB because they enter tapped. Entering tapped is a replacement
effect that performs no ability, so there was never anything to double-fire.
Measured over the 761-card corpus, removing that one predicate frees exactly
ten lands — the two hideaway lands, Halimar Depths, Mortuary Mire, Bojuka Bog,
and **five gain-lands that have never once gained their life** (Jungle Hollow,
Thornwood Falls, Dismal Backwater, Tranquil Cove, Scoured Barrens). Every land
carrying a second predicate — the Temples, the surveil lands, the Karoos —
still routes through landEntry, so no entry effect double-fires.

### P1 — two defects in the enactor's action list, one of them mine
Palantír of Orthanc's three clauses all compile to `unparsed`, so the card falls
to the enactor by design and the enactor's vocabulary is the whole story.

- W1 appended EXILE_ZONE and left the list's CLOSING note above it, so
  SHUFFLE_LIBRARY, TAP_UNTAP_CARD, DESTROY_ALL and LOG_MESSAGE sat below a
  sentence reading "that was the list". Introduced and fixed inside 0.7.7; it
  never shipped.
- ADD_COUNTER printed `+1/+1|-1/-1|charge|time|fade` as its counterType, which
  reads as a closed enum. The validator has never restricted the name. Palantír's
  are INFLUENCE counters — the one card reported was the one the enum could not
  name.

Palantír still cannot be served whole (scry is deliberately withheld from the
enactor), but it now gets four of the five verbs it needs, and the closing note
— in the right place — is what tells the model to say which part it did not do.

---

## What this release keeps proving

**Fixing only the reported half can be worse than fixing neither.** Three
separate times: widening the regrowth regex alone would have converted silence
into a half-resolution; stripping reminder text to fix Impending would have
stopped every Vanishing permanent counting down; and refusing every recursion
clause with a sibling atom would have silenced six working cards, one of them
in the AI's deck in the game the report came from.

**A comment claiming an invariant is not the invariant.** `regrowth` and
`reanimate` have said "toMutations deliberately emits nothing and the registry
entry services the choice" since 0.3.1, and nothing enforced it, so every
generic emitter that met one dropped it silently.

**Gate on lint's FULL output, never its tail.** An unused import landed with W5
and would have failed the tag, exactly as the failed v0.7.4 tag did. Caught
because the trap is written down.

**`git add -A` is how scratch files ship.** Six one-off log readers — each
hardcoding a path into the user's `~/.config` — reached main across W0, W1 and
W2 and were reviewed by nobody. Removed, and `.gitignore` now makes the name
pattern unstageable.

---

## What the whole-diff adversarial review added

Three lenses — correctness, regression, truthfulness — over the whole
`v0.7.6..HEAD` diff, every finding executed against BOTH trees before it was
believed. Two lenses independently found the same top item. **Four of the
findings were regressions this release introduced**, and the release would have
shipped all four.

- **Haven of the Spirit Dragon became a confident no-op that eats the land
  (high).** O1's `or` widening made `recursion-to-hand` claim "Return target
  Dragon creature card **or** Ugin planeswalker card", and `matchesFilter`
  substring-tested the phrase — but no type line reads "Dragon creature", it
  reads "Creature — Dragon". The entry claimed, offered an empty picker, and
  the `{2}`, `{T}`, **Sacrifice this land** cost had already been paid. At
  v0.7.6 the card fell to the enactor, which could do it. A multi-word type
  phrase is now a conjunction of its words.
- **"Return THIS card from your graveyard" started filtering on the word
  "this" (high).** Same widening, opposite direction: the filter used to
  collapse to `null` and now comes through verbatim, matching nothing. Spit
  Flame and Metalwork Colossus got an empty picker, and Colossus had already
  sacrificed two artifacts. Neither version is the card — it returns one
  specific card — so both the template and the entry now refuse.
- **The two hideaway LANDS started exiling a card permanently (high).** H4 made
  Mosswort Bridge's and Spinerock Knoll's ETB fire for the first time and W5
  exiles for real, but their payoff carries a TRAILING condition the
  `playHideaway` template does not read, and the enactor is forbidden from
  granting play permissions — so nothing could give the card back. A land that
  did NOTHING at v0.7.6 became a strict one-card loss every game. Hideaway now
  refuses to expand unless the payoff is reclaimable.
- **`GRANT_HIDEAWAY_CAST` stamped the oldest tagged card (medium).**
  `instanceId` is stable across zones — the very reason W2 exists — so a
  hideaway permanent that leaves and re-enters tags a second card with the same
  id.
- **O2's guard was wired into one of the two recursion entries (medium, and
  older than this release).** Incarnation Technique and Extract from Darkness —
  structurally identical to the Overlord — were still resolving through
  `reanimate` with their mills dropped. Fixing it needed two further repairs
  that the corpus sweep, not the suite, caught: the guard must anchor on the
  entry's TEXT as well as its atom (Extract's recursion compiles to `unparsed`,
  so there is no atom to hang on), and it must not read a wrapper CONTAINING
  the recursion as a sibling, nor a "condition not met" log line as a dropped
  effect — the first cut refused Golbez, Crystal Collector, which has always
  worked.

**And five claims that were simply not true**, corrected in place rather than
quietly dropped:

- O2's "six corpus cards, every sibling `unparsed` or `conditional`" is **ten**,
  and two have emitting siblings. Two further errors in the same sentence: The
  Cruelty of Gix has no sibling at all, and Neyam Shai Murad takes the other
  entry. *A population written from the cards you happened to look at is a
  guess wearing a number.*
- **The W2 loyalty test asserted nothing**, proven by reverting
  `withStartingLoyalty` to the identity and watching the file stay green. The
  fixture set `startingLoyalty` while the code reads `card.loyalty`, so the
  stamp never ran; the sole assertion `not.toBe(99)` was satisfied by the scrub
  alone. It names the number now.
- `evaluateCondition`'s new comment named three consumers. It has two callers,
  and `canCastFree` cannot reach a `graveyardCount` at all.
- The "deliberately withheld, with reasons" list — a list whose entire purpose
  is completeness — was **two short**: `BOUNCE_ALL`, and `GRANT_HIDEAWAY_CAST`
  which this very release added.
- `applyMutations`' vocabulary header claimed 9 shared verbs; the measured
  intersection is **16**. It went stale one commit after being edited to add
  MILL — which is the argument for the validator's switch being the authority
  and the header being a signpost to it.
- The I1 Overlord fixture was **typed, not taken**: it dropped "you may" and
  carried the wrong type line and toughness, so two files in this release
  disagreed about one card.

The review also confirmed three things are right, by execution rather than by
argument: **H4 double-fires nothing** (all 46 `entersTappedAlways` lands
enumerated; the ten that gained a trigger have no landEntry effect to
duplicate, and every Temple, surveil land and Karoo still routes as before);
**`splitAtCondition` is correct at its boundary** on both the player and AI
paths, graveyard 16→20; and **no ability lost the may-gate** — exactly two
gained it. It found a bonus, too: the I2 gate also stops a spurious end-step
trigger on Molten Gatekeeper and Priest of Fell Rites, whose end-step text is
*unearth's* reminder for a mechanic this engine does not implement.

Seven new regression tests pin the fixes, and two existing assertions
INVERTED — Spit Flame keeping its rung and Mosswort Bridge compiling its
hideaway both became refusals. An assertion that flips is the most useful kind
of review finding: it means the test was pinning the bug.
