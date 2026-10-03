# EDHREC cluster 282 — abilities that name their own permanent

An ability that refers to its own permanent by name, or by "him" or "it",
was unread:
- Skithiryx, the Blight Dragon: "{B}{B}: Regenerate Skithiryx.";
- Ink-Eyes, Servant of Oni: "{1}{B}: Regenerate Ink-Eyes.";
- Underrealm Lich: "Pay 4 life: This creature gains indestructible until end
  of turn. Tap it.";
- Witch-king of Angmar: "Discard a card: Witch-king of Angmar gains
  indestructible until end of turn. Tap him.";
- Tyvar, the Pummeler: "Tap another untapped creature you control: Tyvar
  gains indestructible until end of turn. Tap it.";
- Arcanis the Omnipotent: "{2}{U}{U}: Return Arcanis to its owner's hand.";
- Questing Beast: "Questing Beast can't be blocked by creatures with power 2
  or less.";
- Jumbo Cactuar: "10,000 Needles — Whenever this creature attacks, it gets
  +9999/+0 until end of turn.";
- Cid, Freeflier Pilot: "Jump — During your turn, Cid has flying.";
- Murkfiend Liege: "Untap all green and/or blue creatures you control during
  each other player's untap step."

**The reads.**
- "Regenerate <name>" is the permanent's own regeneration shield. The name
  must be one its text calls it by: the full name, the part before the comma,
  or a legendary card's first name.
- "Tap it" or "Tap him" after the permanent's own grant taps that permanent.
- "Tap another untapped creature you control" is a cost paid by tapping a
  creature other than the source. The human picks it in the cost modal.
- "Return <name> to its owner's hand" is read at the head of a sentence too.
- "<name> can't be blocked by creatures with power 2 or less" is the
  creature's own floor on its blockers' power.
- An ability word may begin with a number ("10,000 Needles").
- "During your turn, …" is the condition "as long as it's your turn" on a
  static (engine/staticConditions.js), and "As long as it's your turn, …"
  reads the same way.
- A Seedborn-style untap may be limited to colors.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: Skithiryx and Ink-Eyes regenerate instead of being
  destroyed;
- at three engine seats: Underrealm Lich, Witch-king of Angmar and Tyvar gain
  indestructible and tap (Tyvar's cost taps the Grizzly Bears), and survive
  a creature wipe;
- at three engine seats: Arcanis returns to its owner's hand, Grizzly Bears
  can't block Questing Beast while Hill Giant can, and Jumbo Cactuar attacks
  with 10,000 power;
- at three engine seats: Cid flies on its controller's turn only, and
  Murkfiend Liege untaps its controller's green and blue creatures, not a
  red one, during another player's untap step.

The browser drive `scripts/drive-keywords-279-283.mjs` adds one flow: the
human activates Tyvar from its card menu, taps the Grizzly Bears in the cost
modal, and Tyvar gains indestructible and taps.

The full suite passes 14,582 tests plus one expected failure across 839
files. A fresh four-seat Practice game finishes in 116 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,723 to 2,726
executable buckets and from 5,359 to 5,369 served rows: the ten cards above.
The presets go from 986 to 987 served rows (Murkfiend Liege). The fixed top
1,000 and the supplied corpus are unchanged.

Not yet served: Shigeki, Jukai Visionary's cost "Return Shigeki to its
owner's hand", Anzrag's "must be blocked each combat this turn if able", and
Soul's Fire's damage from a creature to any target.

This is the fourth cluster toward 0.60.0. Arbitrary valid Commander deck
support remains in progress.
