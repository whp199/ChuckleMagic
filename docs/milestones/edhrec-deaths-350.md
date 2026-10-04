# EDHREC cluster 350 — Last breaths

Death triggers that read or move the creature that died, and did nothing:
- God-Eternal Oketra, God-Eternal Bontu and Ilharg, the Raze-Boar: "When …
  dies or is put into exile from the battlefield, you may put it into its
  owner's library third from the top." (and Ilharg's "Whenever Ilharg
  attacks, you may put a creature card from your hand onto the battlefield
  tapped and attacking. Return that creature to your hand at the beginning
  of the next end step.");
- Lifeblood Hydra: "When this creature dies, you gain life and draw cards
  equal to its power.";
- Essence Channeler: "When this creature dies, put its counters on target
  creature you control.";
- Reluctant Role Model: "Whenever this creature or another creature you
  control dies, if it had counters on it, put those counters on up to one
  target creature.";
- Death's Presence: "… put X +1/+1 counters on target creature you control,
  where X is the power of the creature that died.";
- Rakdos Joins Up: "Whenever a legendary creature you control dies, Rakdos
  Joins Up deals damage equal to that creature's power to target opponent.";
- Jenova, Ancient Calamity: "… you draw cards equal to its power.";
- Felisa, Fang of Silverquill: "… if it had counters on it, create X tapped
  2/1 … Inkling creature tokens with flying, where X is the number of
  counters it had on it.";
- Patron of the Vein: "Whenever a creature an opponent controls dies, exile
  it and put a +1/+1 counter on each Vampire you control."

**Reads.** The creature that died is read as it last existed, with its
power, counters and type. Its power sizes life, cards, counters and damage.
Its counters move onto a target, and "if it had counters on it" checks them.
The God-Eternals' card goes from the graveyard, or from exile when it is
exiled from the battlefield, into its owner's library at that depth. A
human is asked first, and an engine seat always agrees. A creature put from
the hand "tapped and attacking" attacks the player its trigger's attacker
attacks, and "Return that creature to your hand at the beginning of the next
end step" brings it back.

**Validation.** 20 focused tests, most at three engine seats:
- the reads;
- God-Eternal Oketra dying and Bontu exiled, each third from the top;
- Lifeblood Hydra's 3 life and three cards;
- Essence Channeler's two counters, Reluctant Role Model passing one on, and
  nothing for a creature without counters;
- Death's Presence's three counters for Hill Giant, and Rakdos Joins Up's 2
  damage for Isamaru;
- Felisa's two Inklings, and Patron of the Vein exiling an opponent's dead
  creature for a counter on each Vampire;
- Ilharg's Hill Giant attacking and due back at the end step;
- a human asked about Oketra.

The browser drive `scripts/drive-keywords-349-353.mjs` adds two flows:
- the human bolts their own Grizzly Bears and Death's Presence puts two
  +1/+1 counters on their Hill Giant;
- the human's Ilharg attacks the AI and they put Hill Giant onto the
  battlefield tapped and attacking.

The full suite passes 15,862 tests plus one expected failure across 907 files.
A fresh four-seat Practice game finishes in 134 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,792 to 2,793 executable
buckets and from 5,510 to 5,513 served rows (God-Eternal Oketra, Ilharg, the
Raze-Boar); the fixed top 1,000, the presets and the supplied corpus are
unchanged. The top 5,000 goes from 4,306 to 4,311 executable buckets and from
8,682 to 8,694 served rows.

Not yet served: Garna, Bloodfist of Keld's attacking-or-not split, Mari, the
Killing Quill's hit counters, Sin, Unending Cataclysm's shuffle, and Nine-Lives
Familiar's return with one fewer counter.

This is the second cluster toward 0.74.0. Arbitrary valid Commander deck
support remains in progress.
