# 0.11.3 — Commander Mana and Combat

Crucible of the Spirit Dragon offers a combined counter/color choice, including
zero, before paying costs. Its mana resolves immediately and retains its
restriction to Dragon spells and Dragon permanent activations. Human and AI
payments share the rule, including chosen-X abilities and Dragon mana abilities
used while paying for another spell. Practice Mode plans storage payments, and
the payment dialog explains why restricted floating mana cannot pay a cost.

Klauth's Will announces X, modes, and optional artifact/enchantment targets
before payment. Its modes resolve in printed order without damage state actions
between instructions. Losing every actual target causes the whole spell to
fizzle; choosing zero targets still allows the damage mode to resolve. Copies
preserve X, target counts, and object identities, with legal new targets supported.

Inquisitorial Rosette's attack ability creates its vigilant token attacking a
chosen opponent or opposing planeswalker, then gives attacking creatures menace.
Every token's defender is chosen before entry, including independent choices
with token doubling. The trigger survives source departure. Entering attacking
does not trigger attack observers, and scenario reload preserves planeswalker
combat references, including departed defenders without redirecting damage.

The earlier Mana Drain counter/delayed-mana fix and all Commander mechanics
from 0.11.2 are included.

Validation:

- 6,618 passing tests plus one existing expected failure across 396 files:
  114 new behavior tests since 0.11.2.
- 205 completed human browser scenarios across the mechanics work, including
  14 new scenarios for these three card implementations and shared interactions.
- No lint errors; two standing hooks warnings. Production build passes.
- Linux AppImage/deb and Windows NSIS installers build. Both packaged
  applications and Debian metadata pass privacy checks. Update-manifest hashes
  and sizes match. The packaged Linux app
  completes normal Practice setup, starts a four-seat precon table, and keeps
  an opening hand; it displays 0.11.3 with no development hooks. Windows runtime
  behavior was not tested.
- A four-seat practice game completed in 84 seconds with no stalls or validator
  refusal lines; all driver and chat-audit criteria passed.
- Seven presets: 517/553 cards and 941/1006 ability rows classified as handled.
  Public top 1000: 766/1000 and 1377/1780. Deduplicated private corpus A–D:
  272/310 and 481/576. All three per-card/per-ability comparisons against 0.11.2
  have no regressions. The optional report-to-snapshot test passes.

**Full printed support for all five included decks remains incomplete.** The
classifier identifies 23 cards with gaps; complete classification does not
certify legacy behavior. Remaining work includes alternate/additional casting
costs, linked exile permissions, multi-part effects, generic sacrifice observers,
general copy retargeting, legacy trigger timing, and the immediate equip UI.
Battles and general layer dependencies remain unsupported. Scenario saves do
not yet fully round-trip stack and pending choices.
