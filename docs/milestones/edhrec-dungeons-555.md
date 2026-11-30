# EDHREC cluster 555 — Dungeons and the initiative

A family measured over every Commander-legal card: the dungeons of
Adventures in the Forgotten Realms and Battle for Baldur's Gate, a subsystem
the engine did not have. 64 cards print one of two wordings, most of them
ranked past 5,000; one reader serves them all.

- "… venture into the dungeon" (CR 701.49) and the lines that read it ("if
  you've completed a dungeon", "if you haven't completed Tomb of
  Annihilation", "whenever you complete a dungeon") — 35 of 49 cards (White
  Plume Adventurer, Acererak the Archlich, Nadaar, Selfless Paladin, Radiant
  Solar, Thorough Investigation).
- "… you take the initiative" (CR 725) and the lines that read who has it —
  20 of 24 cards (White Plume Adventurer, Seasoned Dungeoneer, Ravenloft
  Adventurer, Sarevok's Tome, Tomb of Horrors Adventurer).

**Reads.** The four dungeons are data (`engine/dungeons.js`): each room's
name, its effect sentence and the rooms its arrows lead to, from the
Scryfall text of Lost Mine of Phandelver, Dungeon of the Mad Mage, Tomb of
Annihilation and Undercity. A room's ability is the trigger "When you move
your venture marker into this room, …" (CR 309.4c), compiled by the existing
readers as the dungeon's own; a dungeon one of whose rooms does not read is
never entered, and the venture that could reach it keeps refusing. Eight
rooms needed a reader, each a sentence other cards share: Fungi Cavern's
"-4/-0 until your next turn", Twisted Caverns' "can't attack until your
next turn", Runestone Caverns' "You may play them" (for as long as they
remain exiled), Mad Wizard's Lair's draw, reveal and free cast of one of the
cards drawn, Veils of Fear's and Sandfall Cell's "each player loses 2 life
unless they …", Oubliette's discard and three sacrifices, and Throne of the
Dead Three's reveal of ten with three +1/+1 counters and hexproof until its
controller's next turn. A seat's dungeon, the room its marker is on and the
dungeons it has completed ride a seat-keyed map registered in the seat
mirror, saved and captured with the game, and shown beside the player as a
chip with the room's name and the map on hover.

**Reads.** Venture into the dungeon (CR 701.49): with no dungeon, the player
chooses one of the three Forgotten Realms dungeons — never Undercity — and
its first room's ability triggers; otherwise the marker moves along an
arrow, a choice where two lead on. The room's ability goes on the stack and
can be responded to. A marker on the last room whose ability is no longer
waiting completes the dungeon, which leaves the game as a state-based action
(CR 309.7); a venture while that ability still waits completes it and starts
a new one (CR 701.49c). "Whenever you complete a dungeon" is its own event
(Varis, Silverymoon Ranger; Loot Dispute; Dungeon Crawler from its owner's
graveyard). A human is asked the dungeon and each fork; an engine seat takes
the dungeon whose rooms are worth most to it on average (Lost Mine of
Phandelver) and the exit worth most to it now — a creature, counters on its
own creature or its opponents' life over a card or a Treasure, those over a
scry, a room whose target it lacks worth nothing. "If you've completed a
dungeon" reads as a static's condition (Nadaar's anthem, Cloister Gargoyle,
Gloom Stalker), an intervening "if", a branch ("… instead", White Plume
Adventurer), an activation restriction, a mana line's "add six {G}
instead" (Undermountain Adventurer) and an Aura's "It gets -5/-5 instead as
long as …" (Precipitous Drop); Acererak's "if you haven't completed Tomb of
Annihilation" names the dungeon, and its return to hand and venture follow
it. Under an opponent's Keen-Eared Sentry a player ventures into the dungeon
once each turn.

**Reads.** The initiative (CR 725) is a designation one player has. Taking it
— even for a player who has it — puts its venture into Undercity on the stack,
and so does the holder's upkeep; one or more creatures dealing combat damage
to the holder hand it to their controller, once for each player in each damage
step, the trigger controlled by the holder. Venturing into Undercity while in
another dungeon advances that one. A holder leaving the game hands it to the
active player, or the next in turn order when the active player leaves too,
who ventures for taking it (CR 725.4). "If you have the initiative" reads as
an intervening "if" (Feywild Caretaker, Passageway Seer, Imoen, Mystic
Trickster) and in a mana line's "add {C}{C} instead" (Sarevok's Tome): every
mana path reads the amount off the statics scan, which stamps the controller's
initiative and completed dungeons. White Plume Adventurer's "untap a creature
you control" is chosen as it resolves: a human among two or more tapped
creatures, an engine seat its tapped creature of the highest mana value.

