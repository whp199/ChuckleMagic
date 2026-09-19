# EDHREC cluster 101 — counter storage and all-counter transfers

The Ozolith now stacks its departure trigger using the creature’s last-known
counter counts. Each source receives a separate copy, including departures to
hand or exile. The storage object must retain its battlefield identity to
receive them. Counter-placement replacements apply at its current controller.

Its combat trigger checks for counters, announces a legal creature target,
then offers to move all current counters as it resolves. Target and source
identity are rechecked; counters added in response are included. Humans can
decline, and Practice transfers only when its counter policy sees a gain.
Both target announcement and the optional transfer survive exact capture.
Departure cleanup also clears keyword-counter timestamps in the destination.

This follows the [Ikoria release notes](https://magic.wizards.com/en/news/feature/ikoria-lair-behemoths-and-commander-2020-edition-release-notes-2020-04-10).
Fifteen focused tests cover four seats, departure zones, nonqualifying events,
effective creature types, last-known values, source and trigger copies,
replacements, control changes, intervening conditions, blink/phasing, targets,
optional choices and capture. Two browser scenarios use Swords to Plowshares
to create a real departure, restore the storage trigger and combat choices,
then verify both complete movement and declining an opponent-targeted transfer.

Full suite: 11,305 passing tests plus one expected failure across 615 files.
Fifty-two browser scenarios pass across this development session. Lint/build
pass with standing warnings. Fixed audit: 958 executable buckets,
1,743/1,830 served rows, 67 gap cards; no measured regressions. The broader
corpora and fresh Practice pod remain the passing cluster-100 checks.

Harnesses: `scripts/drive-counter-storage.mjs` and
`src/engine/__tests__/edhrec-counter-storage.test.js`.
