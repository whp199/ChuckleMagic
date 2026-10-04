# EDHREC cluster 328 — More Saga chapters

Saga chapters that did nothing:
- The Eldest Reborn III: "Put target creature or planeswalker card from a
  graveyard onto the battlefield under your control.";
- Urabrask's Saga (The Great Work) I: "This Saga deals 3 damage to target
  opponent and each creature they control.";
- Fable of the Mirror-Breaker II: "You may discard up to two cards. If you
  do, draw that many cards.";
- Summon: Ixion II and III: "Put a +1/+1 counter on each of up to two
  target creatures you control. You gain 2 life.";
- Phyrexian Scriptures I: a +1/+1 counter on up to one target creature,
  which "becomes an artifact in addition to its other types";
- One Ring to Rule Them All I: "The Ring tempts you, then each player mills
  cards equal to your Ring-bearer's power.";
- Elspeth Conquers Death II: "Noncreature spells your opponents cast cost
  {2} more to cast until your next turn."

**Reads.** A card type a permanent gains for good joins the types before
the dash ("Artifact Creature — Bear"). The Ring-bearer's power is read
after the Ring tempts, so a Ring-bearer chosen by that temptation counts.
A spell tax until its controller's next turn is held on the table and
lapses as that turn begins. A trigger's counters on each of up to two
targets may be followed by a life gain. The coverage report's probe now
has a creature card in an opponent's graveyard, so One Ring to Rule Them
All's third chapter, which cluster 325 served, is counted.

**Validation.** 24 focused tests, most at three engine seats:
- the reads;
- The Eldest Reborn returning an opponent's Jace Beleren with its loyalty;
- Urabrask's 3 to one opponent and that player's Grizzly Bears only;
- Fable's Island and Lightning Bolt discarded and two cards drawn;
- Summon: Ixion's two counters and 2 life;
- Phyrexian Scriptures' counter and "Artifact Creature — Bear";
- One Ring's Hill Giant as Ring-bearer and three cards milled by every
  player, and nothing milled without a creature;
- Elspeth Conquers Death's tax on an opponent's Divination and not on a
  creature spell or its controller's own, gone at its controller's turn;
- a human choosing Fable's discards and paying an engine seat's tax.

The browser drive `scripts/drive-keywords-324-328.mjs` adds two flows:
- the human's Fable of the Mirror-Breaker reaches its second chapter, and
  they discard their Island and Lightning Bolt and draw two;
- the human's The Eldest Reborn reaches its third chapter, and they take
  the AI's Jace Beleren from its graveyard.

The full suite passes 15,425 tests plus one expected failure across 885 files.
A fresh four-seat Practice game finishes in 145 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,468 to 5,471 served
rows (Fable of the Mirror-Breaker, Urabrask and The Eldest Reborn); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,235 to 4,236 executable buckets and from 8,537 to 8,548 served
rows.

Not yet served: There and Back Again's "can't block for as long as you
control this Saga" and Smaug, Song of Freyalise's granted mana ability,
Summon: Leviathan's attack draws, and the chapters that exile the Saga and
return it transformed (Urabrask's third).

This is the fifth cluster toward 0.69.0. Arbitrary valid Commander deck
support remains in progress.
