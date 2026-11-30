# EDHREC cluster 551 — Creatures that mutate

Mutate and the lines that answer it, measured over every Commander-legal
card: 38 cards whose dead rows were the keyword or a mutation's payoff, most
of them ranked past 5,000. One module reads the keyword; the payoffs are
ordinary effects once a creature can mutate.

- "Whenever this creature mutates, …" and the other lines that count or
  reward mutations — 25 of the 33 cards that print one: Gemrazer, Migratory
  Greathorn, Sawtusk Demolisher, Dreamtail Heron, Pouncing Shoreshark.
- "Mutate {cost}" — all 34 cards: Gemrazer, Sea-Dasher Octopus, Migratory
  Greathorn, Nethroi, Apex of Death, Sawtusk Demolisher.

**Reads.** Mutate (CR 702.140, 725) is an alternative cost that adds a
target (engine/mutate.js): the spell aims at a non-Human creature with the
same owner — a changeling is a Human, a face-down creature is not offered,
and hexproof is no bar to its owner's own spell. As it resolves, a target
still legal is merged with rather than entered: its controller puts the card
on top or underneath, and the two are one permanent, the same object, so its
counters, damage, attachments, tapped state and summoning sickness stay and
nothing enters. It has the top card's name, types, cost, power and
toughness and every card's abilities (each card's text compiled under its
own name), and counts the times it has mutated. A target gone or no longer
legal makes it a creature spell that enters; it is never countered for it.
When the merged permanent leaves, each card goes to that zone on its own as
it moves, a token in it ceases to exist, and the card it began as is its own
card again — a Clone a Clone, whatever copied or changed it ending as it
ends for any permanent. Whatever the move put on it goes with every card:
exiled until Banishing Light leaves, all of them return; a flicker
(Cloudshift) or "return it" (Kaya's Ghostform) returns each card as a
permanent of its own. A commander card in it makes it a commander and deals
its commander damage; tucked or sent home, the commander card alone goes to
the command zone and the other cards where the effect sent the permanent.
A copy of a mutating spell (Double Major) is mutating too and merges as a
token. Abilities keep their keys when a card is merged on top, so a used
limit stays used. The human chooses mutate
in the cast dialog — from the hand or, for a commander, from the command
zone with its tax — then the creature, then on top or underneath as the
spell resolves; an engine seat mutates onto its greatest non-Human creature
whenever it can pay, on top when the card's printed power is greater. The
tile shows the top card and how many cards are under it, named on hover; a
save and a captured scenario keep the pile.

**Reads.** "Whenever this creature mutates" is the merged permanent's own
event, raised for every card in it that prints the line, each time something
merges with it; "Whenever a creature you control mutates" (Essence
Symbiote) hears its controller's creatures, itself included. The payoffs are
the readers every other trigger uses: destroy, bounce, gain control,
counters, tokens, sacrifice, discard, loot, life, graveyard returns.
"The number of times this creature has mutated" sizes a drain (Insatiable
Hemophage), "other creatures you control get +X/+X" (Huntmaster Liger) and a
tap's damage to any target (Porcuparrot). Pollywog Symbiote's discount and
its loot read "if it has mutate" off the card, cast for mutate or not, and
Otrimi returns only a creature card with mutate.

**Validation.** 38 focused tests at the three engine seats and the human's:
- the keyword and its cost read; only a non-Human creature its caster owns
  is a target, the validator naming them;
- Gemrazer goes on top of Grizzly Bears — the same object, its counter and
  tapped state kept, reach and trample — and destroys an opponent's
  enchantment; Dreamtail Heron goes under a Craw Wurm, which stays a 6/4,
  flies and draws; a creature that could attack still can;
- the human is asked on top or underneath, and either answer is one creature;
- a target gone before resolution: the card enters and nothing mutates;
- the merged permanent destroyed or returned puts both cards there; on a
  token, only the card;
- Nethroi cast from the command zone pays its mutate cost and tax, is a
  commander under the Craw Wurm, deals Nethroi's commander damage with its
  lifelink, and goes home alone when it dies; Chaos Warped, over or under,
  Nethroi goes home and the other card is shuffled in and revealed;
- a Clone a card mutated onto is a Clone in the graveyard; Cloudshift
  returns both cards as two creatures; a tuck then a draw draws one card;
  Banishing Light gives both back; Kaya's Ghostform returns both;
- Double Major's copy of a mutating Gemrazer merges as a token and both
  triggers fire; a creature whose target left enters as cast from the
  command zone; Porcuparrot's ability keeps its key under a new top card;
- the practice seat mutates onto its greatest creature and casts plainly
  with none; a save and a captured scenario keep the pile;
- Glowstone Recluse on a Mysterious Egg fires both triggers; Insatiable
  Hemophage drains 1, then 2; Huntmaster Liger and Porcuparrot count two
  mutations; Pollywog Symbiote discounts and loots only a mutate card;
  Otrimi returns Gemrazer, not a Craw Wurm; Essence Symbiote hears its own
  side only.

Over the family's 38 cards, executable cards go from 5 to 30, cards with
every row served from 0 to 30, and rows served from 28 of 96 to 54 of 62 (a
mutate line is a way to cast and leaves the count).

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds two flows: the human casts Gemrazer for its mutate
cost from the cast dialog, aims it at their Grizzly Bears, puts it on top
and aims its trigger at AI's Glorious Anthem, and the tile counts two cards;
and casts their commander Snapdax, Apex of the Hunt from the command zone for
its mutate cost under their Craw Wurm, which becomes a commander with double
strike, and its trigger burns AI's Serra Angel.

Not served: Nethroi's "any number of target creature cards with total power
10 or less", Auspicious Starrix's and Illuna's exiles until a permanent card
(Illuna's put onto the battlefield or into the hand), Archipelagore's "tap up
to X target creatures" that don't untap, Mindleecher's face-down exile of
each opponent's top card to play, Everquill Phoenix's Feather token and
Vadrok's free cast from the graveyard each need a reader of their own, not
mutate's; Brokkos's "cast this card from your graveyard using its mutate
ability" needs a graveyard cast that carries a target. Their rows keep
refusing; each of those cards still mutates. A return delayed to a later
step (an exile "until your next end step") brings back only the card the
merged permanent began as, and a merged permanent counts as a token only
when every card in it is one.

The full suite passes 21,982 tests plus one expected failure across 1,147
files. A fresh four-seat Practice game finishes in 144 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,644 to 4,645
executable buckets and from 9,448 to 9,449 served rows.

This is the first of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
