# ChuckleMagic 0.3.1 — "Deck Truth": aim the engine at the decks people play

## Context

0.3.0 made the engine read card text instead of recognising card names. It was
verified against the preset decks and the ~56-card local database — which is
exactly the blind spot: **every playtest bug the user has reported came from
decks the engine had never seen.**

0.3.1 is the first release scoped from measurement rather than intuition.
`scripts/deck-report.mjs` (added post-0.3.0, see `docs/DECK_REPORT.md`) was run
against two real 100-card Commander decks. The numbers are consistent across
both, which is what makes them worth planning against:

| | deck A | deck B |
|---|---|---|
| Cards resolved | 87/100 | 100/100 |
| Fully readable | 57.8% | 57.6% |
| Cost charged, effect to enactor | 3.4% | 4.4% |
| **Unreadable** | **38.8%** | **38.0%** |
| Registry-covered | 6 | 18 |
| **Silent cards** (no registry entry, nothing compiled) | **29** | **29** |

A *silent* card does nothing at all in Practice Mode and is nondeterministic
with a connected LLM. 56 unique silent cards across the two decks is the number
this release exists to move.

**One finding is not a gap but a live bug, and it changes every game:**

> Wizards reworded oracle text in 2024 from *"enters the battlefield tapped"* to
> *"This land enters tapped."* `landEntry.js` matches only the old phrasing, so
> **triomes, check lands and every modern tapped land enter UNTAPPED.**

Verified against real Scryfall text — Mystic Monastery, Bojuka Bog, Clifftop
Retreat, Haunted Ridge and Luxury Suite all return `entersTappedAlways = false`
and `isCheckLand = false`. It is roughly a ten-line fix and it should ship first.

**Why it was invisible, which matters more than the bug:** `cardDatabase.js` —
the local 56-card database the entire test suite is built from — still carries
the *old* wording ("Woodland Cemetery enters the battlefield tapped unless…").
That database is an **offline fallback only**; when the app is online, Scryfall's
modern wording wins. So every online game has been playing with untapped
triomes while a 492-test suite stayed green, because the fixtures and the live
data have silently diverged.

This is the same failure mode as the 0.2.2 Elf-lord anthem bug — a regex written
against one phrasing and tested against that same phrasing — but with a
structural cause: **our fixtures are a snapshot of oracle text that Wizards
keeps rewording.** S1 has to fix the divergence, not just the regex.

## Milestones

### S1 — The wording bugs (ship this first, it is live)
- **`landEntry.js` modern "enters" templating.** `entersTappedAlways` and
  `tappedUnlessClause` accept both `enters the battlefield tapped` and
  `enters tapped`. Check every other detector in that file for the same
  assumption (`isKarooLand` and the scry/surveil detectors do not depend on the
  phrase, but confirm rather than assume).
- **Audit the whole codebase for the old phrasing.** `grep -rn "enters the
  battlefield"` across `src/` — `events.js`'s `hasSelfEtbTrigger` already
  handles both, `seedEnterCounters` accepts both, but any regex that does not is
  the same bug waiting.
- **Tri-land mana:** `Add {R}, {W}, or {B}` — the `choice` template handles two
  options only, so triomes produce nothing.
- **Close the fixture/live divergence, which is the actual root cause.** Refresh
  `cardDatabase.js`'s oracle text from Scryfall so the offline fallback and the
  online path agree, and add a script (`scripts/verify-oracle.mjs`) that diffs
  the local database against current Scryfall text and fails loudly on drift.
  Run it in CI. Without this, the next reword reopens exactly this hole and the
  suite stays green through it.
- Regression tests built from **real Scryfall oracle text for both wordings**,
  not paraphrase — a tapped land, a check land and a triome each asserted under
  old and new templating.

### S2 — Moxfield import: fail honestly
Moxfield's public API now sits behind Cloudflare and returns **HTTP 403** to the
app's request. The importer has been broken for a while and reports a confusing
generic error. **We are not going to evade the bot protection.** Instead:
- Detect the 403 specifically and say what it means, with the fix in the message:
  *"Moxfield now blocks app requests. Open the deck → Export → Copy, then paste
  the list into the box above."*
- Make the paste path the obvious primary route in the importer UI, since it
  works and always has.
- Keep the IPC proxy in place; if Moxfield reopens API access it starts working
  again with no code change.

### S3 — Graveyard recursion templates (the largest single cluster)
Thirteen of the 56 silent cards are reanimation or graveyard recursion: Animate
Dead, Necromancy, Persist, Reanimate, Stitch Together, Virtue of Persistence,
The Cruelty of Gix, Breach the Multiverse, Ancient Brass Dragon, Archon of
Cruelty, Burning-Rune Demon, Flayer of the Hatebound, Unburial Rites.
- `return target creature card from your graveyard to the battlefield` (×5 as a
  raw phrasing) — the `reanimate` **registry** entry exists; the **template**
  does not, so only the named cards work.
