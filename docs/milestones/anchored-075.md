# 0.7.5 — "Anchored"

**Milestone prefix `U`. Built 2026-08-27/28, against `v0.7.4`.**

Three live reports from one evening of v0.7.4 play plus a fourth defect the
log sweep found unreported. The converging theme: a sentence's PLACE in the
card matters as much as its words — a scry inside a mana trigger is not an
entry scry, a threshold inside a wipe is a target reference, the word
"each" is a sweep, and a menu that appears mid-gesture reads a click that
was never aimed at it.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.4 | 250/310 (80.6%) | 438/580 (75.5%) |
| **v0.7.5** | **250/310 (80.6%)** | **438/580 (75.5%)** |

Presets: **Forces of the Imperium 55→56 cards / 110→111 abilities** (Fell
the Mighty). And one claim is newly EARNED rather than merely held: Avenger
of Zendikar's landfall counted as executable while buffing one Plant; the
sweep now reaches every Plant, and the coverage probe learned to present
what an each-sweep needs (the Q2/Q4 lesson generalized — it synthesizes one
matching permanent per each-filter, exactly as probeTargetFor synthesizes a
target). The baseline briefly DROPPED by one card mid-build when the probe
couldn't feed the new sweep — caught by the standing re-measure discipline,
fixed in the same commit.

Gates at tag time: **2181 passed + 1 expected fail, 152 files** (0.7.5
added 2 files / 12 tests); lint 0 errors; build clean. Every fix driven
live, three of four in the exact boards from the user's debug log.

---

## The four

### U1 — the Temple detector reads the entry sentence
*"Path of Ancestry scries on ETB unnecessarily."* `isScryLand` was a bare
`/scry 1/` over the whole text; PoA's scry belongs to a reflexive
mana-spent trigger, Lorehold Campus's to an activated ability — both false
Temples (Study Hall escaped only because it prints "scry X"). Both
detectors (surveil twin included) are anchored to the entry sentence in
BOTH oracle templatings, `[^.\n]` so the anchor cannot cross a sentence
boundary. **Deferred, measured, named:** the real mana-spent scry needs
per-mana provenance in the payment flow — today no pool entry remembers
which permanent produced it — plus a commander type-share check; that is a
milestone, and post-fix PoA (a plain enters-tapped identity land) is
strictly closer to the rules than an ETB scry.

### U2 — the menu no longer eats the double-click
*"Arcane Sanctum instantly went into graveyard when I played it"* — and
with it, **0.7.1's unreproducible Foreboding Ruins mystery, closed.** The
actions menu mounts UNDER an in-flight double-click: click 1 opens it,
React's discrete flush renders the buttons before click 2 lands, and for a
hand land (no Flip button) the Discard icon starts 5px right of the card's
centerline. The diagnosis reproduced it with real CDP double-clicks at a
3ms inter-click gap, and found the battlefield sibling: dblclick-to-tap at
a land's bottom-center fired Return-to-Hand. The menu now swallows any of
its own clicks within 300ms of opening — which leaves the button mounted,
so the native dblclick bubbles to the container and **the gesture completes
as the user intended: the accidental discard becomes the play.** Deliberate
clicks after the window are untouched.

### U3 — Fell the Mighty asks, then fells
*"Fell the Mighty also did nothing."* Its threshold references a TARGET's
stat, which the wipe vocabulary couldn't read: the sentence compiled
unparsed, both cast-time spec sources come from successful parses, so no
target was ever collected — and the enactor, handed a targeted spell with
no target, correctly fizzled it under CR 608.2b. A structurally guaranteed
no-op wearing a correct judge's ruling. Now a targeted wipe end to end:
`TARGETING_KINDS` gains `wipe` guarded by the e.target field discipline
(Day of Judgment verifiably stays spec-less — the S1 phantom-target
lesson), the emitter reads the chosen creature's printed power (the
`toughnessMax` pair — change both or neither), and `DESTROY_ALL` grows
`powerGt`: strictly greater dies; the target, its equals, and star-P/T
survive. The corpus scan found Fell the Mighty is today's only member, and
the mechanism trap (untargeted cast → enactor fizzle) is what the fix
retires for every future stat-thresholded wipe.

### U4 — "each" is a sweep (found in the log, not reported)
Steel Overseer's activation logged one counter placement, on the same card
ID, three turns running: the counter emitter's self-fallback ate the word
"each" and buffed only the Overseer itself. Avenger of Zendikar's landfall
(merged corpus) is the identical shape. One ADD_COUNTER per matching
permanent now, own side unless the phrase says otherwise, silence without a
board; the Chasm Skulker self-reference guard holds.

---

## What the whole-diff adversarial review added

Two lenses, refute-by-default; four findings, all confirmed by executing
the real engine, all closed before the tag:

- **"each OTHER creature" excludes the source.** The U4 sweep stripped the
  word from its type vocabulary and never enforced it — Thunderwolf Cavalry
  (Imperium preset) illegally buffed itself +1/+1 on every combat-damage
  trigger, compounding each combat.
- **The threshold is LIVE power, on both sides.** Printed reads destroyed
  the caster's own 4/4 when their counter-laden 2/2 commander (a live 5/5)
  was the target — and the canonical play of Fell the Mighty IS targeting
  that commander. Emitter and applier both read effectiveStats now, a
  written pair; toughnessMax keeps its printed read (its shipped cards were
  measured against it — its own pass, not a rider on this one).
- **The menu swallow fires ONCE per opening** (and at 250ms): a double-click
  has exactly one trailing click, and eating every click for the window made
  a deliberate fast press dead twice over. The remaining known edge — a
  fast Attack press landing inside the browser's double-click slop taps
  instead — is the documented tradeoff, self-healing on the next click.
- A duplicate of the first finding from the second lens, confirming it
  independently.
