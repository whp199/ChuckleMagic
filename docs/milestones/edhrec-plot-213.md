# EDHREC cluster 213 — plot

Plot (about 40 Commander-legal cards) was an unread keyword. A player may pay
a card's plot cost and exile it face up from their hand, at sorcery speed
(engine/plot.js). The special action does not use the stack. From the next
turn on, its owner may cast it from exile without paying its mana cost, only
in their own main phase with the stack empty, whatever its card type (the
permission's `sorceryOnly`, read by the one exile-cast answer). A plotted X
spell is cast with X = 0.

"When this card becomes plotted" triggers from exile (Aloe Alchemist,
Longhorn Sharpshooter). "Exile target spell. It becomes plotted." (Aven
Interrupter) exiles the spell and plots it for its owner; the stack-target
trigger rung, which only copied spells before, now performs that exile.
"Plotting cards from your hand costs {2} less" (Doc Aurlock) reduces the
generic part of the plot cost.

**Every seat.** The card menu offers Plot with its cost. A model seat uses
the new PLOT_CARD action and casts the plotted card with CAST_SPELL. The
practice AI plots a card when it has nothing to cast. Plotting counts as an
open play for priority stops. A plotted card in the hand fan is labelled
"Plotted · free".

Not served: "it becomes plotted" from the hand or a look (Kellan Joins Up,
Jace Reawakened, Make Your Own Luck) and plot granted to the library's top
card (Fblthp, Lost on the Range).

Rules: CR 702.170 (plot).

**Validation.** 10 focused tests cover all four seats: plotting and its
sorcery-speed gate, the free cast only on a later turn in the owner's main
phase with an empty stack, the model action and its validation, Longhorn
Sharpshooter's plotted trigger, Aven Interrupter's plotted spell (for its
owner only), Doc Aurlock's discount, and capture with seat transposition. The
browser drive plots Railway Brawler from the card menu (restoring a capture)
and casts a plotted Brawler free on a later turn from the hand fan. The full
suite passes 13,251 tests plus one expected failure across 740 files. A fresh
four-seat Practice game finishes in 133 seconds with zero stalls or
validator refusals. Lint, build and the included-precon check pass.

Coverage has no regressions. Aven Interrupter is fully served; the top 3,000
reads 2,657/3,000 and 5,233/5,909 (plot lines are casting properties now). The
fixed top 1,000, corpus and presets are unchanged.

This is the fifth cluster toward 0.45.0. Arbitrary valid Commander deck
support remains in progress.
