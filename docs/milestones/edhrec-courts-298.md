# EDHREC cluster 298 — Courts and the monarch

The Courts make their controller the monarch and do more each upkeep while
they are. Court of Grace and Court of Ambition were served (cluster 147);
these were dead:
- Court of Ire: "At the beginning of your upkeep, this enchantment deals 2
  damage to any target. If you're the monarch, it deals 7 damage
  instead.";
- Court of Ardenvale: "… return target permanent card with mana value 3 or
  less from your graveyard to your hand. If you're the monarch, return that
  permanent card to the battlefield instead.";
- Court of Garenbrig: "… distribute two +1/+1 counters among up to two
  target creatures. Then if you're the monarch, double the number of +1/+1
  counters on each creature you control.";
- Aragorn, King of Gondor: "Whenever Aragorn attacks, up to one target
  creature can't block this turn. If you're the monarch, creatures can't
  block this turn.";
- Forth Eorlingas!: "Create X 2/2 red Human Knight creature tokens with
  trample and haste. Whenever one or more creatures you control deal combat
  damage to one or more players this turn, you become the monarch."

**Branches that restate.** "If you're the monarch, … instead" is asked as the
ability resolves. When the branch restates the base instruction with a new
number ("it deals 7 damage instead") or a new destination ("return that
permanent card to the battlefield instead"), it is that instruction, aimed
at the target the trigger announced. A branch that adds ("Then if you're the
monarch, double …") follows the base.

**Reads.** "Distribute two +1/+1 counters among up to two target creatures"
on a trigger: up to two creatures, anyone's, chosen as the trigger goes on
the stack, one counter each or both on one. The doubling reads the counters
after they are placed. Also read: "up to one target creature can't block
this turn"; "creatures can't block this turn" (every seat's, for the turn);
a regrowth capped by mana value; and a sorcery's "Whenever one or more
creatures you control deal combat damage to one or more players this turn,
you become the monarch". That last one is a trigger for the turn: its
caster's creatures' combat damage to a player crowns them.

A target's caption in the choice now reads "Your battlefield" for the human
rather than "you's battlefield".

**Validation.** 17 focused tests:
- the reads;
- at three engine seats: Court of Ire's 7 for the monarch and 2 otherwise;
  Court of Ardenvale's Sol Ring to the battlefield for the monarch and to
  hand otherwise; Court of Garenbrig's counters doubled for the monarch;
- at three engine seats: Aragorn's attack stopping every blocker for the
  monarch and one otherwise; Forth Eorlingas!'s two Knights, whose combat
  damage that turn makes their controller the monarch;
- the human choosing Court of Garenbrig's two creatures.

The browser drive `scripts/drive-keywords-294-298.mjs` adds two flows:
- the human, as the monarch, chooses the Grizzly Bears and the Llanowar
  Elves for Court of Garenbrig at their upkeep; each ends with two
  counters;
- Court of Ire deals 7 at the monarch human's upkeep, killing the AI's 6/6
  Hill Giant.

The new COMBAT_MONARCH_THIS_TURN verb is listed among the appliers the
language-model enactor may not use (the engine's own trigger for the turn).

The full suite passes 14,834 tests plus one expected failure across
855 files. A fresh four-seat Practice game finishes in 137
seconds with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,399 to 5,400 served
rows (Court of Garenbrig); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,103 to 4,104 executable
buckets and from 8,291 to 8,296 served rows across those five cards.

Not yet served: Court of Cunning's "any number of target players", Court of
Locthwain's and Court of Vantress's exiles and copies, and Éomer, King of
Rohan's "target player becomes the monarch".

This is the fifth cluster toward 0.63.0. Arbitrary valid Commander deck
support remains in progress.
