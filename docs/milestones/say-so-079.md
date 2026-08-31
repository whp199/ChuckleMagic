# 0.7.9 — "Say So"

**Milestone prefixes `W8` and `X`. Built 2026-08-28, against `v0.7.7`.**

> **There is no v0.7.8.** W8 landed on `main` and never got a tag of its own; it
> ships inside this release. The commit messages keep their original prefixes
> rather than being rewritten, so `0.7.8 W8` and `0.7.9 X1–X6` sit side by side
> in one release. The gap in the version list is deliberate and this is the
> note that explains it.

Two rounds of live play, one bug found by a review of the first, and one
question — *"What does 'Smart card resolution (AI)' supposedly do? I've had it
off."* — that turned out to be a bug report.

The theme is what the engine knew and didn't say. A reanimation spell that
could not reach the graveyard it was printed to reach. A button that charged
{8} for nothing. A toggle whose tooltip described the opposite of its
behaviour. An LLM narrating a reanimation it never performed. A choice never
offered, on a card whose payoff could not have honoured it anyway. In every
case the engine had the information and the surface did not carry it.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.7 | 250/310 (80.6%) | 436/580 (75.2%) |
| **v0.7.9** | **250/310 (80.6%)** | **435/580 (75.0%)** |

**The −1 is one deliberate rule-9 drop, and it is the only row that moved.**
Inventors' Fair was scored 3/3 with two of those three served by the
`fetch-land` registry entry — which had claimed it because its text contains
"sacrifice" and "search your library for". Its actual ability searches for an
**artifact** and puts it in your **hand**. It is now 2/3 with an honest DEAD,
and the detector requires a land-shaped target put onto the battlefield.
Presets: Planar Portal 79 → **78**, the same card; every other preset
byte-identical.

Gates at tag time: **2345 passed + 1 expected fail, 173 files** (v0.7.7
measured in a clean worktree runs 2292 / 166, so this adds **7 files and 53
tests**); lint 0 errors; build clean.

---

## W8 — six kinds of until-end-of-turn residue rode a zone change

Reported: a creature granted protection that dies and is reanimated comes back
protected. Confirmed through the real readers — `canTarget(LightningBolt, …)`
returned **false** against a reanimated 2/2.

`freshOnEntry` had one teardown for granted effects, the `tempGrants` loop, and
protection is **structurally incapable** of being a `tempGrants` member:
`tempGrants` holds KEY NAMES torn down with `delete card[flag]`, and
protection's payload is COLOUR WORDS, so `'red'` there would delete nothing.
Protection needs a NAMED delete in every teardown. The end-of-turn sweep had
one; entry never did.

An audit of every field written onto a battlefield card — 31 agents, each
verdict attacked by two adversarial refuters — found five siblings:

| field | symptom |
|---|---|
| `tempProtection` | reanimated creature untargetable by the colour |
| `haste` | `GAIN_CONTROL` writes it **bare**; an Act of Treason target came back hasty |
| `typeLine` (crew) | a crewed Vehicle came back an artifact **creature** |
| `skipNextUntap` | a Kiora lock followed the card through a blink |
| `loyaltyActivatedThisTurn` | a blinked walker could not tick again (CR 606.3 says it may) |
| `attackingWalkerId` | a reanimated creature came back aimed at a planeswalker |

The two teardowns are now one function in a leaf module, `engine/temporary.js`
— a **function**, not a shared list of names, because two of the three shared
items are RESTORE-then-delete pairs a name list cannot express.
`cleanBattlefield` collapsed from 48 lines to one map and needed no extras of
its own, which is itself the evidence the two lists were one list badly copied.

**The trap, recorded because the suite is blind to it:** tidying
`originalTypeLine`/`crewedThisTurn` into the flat delete list looks like
cleanup and is catastrophic — the restore is *gated on the stamp*, so it never
fires again and the Vehicle is a creature permanently. Measured: with that
mis-fix applied the entire 166-file suite is **green**. Only
`w8-entry-scrub-parity.test.js` catches it.

---

## The second report, card by card

### X1 — a fetched land obeys its own entry rules
*"Sac'd Flooded Strand for a Savai Triome which came in untapped."*

`enterBattlefield` is the one place a permanent's own entry rules are read, and
both fetch paths routed around it. The player path **did not call it** — a raw
array push, the only site in the app that put a permanent onto the battlefield
outside the funnel, taking tapped-ness from the FETCHER's slot config. The
engine path **switched it off**: `tapped: false` was read as "force untapped"
and skipped the whole evaluation. Measured, 0 of 761 cached cards read "onto
the battlefield untapped", so that meaning has no referent at all.

The skip cost far more than tapped-ness — it discarded the entire CHOICE layer.
Executed: a fetched **Watery Grave never offered its pay-2-life**, a fetched
**Underground Mortuary never surveilled**. Both now fire, and a fetched shock
land popping its modal is the visible point of the fix.

Two things the fix made urgent, both closed here. Routing through the funnel
would have **doubled every landfall** (the handler fired it again per land);
the toast moved to the pre-updater idiom `handlePlayerPlayLand` already used,
and `triggerLandfall` was deleted. And `resolveLandChoice` read
`state.activePlayer` — whose TURN it is — so a player cracking a fetch on the
AI's turn (a fetch is instant-speed) charged **the AI** two life, left the
right land tapped, and logged "PLAYER pays 2 life" over the top of both. The
controller is stamped on the request now.

### X2 — say when a choice cannot be offered
*"Serra's Emissary did ETB with no option to pick what card type."*

