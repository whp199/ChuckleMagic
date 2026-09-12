# EDHREC cluster 31 — departure returns

Rancor now returns from the graveyard after leaving the battlefield, with a
normal triggered ability and response window. Discarding, milling, countering
the Aura spell, or removing its target before it resolves does not return it.

Kaya's Ghostform now returns its enchanted creature or planeswalker after death
or exile. It remembers the Aura's controller, the card's owner, and the exact
object in the first destination zone. Moving that card again invalidates the
return, even when the physical card later comes back to the same zone. Tokens
trigger but cannot return. The Aura does not return with its host. Simultaneous
wipes, creature death doublers, countered triggers, and saved pending returns
use the ordinary stack.

The shared Aura restriction parser now accepts planeswalkers. The browser
also exposed that the zero-loyalty sweep silently removed planeswalkers:
the SBA runner now announces those departures through the common funnel before
orphaned Auras are removed. Creature-only death observers retain their type
filter. Phased planeswalkers are excluded from the loyalty sweep.

Validation: 33 focused engine tests; four browser cases covering paid Rancor
and Bolt, Noxious Revival in response, a stolen Ghostform host exiled by Swords
to Plowshares, and a planeswalker killed by Bolt and returned at starting
loyalty. Pending returns survive capture/reload. All four browser logs are
free of unresolved-effect fallbacks. Full suite: 9,870 passing tests plus one
expected failure across 528 files. Lint and build pass with standing warnings.

Fixed top-1000 audit: 889 executable card buckets, 1,567/1,764 served effect
rows, and 159 cards with remaining gaps. Bucket credit does not mean complete
card support. Continue mechanism and behavioral audits before release.

Rules references: [War of the Spark release notes](https://magic.wizards.com/en/news/feature/war-spark-release-notes-2019-04-19)
for Ghostform's destination, ownership, simultaneous departures and tokens;
[CR 400.7d](https://media.wizards.com/2016/docs/MagicCompRules_20161111.pdf)
for the public-zone object link, using Rancor as the example.

Harnesses: `src/engine/__tests__/edhrec-departure-returns.test.js` and
`scripts/drive-departure-returns.mjs`; audit output:
`tmp/edhrec-departure-returns.json` and `.md`.
