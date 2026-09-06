# 0.11.1 — Commander Choices

Players can now distribute combat damage freely among blockers, with explicit
amounts and a fresh choice in each damage step. Trample requires lethal damage
assigned to every blocker before assigning damage to the defender. Indomitable
Might separately offers its choice to assign damage as though unblocked.

Warlock Class has paid, persisted levels and separate end-step triggers that
players can order. Its second level offers the mandatory card choice from the
top three. Class levels are designations, reset on re-entry, and display on
cards. Barbarian Class's third level grants haste.

Callidus Assassin offers its optional copy choice, enters tapped when copied,
and announces the optional same-name destruction target. Players can order the
copied and added entry abilities. Permanent copies retain their copied form
across turns and restore the physical card's identity when leaving play.

Uchuulon counts the union of controlled Crab, Ooze, and Horror creatures once
each. Its end-step ability announces an optional opposing graveyard target and
creates a copy only after successfully exiling that object. Its copies retain
the appropriate characteristic definition or Endless Evil's 1/1 exception.

Validation:

- 6,292 passing tests plus one existing expected failure across 387 files:
  163 behavior tests added since 0.11.0.
- 164 completed human browser scenarios across the mechanics work, including
  19 new scenarios for these changes. Indomitable Might's three scenarios were
  also rerun after the combat allocation change.
- No lint errors; two standing hooks warnings. Production build passes.
- Linux AppImage/deb and Windows NSIS installers build. Update-manifest hashes
  and sizes match, and both packaged applications plus Debian metadata pass
  privacy checks. The packaged Linux app completes normal Practice setup,
  starts a four-seat precon table, and keeps an opening hand; it displays
  0.11.1 with no development hooks. Windows runtime behavior was not tested.
- A four-seat practice game completed in 81 seconds with no stalls or validator
  refusals; all driver and chat-audit criteria passed.
- Seven presets: 510/553 cards and 928/1007 ability rows classified as handled.
  Public top 1000: 766/1000 and 1375/1780. Deduplicated private corpus A–D:
  272/310 and 481/576. None of the three diffs against 0.11.0 has a card or
  ability regression. The optional report-to-snapshot test passes.

**Full printed support for all five included decks remains incomplete.** The
audit identifies 33 cards with classified gaps, and legacy behavior still needs
verification where classification is complete. Remaining work includes
alternate/additional casting costs, linked exile permissions, multi-part
effects, creature characteristics, and general trigger timing. The release
does not certify complete rules behavior for arbitrary Commander decks.
