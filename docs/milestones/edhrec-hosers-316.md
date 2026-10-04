# EDHREC cluster 316 — Search hosers

Searches ran over the whole library whatever the other players controlled;
these did nothing:
- Aven Mindcensor: "If an opponent would search a library, that player
  searches the top four cards of that library instead.";
- Ashiok, Dream Render: "Spells and abilities your opponents control can't
  cause their controller to search their library.";
- Ob Nixilis, Unshackled: "Whenever an opponent searches their library,
  that player sacrifices a creature of their choice and loses 10 life."

**Reads.** Every search path asks one question — which cards of the
library its searcher may find: the search rung for a human's window and an
engine seat's pick, the policy searches, the split searches, the
registry's tutors and fetches (Cultivate, Evolving Wilds and the land ramp
spells), Burning-Rune Demon's split and Beseech the Mirror. Under an
opponent's Aven Mindcensor that is the top four cards; under an opponent's
Ashiok it is none, but only for the searcher's own spell or ability
searching their own library (Path to Exile's land is still found). The
window shows only the cards that may be found; the whole library is
shuffled afterwards, and the table is told which permanent limited the
search. An edict's riders — Ob Nixilis's 10 life, like Vraska's Fall's
poison counter — reach every seat asked, a human answering alone included.

**Validation.** 15 focused tests, most at three engine seats:
- the reads, and which searches each permanent limits;
- Diabolic Tutor missing a fifth-card Shivan Dragon under an opponent's
  Mindcensor, finding a fourth-card one, and unlimited under its own;
- Diabolic Tutor and Evolving Wilds finding nothing under an opponent's
  Ashiok, while that opponent's Path to Exile still gives a Plains;
- Rampant Growth and Flare of Cultivation finding only among the top four;
- Ob Nixilis taking a creature and 10 life from an engine seat that
  searches, and a human asked which creature goes.

The browser drive `scripts/drive-keywords-314-318.mjs` adds two flows:
- under the AI's Aven Mindcensor the human's Diabolic Tutor is offered only
  the top four cards and takes Lightning Bolt, the fifth card staying;
- the human's Evolving Wilds finds a Forest, and the AI's Ob Nixilis takes
  their Grizzly Bears and 10 life.

The full suite passes 15,129 tests plus one expected failure across 873 files.
A fresh four-seat Practice game finishes in 112 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,760 to 2,761 executable
buckets and from 5,441 to 5,443 served rows (Aven Mindcensor and Ashiok, Dream
Render); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,183 to 4,184 executable buckets and from
8,448 to 8,451 served rows.

Not yet served: Opposition Agent's control of an opponent's search and its
exile of what they find.

This is the third cluster toward 0.67.0. Arbitrary valid Commander deck
support remains in progress.
