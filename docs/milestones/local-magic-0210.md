# 0.21.0 — Local Magic

This release fixes issues found in the first fully local, four-player LM Studio
playtest and adds 36 shared rules clusters (68–103). Human and AI seats use the
same payment, targeting and resolution rules, with capture/restore coverage
for the new choices.

## Local-pod fixes

- Custom/OpenAI-compatible requests now receive 180 seconds by default. The
  deadline covers reading the response body, and abandoning a match cancels
  the request. The supplied game had eleven calls hit the old 60-second limit.
- Cyberdrive Awakener animates the controller’s noncreature artifacts until
  cleanup. The Valeyard repeats each opponent’s villainous choices in order.
- Golbez announces its graveyard target before responses and applies its
  artifact-count condition and returned-card-power life loss correctly.
- Remounting the table no longer records old game history as new log entries.
- Forbidden Orchard’s Spirit is a targeted stack trigger for both manual
  mana floating and automatic payment. The token appears on resolution.

The original LM Studio game was audited, not replayed. Controlled timeout
regressions and fresh Practice games validate the fixes; they do not establish
that every local model will finish every request within three minutes.

## Commander rules additions

- **Copies, library access and casting:** targeted ability copies, Demonic
  Consultation and Tainted Pact, Thassa’s Oracle, improvise, Vesuva and
  Mockingbird entry copies, library-top casting, conditional graveyard casting,
  granted escape/retrace, transmute, searched-library events and Urza’s paid
  shuffle/exile ability with its free-play window.
- **Types, stats and combat:** devotion-based creature types, creature lands,
  Mirror Entity and Liquimetal Torque’s temporary changes, Maskwood Nexus and
  Ashaya’s continuous type changes, Destiny Spinner’s land animation, attack
  taxes and requirements, mobilize, riot, echo and life-paid ward.
- **Counters, attachments and choices:** Banner of Kinship’s entry count,
  Felidar Retreat’s modes, Monument to Endurance’s per-turn mode restrictions,
  counter movement through Nesting Grounds, keyword-counter timestamps, The
  Ozolith’s storage and transfer, granted/restricted equip, attachment type
  changes, modal target ranges and restored retargeting choices.
- **Other shared effects:** dice-result tokens, persistent creature-anthems
  from emblems, stacked self-sacrifice, Six’s mill/land selection and Ripples
  of Undeath’s optional mana/life payment to recover a milled card.

## Validation and remaining work

11,335 tests pass plus one expected failure across 617 files. Fifty-six browser
scenarios cover the development batch. The final four-seat Practice pod reaches
game over in 95 seconds with zero stalls and zero validator refusals. Lint and
production builds pass with standing warnings. All five included precons retain
zero classified gaps across 353 unique cards; the other presets and supplied
four-deck corpus show no coverage regressions.

The fixed top-1,000 audit advances from 937 to 958 executable card buckets and
from 1,697/1,834 to 1,745/1,830 served ability/access rows. The number of cards
with classified gaps falls from 109 to 65. Four rows merge as compound wording
is handled together. These measurements use the fixed cached ranking, and
coverage credit does not prove every interaction of a card is complete.

**Top-1,000 completion and arbitrary valid Commander-deck support remain in
progress.** The remaining work includes Mox Diamond’s entry replacement,
manifest/face-down cards, additional casting costs and linked permissions,
distribution and multi-player continuations, discover, and other mechanisms
listed in [EDHREC_GAPS.md](../EDHREC_GAPS.md). The Valeyard’s voting ability
also remains unserved.

Linux AppImage, Debian and Windows installers are included. Installer archive
integrity and the packaged application payload comparison pass. Both update
manifests match their asset names, SHA-512 hashes and sizes; all six assets
fit the registry limit. Packaged-source checks exclude private diagnostics.
The packaged desktop passes first-run Practice setup, profile/theme persistence,
native save/Resume through completed mulligans, and disabled development hooks.
