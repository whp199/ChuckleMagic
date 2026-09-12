# EDHREC cluster 42 — Selvala and allocated mana

Selvala's green-and-tap activation now asks for a numeric mixture of colors, using
current creature power after costs are paid. It resolves immediately, without the
stack. Mana multipliers apply to each selected color; additional mana remains a
separate addition. Large power values do not enumerate color combinations. The
paid choice and its production facts survive capture and ordinary Resume.

The entry trigger checks every creature's current power when it resolves. Ties
draw nothing. The entering creature's current controller receives the optional
draw; departed creatures use their last known information. Humans may decline even
when another seat controls Selvala. The trigger remains counterable. These rules
follow the official [Commander Masters release notes](https://magic.wizards.com/en/news/feature/commander-masters-release-notes).

AI actions accept compact color counts or choose automatically. Practice plans
Selvala and Castle Garenbrig activations when they make a creature spell affordable.
The shared manual-ability list now recognizes colored activation costs as well as
generic costs. The mana dialog uses shared theme colors and the standard primary
button, including high contrast.

Thirty-one regressions cover every seat, current types and power, post-cost power
changes, multipliers, large and invalid allocations, paid-state restoration,
optional draws, control changes, departure, blink, countering, and Practice plans.
Six browser cases cover mixed mana, capture/Resume, Nyxbloom and high contrast,
accepting/declining an opposing Selvala's draw, ties, and a real Stifle. Full suite:
10,226 passing tests plus one expected failure across 543 files. Lint/build pass
with the two standing hook warnings. Browser logs are clean.

The fixed audit now records 898 executable card buckets and 1,634/1,836 served
ability/access rows, with 153 cards retaining listed gaps. Version remains 0.14.0
until the remaining corpus is complete.

Harnesses: `src/engine/__tests__/edhrec-selvala.test.js` and
`scripts/drive-selvala.mjs`. Audit: `tmp/edhrec-selvala.json` and `.md`.
