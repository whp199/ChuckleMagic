# EDHREC cluster 257 — escalate and tribute

Two mechanics:
- escalate, on nine Commander-legal modal spells: "Escalate {1} (Pay this
  cost for each mode chosen beyond the first.)";
- tribute, on eleven creatures: "Tribute 2 (As this creature enters, an
  opponent of your choice may put two +1/+1 counters on it.)", followed by
  "When this creature enters, if tribute wasn't paid, …".

Before this cluster, two escalate cards and one tribute card counted as
working.

**Escalate.** The mana and tap forms of escalate were already charged per
extra mode. This cluster adds:
- "Choose one or both —", the header of the three Borrowed spells;
- the discard form ("Escalate—Discard a card"), one card per extra mode;
- Collective Defiance's "Target player discards all the cards in their
  hand, then draws that many cards", as a mode aimed at a player;
- "deals 3 damage to target opponent or planeswalker": the mode is aimed at
  an opponent or a planeswalker as the spell is cast;
- Savage Alliance's "Creatures target player controls gain trample until
  end of turn" and "deals 1 damage to each creature target opponent
  controls".

The practice seat had a bug in every modal spell whose extra modes cost
more: its first price check named mode 0, and that choice overwrote the
modes it actually picked. A cast whose first useful mode was another one was
sent as mode 0 with that other mode's target, and refused. The cast now
names the modes chosen, priced again when they differ from mode 0. The
practice seat does not choose Collective Defiance's wheel, since trading a
hand for the same number of cards is no gain it can judge.

**Tribute** is an entry choice in two halves:
- The creature's controller names the opponent. A human picks from the
  live opponents; an engine seat names the next live opponent in turn
  order, so its pick says nothing about anyone's hand.
- That opponent pays the tribute or declines. A human opponent is asked,
  even for an engine seat's creature. An engine seat pays when the unpaid
  trigger would cost the table something (damage, a lost or stolen
  permanent, a free spell, tokens) and the tribute is at most four
  counters. It declines otherwise: Snake of the Golden Grove's 4 life,
  Thunder Brute's haste, or Nessian Wilds Ravager's six counters.

The permanent records whether the tribute was paid. "If tribute wasn't
paid" reads that record, and a new entry decides the tribute again. Nessian Wilds Ravager's "you may have this creature fight
another target creature" and Oracle of Bones' "you may cast an instant or
sorcery spell from your hand without paying its mana cost" are now read.

**Validation.** 14 focused tests:
- the escalate reads, the discard escalate's per-mode charge, and
  Collective Brutality still refused;
- Borrowed Hostility's two modes at three engine seats, and the cast
  refused without the escalate mana;
- Collective Defiance's three modes, and Savage Alliance's grant and
  damage;
- the tribute reads and the engine policy;
- Snake of the Golden Grove declined at two engine seats, and Pharagax
  Giant paid;
- a human chosen by an engine seat, declining and paying;
- a human controller picking the opponent;
- Shrike Harpy and Siren of the Fanged Coast paid;
- a new entry deciding the tribute again.

The browser drive casts Collective Defiance with two modes, paying its
escalate, to kill a Grizzly Bears and deal 3 damage to the opponent it
picks. It then names Jace for Pharagax Giant's tribute, and Jace pays two
counters rather than take 5 damage.

The full suite passes 14,227 tests plus one expected failure across 814
files. A fresh four-seat Practice game finishes in 124 seconds with zero
stalls or validator refusals.

Coverage has no regressions. In the top 3,000, Scour for Scrap's
"Choose one or both" header and bullets are now one modal row; the card is
still served by its registry entry. Measured on their own:
- 7 of the 9 escalate cards execute (2 before);
- 10 of the 11 tribute cards execute (1 before), with 17 of 18 rows served
  (8 of 29 before).

Not yet served:
- Collective Brutality's revealed-hand pick and Blessed Alliance's
  untap-two and attacking-creature edict modes;
- Flame-Wreathed Phoenix's granted "When this creature dies, return it to
  its owner's hand";
- a tribute creature that also gets riot (Rhythm of the Wild): the riot
  question is asked, and the tribute is decided by the engine policy.

This is the fourth cluster toward 0.55.0. Arbitrary valid Commander deck
support remains in progress.
