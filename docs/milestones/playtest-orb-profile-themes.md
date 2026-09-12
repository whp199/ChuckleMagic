# Working checkpoint — untap observers, death clauses, and personal settings

2026-09-12. This is a development checkpoint after 0.14.0, not a published
release. Arbitrary Commander support remains in progress.

## Reported game

Reviewed `debug-2026-09-12T04-06-31-504Z.json` from the user's 0.14.0 game.
Mesmeric Orb was present while players untapped without milling. The engine
only collected a permanent's own untap trigger. It also parsed Orb's recipient
as a target controller, then ignored the recipient while emitting the mill.

Untap collection now captures observers across all live battlefields. Untap-step
events wait until upkeep; effect-driven untaps stack their triggers after the
effect. Each tapped-to-untapped transition is separate. Event snapshots retain
the source and the permanent's controller; source removal, seat transposition,
countered triggers, skipped untaps, phasing and ability loss have regressions.
The existing mill effect now honors its audience, including the triggering
permanent's controller. This is shared text-driven behavior, with no named-card
registry exception.

Meathook's death observer read only its first death clause and missed opposing
creatures. The reported game did log one life lost by each opponent for Soul
Warden, but omitted the life gain for the human's creatures. Death observers
with multiple clauses now match each clause independently and produce separate,
counterable triggers. Tokens count; noncreature artifacts and exiled creatures
do not. The controller at death determines which ability fires, not the owner.
The existing X-entry shrink effect remains in use.

Meathook's own creatures dying drain every opponent; opposing creatures dying
give its controller life. See the [official Midnight Hunt notes, page 28](https://media.wizards.com/2021/downloads/MID_Release_Notes/EN_MTGMID_ReleaseNotes_08312021.pdf).

## Appearance and player profile

**Appearance & profile** is available on the home screen and beside the human
battlefield. Preferences persist locally and apply across matches.

- Obsidian, Midnight, and High Contrast palettes use shared text and surface
  tokens across the table, dialogs, setup, log and chat. High Contrast provides
  bright neutral text, visible control outlines, keyboard focus rings and wider
  scrollbars. Card artwork and mana colors remain recognizable. Reduced-motion
  system preferences are respected.
- The human's profile supports a portrait, name, title and description. Names
  and portraits appear in setup and the table; chat and turn prompts receive
  text as roleplay background, never as rules authority. Portraits stay local
  and are excluded from game snapshots and model prompts.
- Local PNG/JPEG/WebP portraits are resized before storage. Profiles export to
  JSON and import from that format or SillyTavern JSON/PNG character cards.
  Cancel restores the saved theme and leaves the saved profile intact. Invalid
  imports and failed saves report an error without claiming success.

## Validation

- **9,262 passing tests, one expected failure, 489 files.** Added 17 engine and
  eight preference tests. Updated an old conditional assertion that had passed
  without examining any stacked item: two death clauses must resolve as two
  separate abilities, not an ambiguous whole-card fallback.
- Lint: zero errors, the two existing hook warnings. Production build passes
  with the existing bundle-size warning.
- Included-precon audit: 353 unique cards, zero classified gaps. Classification
  is still not proof of complete printed behavior; this reported game is an
  example of why browser regressions and full resolution tests matter.
- `scripts/drive-orb-profile-themes.mjs`: actual profile image upload, SillyTavern
  JSON import and profile export, saved settings after reload, Cancel, changes
  during a match, Escape and a 390px dialog layout. Rendered High Contrast help
  text measured **15.90:1**, and field borders **15.46:1** on their backgrounds.
  These samples are not a claim of an exhaustive accessibility audit.
- Real four-seat card controls: Dramatic Reversal untapping two nonlands beside
  an opposing Orb mills the human's library twice; Meathook cast with X=2 kills
  five tokens, gains three life and makes each opponent lose two.
- Fresh four-seat deck-D Practice game: **65 seconds**, game over, zero stalls,
  zero validator refusals, every game/chat audit criterion passed. Local capture:
  `tmp/drives/2026-09-12T04-33-32Z/latest.json`.

Browser screenshots and results are in `tmp/orb-profile-themes/`. The reusable
manual scenario is [orb-meathook.json](../../scenarios/orb-meathook.json).

## Next

Continue the shared-mechanism Commander work listed in NEXT_SESSION: imprint,
search disposal, improvise, draw-step conditions and additional combat phases.
Keep adding played-interaction regressions for reported cards even when coverage
already marks their effects as served. Release version remains 0.14.0.
