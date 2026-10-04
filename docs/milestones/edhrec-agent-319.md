# EDHREC cluster 319 — Opposition Agent

Opposition Agent was the last card of the fixed top 1,000 with unserved
rows. Its two lines did nothing:
- "You control your opponents while they're searching their libraries.";
- "While an opponent is searching their library, they exile each card they
  find. You may play those cards for as long as they remain exiled, and you
  may spend mana as though it were mana of any color to cast them."

**Reads.** Both lines are statics of the Agent. A player searching their
own library under an opponent's Agent no longer makes the search's
choices: the Agent's controller does — a human through the same search
window, over the searcher's library; an engine seat by its own policy. Every
find is exiled face up in its owner's exile instead of reaching its
destination, and the Agent's controller may play it for as long as it stays
there, lands included, spending mana as though it were mana of any color.
The searcher still searched (an opponent's Ob Nixilis still triggers on
them), Aven Mindcensor's limit still applies to them, and the library is
still shuffled. Every search path asks: the search rung, the policy
searches, the split searches (Cultivate, Flare of Cultivation) and the
registry's tutors and fetches (Evolving Wilds). A "may search" under an
opponent's Agent is declined, since every find would go to that opponent
(Path to Exile's land). A search of another player's library (Bribery) and
the Agent's controller's own searches are untouched.

**Validation.** 19 focused tests, most at three engine seats:
- the reads, and which searches the Agent controls;
- Diabolic Tutor's Shivan Dragon exiled for the Agent's controller, who casts
  it with blue mana;
- Evolving Wilds, Cultivate and Flare of Cultivation losing their lands to
  an opponent's Agent;
- Path to Exile's land search declined under its caster's Agent;
- Fertilid aimed at an opponent taking a basic land through its own Agent,
  then playing it;
- an Agent leaving its own controller's searches alone;
- a human whose tutor an engine seat's Agent chooses, unasked; a human's
  Path to Exile search declined; and a human choosing an engine seat's find
  with their own Agent.

The browser drive `scripts/drive-keywords-319-323.mjs` (scenario
`keywords-319-323`) adds two flows:
- under the AI's Opposition Agent the human's Diabolic Tutor is the AI's to
  choose: its find is exiled for the AI and the human is asked nothing;
- the human's Fertilid makes the AI search under the human's Agent: the
  human exiles the AI's Mountain and plays it as their land.

The full suite passes 15,189 tests plus one expected failure across 876 files.
A fresh four-seat Practice game finishes in 145 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The fixed top 1,000 goes from 994 to 995
executable buckets and from 1,820 to 1,822 served rows; the top 3,000 goes
from 2,764 to 2,765 executable buckets and from 5,447 to 5,449 served rows;
the presets and the supplied corpus are unchanged. The top 5,000 goes from
4,197 to 4,198 executable buckets and from 8,468 to 8,470 served rows.

Not yet served: a split search (Cultivate) or a registry tutor under a
human's Agent finds by policy rather than asking that human.

This is the first cluster toward 0.68.0. Arbitrary valid Commander deck
support remains in progress.
