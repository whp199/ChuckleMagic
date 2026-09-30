# EDHREC cluster 224 — job select, named equip lines and coverage credits

**Job select** (about 19 Commander-legal Final Fantasy Equipment) was
unread. "When this Equipment enters, create a 1/1 colorless Hero creature
token, then attach this to it." It now compiles the way living weapon does.
The Equipment enters, makes the Hero and equips it, so the Equipment's
"equipped creature gets …, has …, and is a Samurai in addition to its other
types" applies to the Hero at once. Named equip abilities ("Krishna — Equip
{3}") read as the equip ability they are; the name is flavour.

**Coverage credits.** The coverage report now credits what 0.47.0 serves.
Modular and devour are served keywords, and a transforming card with
disturb reaches its back face, so the back face's rows are measured instead
of being dead. Power Depot and Mycoloth in the top 3,000, and Scrapyard
Recombiner in the supplied corpus, gain the rows they already did in play.

Not served: a named equip paid in life ("Chaosbringer — Equip—Pay 3 life").

**Validation.** 6 focused tests cover all four seats: the compiled trigger
and named equip, Samurai's Katana making a 3/3 trample haste Samurai Hero,
and Dancer's Chakrams re-equipped by its named equip. The browser drive
(`scripts/drive-keywords-224-228.mjs`, scenario `keywords-224-228`) casts
Samurai's Katana and sees the Hero wear it. The full suite passes 13,366
tests plus one expected failure across 751 files. A fresh four-seat Practice
game finishes in 154 seconds with zero stalls or validator refusals.

Coverage against 0.47.0 has no regressions. The top 3,000 moves to 5,252
served rows (Power Depot, Mycoloth, Black Mage's Rod), and the corpus to
547/584 (Scrapyard Recombiner).

This is the first cluster toward 0.48.0. Arbitrary valid Commander deck
support remains in progress.
