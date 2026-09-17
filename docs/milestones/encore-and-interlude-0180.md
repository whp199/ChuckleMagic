# 0.18.0 — Encore and Interlude

Two shared-mechanism clusters extend Commander gameplay after 0.17.0, a
fourth hardening pass lets a reasoning model answer and walks a four-seat
pod to combat properly, Goldspan Dragon's attack trigger is served, and the
repository gains a round-3 showcase pod. The additional combat phase and the
multi-target blink now resolve through the shared engine. Human and AI seats
use the same rules, with paid actions and pending-state capture/Resume
checks.

## Card and gameplay changes

- **The additional combat phase (cluster 61):** "After this main phase,
  there is an additional combat phase followed by an additional main phase",
  "After this phase, there is an additional combat phase" and "After the
  second main phase this turn …" are one grant keyed to the phase it follows;
  the turn is laid out as a queue of steps as that phase ends, with a combat
  ordinal, beginning-of-combat triggers firing again, and "at the beginning
  of that combat" untaps. Aggravated Assault, Relentless Assault, Seize the
  Day, World at War, Aurelia the Warleader, Moraug (its per-attack anthem and
  main-phase landfall), Port Razer (and its attack restriction), Godo, Scourge
  of the Throne with dethrone, Hellkite Charger's payment, Karlach's "whenever
  you attack", Najeela's combat-only activation, and Combat Celebrant's exert
  (an optional attack trigger the human answers as a may and the practice
  seat takes when another creature is attacking). The practice seat activates
  an additional combat in its own second main phase with an attacker still
  standing; a model seat's main-2 attack declaration with a grant pending
  walks to that combat, and the actor prompt says so.
- **The multi-target blink and the mass phase-out (cluster 62):** "Exile two
  target artifacts, creatures, and/or lands you control, then return those
  cards …", "up to two …", "any number of …", the end-step return of Eerie
  Interlude and the phase-out of Clever Concealment ride the fixed-target
  session the human, the validator and the practice seat already share; the
  rung re-checks every target, returns them under the caster or the owner as
  printed (each a new object whose entry trigger fires again), records one
  delayed return per card for the end-step form, or phases them out
  together. Ghostly Flicker, Eerie Interlude, Clever Concealment, Displace,
  Brago's trigger and Guardian of Faith's entry.
- **Goldspan Dragon:** "Whenever this creature attacks or becomes the target
  of a spell" is one ability on both events; its attack half no longer falls
  to the enactor, and a "becomes the target of a spell" trigger refuses an
  ability aimed at the subject.
- **Model seats (fourth faceoff pass):** a contentless or cut-off first
  reply is asked again with four times the output room and three minutes,
  the reasoning included, and a reply whose content is empty but whose
  reasoning ends in the JSON is read from there; every capture entry carries
  the reply's finish reason, usage and reasoning length; the combat walk
  passes priority from the seat's own window and parks the declaration, so a
  four-seat table walks to the declare-attackers step; the prompt says a
  targeting channel needs a target.
- **The round-3 showcase pod:** three new lists under
  `decks/showcase-lmg/round3/` — Brago (blink), Aurelia (additional combats)
  and Teysa Karlov (doubled death triggers) — beside the round-2 champion's
  Aesi, every card audited as engine-served.

## Validation and remaining work

10,758 tests pass plus one expected failure across 571 files. Both clusters
include engine, real browser, capture/Resume and complete four-player
Practice-game checks. The final pod passed in 105 seconds with zero stalls or
validator refusals and a 1,692-line log with no unresolved-effect lines.
Lint and production builds pass with standing warnings; included precons
retain zero classified gaps.

The fixed top-1,000 audit now reports 921 executable card buckets and
1,682/1,836 served ability/access rows, with 125 cards retaining gaps (from
914, 1,674/1,836 and 132 at 0.17.0). Preset and supplied-corpus comparisons
show no regressions. **Full arbitrary Commander-deck support remains in
progress.** Coverage credit does not establish complete behavior for every
interaction; Mox Diamond's entry replacement, Kodama of the East Tree's
conditional put, Semester's End's counters, Yorion's untargeted exile and
the other listed gaps remain future work. A thinking model's retry can take
up to three minutes; the "Response windows" table setting can hand a slow
seat's response windows to the practice actor.

Linux AppImage, Debian, and Windows installers are included. Installer
integrity, update-manifest hashes/sizes, packaged-source privacy and desktop
smoke checks pass.
