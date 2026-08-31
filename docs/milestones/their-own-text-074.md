# 0.7.4 — "Their Own Text"

**Milestone prefix `T`. Built 2026-08-27, against `v0.7.3`.**

Six live reports from one evening of v0.7.3 play, plus a seventh defect the
user's own saved debug log revealed (the game let Arco-Flagellant block
through its printed "This creature can't block"). The theme the reports
converged on: a card's OWN text failing to bind the card — its restriction,
its rider, its keyword's reminder, its duration condition.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.3 | 250/310 (80.6%) | 438/580 (75.5%) |
| **v0.7.4** | **250/310 (80.6%)** | **438/580 (75.5%)** |

The merged corpus is the four playtest decks and none of the reported
cards live there — the presets moved instead, **+5 cards / +6 abilities**:
Forces of the Imperium 53→55 / 106→110, Planar Portal 41→42 / 78→79,
Draconic Rage 43→44 / 94→96, Mind Flayarrrs 50→51 / 90→91. Nothing fell.

Gates at tag time: **2169 passed + 1 expected fail, 150 files** (0.7.4 added
4 files / 25 tests); lint 0 errors; build clean. Every fix was driven live
before it was claimed — most in the exact board from the user's debug log.

---

## The seven, each one report wide

### T1 — a trigger wrapper is not a spell
*"I now see Sister Hospitaller's ETB trigger represented in the graveyard as
a card."* Confirmed straight from the debug log's final state. The
graveyardPick handler pushed the popped stack item's card into the graveyard
unconditionally — a push written in 0.2.2, before 0.6.0 E2 opened the
registry entries to trigger WRAPPERS. The class: every request-driven
completion that disposes of the popped card by direct zone push; enumerated,
one site was exposed (this one), one latent (Brainstorm, saved by its
name-matcher), the rest guarded or safe. The fix is the guard
handleCompleteLibrarySearch has always carried.

### T2 — the reanimation's rider fires
*"Sister Hospitaller brought back Arco, but it did not gain me life."* The
reanimate registry entry knew exactly one rider: Reanimate's LOSE-life. The
gain twin now travels as a marker and is computed from the picked card —
returning a mana-value-3 creature gains 3, on both the player and AI
branches. **The class, measured and deferred with names:** the entry still
claims-and-drops other riders (Persist's -1/-1 counter, Port of Karfell's
mill+tapped, Tomb Fortress, Liliana −3's Zombie line, Extract from
Darkness); the rule-9 strict refusal would also drop Sheoldred's working
upkeep to the enactor, so it needs its own measured pass.

### T3 — "for as long as you control this creature" ends
*"Mind Flayer's effect isn't ending when it leaves the battlefield."* The
compiler refused the conditional duration — its comment said "this engine
has no marker for" it — so the steal fell to the LLM enactor, whose mutation
schema has no sourceId field, and the creature crossed the board with zero
reversion metadata. But `controlSourceId` has BEEN that marker since 0.3.2:
the SBA sweep hands the permanent back when the source leaves play. The
self-referencing form is now claimed (Xantcha-class conditions stay
refused), and the sweep learned the "you control" half — the source must
still sit on the same battlefield side, so stealing Mind Flayer itself also
frees its victim. Known inverse, deferred with names: genuinely permanent
steals (Kiora III, Piper of the Swarm) still wrongly revert when their
source leaves — the boundToSource flag is the hook for narrowing that.

### T4 — Fabricate is a choice, asked for real
*"Marionette Master did not ask me which fabricate trigger I wanted."*
stripReminder deletes the parenthetical — for a keyword-only line, the only
place the rules meaning is written — so no compiled ETB existed and the
enactor picked a branch itself. Fabricate N now expands at classify time
into the real two-option chooseOne ETB, served by the existing Z5 rung; the
token option's explicit Artifact typeLine is load-bearing (a non-artifact
Servo would never feed Marionette's own drain). Same card, reverse
direction: the drain trigger classified perfectly and NEVER fired, because
observesDies demanded the literal word "dies" and Marionette is the corpus's
one card printing only the long templating — the gate now accepts it. The
Z5 rung also learned the S7 two-framing rule (self triggers need the
original card as subject). **The keyword-gap class is bigger than fabricate
and is measured in the diagnosis:** Exploit, Modular, Graft, Annihilator,
Undying, Battle cry, Melee, Cascade, Extort, Ascend, Read ahead, Hideaway
all live in the same stripped-reminder hole — the handoff carries the list.

