# EDHREC cluster 245 — emerge

Fifteen Commander-legal cards print emerge: "You may cast this spell by
sacrificing a creature and paying the emerge cost reduced by that
creature's mana value." Crabomination's "Emerge from artifact" sacrifices
an artifact instead. Herigast, Erupting Nullkite gives every creature spell
its controller casts emerge at its mana cost. None of it was read, and most
of the Eldrazi's cast triggers did nothing.

- **The choice.** A card with emerge asks at cast, like warp and
  prototype. It asks only while a creature (an artifact, for Crabomination)
  can be sacrificed and the cost, less the best candidate's mana value, can
  be paid. The human then picks the sacrifice in the cast-cost picker,
  which says what it takes off. Model seats name `emerged: true` and
  `sacrificeIds`; one that names no sacrifice pays with the one that takes
  the most off. The practice AI emerges when it cannot pay the full cost,
  over a creature smaller than the one emerging.
- **The cost.** The emerge cost replaces the mana cost. The sacrificed
  permanent's mana value comes off the generic mana only (CR 702.119a), so
  Elder Deep-Fiend over a Hill Giant costs {1}{U}{U}, and over a Shivan
  Dragon still {U}{U}. The reduction is folded in with the other
  additional mana, as bargain's discount is.
- **Herigast's grant** reads the battlefield of the seat casting the
  creature spell. A card with both emerges pays the cheaper.
- **What the spell remembers.** The emerged spell carries the sacrificed
  creature's last-known record to the permanent it becomes, and both
  forget it when they leave. Adipose Offspring makes Aliens equal to the
  sacrificed creature's toughness; cast normally or put onto the
  battlefield, it makes one.

The emerge cards' own sentences now run:
- Elder Deep-Fiend's "tap up to four target permanents" and Twisted
  Riddlekeeper's "tap up to two target permanents. Put a stun counter on
  each of them." use the counted-target session; an engine seat taps an
  opponent's untapped permanents first;
- Lashweed Lurker puts target nonland permanent on top of its owner's
  library (and Griptide's "Put target creature on top of its owner's
  library" reads the same way);
- Herigast's "you may exile your hand. If you do, draw three cards." is a
  pay gate; the practice AI takes it with two or fewer cards in hand;
- Cresting Mosasaurus returns each non-Dinosaur creature; a changeling
  stays;
- Distended Mindbender reveals the target opponent's hand. Its caster
  picks a nonland card with mana value 3 or less, then a card with mana
  value 4 or greater; an engine seat takes the costliest of each and aims
  at the biggest hand;
- Drownyard Behemoth has hexproof the turn it entered.

**Validation.** 12 focused tests:
- the emerge reads and Herigast's grant;
- the generic-only reduction;
- Elder Deep-Fiend at three engine seats;
- the default sacrifice and the validator's refusals;
- Adipose Offspring's three ways to enter;
- Herigast's grant and its cast trigger;
- Mosasaurus, Riddlekeeper, Lurker and Griptide's tuck;
- Mindbender for an engine seat and for the human;
- Behemoth's hexproof;
- the practice AI's choice.

The browser drive casts Elder Deep-Fiend by its "Emerge {5}{U}{U}" button
in the cast dialog and sacrifices the Hill Giant in the cost picker. It pays
{1}{U}{U}, and the cast trigger taps the AI's Serra Angel. The full suite
passes 14,090 tests plus one expected failure across 802 files. A fresh
four-seat Practice game finishes in 67 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The coverage report now leaves the ways to
cast a card (a property, an alternative or additional cost) out of its
card-level statics check, as the per-ability rows already did. Sephara,
Sky's Blade and Dragonlord Dromoka, whose other lines were all served, now
count as executing: the top 3,000 goes from 2,664 to 2,666 executable
buckets. The emerge cards rank below the top 3,000. Measured on the 15
cards, 14 execute (6 before). With the emerge lines read as casting costs,
the served rows went from 12 of 37 to 20 of 21.

Not yet served: Crabomination's entry (an opponent exiles three cards and
its controller casts one free).

This is the second cluster toward 0.53.0. Arbitrary valid Commander deck
support remains in progress.