**Validation.** 48 focused tests at the three engine seats and the human's:
- every room of the four dungeons reads, and every room of the three
  Forgotten Realms dungeons resolves for an engine seat from the stack with
  no fallback;
- Nadaar enters and ventures into Lost Mine of Phandelver, Cave Entrance's
  scry on the stack; Dungeon Map ventures on to Goblin Lair's Goblin;
- the human chooses Tomb of Annihilation among the three dungeons, never
  Undercity, and Veils of Fear at the fork; an answer out of range asks
  again;
- the last room's ability resolves and the dungeon is completed — Varis
  makes a Wolf and Dungeon Crawler returns to hand; a venture while that
  ability waits completes it and starts a new one;
- Nadaar's anthem and Cloister Gargoyle's +3/+0 and flying once a dungeon is
  completed; Acererak returns and ventures, and stays once Tomb of
  Annihilation is completed;
- Precipitous Drop gives -2/-2, and -5/-5 once its controller (not the
  host's) has completed a dungeon, which kills a Hill Giant;
- under an opponent's Keen-Eared Sentry a second venture into the dungeon
  that turn is refused; the Sentry's controller and a venture into
  Undercity are not limited;
- Fungi Cavern's -4/-0 and Twisted Caverns' attack ban hold until the
  venturer's next turn, Runestone Caverns' cards stay playable; the human's
  Oubliette asks the creature of two and takes the lone artifact and land,
  and Mad Wizard's Lair offers the cards drawn;
- a save, a capture and the seat mirror carry the dungeon record and the
  initiative;
- White Plume Adventurer takes the initiative: Secret Entrance from the
  stack, then Forge at its controller's next upkeep, and not at another's;
- combat damage to the holder hands the initiative over once per damage
  step, through the combat damage step itself;
- the holder leaving hands it to the active player, and the human picks the
  fork;
- White Plume Adventurer untaps one creature at each opponent's upkeep, all
  of them once a dungeon is completed; the human chooses which;
- Sarevok's Tome adds {C}{C} only while its controller has the initiative,
  Undermountain Adventurer six {G} only once its controller has completed a
  dungeon, and then pays for a Craw Wurm;
- Feywild Caretaker makes its Faerie Dragon only with the initiative.
- From the Catacombs returns the creature under its caster's control with a
  corpse counter, exiles it if it would leave the battlefield, and takes the
  initiative, and Explore the Underdark takes the initiative after its
  search: the older entries that served both had dropped those lines.

The seat-transposition fixture (`s2b-transposition.test.js`) now carries a
dungeon record and the initiative, as the mirror's registration requires.

Over the family's 64 cards, executable cards go from 15 to 58, cards with
every row served from 0 to 41, and rows served from 48 to 113 of 139.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds two flows: the human casts White Plume Adventurer
and takes the initiative — Undercity enters their command zone, Secret
Entrance's ability resolves from the stack and they search out a Forest,
the chip showing the room and the map — the turn goes round the table, and
at their next upkeep they choose Forge at the fork and aim its counters at
White Plume Adventurer; and they cast Acererak the Archlich, which returns
to their hand and ventures: they choose Tomb of Annihilation among the three
dungeons and Trapped Entry makes every player lose 1 life.

Not served: 14 of the venture cards and 4 of the initiative cards keep a
refusing row. Some print a second subsystem beside the condition —
Ravenloft Adventurer's hit counters, Tomb of Horrors Adventurer's
second-spell copy, Caves of Chaos Adventurer's free play, Sarevok's Tome's
exile until a nonland card, Eccentric Apprentice's Bird, Rasaad yn Bashir's
doubled toughness, Ellywick Tumblestrum's emblem counting differently named
dungeons; some a branch the engine does not read — Safana's "Create three
of those tokens instead if …", Rilsa Rael's "that creature also gets …",
Barrowin's trailing "if you've completed a dungeon", Undercellar Sweep's "if
you or a player you're attacking has the initiative", Loot Dispute's
"Whenever you attack the player who has the initiative"; and Keen-Eared
Sentry's limit on ventures (kept refusing: it is enforced on "venture into
the dungeon", while whether a venture into Undercity counts as one is left
open by the card and the rules text, so those are neither refused nor
counted), Intrepid Outlander's pack tactics, Sefris's
graveyard trigger, and the spell shapes of Fates' Reversal and Kick in the
Door. Oubliette is read with a different permanent for each type: an
artifact creature is never asked to stand for both, the reading that is
legal however the rules treat it.

The full suite passes 22,208 tests plus one expected failure across 1,151
files. A fresh four-seat Practice game finishes in 170 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,651 to 4,652
executable buckets and from 9,458 to 9,461 served rows.

This is the fifth of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
