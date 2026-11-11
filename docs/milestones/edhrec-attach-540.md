# EDHREC cluster 540 — Auras and Equipment that move

Twelve cards that move, fetch or re-attach an Aura or Equipment outside the
cast-or-equip path. An Equipment is attached only to a creature and never
to itself; an Aura moved by an effect targets nothing but must be able to
enchant where it goes; an attach that would be illegal does not happen and
the permanent stays where it is; a permanent already on its host stays as
it is. A human chooses each attachment; an engine seat puts what it would
wear on its commander if it has one out, else on its creature of the
greatest power, and never moves an Aura that harms what it enchants onto
its own creature.

Mantle of the Ancients: "When this Aura enters, return any number of target
Aura and/or Equipment cards from your graveyard to the battlefield attached
to enchanted creature."

**Reads.** The targets are chosen as the trigger is put on the stack, among
the Aura and Equipment cards in its controller's own graveyard, any number
of them. Each card still there returns attached to the creature the Mantle
enchants as the trigger resolves (the one it enchanted, if the Mantle has
left). An Aura that cannot enchant that creature stays in the graveyard; an
Equipment it cannot wear, or any Equipment once the creature is gone,
enters unattached.

Ardenn, Intrepid Archaeologist: "At the beginning of combat on your turn,
you may attach any number of Auras and Equipment you control to target
permanent or player."

**Reads.** The target is any permanent or player, chosen as the trigger is
put on the stack. As it resolves its controller chooses which of their
Auras and Equipment move there, among those that legally can: Equipment
onto a creature, an Aura onto what its enchant ability names, an Aura with
enchant player onto a player. Moved onto another player's creature, a
permanent stays its controller's.

Sunforger: "{R}{W}, Unattach this Equipment: Search your library for a red
or white instant card with mana value 4 or less and cast that card without
paying its mana cost. Then shuffle."

**Reads.** Unattaching is a cost only an attached Sunforger can pay; it
stays on the battlefield. The search offers the cards it can find through
the free-cast window of cluster 531 — they wait face down, seen by the
searcher alone — one is cast from the library with its targets chosen, and
every other card is back in the library before the shuffle. A search that
finds nothing, or casts nothing, still shuffles; what waited is never
logged.

Akiri, Fearless Voyager: "{W}: You may unattach an Equipment from a
creature you control. If you do, tap that creature and it gains
indestructible until end of turn."

**Reads.** Nothing is targeted: the Equipment is chosen as the ability
resolves, among those attached to its controller's creatures, or none. That
creature is tapped and indestructible until end of turn. An engine seat
that activated it unattaches from its best equipped creature.

Halvar, God of Battle // Sword of the Realms: "At the beginning of each
combat, you may attach target Aura or Equipment attached to a creature you
control to target creature you control." and "Whenever equipped creature
dies, return it to its owner's hand."

**Reads.** Two targets, announced one after the other as the trigger is put
on the stack at every player's combat: an Aura or Equipment attached to a
creature its controller controls — an opponent's Aura on that creature
too, which stays its controller's — then a creature they control. With
either gone as it resolves, nothing moves; otherwise a human is asked
whether to attach. With nothing attached to its creatures the trigger has
no target and is removed. The Sword returns the creature card that died
while it is still in the graveyard it was put into; a token is not
returned.

Armored Skyhunter: "Whenever this creature attacks, look at the top six
cards of your library. You may put an Aura or Equipment card from among
them onto the battlefield. If an Equipment is put onto the battlefield this
way, you may attach it to a creature you control. Put the rest of those
cards on the bottom of your library in a random order."

**Reads.** One library dig. An Aura it puts onto the battlefield is
attached as it enters, by its controller's choice; an Equipment enters,
and its controller is then asked which of their creatures it goes onto, or
none. The cards only looked at are never named.

Zack Fair: "{1}, Sacrifice Zack Fair: Target creature you control gains
indestructible until end of turn. Put Zack Fair's counters on that creature
and attach an Equipment that was attached to Zack Fair to that creature."

**Reads.** Zack's counters and the Equipment attached to him are recorded
as he is sacrificed. The target gains indestructible, gets every one of
those counters and one of those Equipment still on the battlefield; with
several, a human chooses and an engine seat takes the costliest. A target
that has left gets nothing.

Strong Back: "Equip abilities you activate that target enchanted creature
cost {3} less to activate." and "Aura spells you cast that target enchanted
creature cost {3} less to cast."

**Reads.** Both discounts are read off the announced target: the creature
this Aura is on. An equip is aimed before its cost is fixed, as an equip
whose cost counts its target's colors already is; an Aura spell's cost is
read with its target, as Killian's is. Generic mana only; an unattached
Strong Back discounts nothing.

Inventory Management: "For each Aura and Equipment you control, you may
attach it to a creature you control."

**Reads.** Nothing is targeted. The human is asked piece by piece, in
battlefield order, for the creature each goes onto — the one it is on is
not offered, and none leaves it there — each move made before the next is
asked.

