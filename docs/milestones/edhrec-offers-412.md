# EDHREC cluster 412 — Offers to opponents

What an opponent may do instead:
- Charismatic Conqueror: "Whenever an artifact or creature an opponent
  controls enters untapped, they may tap that permanent. If they don't, you
  create a 1/1 white Vampire creature token with lifelink.";
- Kazuul, Tyrant of the Cliffs: "Whenever a creature an opponent controls
  attacks, if you're the defending player, create a 3/3 red Ogre creature
  token unless that creature's controller pays {3}.".

**Reads.** An offer can name the permanent the event named: "tap that
permanent" is offered while its controller still has it untapped, and
declining gives the controller a token. Such a trigger hears only a
permanent that entered untapped. An engine seat taps rather than give the
token; the human chooses. Kazuul's tax is an attack's, as Rhystic Study's
is a cast's: the attacking creature's controller pays or declines, and only
when Kazuul's controller is the player attacked.

**Validation.** 9 focused tests at three engine seats:
- an engine seat tapping its Grizzly Bears for Charismatic Conqueror;
  nothing offered for the Conqueror controller's own creature or a
  permanent entering tapped;
- the human declining, and the Conqueror's controller making a 1/1 Vampire;
- Kazuul making a 3/3 Ogre when the attacker's controller declines, nothing
  when they pay {3}, and nothing when another player is attacked.

The browser drive `scripts/drive-keywords-409-418.mjs` (scenario
`keywords-409-418`) adds two flows:
- the human declines to tap their Grizzly Bears for AI's Charismatic
  Conqueror, and AI makes a 1/1 lifelink Vampire;
- the human attacks AI with Hill Giant, declines Kazuul's {3}, and AI makes
  a 3/3 Ogre.

The full suite passes 17,011 tests plus one expected failure across 969 files.
A fresh four-seat Practice game finishes in 121 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,824 to 2,826 executable
buckets and from 5,578 to 5,580 served rows (Charismatic Conqueror, Kazuul,
Tyrant of the Cliffs); the fixed top 1,000, the presets and the supplied
corpus are unchanged. The top 5,000 goes from 4,495 to 4,497 executable
buckets and from 9,086 to 9,088 served rows.

Not yet served: Unsettled Mariner's "counter that spell or ability unless
its controller pays {1}", and Nils, Discipline Enforcer's attack tax for
each counter.

This is the fourth of ten clusters toward 0.82.0. Arbitrary valid Commander
deck support remains in progress.
