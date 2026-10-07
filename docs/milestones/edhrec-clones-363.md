# EDHREC cluster 363 — Clones with exceptions

"Enter as a copy" lines whose exceptions or filters the engine refused, so
the card entered as itself:
- Sakashima the Impostor: "… except its name is Sakashima the Impostor, it's
  legendary in addition to its other types, and it has "{2}{U}{U}: Return
  Sakashima the Impostor to its owner's hand at the beginning of the next
  end step."";
- Sakashima's Student: "… except it's a Ninja in addition to its other
  creature types";
- Deceptive Frostkite: "… a copy of a creature you control with power 4 or
  greater, except it's a Dragon in addition to its other types and it has
  flying";
- Altered Ego: "… except it enters with X additional +1/+1 counters on it";
- Echoing Deeps: "You may have this land enter tapped as a copy of any land
  card in a graveyard, except it's a Cave in addition to its other types";
- Vizier of Many Faces: "… except if this creature was embalmed, the token
  has no mana cost, it's white, and it's a Zombie in addition to its other
  types".

**Reads.** Sakashima the Impostor's copy gets the activated ability it
grants, read under the name it keeps. Activating it returns that same
permanent to its owner's hand at the beginning of the next end step.
"Its other creature types" adds a type like "its other types". Deceptive
Frostkite offers only its controller's creatures with power 4 or greater.
Altered Ego's extra counters are the X paid to cast it; a copy that wasn't
cast gets none. Echoing Deeps offers the land cards in every graveyard, and
the human's pick now shows the graveyards. The copied card stays where it
is. An embalm token is marked embalmed, and Vizier of Many Faces' copy keeps
the embalm exceptions: no mana cost, white, a Zombie.

**Validation.** 17 focused tests, most at three engine seats:
- the reads of all six cards;
- what Deceptive Frostkite, Echoing Deeps and Sakashima's Student may copy;
- Sakashima the Impostor as a legendary, flying 4/4 copy of Serra Angel
  named Sakashima, back in its owner's hand at the next end step;
- Sakashima's Student as a Ninja Angel; Deceptive Frostkite as a flying
  Dragon Craw Wurm, and as itself with only a Hill Giant to copy;
- Altered Ego cast for X = 3 with three counters, and with none when not
  cast;
- Echoing Deeps as a tapped Forest Cave that taps for green, and as itself
  with no land card in a graveyard;
- Vizier of Many Faces' embalm token as a white Zombie Shivan Dragon with
  no mana cost, and the card as a plain red copy.

The browser drive `scripts/drive-keywords-359-363.mjs` adds two flows:
- the human plays Echoing Deeps, is offered only the Forest in the AI's
  graveyard (not its Grizzly Bears), and the Deeps enters tapped as a Forest
  Cave;
- the human casts Sakashima's Student as a copy of the AI's Serra Angel,
  and it's a Ninja too.

The full suite passes 16,114 tests plus one expected failure across 920 files.
A fresh four-seat Practice game finishes in 95 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,801 to 2,802 executable
buckets and from 5,528 to 5,530 served rows; the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,350 to 4,353
executable buckets and from 8,786 to 8,792 served rows.

This is the fifth and last cluster toward 0.76.0. Arbitrary valid Commander
deck support remains in progress.
