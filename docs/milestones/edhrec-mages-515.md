# EDHREC cluster 515 — An edict, then a Wizard

Cornered by Black Mages: "Target opponent sacrifices a creature of their
choice. Create a 0/1 black Wizard creature token with "Whenever you cast a
noncreature spell, this token deals 1 damage to each opponent.""

**Reads.** The spell's two paragraphs are read as one: the targeted edict
walks as Cruel Edict's does (a human opponent picks the creature in the
sacrifice modal, an engine seat gives up its weakest), and the Wizard is
made for the caster after it, whether or not anything was sacrificed. The
Wizard's quoted trigger is its own rules text and fires for its
controller's noncreature spells. If the opponent is no longer a legal
target as the spell resolves, the whole spell does nothing (CR 608.2b).
The token a sacrifice request carries for the table's completion now has
to be a short line of text, so a saved request cannot smuggle a longer
ability in. Only a targeted edict followed by plain one-token creations is
read this way; an untargeted edict, two tokens, a tapped token or a token
for another player beside it keeps refusing.

**Validation.** 10 focused tests at three engine seats:
- the targeted edict and the Wizard read as one spell aimed at an opponent;
- an engine seat's target gives up Grizzly Bears and keeps Craw Wurm, the
  caster gets the Wizard, and Night's Whisper (not Llanowar Elves) makes
  it deal 1 damage to each opponent;
- an opponent with no creature sacrifices nothing, and the Wizard is still
  made;
- the human it targets chooses Craw Wurm; the Wizard is its caster's, and
  a request carrying a longer ability makes no token;
- a target that gains hexproof or leaves the game counters the whole
  spell: no sacrifice, no Wizard;
- the untargeted, two-token, tapped-token and other-player variants keep
  refusing.

The browser drive `scripts/drive-keywords-509-518.mjs` (scenario
`keywords-509-518`) adds one flow: the human is offered only the three
opponents, aims it at AI, which sacrifices Grizzly Bears and keeps Craw
Wurm, and the human's Wizard then deals 1 damage to each opponent for
Night's Whisper.

The full suite passes 17,671 tests plus one expected failure across 1,072
files. A fresh four-seat Practice game finishes in 145 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,564 to 4,565
executable buckets and from 9,235 to 9,236 served rows.

This is the seventh of ten clusters toward 0.92.0. Arbitrary valid Commander
deck support remains in progress.