Blacksmith's Talent: "At the beginning of combat on your turn, attach
target Equipment you control to up to one target creature you control." and
"During your turn, equipped creatures you control have double strike and
haste."

**Reads.** From level 2, Halvar's two targets with the second optional and
the attach not: with no creature named, nothing moves. From level 3, each
creature its controller controls with an Equipment attached has double
strike and haste during that player's turn only.

Gilgamesh, Master-at-Arms: "Whenever Gilgamesh enters or attacks, look at
the top six cards of your library. You may put any number of Equipment
cards from among them onto the battlefield. Put the rest on the bottom of
your library in a random order. When you put one or more Equipment onto the
battlefield this way, you may attach one of them to a Samurai you control."

**Reads.** The dig puts the Equipment onto the battlefield; with at least
one put, the reflexive ability goes on the stack naming them, and as it
resolves its controller may attach one of those still there to a Samurai
they control. An engine seat attaches the costliest to its best Samurai.

Kellan, the Fae-Blooded: "Other creatures you control get +1/+0 for each
Aura and Equipment attached to Kellan."

**Reads.** The count is what is attached to Kellan, whoever controls it;
Kellan itself and other players' creatures get nothing.

**Validation.** 94 focused tests at the three engine seats and the human's:
- Mantle of the Ancients: a Bonesplitter and a Rancor return onto the
  Bears and a Pacifism is left behind; the human's session over their own
  graveyard, with no target a legal answer; an enchant-land Aura stays, an
  Equipment enters unattached beside a creature with protection from
  artifacts; the Mantle or its creature gone; a targeted card exiled;
- Ardenn: Equipment and a Rancor onto the biggest creature, a Pacifism left
  on an opponent's; the commander as wearer; the human's target among every
  permanent and player, then the pieces — onto an opponent's creature, onto
  a player (a Curse only), onto a land (nothing); a target that left;
- Sunforger: the cost refused while unattached; a Lightning Bolt cast from
  the library and the rest shuffled back; a library with nothing to find;
  the human's window over the two instants, cast or declined;
- Akiri: the Warhammer off the biggest equipped creature, which survives a
  destroy effect this turn only; the human's choice or none; an Aura or
  another player's Equipment is not offered;
- Halvar: a piece moved at another player's combat and at its own, then
  two targets and nothing moved; no target, no trigger; the human's two
  targets and the question; the same creature, an illegal creature, a piece
  that left; the Sword's return, a token, a card exiled in response;
- Armored Skyhunter: the costliest piece put and worn; an Aura attached as
  it enters; nothing among the six; the human's two questions;
- Zack Fair: two counters and the Bonesplitter handed on; the costlier of
  two Equipment; the human's choice between them; a target that left;
- Strong Back: an equip onto the enchanted creature for nothing and {3}
  elsewhere; a Mantle cast for {W}{W} at it and refused elsewhere; other
  spells and players unaffected; two Strong Backs; one unattached;
- Inventory Management: every wearable piece onto the wearer; the human
  asked for three pieces in turn; nothing to move;
- Blacksmith's Talent: level 1, level 2 and another player's turn; the
  human's Equipment, then up to one creature; double strike and haste on
  the equipped creature in its controller's turn only;
- Gilgamesh: two Equipment put, the reflexive ability on the stack, the
  Warhammer onto Gilgamesh; entering; no Equipment, no Samurai; the human's
  three questions;
- Kellan: +3/+0 for three attachments, an opponent's Aura among them.

One older test changed: `edhrec-digs-134.test.js` pinned Armored Skyhunter
as a dig the fold declines; it now pins the read.

Not served: Toralf, God of Fury // Toralf's Hammer. "Whenever a creature
or planeswalker an opponent controls is dealt excess noncombat damage"
needs an excess-damage event the bus does not raise, and the card is left
whole rather than served by its Hammer alone.

Declared limits: the practice seat does not activate Sunforger, Akiri or
Zack Fair on its own, and plans its equips at their printed cost; an engine
seat that activates Sunforger casts the first card its cast policy takes.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds five flows: the human casts Mantle of the Ancients
on their Grizzly Bears, is offered the Aura and Equipment cards in their
graveyard and returns two of the three; names AI's Hill Giant for Ardenn
among every permanent and player and moves one of the two pieces offered;
unattaches Sunforger and casts a Lightning Bolt from their library through
the free-cast window; names Halvar's two targets one after the other and
answers the attach question; and attacks with Armored Skyhunter, puts a
Bonesplitter onto the battlefield and chooses the creature it goes onto.

The full suite passes 18,839 tests plus one expected failure across 1,102
files. A fresh four-seat Practice game finishes in 115 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,893 to 2,896 executable
buckets and from 5,704 to 5,712 served rows; the supplied corpus goes from 563
to 565 served rows; the fixed top 1,000 and the presets are unchanged. The top
5,000 goes from 4,622 to 4,628 executable buckets and from 9,328 to 9,343
served rows.

This is the second of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
