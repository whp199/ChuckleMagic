# EDHREC cluster 558 — Poison given, toxic granted and corrupted

A family measured over every Commander-legal card: the poison lines the
readers did not take, each printed on many cards, most of them ranked past
5,000. One reader per shape serves every card that prints it.

- Poison counters given or counted — 38 cards print one (Phyresis Outbreak,
  Norn's Decree, Vishgraz, the Doomhive, Necrogen Rotpriest, Mycosynth
  Fiend); served on 12 of the 22 outside corrupted.
- Toxic granted, read or added to — 19 cards (Skrelv, Defector Mite,
  Necrogen Communion, Necrogen Rotpriest, Prosthetic Injector, Plague
  Nurse); served on 8 of the 15 whose dead row is the toxic one.
- "Corrupted — …" — 16 cards (Ixhel, Scion of Atraxa, Phyrexian Atlas,
  Bring the Ending, Feed the Infection, Distorted Curiosity); served on 8.
- Proliferate leftovers — 15 cards (Vat Emergence, Expansion Algorithm,
  Carnivorous Canopy, Fuel for the Cause, Mesmerizing Dose); served on 7.
- Infect leftovers — 8 cards (Corpse Cur, Viridian Betrayers); served on 2.

**Reads.** Poison counters given: "defending player gets a poison counter"
on an unblocked attack (Swamp Mosquito, Crypt Cobra, Suq'Ata Assassin), "you
get a poison counter" (Phyrexian Vatmother), "Its controller gets a poison
counter" after a removal (Pistus Strike: the destroyed creature's
controller, not the caster), a poison counter beside a loss and a mill on
one target opponent (Decimator Web), "its controller" of the artifact an
Aura enchants as that artifact becomes tapped (Relic Putrescence, a new
watcher on the tap records; "its controller" in a trigger that targets
nothing is now the event's player for every instruction, so Chronic Flooding
mills the enchanted land's controller, not the Aura's), "that source's
controller" of what damaged Reaper of Sheoldred, and Norn's Decree's two
lines: the defender's side of the combat-damage batch (a new event, once per
attacking opponent however many creatures connected, "that opponent" being
its attacker) and "Whenever a player attacks" as one declaration of
attackers with "if one or more players being attacked are poisoned" (a
planeswalker's controller is not attacked) and "the attacking player draws a
card". Counted: "for each poison counter your opponents have" (Vishgraz,
Mycosynth Fiend) sums the live opponents', and Phyresis Outbreak's "-1/-1 …
for each poison counter its controller has" is read seat by seat after the
poison the sentence before it gave.

**Reads.** Toxic (CR 702.180) is now read where the other keywords with a
number are: an Aura's or Equipment's "has toxic N" and a lord's "have toxic
N" ride the statics record (emptied by a later loss of all abilities), and
"gains toxic N until end of turn" is a temporary grant torn down with the
turn's others (Aspirant's Ascent; Plague Nurse's "each other creature you
control with toxic", once a turn). Each instance adds to the total combat
already reads (702.180b). "With toxic" narrows a target (Necrogen
Rotpriest's deathtouch, Flensing Raptor's pump) and a combat trigger
(Rotpriest's "that player gets an additional poison counter", one more for
each toxic creature that connects); "If that creature has toxic, draw a
card" reads the target as it resolves (Compleat Devotion). Skrelv, Defector
Mite's colour is the chosen-colour rung's question: the human is offered the
five colours, an engine seat names the colour the opponents' creatures share
most, and the answer is hexproof from that colour, toxic 1 and "can't be
blocked by creatures of that color this turn".

**Reads.** Corrupted is an ability word (CR 207.2c): on an instant or a
sorcery it is read without the label, the poison being in the instruction.
"Each opponent who has three or more poison counters loses N life" (Feed the
Infection, Phyrexian Atlas's tap) addresses only those opponents, and nobody
when none has that many; "Counter that spell instead if its controller has
three or more poison counters" (Bring the Ending) counters a poisoned payer's
spell without asking; Ixhel exiles face down the top card of each such
opponent's library for its controller alone to look at and play with mana of
any colour while it stays exiled; "As long as an opponent has three or more
poison counters, this creature has …" (Bonepicker Skirge, Apostle of
Invasion) and "as long as an opponent is poisoned" (Viridian Betrayers) are
static conditions; Distorted Curiosity's discount and Chittering
Skitterling's gate with its once a turn are read whole.

**Reads.** Proliferate: "Proliferate X times" with the spell's X (Expansion
Algorithm) or a count (Tam, the Possibility's planeswalker types among
planeswalkers its controller controls), "proliferate, then proliferate
again" (Roalesk), a proliferate after another instruction in one sentence
(Fuel for the Cause's counter, Mesmerizing Dose's tap; Spread the Sickness's
destroy and Wanderer's Strike's exile, which the removal entry now leaves to
the compiled spell rung), behind "If that permanent's mana value was 3 or
less" (Carnivorous Canopy), and after Vat Emergence's return from any
graveyard, so the returned creature may grow.

