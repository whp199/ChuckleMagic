# EDHREC cluster 312 — Returns and riders

Rows from the top 3,000 and beyond that did nothing:
- Angelic Destiny, Ghoulish Impetus and Gift of Immortality: "When
  enchanted creature dies, return this card to its owner's hand" / "… to
  the battlefield at the beginning of the next end step" / "return that
  card to the battlefield under its owner's control. Return this card to
  the battlefield attached to that creature at the beginning of the next end
  step.";
- Wilhelt, the Rotcleaver: "you may sacrifice a Zombie. If you do, draw a
  card.", and Midgar's Reactor Raid: "You may sacrifice an artifact or
  creature. If you do, draw two cards.";
- Folio of Fancies: "{X}{X}, {T}: Each player draws X cards." and "Each
  opponent mills cards equal to the number of cards in their hand.";
- Disciple of the Vault: "you may have target opponent lose 1 life";
- Gond Gate: "Gates you control enter untapped."

**Reads.** An Aura's return as its creature dies goes to its owner's hand
at once, or comes back at the next end step, enchanting as it enters (a
human picks the creature; Gift of Immortality's goes back on the creature
it returned). A sacrifice gate may name a creature type or "an artifact or
creature", and a spell's gate resolves through the same rung. An
activation's "X" sizes its draw; each opponent mills its own hand's size.
"You may have target opponent lose 1 life" is that target's life loss,
optional. A land type's "enter untapped" admits only lands of that type.

**Validation.** 16 focused tests, most at three engine seats:
- the reads;
- Wilhelt's end step trading a Zombie token for a card, and Reactor Raid
  trading Mind Stone for two;
- Angelic Destiny back in hand, Ghoulish Impetus back at the end step on
  the other creature, and Gift of Immortality's creature back at once with
  the Aura on it at the end step;
- Disciple of the Vault's 1 life for an opponent's Mind Stone, Folio of
  Fancies' two cards to every seat at X=2 and its mill of three, and Gond
  Gate's untapped Guildgate beside a Plains that still enters tapped.

The browser drive `scripts/drive-keywords-309-313.mjs` adds two flows:
- the human's Lightning Bolt kills their own Grizzly Bears, and Ghoulish
  Impetus returns at the end step on the Hill Giant they pick;
- at the human's end step Wilhelt trades a Zombie token for a card.

The full suite passes 15,062 tests plus one expected failure across 869 files.
A fresh four-seat Practice game finishes in 135 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,749 to 2,752 executable
buckets and from 5,422 to 5,431 served rows (Angelic Destiny; Disciple of the
Vault; Folio of Fancies; Ghoulish Impetus; Gift of Immortality; Gond Gate;
Midgar, City of Mako // Reactor Raid; and Wilhelt, the Rotcleaver); the fixed
top 1,000, the presets and the supplied corpus are unchanged. The top 5,000
goes from 4,164 to 4,167 executable buckets and from 8,417 to 8,426 served
rows.

Not yet served: Sword of the Realms' return, Grafted Exoskeleton's
unattach, Silver-Fur Master's two-type lord, Tataru Taru's offered draw,
Gleaming Splendor's two targets, and Soul's Fire's bite at any target.

This is the fourth cluster toward 0.66.0. Arbitrary valid Commander deck
support remains in progress.
