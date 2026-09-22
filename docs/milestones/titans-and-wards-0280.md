# 0.28.0 — Titans and Wards

A new card menu, asked for from the last play-through, and four more rules
families for arbitrary Commander decks: the bite and the fight, ward paid with
permanents or cards, the "instead of the graveyard" replacements, and the
Eldrazi titans. Running copies of 0.27.0 are offered this release by the
in-app updater.

## The card menu ([milestone](card-menu.md))

- Click a card for a labelled menu, drawn full size beside it: Play land,
  Cast, Cycling and the other hand abilities with their costs, Suspend, Tap
  for mana (or Untap to take the floated mana back), every activated ability
  with its cost and effect, Attack in your declare attackers step, Block when
  you are attacked, and the back face of a double-faced card.
- What the card can't do right now is shown greyed out with the reason — the
  land drop is used, the ability is sorcery-speed, summoning sickness, the
  blocks are declared in turn.
- Another player's card offers only a look at its other face, and the manual
  tools (counters, return to hand, exile, destroy, discard) belong to Sandbox
  mode. Double-clicking a permanent taps it only when it is a mana source.

## The bite and the fight ([cluster 125](edhrec-bite-fight.md))

- The one-sided bite: Rabid Bite, Stump Stomp, Bite Down, Ram Through (its
  trample excess), Infectious Bite (its poison).
- Fights on triggers (Kogla, Apex Altisaur) and on abilities with two targets
  (Domri, Anarch of Bolas's −2, Ulvenwald Tracker), damage equal to a
  creature's power to players (Gleeful Arsonist, Giggling Skitterspike), and
  Ezuri's Predation.

## Ward paid with permanents or cards ([cluster 126](edhrec-ward-costs.md))

- Sacrifice wards (Valgavoth, Ulamog, the Defiler, Ygra, Vein Ripper) and the
  discard ward (Maha): pick exactly what the ward asks for, or let the spell be
  countered. Gold-Forged Thopteryx's legendary ward and Nowhere to Run.

## Instead of the graveyard ([cluster 127](edhrec-instead-of-graveyard.md))

- Blightsteel Colossus, Darksteel Colossus and Nexus of Fate shuffle
  themselves into the library instead; Rest in Peace, Leyline of the Void and
  Dauthi Voidwalker (with its void counter and its free play) exile instead;
  Valgavoth, Liesa, Gisa and The Darkness Crystal exile opponents' creatures
  instead of letting them die.
- Kozilek, Butcher of Truth and Ulamog, the Infinite Gyre shuffle their
  owner's graveyard into the library; Vigor and Worldspine Wurm shuffle
  themselves back.

## The Eldrazi ([cluster 128](edhrec-eldrazi-cast.md))

- The titans' cast triggers: Ulamog, the Ceaseless Hunger exiles two target
  permanents; Kozilek, the Great Distortion draws you up to seven; Hydroid
  Krasis gains and draws half its X; Ulamog, the Defiler exiles half an
  opponent's library and grows with the biggest card in exile; Ugin, Eye of
  the Storms exiles a coloured permanent; Emrakul, the World Anew takes a
  player's creatures; Conduit of Ruin finds the next titan.
- Ulamog's attack exiles twenty cards; Ulamog, the Defiler's annihilator
  counts its counters; Conduit of Ruin makes your first creature each turn
  cheaper.

## Validation

11,786 passing tests plus one expected failure across 650 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit gains
Dauthi Voidwalker and Blightsteel Colossus (976 executable buckets,
1,779/1,825 served rows) with no regressions; the seven presets are unchanged
and the supplied corpus reads 291/310 and 524/586. The live top 3,000 reads
2,277/3,000 cards and 4,498/5,961 rows, up from 2,252 and 4,451. Every new
choice was driven in the dev browser through the real controls; fresh
four-seat Practice pods passed with zero stalls or validator refusals.
