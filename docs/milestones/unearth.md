# Unearth and departure replacement

Printed Unearth now activates from its controller's graveyard at sorcery
speed, pays its mana cost and uses the stack. The paid ability remembers the
same graveyard object; a countered ability or a source that left that graveyard
visit cannot return a replacement card or refund the payment. This is an
activation, so returning the creature produces entry events without cast events.

The returned permanent gains haste, receives a separate next-end-step exile
trigger and is exiled if it would leave for another zone. Countering the delayed
trigger leaves the haste and departure replacement in force. Phasing and control
changes retain the link. A blink into exile can return a fresh permanent that
has neither the old Unearth effects nor its delayed-exile identity. Removing
abilities does not remove the departure replacement; indestructible still
prevents destruction. Sacrifice, lethal damage, zero toughness, wipes, bounce
and library moves use the appropriate departure destination.

Mass bounce now honors Unearth, ignores phased-out permanents and reports
leave events after the simultaneous move. Leaving observers read the battlefield
before the bounce. The AI executor also enforces sorcery timing before spending
activation costs, matching the validator and human controls.

Priest of Fell Rites can Unearth, immediately activate its tap ability, pay
three life and sacrifice into exile while returning the announced creature.
Printed Unearth on Cityscape Leveler uses the same graveyard activation path;
this checkpoint does not certify its other triggered behavior. Granted Unearth
abilities and other cards' unrelated riders still need their own implementation
and behavioral evidence.

Paid activations, returned permanents, delayed triggers and supported pending
entry choices survive captures. Named scenarios preserve the returned card's
Unearth link and its delayed record. Ordinary Resume is verified for a paid
activation. Rules follow [CR 702.84](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt)
and [the official Unearth notes](https://magic.wizards.com/en/news/feature/modern-horizons-2-release-notes-2021-06-04).

Validation:

- **39 new behavioral tests** cover every seat, timing, actual payment, copies,
  graveyard identity, immediate tapping, departure replacements, control changes,
  phasing, ability loss, mass bounce and saved state. Full suite: **8,805 passed
  plus one expected failure across 454 files**.
- Seven human browser scenarios cover payment, capture and ordinary Resume,
  Priest's immediate tap activation, Stifle on both response windows,
  graveyard-exile responses, Cloudshift and overloaded Cyclonic Rift.
  The paid activation and delayed-trigger screens were inspected visually.
- A fresh four-seat Practice pod completes in **84 seconds** with zero stalls
  or validator refusals and all game/chat-audit criteria passing. Priest is
  countered, Unearthed, attacks with haste and is exiled in that game. Its full
  live log contains seven other fallbacks: two Guiltfeeder attack triggers,
  three It That Betrays attack triggers, one Ancient Brass Dragon combat
  trigger and Breach the Multiverse. Investigate the extra attack triggers
  before resuming the broader gap list; passing the driver is not a clean
  resolution audit.
- Lint has no errors and the two standing Tabletop hook warnings. The production
  build passes with its existing bundle-size advisory.
- The supplied corpus reaches **277/310 executable card buckets and 486/576
  served effect rows**, with 69 cards retaining unserved rows. Deck D reaches
  **88/100 and 149/177**, with 21 cards retaining unserved rows; A reaches
  **81/90 and 139/162**, with 19. Only the two printed Unearth rows change.
  The other supplied decks, seven presets and cached top 1,000 are unchanged.
  All five included precons retain zero classified effect gaps.

Continue the remaining supplied-deck reanimation and creature-entry effects,
then decks C and A, then the EDHREC gap list. Arbitrary Commander support remains
in progress; classifier coverage is a triage measure, not full rules acceptance.
