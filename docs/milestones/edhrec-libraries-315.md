# EDHREC cluster 315 — Other libraries

Searches were served in their searcher's own library; these did nothing:
- Bribery and Inevitable Betrayal: "Search target opponent's library for a
  creature card and put that card onto the battlefield under your control.
  Then that player shuffles.";
- Praetor's Grasp: "Search target opponent's library for a card and exile
  it face down. Then that player shuffles. You may play that card for as
  long as it remains exiled.";
- Hoarding Broodlord: "search your library for a card, exile it face down,
  then shuffle. For as long as that card remains exiled, you may play it.";
- Fertilid and Varragoth, Bloodsky Sire's boast: "Target player searches
  their library for a basic land card, puts it onto the battlefield
  tapped, then shuffles." / "… for a card, then shuffles and puts that card
  on top."

**Reads.** A search may name another player's library: the searcher picks
from it (a human through the same search window, titled with whose library
it is), a creature found enters under the searcher's control, and the
library's owner shuffles it. A find exiled face down goes to its owner's
exile, seen only by its searcher, who may play it, lands included, for as
long as it stays exiled; no log line names it. "Target player searches"
makes the targeted player the searcher, its controller's own seat first for
an engine seat. Searching another player's library is not that player
searching theirs, so only a search of one's own is recorded. A target that
can no longer be targeted (Leyline of Sanctity) fizzles the search.

**Validation.** 18 focused tests, most at three engine seats:
- the reads and the player targets;
- Bribery's Shivan Dragon from the opponent's library, under its caster's
  control and still the opponent's card;
- Praetor's Grasp's face-down Shivan Dragon, then cast from the opponent's
  exile, and Hoarding Broodlord's own face-down card, neither named in the
  log;
- Fertilid's Forest entering tapped for one of its counters, and
  Varragoth's boast putting Shivan Dragon on top;
- Bribery fizzling against an opponent with Leyline of Sanctity;
- a human's Bribery request over the AI's library and its completion, and
  Praetor's Grasp's face-down exile with the permission.

The browser drive `scripts/drive-keywords-314-318.mjs` adds two flows:
- the human's Bribery takes Shivan Dragon from the AI's library;
- the human's Praetor's Grasp exiles the AI's Lightning Bolt face down,
  and the human casts it at the AI.

The full suite passes 15,114 tests plus one expected failure across 872 files.
A fresh four-seat Practice game finishes in 96 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,756 to 2,760 executable
buckets and from 5,437 to 5,441 served rows (Bribery, Hoarding Broodlord,
Praetor's Grasp and Varragoth, Bloodsky Sire); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,177
to 4,183 executable buckets and from 8,442 to 8,448 served rows.

Not yet served: Scheming Symmetry's two searching players, the search
hosers (Opposition Agent, Aven Mindcensor, Ashiok, Dream Render, Ob
Nixilis, Unshackled), and Hoarding Broodlord's convoke for spells cast from
exile.

This is the second cluster toward 0.67.0. Arbitrary valid Commander deck
support remains in progress.
