# EDHREC cluster 524 — Two for a gift

Wear Down: "Gift a card … Destroy target artifact or enchantment. If the
gift was promised, instead destroy two target artifacts and/or
enchantments."

**Reads.** The promise is asked as the spell is cast, before its targets:
promised, the spell takes two artifacts and/or enchantments instead of one
(any seat's, its caster's own too), and as it resolves the promised
opponent draws a card first, then both are destroyed. One target gone by
then, the other is still destroyed and the gift still given; both gone,
the spell does not resolve and gives nothing. An engine seat promises the
gift only when its opponents control two artifacts and/or enchantments it
can target, takes the two with the greatest mana values, and promises the
opponent with the least life who controls neither; otherwise it destroys
one, and holds the spell when no opponent has one.

**Validation.** 20 focused tests at every seat:
- the destroy and its promised two-target form read;
- an engine seat promises a bystander the gift and destroys an opponent's
  Propaganda and Sol Ring, its own Sol Ring kept; with one target it
  promises nothing;
- the human's promised cast needs exactly two artifacts and/or
  enchantments; an indestructible target survives.

The browser drive `scripts/drive-keywords-519-528.mjs` (scenario
`keywords-519-528`) adds one flow: the human promises AI2 the gift, AI's
Grizzly Bears is refused as a target, and AI's Propaganda and Sol Ring are
destroyed after AI2 draws.

The full suite passes 17,815 tests plus one expected failure across 1,081
files. A fresh four-seat Practice game finishes in 98 seconds with zero stalls
or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,860 to 2,861 executable
buckets and from 5,650 to 5,651 served rows (Wear Down); the fixed top 1,000,
the presets and the supplied corpus are unchanged. The top 5,000 goes from
4,571 to 4,572 executable buckets and from 9,245 to 9,246 served rows.

This is the sixth of ten clusters toward 0.93.0. Arbitrary valid Commander
deck support remains in progress.
