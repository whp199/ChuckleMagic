# 0.7.6 — "Seen and Unseen"

**Milestone prefix `V`. Built 2026-08-28, against `v0.7.5`.**

Five live reports plus a sixth pasted straight from a Wayland console, and
two more defects the fixes themselves uncovered. The theme: an event that
was never announced, an observer that never asked whose, and a wrapper that
could not say which ability it was.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.5 | 250/310 (80.6%) | 438/580 (75.5%) |
| **v0.7.6** | **250/310 (80.6%)** | **436/580 (75.2%)** |

**The −2 is deliberate and measured**, not a loss: Bojuka Bog and Nautiloid
Ship lose a `generic-removal` claim on "exile target player's graveyard"
that would have exiled a BATTLEFIELD PERMANENT in place of a zone. Rule 9,
the accepted trade — correctness lowers the count. Both cards now fall to
the enactor, which reads the clause properly. Every other card is unchanged,
verified by a per-card diff of the report JSON against a worktree at the
previous commit; the two rows above are the only ones that moved.

Presets gained: **Forces of the Imperium 56/83 cards · 111 → 113
abilities** (the ability-word widening), **Lorehold Legacies 95 → 96**
(Laelia's counter half, newly reachable).

Gates at tag time: **2213 passed + 1 expected fail, 156 files** (0.7.6 added
4 files / 32 tests); lint 0 errors; build clean.

---

## The eight

### V0 — drag was dead on Linux, and my verification is why
*Pasted from the console:* `wayland_data_drag_controller … Invalid state when
trying to start drag`. Card art is an `<img>`, and an `<img>` is **natively
draggable** in Chromium — so pressing and moving on a card started the
BROWSER's image drag, which captures the gesture. The S8 pointer listeners
never saw another move; on Wayland the native attempt dies outright, so drag
did nothing at all on the whole platform. Guarded at every layer:
`draggable={false}`, an `onDragStart` refusal on the card frame, and
`-webkit-user-drag`/`user-select`/`touch-action: none` in CSS.

**Why it shipped, recorded so it cannot recur:** S8 was "verified" with
synthetic PointerEvents dispatched from JS, which never engage the native
image-drag path — the one thing that breaks it. Proven this time with
TRUSTED input against the real Electron app over CDP
(`Input.dispatchMouseEvent`), A/B on a clean dev server: **pre-fix the card
stays in hand and the board is untouched; post-fix it casts and the
battlefield reorders.** The harness and the technique are in the handoff.

### V1 — cards put into exile are now an EVENT
*"Laelia isn't getting her 1/1 counter triggers."* Her second clause
compiles perfectly and no event on the bus could carry it — a DEAD CLAIM,
the fourth instance of the 0.6.2-audit class, and the first new one since.
The diagnosis proved by substitution that everything downstream already
worked: swapping only the trigger phrase for one the bus routes made the
counter land and her stats read 3/3. So the fix is three pieces and no more:
a pattern row, a catalog row, and emission at the APPLIERS — `EXILE_TOP`,
`EXILE_ZONE`, and a `MOVE_CARD` out of a library or graveyard. At the
appliers because 32 corpus cards exile from those zones and Laelia's counter
must answer Osgir's activation too, not only her own attack trigger.
Batched: every printed listener says "one or more cards", so a three-card
impulse is one counter. A permanent exiled off the battlefield is not this
event — the source zone decides.

### V2 — "whenever EQUIPPED creature dies" watches its host
*"Skullclamp appeared to draw me 4 cards."* It fired for the player's
commander, for its actual host, and for the AI's own Solemn Simulacrum — and
six more times later in the same game while attached to nothing at all.
**TWO defects compounded, and fixing only the reported one is worse than
fixing neither:** `observesDies` had no host arm (the 0.7.3 S2 arm, never
ported to the sibling event), AND the combat path ran state-based actions
BEFORE emitting its casualty events — and that sweep DETACHES equipment, so
the host arm alone would have made Skullclamp permanently silent on the way
creatures usually die. Both landed together; combat now emits first and
sweeps second, like every other death site in the engine. The clause matcher
also reaches one-shot "When ~ dies", so Dead Man's Chest and Endless Evil
stop being refused at the anchor.

### V3 — a trigger wrapper says which ability fired
*"Opponent's Solemn Simulacrum dying ramped them rather than drew them a
card."* `registryTextOf` has ALWAYS preferred `card.ability` and only fell
back to whole-card text because a wrapper never carried one — so the
land-ramp entry matched Solemn's ENTERS sentence while resolving its DEATH
trigger. This is the defect the docs have named since 0.7.0 with Sheoldred
and The Cruelty of Gix; Solemn is the third victim and by far the most
common card. The funnel now stamps the ability when exactly one matches the
event (zero or two keep the old fallback), and the wrapper's own text
narrows with it, because the enactor reads that string verbatim.

**The narrowing immediately exposed a real rule-9 hole:** with the whole-card
text gone, `generic-removal` claimed "exile target player's graveyard" and
would have exiled a battlefield permanent in place of a zone — the exact bug
E8c-2 guards for the compiled template. The registry now refuses zone nouns
too. That refusal is the −2 in the table.

### V4 — a token copy brings its own ETB
*"Space Marine Devastator with Squad 2 — the token copies didn't get ETB.
Same for Sicarian Infiltrator with Squad 3, only drew one."* The
`CREATE_TOKEN` applier inserted tokens straight into the battlefield and
emitted only the `tokenEnters` BATCH event, so a copy's own "When this
creature enters" never existed — a limit written in-code when the copy rungs
were built, and wrong ever since. Now every token emits its own `etb` after
all of them have entered. **Three of the four guards are preconditions, not
polish:**

- the **Squad reminder** stops reading as a printed ETB (it was already
  giving Arco-Flagellant a phantom trigger; per-token it would have been
  1+N, each handed to an LLM with "create that many copies" in view);
- **`observesEtb` reads "nontoken"** — without it a Mirrorworks copy
  re-triggers Mirrorworks and mints another, synchronously, forever;
- a **token-blocked intervening-if is refused at classification AND at the
  bus**, because an empty mutation list means "stack it for the enactor",
  and a Gruff Triplets token must not hand an LLM its own "if it isn't a
  token, create two copies of it";
- a **depth cap** as the backstop no static guard can provide.

### V4b — a four-word ability word
Driven live after V4: all four Squad ETBs stacked correctly and then every
one fell to the LLM. "Benediction of the Omnissiah —" is FOUR words and the
ability-word regex allowed three; "Grav-cannon" needed the hyphen. The
trailing lookahead — the guard that keeps "Choose one —" and bullet chapters
from being eaten — is untouched. Four Infiltrators now draw four cards with
no model involved.

### V5 — an observer is a card watching somebody ELSE
V4's first run failed two existing tests and uncovered a PRE-EXISTING bug
bigger than V4 itself: the observer loop fired a listener's own registry ETB
whenever anything else entered. Measured on the working tree before any V4
code — **a plain Grizzly Bears entering made Avenger of Zendikar create a
Plant.** The registry's own data draws the line: every observer entry
declares a `when` filter that reasons about the subject; every self-trigger
entry has none. The observer half now asks only for observer entries.

### V6 — Launch the Fleet is refused out loud
Three layers are absent for "any number of target creatures each gain
*<quoted ability>*": a variable-length target session, a channel for a
granted quoted ability, and an `attacking` field on `CREATE_TOKEN`. The
enactor cannot cover either, because `GRANT_TEMP` is outside the LLM's
vocabulary — which is why the player saw the judge rule "0 targets" and
their card go to the graveyard. Rule 9 says a rung must not claim what it
cannot execute: the card is now refused at cast, by name, and stays in hand.
The three layers are recorded as a milestone; Layer 1 alone is wanted by
seven other cards and is the defensible next unit of work.

---

## What the whole-diff adversarial review added

Three lenses, refute-by-default, sixteen agents; **twelve confirmed
findings, every one executed against the real modules on both trees before
it was believed.** Two were regressions this very release introduced, and
one of those was the highest-severity item in the batch.

- **The widening bit back (high).** V2's `whenever` → `when(?:ever)?` anchor,
  added for the two host-bound Auras, also let every ordinary "When this
  creature dies" match as an OBSERVER of somebody else's death — 19 corpus
  cards, and **two resolving deterministically: Solemn Simulacrum ramped a
  free basic land and Myr Retriever returned an artifact, on every death, on
  either side.** A pure self-reference is now refused — anchored so a
  COMPOUND ("this creature dies OR another artifact you control is put into
  a graveyard", Scrap Trawler) keeps observing. The V2 test never caught it
  because it only ever put Solemn in as the DYING subject.
- **Two cards in the user's own deck became uncastable (high).** V6's
  predicate read the whole card, so Perpetual Timepiece and Ancient Brass
  Dragon — whose "any number of target" lives in an ABILITY — were refused
  at cast with a message that misdescribed them. It reads the spell's own
  type line now.
- **Meteor Golem became untargetable (high).** `clause.includes('land')`
  matched inside "non**land** permanent", so the predicate demanded a land
  AND forbade one. Word boundaries — the P2(d) caution, paid for.
- **Seven targeted triggers lost their prompt (medium).** V3's narrowing
  made `generic-removal` newly claim Reclamation Sage, Ravenous Chupacabra,
  Duplicant and four more, auto-picking a target and turning "you may
  destroy" into mandatory. A stamped ability that carries a target spec now
  belongs to the rung that asks the player.
- **The ordering fix was order-dependent (medium).** V2's emit-before-sweep
  holds only until the first casualty whose trigger applies mutations —
  `applyMutations` itself ends in state-based actions, which detach the
  equipment. Whether Skullclamp saw its own host die came down to which
  casualty was processed first. The attachment map is now snapshotted before
  the loop and restored before each emission (CR 603.10a: all casualties died
  simultaneously and look back at the same board).
- **Tokens fed type-restricted triggers (medium).** `observesEtb` was the one
  observer with no subject-type gate — a Treasure token put +1/+1 counters on
  Marwyn, the Nurturer ("another ELF you control") and a gold counter on
  Dragon's Hoard. Gated, by noun phrase as well as card type, because half
  these clauses name a creature SUBTYPE that `subjectTypeOf` does not know.
- **The zone refusal over-reached (low, but it moved a baseline).** It also
  dropped Izzet Chemister, taking Planar Portal 42 → 41 cards unannounced.
  It now refuses only when the target IS a zone — a clause naming a zone AND
  a card type is still removal. Planar Portal is back at 42.

Nine regression tests pin all of it.
