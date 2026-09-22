# EDHREC cluster 121 — banding

Added at a user's request; no banding card is in the live top 3,000 (Benalish
Hero, Mesa Pegasus, Shield Bearer, Pikemen and Timber Wolves are the fixture).
CR 702.22, as the Fourth Edition reminder puts it: "Any creatures with
banding, and up to one without, can attack in a band. Bands are blocked as a
group. If any creatures with banding you control are blocking or being blocked
by a creature, you divide that creature's combat damage, not its controller,
among any of the creatures it's being blocked by or is blocking."

**The band** (`engine/banding.js`). Declared with the attackers: a `band` label
on the declaration's entries, checked whole by `declareAttackers` — at least
one creature with banding, at most one without, all attacking the same player
or planeswalker; a band that is not legal attacks unbanded, and the log says
why. Its members carry one `bandId` for the rest of combat (CR 702.22e),
cleared with the other combat stamps and on any zone change.

- The human marks attackers as usual and presses **Band (N)**, offered while
  the marked, unbanded attackers could be a band; unmarking a member takes it
  out. More bands, or unbanded attackers beside one, are marked after.
- The engine seat bands its attackers with banding with its biggest other
  attacker at the same target.
- A model seat gives the members' DECLARE_ATTACK actions the same `"band"`
  label; the prompt says so only to a seat that has a creature with banding.

**The block.** When blocks are finished — and again, idempotently, when the
damage step starts — a creature blocking any member of a band blocks every
member (CR 702.22g), whatever the others' evasion.

**The damage** (`services/combat.js`, `resolveCombatSide`):

- A blocker of a band deals its damage once per step, divided among the living
  members by the band's controller — until now a creature listed on two
  attackers would have hit each of them in full.
- An attacker blocked by a creature with banding has its damage divided among
  its blockers by the defending player, who keeps trample damage off
  themselves.
- The seat the engine answers for divides by `protectiveDivision`: every
  creature takes up to one less than lethal (an indestructible one any amount),
  and what is left lands on the least valuable one — one creature lost, never
  two. The human divides in the damage modal, which opens on that same split
  and says why they are the one dividing.

"Bands with other" is not read: such a creature bands only as the one member
without banding.

Twelve tests (`src/engine/__tests__/edhrec-banding.test.js`, fixture
`edhrec-banding.json`): the declaration and its refusals, the human's
proposal, the block propagation, both divisions in a real damage step (trample
included), the division itself, the human's two damage modals and their
pre-fill, and the engine seat's band. Driven in the browser through the real
controls (`scripts/drive-banding.mjs`, `scenarios/banding.json`), three scenes:
the human bands Benalish Hero and Shivan Dragon with the Band button; a band
blocked by Serra Angel, the human putting the Angel's 4 damage on the Dragon;
the human's Shield Bearer and Grizzly Bears blocking a Craw Wurm, the human
dividing its 6 damage so the Bears live.
