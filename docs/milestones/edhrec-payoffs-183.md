# EDHREC cluster 183 — combat and step payoffs

- Sword of Forge and Frontier: the self-impulse shape takes a trailing "You
  may play an additional land this turn", and the impulse trigger rung now
  re-matches with the event's own subject (the equipped creature) — the
  Sword's trigger had fallen through to the model seat's enactor.
- "Return target creature card with mana value less than or equal to
  Alesha's power from your graveyard to the battlefield" (Alesha, Who Laughs
  at Fate): the source's live power bounds the target; the name must be the
  card's own.
- "If you've drawn more than one card this turn" and "… the number of cards
  you've drawn this turn minus one" (Proft's Eidetic Memory): a draws
  condition and a "minus N" X, never below zero.
- Replicating Ring: "Then if it has eight or more night counters on it,
  remove all of them and create eight colorless snow artifact tokens named
  Replicated Ring with "{T}: Add one mana of any color."" — read live, after
  the night counter the same ability put on it.
- Ghalta and Mavren: "a tapped and attacking X/X green Dinosaur … where X is
  the greatest power among other attacking creatures" and "X 1/1 white
  Vampire creature tokens … where X is the number of other attacking
  creatures".

**Drive.** `scripts/drive-payoffs-183.mjs`: Grizzly Bears wearing Sword of
Forge and Frontier connects.

**Not done.** Glissa Sunslayer's counter removal (a choice made for the
player), Rankle's decision modes under "choose any number", Grenzo's "target
creature that player controls", Ob Nixilis, the Fallen's targeted optional
loss with "If you do", Curse of Opulence's attackers, Drakuseth's split
damage.