A real CR 614.12 choice; `asEntersChoice` serves three domains and "choose a
card type" is none of them. **Shipped as a refusal, not a fix**, because
offering the prompt would be worse: `protectionFrom` returns `[]` even with the
type stamped, the printed branch is gated on `hasKeyword(card,'protection')`
which is false for a card Scryfall gives `["Flying"]`, and `statics.js` has no
channel for granting protection to "creatures you control" at all. The player
would pick Creatures and nothing would change.

Worse, it would **score**: the coverage report marks an as-enters clause served
on `asEntersChoice() != null` alone. Shipping the prompt would buy a point for
a field no code reads and drop the card off the half-working list that is the
only thing that would remind anyone to finish it.

Three corpus cards say so now: Serra's Emissary, Phyrexian Revoker, Sewer
Nemesis. **This is the release's most transferable idea** — a visible-refusal
primitive that claims nothing and moves no number.

### X3 — "from A graveyard" means either graveyard
Found while diagnosing Breach, and bigger than the report that turned it up.
`RECURSION_TO_FIELD` accepted "from a graveyard" from 0.3.1, but the resolve
hardcoded the controller's own pile and the UI hardcoded it twice more. So
**Reanimate could never take the opponent's creature** — the entire reason the
card is played. Executed with only the AI's graveyard stocked: it resolved,
moved nothing, and logged "PLAYER has no creature cards in their graveyard"
while an Archon of Cruelty sat in the other pile. Nine corpus cards read the
wider form. A taken creature keeps its OWNER (rule 8), pinned by a test.

### X4 — abilities from other zones are not battlefield abilities
`activatableAbilities` is the battlefield surface, and keyword-cost abilities
share one regex without sharing a zone. "Unearth {8}" was offered on Cityscape
Leveler in play — unearth returns a card FROM THE GRAVEYARD, so it is wrong
twice over, and it emits nothing, so up to {8} was charged for it. "Cycling
{3}" appeared on Triomes. Each keyword now records its zone. Deliberately NOT
gated on "does this emit mutations", which would have silenced 22 equips.

### X5 — the engine stops asserting effects it did not perform
*"Breach the Multiverse did mill us but did not allow me to select anything."*

Both lower rungs refused correctly and whole. The enactor emitted the two MILLs
— real, −10 from each library — and wrote the reanimation into a LOG_MESSAGE
while both battlefields stayed unchanged. It could not have done better: its
prompt is a PRE-resolution snapshot whose graveyard listing predates the mill,
the opponent's library is not in it at all, and there is no verb for handing a
choice to the human. Meanwhile the same prompt says *"Never describe an effect
as though it happened when you did not emit a mutation for it."* Nothing
checked that. Now three unambiguous clause shapes are paired with the mutation
that would have to exist, and a gap logs `[Not applied]` **before** the Judge's
prose. The mill check retroactively guards the 0.7.7 W0 shape, which took a
hand audit of a log to find.

### X6 — cast Faithless Looting from the graveyard, and only that
*"Faithless Looting in graveyard with no indication it can be cast from there"*
— from a player holding zero cards. The parser was never the gap; the ghost
hand was a view over one permission MECHANISM rather than over the question
"can this be cast from where it is".

**The scope is a loop guard.** Flashback exiles on resolution (CR 702.34a);
miss that and the card returns castable forever. Only the compiled-spell
disposal path is patched, so the option is offered only where disposal
provably goes through it — which admits exactly one card. Unburial Rites and
Momentary Blink are refused because a registry entry owns their disposal:
flashback there is unbounded {3}{W} reanimation. The **countered and fizzled**
paths exile too, which is the site a reviewer finds.

---

## Also fixed, found in passing

- **The player's mode choice was written to the wrong field.** `asEntersChoice`
  has returned kind `'mode'` since 0.6.5 K2 (Outpost Siege, Hollowmurk Siege),
  and the reducer's two-way ternary sent it to `chosenColor` while
  `abilityIsLive` reads `chosenMode`. Executed: picking Dragons left **both**
  modes dead. A shipped feature silently discarding the player's answer.
- **"Smart card resolution (AI)"** claimed *"Off = they simply enter the
  battlefield / go to the graveyard"*, and the user had it off while their log
  shows three enactor calls. The enactor is the **bottom rung** and runs
  either way; the toggle only decides whether the model ALSO replaces the rungs
  above it — which makes resolution less accurate, not more. Renamed **"Always
  use AI for resolution"** with honest copy.

---

## Deliberately not done

- **Impending** (Overlord of the Balemurk). Two of 761 cards, four rungs, a new
  piece of turn structure. Both verification passes proved every proper subset
  is worse than today: piece 1 alone gives a 5/5 that enters for `{1}{B}` and
  attacks. 0.7.7's I1/I2 already did the refusal work, so the current behaviour
  is honest.
- **Mesmeric Orb.** The engine has no tap-state event at all, so it is a dead
  claim rather than a broken one. Specced in five steps in the handoff and
  deferred on RISK: `stepGrantsPriority('untap')` is false, so a trigger
  stacked in the untap step **parks the turn forever** and no suite covers it —
  and the required `targetId` change breaks 15 abilities if unscoped while the
  suite catches exactly one.

---

## The threads, which are worth more than the cards

**The entry funnel is optional.** Callers routed around `enterBattlefield` two
ways: by not calling it, and by switching it off with an argument. Overrides
must mean "I am forcing X", never "skip the card's own rules".

**A surface that describes the IMPLEMENTATION lies about the CHOICE.**
`castableFromExile` asked "does this carry a stamp"; `activatableAbilities`
asked "does this compile"; the toggle described a code path. Each produced
either an invisible card or a button that lies.

**A decision the engine cannot offer is silent, not refused** — indistinguishable
from the card working. X2 is the primitive; X5 is its twin at the top of the
ladder.

**Narration derived from the request, not the result.** The fetch logged what it
asked for rather than what happened. Every log line about a permanent should
read the permanent *after* the mutation.
