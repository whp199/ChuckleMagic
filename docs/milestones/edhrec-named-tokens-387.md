# EDHREC cluster 387 — Named and chosen tokens

Tokens the game names, tokens chosen among, and tokens counted per player:
- Michelangelo, Weirdness to 11: "When Michelangelo enters, create a Mutagen
  token.";
- The Ooze: "Whenever a creature you control with a +1/+1 counter on it
  leaves the battlefield, create a Mutagen token for each +1/+1 counter on
  it." and "{T}: Exile target card from a graveyard. Create a Mutagen
  token.";
- Mutable Explorer: "When this creature enters, create a tapped Mutavault
  token.";
- Overlord of the Hauntwoods: "Whenever this permanent enters or attacks,
  create a tapped colorless land token named Everywhere that is every basic
  land type.";
- Transmutation Font: "{T}: Create your choice of a Blood token, a Clue
  token, or a Food token.";
- Increasing Devotion: "Create five 1/1 white Human creature tokens. If this
  spell was cast from a graveyard, create ten of those tokens instead.";
- Fade from History: "Each player who controls an artifact or enchantment
  creates a 2/2 green Bear creature token. Then destroy all artifacts and
  enchantments.";
- Fractured Identity: "Exile target nonland permanent. Each player other
  than its controller creates a token that's a copy of it.".

**Reads.** The Mutagen token is an artifact with "{1}, {T}, Sacrifice this
token: Put a +1/+1 counter on target creature. Activate only as a sorcery.",
as the cards' reminder text gives it. The Mutavault token is a land named
Mutavault with the card's two abilities, and "this token becomes a 2/2
creature" animates it. Everywhere is a colorless land of every basic land
type, so it taps for any colour. A choice among predefined tokens is asked
of a human; an engine seat takes the first. A larger mint when cast from a
graveyard is read off the cast. A token for each player who controls a type
is counted before the destruction that follows, and a copy for every other
player is taken from the target as it was before it was exiled. In a trigger
watching another creature, "for each +1/+1 counter on it" counts that
creature as it last existed.

**The Ooze's exile.** Its "{T}: Exile target card from a graveyard. Create a
Mutagen token." counted as served, but the graveyard target fizzled as the
ability resolved. The graveyard-exile rung now takes a token rider after the
exile.

**Validation.** 24 focused tests at three engine seats:
- Michelangelo's Mutagen token, and its counter grown to two on a Grizzly
  Bears;
- The Ooze's two Mutagens for a creature with two counters, and a third as
  it exiles a graveyard card;
- Mutable Explorer's tapped Mutavault token animating as a 2/2;
- Overlord of the Hauntwoods' tapped Everywhere of all five basic types;
- Transmutation Font's chosen token;
- Increasing Devotion's five Humans from hand and ten by flashback;
- Fade from History's Bears for the two players with an artifact or
  enchantment, none for the third, then the destruction;
- Fractured Identity's Hill Giant copied for each of the other three
  players.

The browser drive `scripts/drive-keywords-379-388.mjs` adds two flows:
- the human's Michelangelo making a Mutagen token whose counter on their
  Grizzly Bears comes in as two;
- the human's Transmutation Font making the Food token they choose.

The full suite passes 16,623 tests plus one expected failure across 944 files.
A fresh four-seat Practice game finishes in 106 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,809 to 2,810 executable
buckets and from 5,549 to 5,550 served rows (Overlord of the Hauntwoods); the
fixed top 1,000, the presets and the supplied corpus are unchanged. The top
5,000 goes from 4,434 to 4,441 executable buckets and from 8,967 to 8,976
served rows.

Not yet served: Toby, Beastie Befriender's Beast "can't attack or block
alone", and Palani's Hatcher's "sacrifice an Egg, then create a 3/3 green
Dinosaur creature token".

This is the ninth of ten clusters toward 0.79.0. Arbitrary valid Commander
deck support remains in progress.
