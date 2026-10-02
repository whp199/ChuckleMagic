# EDHREC cluster 248 — bloodrush and cleave

Thirteen Commander-legal creatures print bloodrush: "Bloodrush — {R}{G},
Discard this card: Target attacking creature gets +4/+4 and gains trample
until end of turn." Twelve spells print cleave: "You may cast this spell
for its cleave cost. If you do, remove the words in square brackets."
Before this cluster, only one bloodrush card counted as working, and no
cleave card did.

**Bloodrush.** The ability word was read and the plain pumps compiled, but
three shapes were not:
- the pump that also grants a keyword ("+4/+4 and gains trample");
- Rubblehulk's land-sized "+X/+X, where X is the number of lands you
  control";
- Pyrewild Shaman's "if this card is in your graveyard, you may pay {3}. If
  you do, return this card to your hand".

All three are read now. Every bloodrush is a hand activation aimed at an
attacking creature (the validator refuses any other). The practice AI uses
it in its own combat once blockers are declared, onto its unblocked
attacker with the most power. The coverage report now counts abilities
activated from the hand for a card's bucket, which is also why the
ninjutsu creatures (Silver-Fur Master, Fallen Shinobi, Ink-Eyes and others)
count as executing.

**Cleave.** A cleave card reads as printed without its brackets: Wash Away
is "Counter target spell that wasn't cast from its owner's hand", and the
counter now reads that filter. Cast for its cleave cost, the spell is the
same card without the bracketed words. The text is swapped in before its
targets are read, so a cleaved Fierce Retribution may target any creature.
Anywhere but the stack it is the printed card again. The cast dialog asks
"Cleave {5}{W}" against the full cost. Model seats name `cleaved: true`,
and the practice AI tries the cleaved cast after the printed one.

Also read for these cards:
- Winged Portent's "creature you control with flying" (a keyword may now
  qualify a count);
- Lantern Flare's trailing "X is the number of creatures you control.";
- a prototype or cleave cast declined in the dialog is forgotten when the
  card leaves, so its next cast asks again.

**Validation.** 12 focused tests:
- the bloodrush reads;
- Ghor-Clan Rampager at three engine seats;
- Rubblehulk, and the refusal of a creature that is not attacking;
- the practice AI's bloodrush;
- Pyrewild Shaman's pay gate;
- the cleave reads both ways;
- Fierce Retribution cleaved at three engine seats;
- Winged Portent both ways, and Wash Away's filter.

The browser drive discards Rubblebelt Maaka onto an attacking Grizzly
Bears, which then deals 5 combat damage. It also casts Fierce Retribution
by its "Cleave {5}{W}" button onto the AI's Serra Angel, which is not
attacking. The full suite passes 14,122 tests plus one expected failure
across 805 files. A fresh four-seat Practice game finishes in 162 seconds
with zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,667 to 2,674
executable buckets (Wash Away and six ninjutsu creatures) and from 5,266 to
5,267 of 5,910 served rows. Measured on their own:
- all 13 bloodrush cards execute (1 before), with all 20 rows served (13
  before);
- 9 of the 12 cleave cards execute (none before), with 11 of 14 rows
  served (6 of 26 before).

Not yet served: Alchemist's Gambit's "damage can't be prevented", Dread
Fugue's mana-value pick, Inspired Idea's hand-size rider, and a cleaved
Lantern Flare's {X}.

This is the fifth cluster toward 0.53.0. Arbitrary valid Commander deck
support remains in progress.
