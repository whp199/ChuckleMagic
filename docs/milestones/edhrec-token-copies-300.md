# EDHREC cluster 300 — Token copies for the turn

These token copies were dead:
- Twinflame: "Choose any number of target creatures you control. For each
  of them, create a token that's a copy of that creature, except it has
  haste. Exile those tokens at the beginning of the next end step.";
- Mimic Vat: "Whenever a nontoken creature dies, you may exile that card. If
  you do, return each other card exiled with this artifact to its owner's
  graveyard." and "{3}, {T}: Create a token that's a copy of a card exiled
  with this artifact. It gains haste. Exile it at the beginning of the next
  end step.";
- Rionya, Fire Dancer: "… create X tokens that are copies of another target
  creature you control, where X is one plus the number of instant and
  sorcery spells you've cast this turn. They gain haste. Exile them at the
  beginning of the next end step.";
- Flameshadow Conjuring: "… you may pay {R}. If you do, create a token
  that's a copy of that creature. That token gains haste. Exile it at the
  beginning of the next end step.";
- Redoubled Stormsinger: "… for each creature token you control that
  entered this turn, create a tapped and attacking token that's a copy of
  that token. At the beginning of the next end step, sacrifice those
  tokens.";
- Devastating Onslaught: "Create X tokens that are copies of target
  artifact or creature you control. Those tokens gain haste until end of
  turn. Sacrifice them at the beginning of the next end step.";
- Nightmare Shepherd: "… you may exile it. If you do, create a token that's
  a copy of that creature, except it's 1/1 and it's a Nightmare in addition
  to its other types.";
- Preston, the Vanisher: "Whenever another nontoken creature you control
  enters, if it wasn't cast, create a token that's a copy of that creature,
  except it's a 0/1 white Illusion."

**Reads.** A token copy may be made X times, by the spell's X or by a
"where X is" count ("one plus …" is new). Its riders ("That token gains
haste", "Exile it at the beginning of the next end step") ride inside the
payment's "If you do", so they happen only when the payment does. Twinflame
is a fixed-target session of any number of creatures you control, with
strive's added cost and one hasty copy of each. A card exiled with Mimic Vat
is linked to that Vat (CR 607.2a). Nightmare Shepherd exiles the card from
the graveyard and copies the creature as it last existed. "If it wasn't
cast" is an intervening if on the entering creature.

**Engine seats.** An engine seat pays Flameshadow Conjuring's {R} when it
can. It takes Mimic Vat's imprint unless the card held has a greater mana
value than the one that died.

**Validation.** 22 focused tests:
- the reads;
- at three engine seats: Flameshadow Conjuring's hasty copy, exiled at the
  end step; Devastating Onslaught's two copies for X=2, sacrificed;
  Rionya's three copies after two instants;
- at three engine seats: Twinflame on two creatures for strive's cost;
  Redoubled Stormsinger copying only the token that entered this turn;
- at three engine seats: Nightmare Shepherd's 1/1 Nightmare copy, and
  Preston copying a creature that wasn't cast and not one that was;
- at three engine seats: Mimic Vat's imprint, its hasty copy, the Grizzly
  Bears declined and a Serra Angel taken in place of the Hill Giant.

The browser drive `scripts/drive-keywords-299-303.mjs` adds three flows:
- the human casts Twinflame on the Hill Giant and the Grizzly Bears for
  strive's {2}{R} more; the hasty copies are exiled at the end step;
- the human's Lightning Bolt kills the AI's Hill Giant, the human takes
  Mimic Vat's imprint and makes a hasty copy of it;
- the human casts the Grizzly Bears and pays Flameshadow Conjuring's {R}
  for a hasty copy.

The full suite passes 14,873 tests plus one expected failure across 857 files.
A fresh four-seat Practice game finishes in 73 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,739 to 2,742 executable
buckets and from 5,400 to 5,404 served rows (Twinflame, Mimic Vat, Rionya);
the fixed top 1,000, the presets and the supplied corpus are unchanged. The
top 5,000 goes from 4,109 to 4,116 executable buckets and from 8,309 to 8,318
served rows.

Not yet served: Kambal, Profiteering Mayor's copies of an opponent's
tokens, Thousand-Faced Shadow's "enters from your hand", Echoing Assault's
copy attacking "that player", and See Double's modes.

This is the second cluster toward 0.64.0. Arbitrary valid Commander deck
support remains in progress.
