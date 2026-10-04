# EDHREC cluster 330 — Blocking restrictions

Blocking restrictions that did nothing:
- "can't be blocked this turn" on a narrower target: K-9, Mark I's
  legendary creature, Merfolk Sovereign's Merfolk, Deekah, Fractal
  Theorist's creature token, Gossip's Talent's attacking creature with
  power 3 or less, and Kaito, Cunning Infiltrator's +1 on up to one
  creature its controller controls;
- Gingerbrute: "{1}: This creature can't be blocked this turn except by
  creatures with haste.";
- Hungering Hydra and Alpha Authority: "can't be blocked by more than one
  creature";
- Azure Beastbinder: "can't be blocked by creatures with power 2 or
  greater";
- Locke, Treasure Hunter: "can't be blocked by creatures with greater
  power";
- Norman Osborn: "Norman Osborn can't be blocked." (a double-faced card's
  face by its own name).

**Reads.** A target filter that names a creature type ("target Merfolk
creature") now requires it; before, any creature passed. The cap on
blockers is checked as each blocker is declared, by the final block, and
by the practice seat, which never builds a team the cap forbids. A
blocker's power is compared with the attacker's as blocks are declared.

**Validation.** 23 focused tests, most at three engine seats:
- the reads;
- K-9's grant to Isamaru, Hound of Konda and its refusal of Grizzly Bears;
- Merfolk Sovereign's Merfolk Looter and Deekah's token, each refusing
  other targets;
- Gingerbrute refusing Grizzly Bears and accepting Raging Goblin, and
  blockable before the activation;
- Hungering Hydra's and Alpha Authority's host's one blocker, the host's
  hexproof too;
- Azure Beastbinder's and Locke's power edges, and the practice seat's
  block agreeing;
- Norman Osborn unblockable, and Kaito's +1 with its loot and loyalty;
- a human refused a second blocker on an engine seat's Hungering Hydra.

The browser drive `scripts/drive-keywords-329-333.mjs` adds two flows:
- the AI's Hungering Hydra: the human's Grizzly Bears block it and their
  Hill Giant may not join;
- the AI's Azure Beastbinder: the human's Hill Giant may not block it and
  their Llanowar Elves may.

The full suite passes 15,472 tests plus one expected failure across 887 files.
A fresh four-seat Practice game finishes in 103 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,471 to 5,472 served
rows (Gingerbrute); the fixed top 1,000, the presets and the supplied corpus
are unchanged. The top 5,000 goes from 4,240 to 4,245 executable buckets and
from 8,556 to 8,567 served rows.

Not yet served: The Black Gate's "creatures that player controls", Secret
Tunnel's two creatures sharing a type, Brave the Sands' extra block,
Archangel of Tithes' block tax, Anzrag's and The Masamune's "must be
blocked", Fighter Class's forced block, and the typed "can't be blocked
except by" lords (Shifting Sliver, Serpent of Yawning Depths).

This is the second cluster toward 0.70.0. Arbitrary valid Commander deck
support remains in progress.
