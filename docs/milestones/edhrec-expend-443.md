# EDHREC cluster 443 — Expend

Two expend triggers:
- Wandertale Mentor: "Whenever you expend 4, put a +1/+1 counter on this
  creature.";
- Trailtracker Scout: "Whenever you expend 8, return up to one target
  permanent card from your graveyard to your hand.".

**Reads.** A player expends N as they spend their Nth total mana on spells
in a turn. Each seat's mana spent on spells this turn is counted beside its
spells cast (what the cast path stamps as paid; a free cast or a copy spends
none), and a cast that spends mana is an expend event with the count before
and after it: "Whenever you expend N" fires once, on the cast that takes
its controller's count from below N to N or more.

**Validation.** 7 focused tests:
- Wandertale Mentor not growing at two mana, growing once when Hill Giant
  takes the count to six, and not again at seven (three engine seats);
- Trailtracker Scout returning Grizzly Bears from the graveyard when Serra
  Angel takes the count past eight (three engine seats);
- an opponent's spending never counting.

The browser drive `scripts/drive-keywords-439-448.mjs` (scenario
`keywords-439-448`) adds one flow: the human's Grizzly Bears and Hill Giant
spend six mana, and the fourth puts one +1/+1 counter on Wandertale Mentor.

The full suite passes 17,212 tests plus one expected failure across 1,000
files. A fresh four-seat Practice game finishes in 129 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 9,141 to 9,143
served rows; its 4,529 executable buckets are unchanged.

Not yet served: Brass's Tunnel-Grinder's "if you descended this turn",
another per-turn ledger.

This is the fifth of ten clusters toward 0.85.0. Arbitrary valid Commander
deck support remains in progress.