**Reads.** Infect: Corpse Cur's "target creature card with infect" offers
only a card that prints infect; Viridian Betrayers has infect while an
opponent is poisoned.

**Validation.** 77 focused tests at the three engine seats and the human's:
- Phyresis Outbreak shrinks each opponent's creatures by that player's new
  poison (the Wurm's five kill it); the unblocked attackers give the
  defending player poison, Vatmother its controller; Pistus Strike gives the
  flyer's controller the counter; Relic Putrescence the enchanted artifact's
  controller, Chronic Flooding mills and Contaminated Ground drains the
  enchanted land's controller, and Seizures stays silent; Norn's Decree one
  counter to the attacking opponent however many creatures hit, nothing for
  its own attacks, and a card only when a player attacked is poisoned;
  Vishgraz and the Fiend count the opponents' poison only; the human names
  Decimator Web's opponent;
- the Aura's toxic 2 and the Injector's toxic 1 reach combat; Skrelv's grant
  is hexproof from the shared colour, toxic 1 and the block restriction, and
  the human chooses among the five colours; Aspirant's Ascent and Plague
  Nurse add toxic until end of turn, the Nurse once; Rotpriest adds one
  poison per toxic attacker and aims only at a creature with toxic;
- Feed the Infection and Phyrexian Atlas spare the unpoisoned; Bring the
  Ending lets an unpoisoned payer pay {2} and asks a poisoned human nothing;
  Ixhel's exile is face down and never named; the corrupted keywords switch
  on at three, Viridian Betrayers' infect at one; Distorted Curiosity costs
  {U} only then; the Skitterling draws once a turn and only then;
- Expansion Algorithm proliferates X times and asks the human each time;
  Fuel for the Cause counters then proliferates, and Spread the Sickness and
  Wanderer's Strike remove their target, then proliferate; Carnivorous
  Canopy proliferates only for mana value 3 or less; Vat Emergence returns
  an opponent's creature then proliferates; Roalesk proliferates twice; Tam
  once per planeswalker type;
- Corpse Cur returns only a creature card with infect, and the human is
  offered only that card.

Over the family's 76 cards, executable cards go from 15 to 46, cards with
every row served from 0 to 36, and rows served from 57 of 148 to 96 of 147
(Distorted Curiosity's discount is a way to cast and leaves the count).

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds four flows: the human pays Skrelv's {W/P} with a
Plains, aims it at their Grizzly Bears, is offered the five colours and names
green, and the Bears attack AI unblocked for 2 and a poison counter;
activates Decimator Web and names AI2 among the opponents; casts Expansion
Algorithm with X = 2 and is asked twice what to proliferate; and, casting
Corpse Cur, is offered only the infect card in their graveyard.

Not served: Melira, Sylvok Outcast's three locks (no poison, no -1/-1
counters on its controller's creatures, opponents' creatures lose infect)
reach combat's own poison and counter writers and need a lock read at each;
Phyrexian Unlife keeps refusing; Whispering Specter and Cacophony Scamp's
"you may sacrifice it. If you do" and Gitaxian Anatomist's "you may tap it"
need a self-sacrifice and a self-tap gate the engine seats have no policy
for; Brimaz's "a Phyrexian died under your control this turn" needs deaths
recorded by creature type; Seizures' "unless that player pays {3}" on its
tap trigger is unread, so the trigger keeps refusing; Voidwing Hybrid's
"When you proliferate" from the graveyard, Venser's proliferate modes,
Noxious Assault's and Virulent Wound's delayed poison, Sabertooth Cobra's
unless-paid upkeep counter, The Serpent Society's poison ward, Caress of
Phyrexia, Leeches, Geth's Summons, Glissa's Retriever, Wurmquake, Goliath
Hatchery's "total toxic value", Kinzu, Indoctrination Attendant, Ria Ivor,
Monument to Perfection, Hexgold Slash's and Porcelain Zealot's "instead",
Maze's Mantle, Zealot's Conviction, Anoint with Affliction, Ravenous
Necrotitan, Viral Spawning, Contagious Vorrac, Expand the Sphere, Burn the
Impure, Festering Wound and the sticker and token-name rows were not
reached. Their rows keep refusing.

The full suite passes 22,388 tests plus one expected failure across 1,154
files. A fresh four-seat Practice game finishes in 175 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,904 to 2,905 executable
buckets and from 5,747 to 5,748 served rows (Skrelv, Defector Mite, Phyresis
Outbreak, Norn's Decree, Necrogen Communion); the fixed top 1,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,656 to 4,659
executable buckets and from 9,470 to 9,474 served rows.

This is the eighth of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
