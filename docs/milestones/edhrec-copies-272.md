# EDHREC cluster 272 — copies: Rings of Brighthearth, Wandering Archaic, Vantress Visions and Nalfeshnee

Four top-3,000 cards whose copies did nothing:
- Rings of Brighthearth: "Whenever you activate an ability, if it isn't a
  mana ability, you may pay {2}. If you do, copy that ability. You may
  choose new targets for the copy.";
- Wandering Archaic: "Whenever an opponent casts an instant or sorcery
  spell, they may pay {2}. If they don't, you may copy that spell. You may
  choose new targets for the copy.";
- Vantress Visions, the Adventure of Virtue of Knowledge: "Copy target
  activated or triggered ability you control. You may choose new targets
  for the copy.";
- Nalfeshnee: "Whenever you cast a spell from exile, copy it. You may
  choose new targets for the copy. If it's a permanent spell, the copy gains
  haste and "At the beginning of the end step, sacrifice this permanent.""

**Rings of Brighthearth** uses Illusionist's Bracers' copy rung. Any ability
its controller activates puts a copy trigger on the stack: from any source,
a loyalty ability, or one whose source was sacrificed to pay for it. The
human is asked to pay {2}. An engine seat pays unless the copy would change
nothing: a second equip, crew or level.

**Wandering Archaic** is the Rhystic Study tax with a copy as its payoff.
The caster may pay {2}: the human through the tax prompt, an engine seat
from its floating mana. Declined, a copy trigger for the spell goes on the
stack, and the Archaic's controller may copy it and choose new targets. The
tax request now carries the taxed spell.

**Vantress Visions** is cast at a target ability on the stack. It resolves
through the same copy rung as Strionic Resonator and Lithoform Engine, then
goes on an adventure.

**Nalfeshnee.** A cast trigger now reads where its spell was cast from
("from exile", "from your graveyard", "from anywhere other than your
hand"), which the cast event now carries. Before, Nalfeshnee's trigger fired
for every spell. Its rider gives a copied permanent spell's token haste and
sacrifices it at the beginning of the next end step.

**Copies of an "any target" spell.** The cast-trigger copy rung (Nalfeshnee,
Reflections of Littjara, Echoes of Eternity) offered a new target only by a
click on a battlefield permanent, so a copied Lightning Bolt always kept its
target. Such a copy now goes through the copy rung that asks for each copy's
targets, players included. An engine seat aims it at an object no other
spell is aimed at.

Two pinned shapes gained a field: the tax request carries the taxed spell
(`subjectId`), and the cast event's payload says where the spell was cast
from (`castFrom`).

**Validation.** 15 focused tests:
- the reads;
- Rings of Brighthearth at three engine seats: Prodigal Pyromancer's ping
  and Chandra, Torch of Defiance's −3 copied for {2}, an equip not; and an
  opponent's activation is not its controller's to copy;
- Wandering Archaic at three engine seats: an untaxed Lightning Bolt copied
  at the caster's Hill Giant, and no copy once the tax is paid; its
  controller's own spells are not taxed, and a human caster is asked, with
  the decline putting the copy trigger on the stack;
- Vantress Visions at three engine seats: Mulldrifter's entry trigger
  copied (four cards), and the card on an adventure;
- Nalfeshnee at three engine seats: Light Up the Stage from the hand is not
  copied; a Lightning Bolt cast from exile is; the exiled Grizzly Bears'
  copy is a token with haste, sacrificed at the next end step.

The browser drive `scripts/drive-keywords-269-273.mjs` adds four flows:
- Rings of Brighthearth: the human pays {2} to copy Prodigal Pyromancer's
  ping and aims the copy at the Hill Giant;
- Wandering Archaic: the opponent's Lightning Bolt goes untaxed, and the
  human's copy kills the Hill Giant;
- Vantress Visions copies the human's Prodigal Pyromancer ping, aimed at the
  Hill Giant, and goes on an adventure;
- Nalfeshnee: Light Up the Stage is not copied, and the Lightning Bolt cast
  from exile is, its copy aimed at the Llanowar Elves.

The full suite passes 14,423 tests plus one expected failure across 829
files. A fresh four-seat Practice game finishes in 147 seconds with
zero stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,701 to 2,704
executable buckets and from 5,316 to 5,320 served rows: Rings of
Brighthearth, Wandering Archaic, Vantress Visions and Nalfeshnee. The fixed
top 1,000, the presets and the supplied corpus are unchanged.

Not yet served: Pyromancer's Goggles and Primal Wellspring ("When that mana
is spent to cast …, copy that spell"), and Plumb the Forbidden's copy per
creature sacrificed.

This is the fourth cluster toward 0.58.0. Arbitrary valid Commander deck
support remains in progress.
