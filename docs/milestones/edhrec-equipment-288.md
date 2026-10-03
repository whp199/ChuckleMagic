# EDHREC cluster 288 — Equipment payoffs

Equipment whose payoff named the equipped creature, or the Equipment
itself, did nothing:
- Batterskull: "{3}: Return this Equipment to its owner's hand.";
- Sword of Body and Mind: "Whenever equipped creature deals combat damage
  to a player, you create a 2/2 green Wolf creature token and that player
  mills ten cards.";
- Mage Slayer: "Whenever equipped creature attacks, it deals damage equal to
  its power to the player or planeswalker it's attacking.";
- Wand of Orcus: "Whenever equipped creature attacks or blocks, it and
  Zombies you control gain deathtouch until end of turn.";
- Andúril, Narsil Reforged: "Whenever equipped creature attacks, put a
  +1/+1 counter on each creature you control. If you have the city's
  blessing, put two +1/+1 counters on each creature you control instead.";
- Andúril, Flame of the West: "Whenever equipped creature attacks, create
  two tapped 1/1 white Spirit creature tokens with flying. If that creature
  is legendary, instead create two of those tokens that are tapped and
  attacking.";
- Resurrection Orb: "Whenever equipped creature dies, return that card to
  the battlefield under its owner's control at the beginning of the next end
  step.";
- Komainu Battle Armor: "Whenever this creature or equipped creature deals
  combat damage to a player, goad each creature that player controls.";
- Mjölnir, Storm Hammer: "Whenever equipped creature attacks, tap target
  creature defending player controls and put a stun counter on it. Then
  Mjölnir deals damage to each opponent equal to the number of tapped
  creatures that opponent controls.";
- Blade of the Bloodchief: "Whenever a creature dies, put a +1/+1 counter on
  equipped creature. If equipped creature is a Vampire, put two +1/+1
  counters on it instead.";
- Hexplate Wallbreaker: "… untap each attacking creature. After this phase,
  there is an additional combat phase."

**The reads.**
- "X. If …, Y instead." is read whole when its condition is the city's
  blessing or the equipped creature (legendary, or of a creature type),
  both branches kept; the condition reads the board as the trigger resolves.
- The equipped creature as "it": its power dealt to what it attacks (a
  player or the planeswalker it attacks), with the creature as the source;
  its keyword shared with a creature type ("it and Zombies you control").
- "That player" of a combat-damage trigger is the player it hit: ten cards
  milled, every creature they control goaded.
- "Return that card … at the beginning of the next end step" is the creature
  that died, returned from its graveyard if it is still the same card there.
- "Whenever this creature or equipped creature …" watches the reconfigure
  Equipment itself and, while attached, its creature.
- Mjölnir counts the tapped creatures after its own tap.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: Batterskull returning to its owner's hand; Sword of
  Body and Mind's Wolf and ten cards milled; Komainu goading both creatures
  of the player it hit;
- at three engine seats: Mage Slayer's 3 as the Hill Giant attacks; Wand of
  Orcus's deathtouch for the Bears and the Zombie, not the Giant; Mjölnir
  tapping and stunning the Craw Wurm and dealing 1;
- at three engine seats: Andúril, Narsil Reforged with and without the
  city's blessing; Andúril, Flame of the West's Spirits attacking beside a
  legendary creature and only tapped beside another; Hexplate Wallbreaker
  untapping both attackers and adding a combat;
- at three engine seats: Resurrection Orb's Bears returning at the end step
  after a Lightning Bolt; Blade of the Bloodchief's two counters on a
  Vampire and one on the Bears.

The browser drive `scripts/drive-keywords-284-288.mjs` adds one flow: the
human's Hill Giant with Mage Slayer and Grizzly Bears with Sword of Body and
Mind attack AI2 — 3 as the Giant attacks, 7 in combat, a Wolf, and ten
cards milled. (The Sword's protection from green would shed the red-green
Mage Slayer from the same creature, as CR 702.16 requires.)

The full suite passes 14,674 tests plus one expected failure across
845 files. A fresh four-seat Practice game finishes in 99
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,379 to 5,381 served
rows (Blade of the Bloodchief and Andúril, Narsil Reforged); its executable
buckets, the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,071 to 4,072 executable buckets and
from 8,220 to 8,232 served rows across the eleven cards above and Marisi,
Breaker of the Coil (whose "goad each creature that player controls" is the
same read). The report's attack probe now carries the attacked player, as
the game's attack event does; measured against the run without it, that
moved Mage Slayer's row alone.

Not yet served: Mask of Griselbrand's "you may pay X life, where X is its
power", Grafted Exoskeleton's unattach trigger, Caduceus's and The
Masamune's conditional grants, Inquisitor's Flail's and Mjölnir, Hammer of
Thor's damage doubling, and Pariah's Shield's redirection.

This is the fifth cluster toward 0.61.0. Arbitrary valid Commander deck
support remains in progress.
