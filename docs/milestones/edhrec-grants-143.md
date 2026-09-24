# EDHREC cluster 143 — quoted granted abilities, part two

Part one (cluster 142) served the quotes a token, a temporary grant and an
Aura's trigger carry. This part serves the mana and activated abilities a
permanent grants in quotation marks — to a class of permanents or to the one
it is attached to — and the emblems whose quote the engine reads: Paradise
Mantle, Abundant Growth, Insidious Roots, Springleaf Parade, Night of the
Sweets' Revenge, Great Divide Guide, Umbral Mantle, Thornbite Staff's
activated half, Bootleggers' Stash, Zombie Master, and the emblems of Chandra,
Torch of Defiance, Nissa, Who Shakes the World, Liliana of the Dark Realms and
Ral, Crackling Wit.

## Mana abilities

A quoted "{T}: Add …" is stamped on each permanent that receives it
(`manaGrants`), where the mana solver reads it as one more line of that
permanent — the autotapper, the float path and every seat see it without a
new vocabulary. New receivers: "creature tokens you control" (Insidious
Roots, Springleaf Parade), "Foods you control" (Night of the Sweets'
Revenge), "each land and Ally you control" (Great Divide Guide, an Ally
itself), a basic land type ("Swamps you control"), and the permanent an Aura
or Equipment is attached to, on either side ("Equipped creature has …",
Paradise Mantle; "Enchanted land has …", Abundant Growth). The receivers are
read by their types after every type change, so a land that is a Swamp only
through Urborg is a Swamp. A creature still waits out its summoning sickness
to tap.

## Activated abilities

"Equipped creature has "{3}, {Q}: This creature gets +2/+2 until end of
turn."" (Umbral Mantle), "Lands you control have "{T}: Create a Treasure
token."" (Bootleggers' Stash) and "Other Zombies have "{B}: Regenerate this
permanent."" (Zombie Master — every other Zombie, whoever controls it): the
quote is compiled as the permanent that has it (`grantedActivations`, read by
`compileAbilities(card, statics)`), so its controller pays for and activates
it, "this creature" is that permanent, and it deals its own damage (Thornbite
Staff's ping). Only a quote that compiles whole is granted. The ability is
gone the moment the grant is: an id from before the source left is refused.

A grant older than the receiver's loss of all abilities is gone, a newer one
stays (CR 613.7, layer 6 in timestamp order) — for mana grants too, which the
solver now reads on a permanent that lost its own abilities. A loss that
removes only printed abilities (a basic land type set by Song of the Dryads,
CR 305.7) removes no grant; a control lock (Opportunistic Dragon) removes
them all (`grantSurvivesLoss`).

## Emblems

"You get an emblem with "…"" makes a quoted emblem (`state.emblems`, kind
`quoted`) when the engine reads its quote; saving, the seat views, the
scoreboard and elimination carry it like the Ring. The quote is read as a
virtual source — a card in no zone, controlled by the emblem's owner:

- a keyword grant to a class of its controller's permanents ("Lands you
  control have indestructible.", Nissa);
- a quoted mana grant ("Swamps you control have "{T}: Add {B}{B}{B}{B}."",
  Liliana of the Dark Realms);
- a trigger the bus stacks for it ("Whenever you cast a spell, this emblem
  deals 5 damage to any target.", Chandra) — for any spell you cast or a
  creature dying, with every effect read, asked of the same observer a
  permanent's trigger is;
- Ral's "Instant and sorcery spells you cast have storm."

A planeswalker no longer observes its own emblem's quote: Chandra had stacked
a cast trigger of her whole text for the enactor on every spell her
controller cast, and Tezzeret, Cruel Captain a combat one.

## The three seats

- A model sees a granted ability with where it comes from (and what {Q}
  means), and each seat's emblems in its prompt.
- The human's card menu and ability picker list a granted ability with its
  source; the emblem's trigger asks the human for its target like any other.
- The practice seat taps a granted mana ability as it taps any other, and
  pings with Thornbite Staff after combat when its creature could attack.
- An id for a granted ability that is gone is refused — by the validator,
  the executor and the human's menu — never swapped for the permanent's other
  ability. A land's Treasure tap (Bootleggers' Stash) banks mana, as a mana
  ability does, and is not a response that stops the table.

## Not done

- Thornbite Staff's "Whenever a creature dies, untap this creature" and its
  Shaman attach trigger; a granted trigger still resolves as its Aura or
  Equipment (cluster 142).
- Zombie Master's "Other Zombie creatures have swampwalk" (every Zombie, any
  controller: the keyword reader reads "you control" grants only).
- The emblems of Tezzeret, Cruel Captain ("it becomes a 0/0 Robot artifact
  creature"), Tamiyo, Field Researcher (casting without paying mana costs),
  Wrenn and Realmbreaker (playing from the graveyard) and Sephiroth's Super
  Nova (an "as this transforms" replacement).
- The practice seat does not bank Treasures from Bootleggers' Stash's lands,
  regenerate with Zombie Master, or pump with Umbral Mantle.
- A grant made after a control lock took a permanent's abilities is removed
  with the older ones (the lock carries no loss time the grants can read).
- An emblem's cast trigger for a kind of spell ("an instant or sorcery
  spell") and the other trigger events are not served.

## The review

Two reviewers (the engine and the audit; the seats and the live paths)
found:

- a control lock's loss read as no loss, so a stolen permanent kept the
  stealer's older grants (a regression for mana), and a basic land type set
  by Song of the Dryads removing the grants it must leave;
- Liliana's emblem missing a land that is a Swamp only through Urborg;
- an emblem's cast trigger ignoring its spell qualifier, and a "creature
  dies" emblem trigger that the resolver declined;
- the audit claiming "Other Elves have …" (irregular plurals) and attach
  wordings the reader never grants;
- a stale granted-ability id swapped for the permanent's remaining ability
  by the validator and the executor, the practice seat tapping an
  attack-capable creature for a main-phase ping, and a land's Treasure tap
  holding a response window open on every land.

All are fixed with tests. A pinned elimination test had seen Mind Control's
orphaned-Aura departure only through the order vi.mock loaded the modules in;
it now allows that announcement and holds it to the ordinary shape.

## Validation

12,333 passing tests plus one expected failure across 668 files (29 new).
The live top 3,000 reads 2,408/3,000 and 4,763/5,935 (+5 cards, +13 rows, no
regression); the fixed top 1,000 (977/1,000, 1,783/1,825), the supplied
corpus (294/310, 538/586) and the presets are unchanged. Four scenes were
driven through the table (`scripts/drive-grants-143.mjs`): Umbral Mantle's
untap pump, a Forest's Treasure under Bootleggers' Stash, Chandra's emblem
killing a Serra Angel when the human cast Opt, and Liliana's Swamp paying
{B}{B}{B}{B} for Phyrexian Obliterator beside Paradise Mantle's Bears paying
{U}. Four-seat Practice pods passed in 130 s, 115 s and 102 s, and in 134 s
after the review fixes, with no stalls, refusals or fallbacks.