- `return target <filter> card from your graveyard to your hand` (×2).
- Reuse the 0.2.2 Q5 zone-casting plumbing and `ZoneBrowserModal`'s pick mode;
  this is wiring an existing capability to compiled text, not new machinery.

### S4 — Statics: cost reduction and the missing anthem shapes
- `Artifact spells you cast cost {1} less to cast` (×3: Etherium Sculptor,
  Foundry Inspector, Enthusiastic Mechanaut; Lodestone Golem taxes the opponent).
  This belongs in `statics.js` and must feed `solveManaPayment`, which means a
  cost-adjustment hook the mana solver consults — the first genuinely new
  surface in this release.
- Sweep `statics.js` for other phrasings it misses, the way R1 found the
  bare-plural lord form. Cross-check against the report's static counts.

### S5 — The remaining high-frequency templates
Ordered by measured frequency, each roughly one template:
- `destroy all <filter> with mana value N or less/greater` (filtered wipes).
- `As an additional cost to cast this spell, discard a card` (×3).
- `Fabricate N` (×2) — a token-or-counters choice.
- `Overload {cost}` (×2).
- Blink/flicker: `exile target creature, then return it to the battlefield`
  (Displace, Felidar Guardian, Flickerwisp, Ghostly Flicker, Far Traveler).

### S6 — Re-measure, and make the measurement a gate
- Re-run `deck-report` on both decks; the release target is **silent cards down
  from 29/29 to under 15 each**, and readable clauses above 70%.
- Add a `npm run deck-report:presets` shortcut over the two preset decks so the
  number is trivially checkable, and record the current figures in
  `docs/PROJECT_STATE.md` so regressions in coverage are visible.

### S7 — Release 0.3.1
Gates; E2E in a real game with **one of the user's own decks**, not a preset —
that is the whole thesis of this release. Confirm a triome enters tapped, a
check land reads its condition, a reanimation spell returns a creature, and a
cost reducer actually reduces. Tag, publish, re-assert `--latest`.

## Scope discipline

**S1 and S2 are bugs and ship regardless.** S3–S5 are the coverage work and are
individually droppable — each is independently valuable, so if the release gets
long, cut from the bottom of S5 rather than half-finishing several.

**R6 (owner/controller split) and R7 (extract the AI executor) move to 0.3.2.**
That is a change from the plan agreed at 0.3.0 release, and the argument is: the
measurement says the user's decks are losing far more to unreadable text and a
live land bug than to missing mind-control. R6 buys correctness for a handful of
cards; S1–S5 buy roughly a third of two real decks.

**R7 deserves a note, because deferring it has a cost.** `Tabletop.jsx` is 5,837
lines and grew 295 lines during 0.3.0 alone. Every milestone makes it worse and
every milestone after it more expensive. If 0.3.1 runs short, promote R7 over
the tail of S5.

## Explicitly out of scope
Modal spells ("Choose one —", 4 cards) — needs a mode-selection UI and a
different IR shape, not a template. Replacement effects ("…instead", 6 cards:
Gisela, Valgavoth, Stitch Together, Phial of Galadriel, Out of the Tombs, Spirit
Water Revival). CR 613 type-changing (5 cards: Brudiclad, Cyberdrive Awakener,
Mendicant Core, Rise and Shine). Copy effects (3 cards). All four are structural
and belong with priority in 0.4.0.

## 0.4.0 outlook — now evidence-backed
The measurement gives the next major release a shape rather than a guess:
1. **Priority.** Still the headline, and `rules.js` still says outright that it
   isn't modelled. 4 cards in these decks are priority-dependent, but the real
   cost is that every interactive turn feels wrong and the AI never holds up mana.
2. **Replacement effects + CR 613 layers.** 11 cards across two decks, and the
   two mechanics reinforce each other — both are "something modifies what would
   otherwise happen", which the one-shot mutation vocabulary cannot express.
3. **Modal spells**, which need the same choice plumbing as priority stops.
4. Save/resume and the scenario sandbox editor.

## Verification
Unit per milestone, with the S1 tests written from **both** oracle wordings
pulled from Scryfall. The coverage report is the integration test: S6's numbers
are the acceptance criterion, and a milestone that does not move them was
mis-scoped. Existing 492 tests stay green throughout; commit + gates per
milestone. Drive a real game before calling any milestone done — every one of
R2–R5 shipped a bug that only a live game surfaced.

**The lesson this release is built on, stated plainly for whoever picks it up
next:** a green suite proves the code matches its fixtures, not that it matches
Magic. Three of the four worst bugs found since 0.2.2 — the Elf-lord anthems,
the double-charged fetchlands, and the untapped triomes — were invisible because
the fixture and the real card disagreed. Prefer real oracle text everywhere, and
treat any hand-written `rulesText` in a test as a liability that needs a reason.
