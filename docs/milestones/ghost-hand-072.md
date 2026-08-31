# 0.7.2 — "Ghost Hand"

**Milestone prefix `R`. Built 2026-08-26, against `v0.7.1`.**

Scoped from the user directly: *"castable cards from other zones should appear
in hand but with a special border depending on zone (like MTG Arena)"*, plus
two label renames. The first Arena-parity **surface** milestone — no engine
rung changed, which is why the corpus is byte-identical.

---

## Where it stands

| | merged cards | merged abilities |
|---|---|---|
| v0.7.1 | 250/310 (80.6%) | 438/580 (75.5%) |
| **v0.7.2** | **250/310 (80.6%)** | **438/580 (75.5%)** |

Unchanged **by design and verified by a run**: R1 adds a read-only surface
over an authority that already existed. A milestone that claims coverage it
did not earn is the failure mode §2D of the handoff exists to prevent.

---

## R1 — the ghost hand

**What Arena does:** a card you may cast from somewhere other than your hand
joins the hand display wearing that zone's colour, instead of hiding behind a
zone-browser click nobody makes in the heat of a turn.

**What we had:** the engine's impulse permission (`castPermission`, 0.6.0
E12a / 0.6.2 G1) was fully real — stamped, windowed, zone-checked, AI-served —
but the only PLAYER path to it was opening the exile browser and finding the
Cast button. The feature existed; the surface didn't.

**What landed:**

- `ghostHandEntries(state, controller)` (`abilities.js`, beside its authority
  `castableFromExile`): every card the controller may cast or play right now
  from a zone other than their hand, tagged with the zone. It scans BOTH exile
  piles because a permission for one side routinely sits in the other side's
  pile (E12a: exile is owner-keyed; Villainous Wealth casts out of the
  opponent's). The fan **reflects** permissions; it never grants one.
- The hand fan renders ghosts after the real cards, inside the same arc, with
  `GHOST_ZONE_CHROME` — an orange border + "Exile" badge + a tooltip naming
  the granting card and stating that normal timing rules still apply (the
  chrome marks the ZONE and the open window, never the castability of this
  exact moment — same convention as a hand card, which is also always shown
  and refused out loud at the wrong time). A `graveyard` entry (purple) is already in the map so
  flashback/escape/unearth plug in as a second ENTRY, not a second surface.
- Ghosts cast/play through the SAME handlers as hand cards
  (`handlePlayerCastSpell` / `handlePlayerPlayLand`, both of which already
  removed a card from whichever zone it really occupies). No second cast path
  — the 0.4.2 Y2b rule. The ghost's click menu offers Cast only; Discard is
  withheld by omitting `onMoveToZone`, because the card is not in the hand to
  discard.
- Ghosts never count toward hand size (the 0.4.4 A2 counter reads
  `playerHand` alone), and an empty hand with a live ghost shows the ghost,
  not "Your Hand is Empty".

**Verified in a driven game** (scenario boot, real handlers): a stamped Sol
Ring in the player's exile and a stamped Forest in the AI's exile both joined
the fan in chrome; the unstamped exile card did not; the Sol Ring free-cast
onto the battlefield and left the fan; the Forest played as the turn's land
drop from the AI's pile; menus read Cast-only vs Cast+Discard. Engine tests:
`ghost-hand.test.js` (8) — the owner-keyed shape, the lapsed window, the
stamp-dies-with-the-zone exploit, both piles in one call.

## R2 — the labels

"Aether Battlefield" → **Battlefield**, "Aether Resolution Enactor" →
**AI Resolution**, "Aether Stack" → **Stack** (the board header and the
AI-prompt line in `gemini.js`). Standard MTG terms, per the Arena-parity
goal. Card names (Aether Tunnel) and chat flavour lines are untouched.

## R3 — scenarios can stamp a permission

`mintCard` whitelists `castPermission` (copied, never shared), because an
impulse window is board state the same way an as-enters choice is — G1's own
comment anticipated "a scenario built by hand" reaching the read sites, and
until now no scenario could build one.

---

## What the adversarial review added (three lenses, refute-by-default verify)

- **The round trip keeps the stamp.** `toScenario` now serializes
  `castPermission` exactly as it does an as-enters choice, or capturing a
  live impulse-window board reloads with an empty ghost hand and no warning
  (the 0.5.1 failure class, recurred). Round-trip test added to
  `y2-scenario.test.js`.
- **The harness can reach the surface.** `__chuckle.do.cast/playLand` resolve
  through `findPlayable` — hand first (a same-name hand copy keeps winning),
  ghosts as the fallback — or the project's primary verification path could
  not drive the feature it was verifying. Driven in a fresh tab: both a
  free-cast ghost and a ghost land in the AI's pile, by name.
- **The permission is re-read at the moment of removal.** A payment modal can
  sit open across the turn boundary that lapses a non-free stamp (the G1
  sweep), and no click-time gate can see that — pre-existing via the zone
  browser, more reachable from an always-visible fan. `castWithPayment` now
  re-asks `castableFromExile` against the freshest state for an exile origin
  and refuses out loud. Sandbox stays anything-goes.
- **Accepted, with the reason written down:** a hand-authored scenario stamp
  can state a window the engine would never grant (`EXILE_TOP` enforces
  maxMv/includeLands at stamp time only). That is the loader trusting its
  author, exactly as it does for every other zone — noted at `mintCard`.

---

## What this deliberately is NOT

- **Not a hand-card activation surface.** Cycling from hand, and the
  flashback/unearth/escape/retrace family, still need `activatableAbilities`
  reachable from a hand card — that is the 0.7.0 follow-up unchanged. When a
  graveyard mechanic lands, its display half is one `GHOST_ZONE_CHROME` entry
  and one `ghostHandEntries` clause.
- **Not a coverage move.** See the table.
