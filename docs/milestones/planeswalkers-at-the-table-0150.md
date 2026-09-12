# 0.15.0 — Planeswalkers at the Table

Choose a different model for every opponent, bring your own planeswalker persona,
and play with a color theme that suits you. This release also fixes the reported
Mesmeric Orb and Meathook Massacre failures and adds extensive Commander support
through the shared rules engine. Arbitrary Commander deck support remains in
progress; the remaining classified gaps are listed in [EDHREC gaps](../EDHREC_GAPS.md).

## Match setup and appearance

- Every AI seat can inherit the table connection, choose another model on it,
  use an independent local or hosted connection, or run Practice. Model discovery,
  connection testing, model labels, and separate connection health help set up
  matchups. Decisions and chat use that seat's configuration. Four different
  models across two test backends were verified through real game requests.
- Appearance & profile is available from setup and during play. Obsidian,
  Midnight, and High Contrast palettes persist locally.
- The human planeswalker profile has a portrait, name, title, and roleplay
  description. Import SillyTavern JSON or PNG character cards and export JSON.
  AI prompts receive the profile text; portraits stay local.

## Card and gameplay changes

- Mesmeric Orb observes each permanent actually becoming untapped and mills its
  controller. Meathook's separate death clauses count tokens, gain life, and
  drain the appropriate opponents in four-player games.
- Forty-five further mechanism clusters complete more searches, recursion,
  sacrifice choices, combat pumps and prevention, protection, draw limits,
  counters, trigger conditions, Equipment grants, token copies, and mana costs.
  This includes Storm, Graft, Evolve, Adapt, Eternalize, and Delve.
- Mana uses current battlefield characteristics and actual costs: Selvala's
  allocations, paid mana abilities, conditional production, restrictions, and
  separately paid tapping are shared by human and AI paths.
- Library selections offer real choices and ordering. Dig Through Time,
  Treasure Cruise, Rites, and Loot use the appropriate private selections,
  Delve costs, bottom ordering, and battlefield-entry decisions.
- Modal lands can be played from either eligible face. Growing Rites transforms
  into Itlimoc, and Etali's paid transformation works. Ojer Taq returns from death
  as Temple of Civilization and can transform back after three attackers.
- Go for the Throat correctly excludes artifacts at casting and resolution.
  Scute Swarm's landfall copies use individual triggers, current land counts,
  and the source's copiable values, including after removal.
- Combat response windows, cleanup priority, token cache isolation, and several
  failures caught in complete Practice games have dedicated regression cases.
  Pending choices, object identity, ownership, and four-seat mirroring are tested
  across the new mechanics.

The individual checkpoints are linked from [Project State](../PROJECT_STATE.md).
Seven earlier unpublished checkpoints since 0.14.0 also cover cast permissions,
protection, damage amplification, tutors, X-sized effects, and mana bonuses.

## Validation and scope

The full suite passes **10,348 tests plus one expected failure across 549 files**.
Every mechanism checkpoint includes focused tests and browser verification.
The final four-seat Practice game completed in **125 seconds**, with zero stalls
or validator refusals and a clean **1,872-line** full log. Game and chat audits
pass. Lint reports no errors and the two standing hook warnings; the production
build passes. The included-deck audit reports zero classified gaps across 353
unique cards. The AppImage, Debian package, and Windows installer pass packaging and integrity
checks. Both update manifests match their filenames, SHA-512 hashes, and sizes;
all six assets are below the registry size limit. Linux and Windows contain the
same application archive. The packaged desktop app passes first-run Practice
setup, high-contrast/profile editing, per-seat configuration, and reload
persistence checks. The preload bridge works and development hooks are absent.
Source and packaged-application privacy scans are clean.

The fixed top-1,000 audit reports **902 executable card buckets** and
**1,648/1,836 served ability/access rows**, with **149 cards retaining listed gaps**.
The audit now checks access to back faces as well as their effects. These counts
identify coverage; they do not establish complete behavior for every interaction.

Remaining work includes Etali's entry effect and poison trigger, additional
cast-from-exile/top-of-library mechanisms, extra combats, player counters,
several replacement effects, and other rows in the gap list. The next session
continues by mechanism with played regressions, including checks for false credit
on cards the classifier already considers served.
