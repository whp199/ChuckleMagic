# EDHREC cluster 275 — tempting offers

The tempting offers whose effects are plain did nothing; only Tempt with
Discovery's searches had a rung:
- Tempt with Bunnies: "Draw a card and create a 1/1 white Rabbit creature
  token. Then each opponent may draw a card and create a 1/1 white Rabbit
  creature token. For each opponent who does, you draw a card and you create
  a 1/1 white Rabbit creature token.";
- Tempt with Vengeance: "Create X 1/1 red Elemental creature tokens with
  haste. …";
- Tempt with Glory: "Put a +1/+1 counter on each creature you control. Each
  opponent may put a +1/+1 counter on each creature they control. …";
- Tempt with Reflections: "Choose target creature you control. Create a
  token that's a copy of that creature. Each opponent may create a token
  that's a copy of that creature. …"

**The offer** (`engine/temptingOffers.js`) is read as three effects: the
caster's, the opponents' (read as their own, so "they control" is "you
control"), and the caster's again. Every part must emit inline. A bare
"Create X …" is the spell's own X, and Tempt with Reflections' copies are of
its one target. If that target is gone, the spell does nothing.

The caster's effect happens first. Each opponent then answers in turn order:
- a human through a yes/no question;
- an engine seat by policy, accepting when it is not ahead of the caster on
  creatures and cards in hand (the offer gives both seats the same, and
  helps the one behind).

Each acceptor gets the effect, and the caster gets it once more per
acceptor. A pending question survives a save and resume.

**Validation.** 12 focused tests:
- the reads;
- Tempt with Bunnies at three engine seats: the seat behind accepts, the
  seats ahead decline, and the caster gets a second Rabbit and card;
- a human opponent asked, accepting and declining;
- Tempt with Vengeance at three engine seats (X=3: six Elementals for the
  caster, three for the taker) and Tempt with Glory's counters;
- Tempt with Reflections at three engine seats: copies of its target for
  the caster, the taker, and the caster again;
- the pending question as a restorable request.

The browser drive `scripts/drive-keywords-274-278.mjs` adds two flows:
- the human casts Tempt with Bunnies: AI, behind, takes the offer, and AI2
  and AI3 decline;
- the opponent's Tempt with Vengeance for X=2: the human accepts, and gets
  two hasty Elementals to the caster's four.

The full suite passes 14,463 tests plus one expected failure across 832
files. A fresh four-seat Practice game finishes in 141 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,704 to 2,706
executable buckets and from 5,328 to 5,330 served rows (Tempt with Bunnies
and Tempt with Vengeance). The fixed top 1,000, the presets and the supplied
corpus are unchanged.

Not yet served: Tempt with Immortality's graveyard returns and Tempt with
Mayhem's copies.

This is the second cluster toward 0.59.0. Arbitrary valid Commander deck
support remains in progress.
