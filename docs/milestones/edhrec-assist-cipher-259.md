# EDHREC cluster 259 — assist and cipher

Two mechanics:
- assist, on 16 Commander-legal cards: "Assist (Another player can pay up
  to {X} of this spell's cost.)";
- cipher, on 15 instants and sorceries: "Cipher (Then you may exile this
  spell card encoded on a creature you control. Whenever that creature deals
  combat damage to a player, its controller may cast a copy of the encoded
  card without paying its mana cost.)"

Before this cluster, four assist cards and three cipher cards counted as
working: the keyword line made the compiler refuse the rest.

**Assist** is read as a way to pay. Another player may help pay its generic
mana (CR 702.132a), but in a Commander game every other player is an
opponent and no engine seat helps an opponent. So no one is asked and the
caster pays the whole cost. Battlebond's "creatures your team controls" is
read as "creatures you control", since a Commander game has no teams
(Dwarven Lightsmith).

**Cipher** (`engine/cipher.js`). As a cipher spell finishes resolving, its
card may be exiled encoded on a creature its controller controls instead of
going to the graveyard:
- a human picks the creature, or declines and the card goes to the
  graveyard as it would have;
- an engine seat encodes on the creature most likely to connect
  (unblockable, then flying, then menace or trample, then the strongest).

The exiled card records the creature and its entry. A creature that leaves
the battlefield and returns is a new object with nothing encoded on it. When
the creature deals combat damage to a player, a trigger lets its controller
cast a copy of the card without paying its mana cost. The copy goes through
the same free-cast window as Isochron Scepter's copy. A countered cipher
spell is not encoded.

Hands of Binding's "That creature doesn't untap during its controller's
next untap step" is now read with its tap.

**Validation.** 12 focused tests:
- the assist reads, Bring Down and Dwarven Lightsmith at three engine
  seats;
- the cipher reads;
- Shadow Slice encoded and its free copy cast after combat damage, at three
  engine seats;
- no creature, a creature that returns, and the engine seat's pick;
- a human encoding and declining;
- a human's encoded creature opening the free cast;
- a countered cipher spell.

The browser drive (the new `scripts/drive-keywords-259-263.mjs`, scenario
`keywords-259-263`) casts Last Thoughts, draws a card and encodes it on a
Grizzly Bears from the Cipher choice.

The full suite passes 14,250 tests plus one expected failure across 816
files. A fresh four-seat Practice game finishes in 91 seconds with zero
stalls or validator refusals.

Coverage has no regressions, and the four comparison reports are unchanged.
Measured on their own:
- 12 of the 16 assist cards execute (4 before), with 16 of 20 rows served;
- 11 of the 15 cipher cards execute (3 before), with 11 of 15 rows served.

Not yet served:
- The Crowd Goes Wild's support X, Huddle Up's two target players, Vampire
  Charmseeker's return from any graveyard, and Fan Favorite's "any player
  may activate";
- Hidden Strings' two tap-or-untap targets, Arcane Heist's exile
  replacement, Trait Doctoring's text change and Undercity Plague's
  sequence.

This is the first cluster toward 0.56.0. Arbitrary valid Commander deck
support remains in progress.
