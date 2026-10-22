# EDHREC cluster 518 — Cheaper when aimed at a creature

Killian, Ink Duelist: "Spells you cast that target a creature cost {2} less
to cast."

**Reads.** A spell cost discount (It That Heralds the End's, cluster 157)
read off the spell's announced targets: once its controller's spell has
chosen them, it costs {2} less if one is a creature on the battlefield —
generic mana only, totalled with every other increase and reduction before
it is taken (CR 601.2f). An Aura targets the creature it will enchant; a
modal spell counts only its chosen modes' targets; a player, a creature
card in a graveyard, a creature spell on the stack and a creature spell's
entry target do not count. Where the targets are not chosen yet (an
affordability check, a priority stop, the practice seat's plan), only a
spell that can't be cast without a creature target — Murder, Pacifism —
is priced with it. With its lifelink and menace, every line of Killian is
served.

**Validation.** 15 focused tests at every seat:
- the discount read as one that needs a creature target;
- Murder aimed at an opponent's Craw Wurm costs {B}{B}; Lightning Strike
  costs {R} at a creature and {1}{R} at a player, refused on {R} alone;
- the practice seat plans Pacifism on {W} alone and casts it on the
  opposing Craw Wurm, and plans nothing without Killian; the human's
  Pacifism costs {W};
- Prismari Command is cheaper only when a chosen mode targets a creature;
  Essence Scatter at a creature spell, a creature spell's entry target, a
  phased-out target, an overloaded spell and an opponent's Killian take
  nothing off;
- before targets are chosen, Murder and Pacifism are priced with the
  discount, Lightning Strike and Prismari Command are not;
- beside Thalia, Guardian of Thraben, Lightning Strike costs {R} at a
  creature and {2}{R} at a player.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: beside Killian the human casts Murder at
AI's Craw Wurm for {B}{B}, and Lightning Strike aimed at AI's face still
asks for {1}{R}.

The full suite passes 17,712 tests plus one expected failure across 1,075
files. A fresh four-seat Practice game finishes in 138 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,567 to 4,568
executable buckets and from 9,238 to 9,239 served rows.

This is the last of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
