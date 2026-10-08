# EDHREC cluster 395 — Survival and main-phase triggers

Survival — "At the beginning of your second main phase, if this creature is
tapped, …" — and the other main-phase triggers:
- Kona, Rescue Beastie: "… if Kona is tapped, you may put a permanent card
  from your hand onto the battlefield.";
- Reluctant Role Model: "… if this creature is tapped, put a flying,
  lifelink, or +1/+1 counter on it.";
- Cautious Survivor: "… you gain 2 life."; Shrewd Storyteller: "… put a
  +1/+1 counter on target creature."; Savior of the Small: "… return target
  creature card with mana value 3 or less from your graveyard to your hand.";
  Veteran Survivor: "… exile up to one target card from a graveyard.";
  Cynical Loner, Defiant Survivor and House Cartographer, whose effects were
  already read;
- Acrobatic Cheerleader: "… put a flying counter on it. This ability
  triggers only once.";
- Lost Monarch of Ifnir: "At the beginning of your second main phase, if a
  player was dealt combat damage by a Zombie this turn, mill three cards,
  then you may return a creature card from your graveyard to your hand.";
- Shadow of the Goblin: "Unreliable Visions — At the beginning of your first
  main phase, discard a card. If you do, draw a card.".

**Reads.** "If this creature is tapped" (or the card's name) on a trigger is
an intervening if, checked as the trigger fires and as it resolves; "on it"
after it is the creature. A counter of the controller's choice among
flying, lifelink and +1/+1 is one choice. "This ability triggers only once"
holds for as long as the object stays on the battlefield, and a once-only or
once-each-turn step trigger is spent as it goes on the stack. A turn's
combat damage can be asked by creature type. A mandatory discard whose
payoff says "if you do" draws only when a card was discarded. An engine seat
aims "exile up to one target card from a graveyard" at an opponent's card
instead of declining it.

**Validation.** 21 focused tests at three engine seats:
- Kona putting a Hill Giant from the hand when tapped, and nothing when
  untapped;
- Reluctant Role Model getting exactly one of the three counters when
  tapped, and none when untapped;
- Cautious Survivor gaining 2 life and Shrewd Storyteller putting one +1/+1
  counter;
- Savior of the Small returning a Grizzly Bears and Veteran Survivor exiling
  an opponent's Gravecrawler;
- Acrobatic Cheerleader's flying counter on one second main phase and not on
  a later one;
- Lost Monarch milling three and returning a Grizzly Bears after a Zombie's
  hit, and nothing after a Bear's;
- Shadow of the Goblin discarding an Island and drawing, and drawing nothing
  from an empty hand.

The browser drive `scripts/drive-keywords-389-398.mjs` adds two flows:
- the human's tapped Kona putting their Hill Giant onto the battlefield at
  the second main phase;
- the human's tapped Reluctant Role Model getting the +1/+1 counter they
  choose.

The full suite passes 16,765 tests plus one expected failure across 952 files.
A fresh four-seat Practice game finishes in 101 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,812 to 2,813 executable
buckets and from 5,556 to 5,557 served rows (Kona, Rescue Beastie); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,460 to 4,461 executable buckets and from 9,014 to 9,018 served
rows.

Not yet served: Florian, Voldaren Scion's look at X cards, Party Thrasher's
choice of one of two exiled cards, Rootwise Survivor's land made a 0/0
Elemental, Glimmer Seeker's Glimmer condition, Rip, Spawn Hunter's reveal by
power, and Sphinx of the Second Sun's extra beginning phase.

This is the seventh of ten clusters toward 0.80.0. Arbitrary valid Commander
deck support remains in progress.