### T5 — the mute button mutes
*"'Mute their unprompted remarks' does not appear to do anything."* The flag
gated only the rare event-taunt tributary; every per-play line arrived
through ungated sayInChat — the icon flipped, nothing changed. sayInChat is
the one choke point (read through a ref so a mid-turn mute holds), replies
to the player's own messages stay deliberately ungated, the greetings are
gated, and the setting persists across sessions (the sandbox_mode
precedent).

### T6 — a creature's own restrictions bind it
The log-revealed defect: every combat predicate read what the OTHER
creature's text forbids; nothing read a creature's own "This creature can't
block." (inert since Equipment shipped) or its Defender. One
own-sentence-anchored branch in blockPairError — declaration, the AI's
assignment, and resolution all route through it — plus the defender check
in canDeclareAttacker. Known remainder, named: Pia Nalaar's targeted
"Target creature can't block this turn" temp restriction still has no
reader.

### T7 — ability words no longer kill activated abilities
*"…was not given a way to pay 3 life."* The pure life cost was never the
gap — that pipeline has worked since Doom Whisperer. The ability WORD was:
stripAbilityWord fires only before trigger keywords (its lookahead is
load-bearing for "Choose one —" lists), so every "Word — cost: effect"
clause compiled as dead unparsed text. SEVEN corpus abilities were dead
this way — Arco-Flagellant's Endurant, Inquisitor Greyfax's Hunt for
Heresy (the player's commander), Commissar Severina Raine, Belisarius Cawl
×2, Cybernetica Datasmith, Marneus Calgar. The colon branch retries with
the ability word stripped, gated on parseCostAtoms's all-or-nothing rule —
the same guard the lookahead provides. Plus the SELF-grant template, so
"This creature gains indestructible until end of turn" resolves
deterministically on its source.

---

## Measured, deferred, in the handoff

- **Laelia's exile counter** — visible in the user's own log: she exiled
  with her attack trigger and her "whenever one or more cards are put into
  exile from your library" counter never fired (she dealt 2 as a 2/2 that
  should have been 3/3). Needs an exiled-from-library event the EXILE_TOP
  applier emits.
- The reanimate rider class (T2), the permanent-steal inverse (T3), the
  keyword-reminder gap list (T4), Pia Nalaar's temp restriction (T6).

---

## What the whole-diff adversarial review added

Three lenses, refute-by-default verification; three findings confirmed by
executing the real engine, all closed before the tag:

- **The X-cost trap T7 exposed.** Reviving Belisarius Cawl's "Tap X untapped
  creatures" produced a cost atom no consumer can handle: the player modal's
  Confirm could never enable (picked.length === 'X') and the AI paid {T} for
  an activation that silently did nothing. An X-count cost now refuses at
  parse — back to honest unparsed, the other six revived abilities
  untouched.
- **sourceCard rides the payGate.** The payoff's SELF references
  (grantKeywordsSelf, counters on "this creature") resolve through
  ctx.sourceCard, and all three payGate completion paths passed null — a
  paid cost with a vanished payoff, the half-resolution class, latent for
  every triggered "you may pay {N}. If you do, this creature…" shape. The
  request now carries the source, as the mayGate always has, threaded
  through the discard picker too.
- **The revert log tells the truth.** The T3 side-check reverts a steal when
  its source merely changed sides, and the old single message claimed a
  departure that visibly had not happened — in the project whose log is the
  verification substrate. The reverted record now carries the PRE-revert
  card (the why is exactly what the cleanup deletes), and the message
  branches on it.
