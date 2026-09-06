# 0.11.0 — Commander Workshop

Mana Drain previously resolved without countering the opposing spell. It now
counters immediately and grants its delayed mana in the next appropriate main
phase. This checkpoint expands deterministic rules support across the five
included Commander precons and common cards used in other decks.

The shared changes cover announced targets and ward, multi-player resolution
choices, ownership across zones, graveyard targeting and reanimation, restricted
and retained mana, phasing, protection, regeneration, copying with new targets,
and combat/death observers. Card-specific behavior is documented with its
regressions and browser drivers in [PRECON_SUPPORT.md](../PRECON_SUPPORT.md).

Recent additions include Osgir and Feldon copying, Bracers and demonstrate,
Daretti's loyalty choices and artifact-return emblem, Bosh's announced damage
target, Duplicant's linked imprint, Opportunistic Dragon's control restrictions,
Extract from Darkness's mill-before-choice order, and Danse Macabre's simultaneous
sacrifices and returns. Commanders remain available while a resolving spell
finishes its choices; automatic recovery now covers every AI seat.

Validation on the release tree:

- 6,129 passing tests plus one existing expected failure across 382 files.
- 145 completed human browser scenarios throughout the mechanics work.
- No lint errors; two standing hooks warnings. Production build passes.
- Linux AppImage/deb and Windows NSIS packages build; update-manifest hashes
  and sizes match the artifacts. Packaged code and Debian metadata pass the
  privacy check. The packaged renderer shows 0.11.0 with development hooks absent.
- A four-seat practice game completed in 104 seconds with no stalls or validator
  refusals; all driver and chat-audit criteria passed.
- Seven preset decks: 508/553 cards and 922/1007 ability rows classified as
  handled. Compared with 0.10.1: 81 card gains and no card/ability regressions.
- Public top 1000: 766/1000 cards and 1374/1780 rows; 30 card gains and no card
  regressions. The positional diff flags Springheart Nantuko because its old
  bestow row disappeared; the same one served row remains served.
- Deduplicated private corpus A–D: 272/310 cards and 481/576 rows; two card
  gains and ten ability gains, with no classified regressions.

This is an intermediate release. **Full support for the five included decks is
not complete.** The current audit still identifies 37 cards with gaps, and some
legacy behaviors need verification even where every text row is classified as
handled. Outstanding groups include alternate/additional costs, linked exile
permissions, multi-part targets, characteristics, and exact trigger timing.
Battles remain unsupported. The audit and absence of fallback messages do not
certify complete printed rules behavior.
