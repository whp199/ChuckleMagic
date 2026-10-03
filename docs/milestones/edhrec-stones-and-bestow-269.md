# EDHREC cluster 269 — harness and ∞, and Springheart Nantuko

Two of the last holdouts in the fixed top 1,000:
- The Soul Stone: "{6}{B}, {T}, Exile a creature you control: Harness The
  Soul Stone. (Once harnessed, its ∞ ability is active.)" and "∞ — At the
  beginning of your upkeep, return target creature card from your
  graveyard to the battlefield.";
- Springheart Nantuko: "Landfall — Whenever a land you control enters, you
  may pay {1}{G} if this permanent is attached to a creature you control.
  If you do, create a token that's a copy of that creature. If you didn't
  create a token this way, create a 1/1 green Insect creature token."

**Harness and ∞** (`engine/harness.js`). The harness line did not parse,
so The Soul Stone could never be harnessed. Its ∞ line fired every upkeep
off its raw text, harnessed or not. Harnessing is now a designation of the
permanent: a new object starts unharnessed, and the designation survives a
save and resume. An ∞ ability exists only while its permanent is harnessed:
- the compiler flags it;
- the trigger matcher and the activation check read the flag, as they read
  max speed;
- the event catalog's text scans read an ∞ line only once the card is
  harnessed.

**Exiling a permanent as a cost.** "Exile a creature you control" is now
a cost, paid like a sacrifice: the human picks the creature, and an engine
seat gives up its least valuable one, never the source. Food Chain's
"Exile a creature you control: Add X mana …" reads with it. An older test
fenced this cost off as unreadable, so it could never pass for the
source's self-exile; it now pins the picked cost instead.

**Springheart Nantuko**'s landfall offers the payment only while it is
bestowed on a creature its controller controls. The human answers a
pay-gate whose decline is the Insect; an engine seat pays whenever it can.
Paid, a token copy of the enchanted creature; otherwise, or unattached, the
1/1 Insect.

**Validation.** 9 focused tests:
- the reads;
- The Soul Stone at three engine seats: the upkeep return waits for the
  harness, then brings Serra Angel back;
- the harness refused with no creature to exile, and a Stone that leaves
  and returns is unharnessed;
- Springheart Nantuko at three engine seats (paid for a Serra Angel copy,
  or the Insect when the mana is missing), as a creature (the Insect), and
  a human's pay-gate with its Insect decline.

The browser drive `scripts/drive-keywords-269-273.mjs` (scenario
`keywords-269-273`) adds two flows:
- The Soul Stone harnessed by exiling the Grizzly Bears, then Serra Angel
  returned at the upkeep;
- Springheart Nantuko bestowed on the Grizzly Bears, paying at landfall for
  a token copy.

The full suite passes 14,377 tests plus one expected failure across 826
files. A fresh four-seat Practice game finishes in 171 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000 goes from 1,817 to 1,819
served rows (Springheart Nantuko and The Soul Stone); the top 3,000 from
5,300 to 5,303 with Food Chain. Executable buckets are unchanged at 993 and
2,696, since these cards already counted through their other abilities.

Not yet served: Opposition Agent's search lines and Archdruid's Charm,
the last two cards of the fixed top 1,000 with unserved rows.

This is the first cluster toward 0.58.0. Arbitrary valid Commander deck
support remains in progress.
