# 0.11.2 — Commander Interactions

Bogardan Hellkite now announces its targets and divides five damage before
players respond. Each chosen target receives at least one; choosing zero is
legal. An illegal target loses its assigned share. Damage and resulting deaths
are simultaneous, with combined triggers ordered by active player then turn order.

Sewer Nemesis chooses a player before entering, including independent choices
for token copies and simultaneous reanimation. Its size follows the chosen
player's graveyard and its cast-triggered mill uses the stack. Entry observers
and remaining spell instructions wait for the choices.

Sludge Monster announces optional entry/attack targets and applies its global
counter effect to non-Horrors. Abilities return when the effect ends. Supported
keyword grants, Aura base setters, and Equipment reattachment use timestamps
that survive scenario reload; adding a slime counter does not reset the source.

Hellish Rebuke grants temporary damage triggers to opposing permanents. It
tracks caster and controller separately, sacrifices the same damaged object,
and applies life loss independently. Defenders of Humanity binds separate X
values for casting and activation. Redemptor Dreadnought offers its optional
exile cost and links that card to attack bonuses based on its current power.

This release includes the earlier Mana Drain counter/delayed-mana fix and all
Commander mechanics from 0.11.1. The README download link now goes directly to
GitGud Releases. Shadow classification matches its existing combat behavior.

Validation:

- 6,504 passing tests plus one existing expected failure across 393 files:
  212 net tests added since 0.11.1.
- 191 completed human browser scenarios across the mechanics work, including
  27 new scenarios for these six card implementations and shared interactions.
- No lint errors; two standing hooks warnings. Production build passes.
- Linux AppImage/deb and Windows NSIS installers build. Update-manifest hashes
  and sizes match. Both packaged applications and Debian metadata pass privacy
  checks. The packaged Linux app completes normal Practice setup, starts a
  four-seat precon table, and keeps an opening hand; it displays 0.11.2 with no
  development hooks. Windows runtime behavior was not tested.
- A four-seat practice game completed in 60 seconds with no stalls or validator
  refusals; all driver and chat-audit criteria passed.
- Seven presets: 515/553 cards and 938/1006 ability rows classified as handled.
  Public top 1000: 766/1000 and 1377/1780. Deduplicated private corpus A–D:
  272/310 and 481/576. All three per-card/per-ability comparisons against 0.11.1
  have no regressions. Redemptor's casting cost is tested separately from effect
  rows. The optional report-to-snapshot test passes.

**Full printed support for all five included decks remains incomplete.** The
classifier identifies 26 cards with gaps; complete classification does not
certify legacy behavior. Remaining work includes alternate/additional casting
costs, linked exile permissions, multi-part effects, generic sacrifice observers,
copy retargeting, and legacy trigger timing. Divided-damage copies preserve
unchanged targets and amounts; general retargeting remains outstanding. The
new timestamp handling does not establish a general layer-dependency engine.
