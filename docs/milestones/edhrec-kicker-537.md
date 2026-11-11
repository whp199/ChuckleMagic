# EDHREC cluster 537 — What a kick buys

Kicker in all its forms, measured over every Commander-legal card: 112 cards
whose dead rows were one of six sentences about a kick.

- "If this spell was kicked, … instead." — 27 of the 36 cards that print it:
  Consult the Star Charts, Burst Lightning, Firebending Lesson, Chocobo Kick,
  Saproling Migration.
- "If this creature was kicked, it enters with N +1/+1 counters on it." (and
  "… and with haste", "… and with "<ability>"") — 33 of 35: Gnarlid Colony,
  Myriad Construct, Cragplate Baloth, Ghastly Gloomhunter, Skyclave Shade.
- "When this creature enters, if it was kicked, …" — 8 of 19: Ghitu
  Chronicler, Tazeem Roilmage, Archangel of Wrath, Cunning Geysermage,
  Thornscape Battlemage.
- "Kicker {A} and/or {B}" with "if it was kicked with its {A} kicker" — all
  18: Wastescape Battlemage, Urborg Lhurgoyf, Stronghold Arena, Archangel of
  Wrath, Temporal Firestorm.
- "Kicker—<a cost that is not mana>" — 10 of 17: Chocobo Kick, Blood
  Tribute, Vayne's Treachery, Stomped by the Foot, Final Flourish.
- "… for each time it was kicked" — 5 of 7: Comet Storm, Wolfbriar
  Elemental, Strength of the Tajuru, Stronghold Arena, Lightkeeper of Emeria.

**Reads.** A kick is a fact about a cast (CR 702.33d). It rides the spell —
kicked or not, the kicker costs it paid by cost, and how many — a copy of the
spell carries it (CR 707.10), a spell that resolves into a permanent hands
it to that entry, and any other entry, a copy of the permanent, or the card
in any other zone has none: a kicked creature that is blinked, a card put
onto the battlefield, a Clone and a token copy were not kicked, and a
countered or resolved spell goes to the graveyard unkicked. An engine seat
pays a kick the engine reads whenever it can, both kickers of two when both
pay; the human is asked as they cast.

**Reads.** "… instead": a kicked spell has the text its kicked sentence
writes in place of the sentence before it — the number (Burst Lightning's
4), the effect (Rona's Vortex puts the permanent on the bottom of its
owner's library), the cards kept (Consult the Star Charts), the doubled bite
(Chocobo Kick) — and an unkicked one the printed text. Both are read by the
readers every other spell uses, and the line is served only when both are
and they aim at the same targets. "Destroy target artifact if its mana value
is 2 or less" (Overload) is read with its cap checked as it resolves.

**Reads.** "… it enters with": the counters are seeded as the permanent
enters, before anything can respond; "and with haste" (trample, flying,
first strike, fear) lasts as long as it stays; a quoted ability is added to
its text; "three additional time counters" add to vanishing's; "for each
nonbasic land your opponents control" is counted as it enters. A line that
names a kicker ("with its {1}{G} kicker", the Volvers) answers only to that
one.

**Reads.** "When this creature enters, if it was kicked, …" was read where
its effect was; now the gate is the trigger's intervening "if" and the
effect is the text the rungs read, so a returned instant (Ghitu Chronicler,
Tazeem Roilmage) and "up to one other target creature" (Cunning Geysermage)
are served. "With its {R} kicker" and "kicked twice" read the kickers paid,
on the entry and on "When you cast this spell" (Wastescape Battlemage).

**Reads.** "Kicker {A} and/or {B}" is two kicker costs: the human is offered
neither, either alone, or both, and is charged the ones chosen.
"Kicker—Sacrifice a creature.", "—Pay 3 life.", "—Tap an untapped Vampire
you control.", "—Return a land you control to its owner's hand." are an
optional additional cost chosen as the spell is cast, with the permanent to
give up asked after it. An engine seat gives up a token or a small creature
for one, a land only past its seventh, life while twelve remains.

**Reads.** "For each time it was kicked" is multikicker's count, or the
kickers paid of two, kept by the permanent for its entry trigger (Wolfbriar
Elemental's Wolves, Lightkeeper of Emeria's life, Stronghold Arena's). Comet
Storm asks for one target and one more for each kick, players among them,
and deals X to each; Strength of the Tajuru puts X counters on each.

**Validation.** 57 focused tests at the three engine seats and the human's:
- each line read both ways; Fight with Fire, Dwarven Landslide and a kicker
  index the card does not print stay refused;
- an engine seat kicks Burst Lightning, Rona's Vortex, Gnarlid Colony, Ghitu
  Chronicler, Thornscape Battlemage and Stronghold Arena when it can pay,
  and casts them unkicked when it cannot;
- the human who kicked Consult the Star Charts is asked for two cards, one
  unkicked; Overload destroys a Manalith only kicked;
- a Twincast copy of a kicked Burst Lightning deals 4, and the card cast
  again from the graveyard deals 2;
- Pouncing Wurm's haste and three counters, Ravaging Riftwurm's five time
  counters, Myriad Construct's one per opposing nonbasic land;
- a blink, a put with the stamp, a Clone, a token copy and a countered spell
  are not kicked;
- Archangel of Wrath kicked once and twice; Wastescape Battlemage's cast
  triggers by kicker; Necravolver by each kicker and both;
- Vicious Offering's sacrifice (an Ornithopter, not its only Craw Wurm),
  Phyrexian Scuta's 3 life (kept at 14), Blood Tribute's Vampire, Chocobo
  Kick's land and its doubled damage; the human's two branches, validated;
- Wolfbriar Elemental's three Wolves; Comet Storm kicked twice at three
  targets, refused one target short; Strength of the Tajuru on two creatures.

On the 112 cards of the family, executable cards go from 12 to 84, cards
with every row served from 0 to 73, and rows served from 47 of 213 to 132 of
185 (a kicker line the cast now charges is no longer a row).

The browser drive `scripts/drive-keywords-529-538.mjs` (scenario
`keywords-529-538`) adds four flows: the human pays Comet Storm's
multikicker twice, picks AI's Grizzly Bears, its Craw Wurm and AI as the
three targets and pays X=3; offered neither of Thornscape Battlemage's
kickers, both, or either alone, they pay {W} only and its {W} trigger
destroys AI's Sol Ring; offered Vicious Offering's kicker beside "No
kicker", they sacrifice their Ornithopter and AI's Hill Giant dies; and
they return a Forest to hand for Chocobo Kick, whose Craw Wurm deals 12.

Two older tests entered a kicked permanent by a put from hand (Slinn Voda,
Skyclave Relic and Nullpriest of Oblivion); they now resolve it as the
kicked spell, and check that the put is not kicked.

Still refused: the Inscriptions ("choose any number instead": their modes
are not read by the modal rung), Fight with Fire, The Five Doctors, Pollen
Remedy, Orim's Touch, Prohibit and Scorching Lava (the kicked sentence
changes the targets, or the printed one is unread); Prison Barricade and
Dralnu's Pet; eleven entry triggers whose effect is unread (Thieving
Skydiver's Kicker {X}, Tide Shaper, Murasa Sproutling among them); a
"Kicker—<cost>" whose kicked rider names another target (Dwarven Landslide,
Goblin Barrage, Rushing River, Magma Burst), discards a typed card, or
buys an effect that is unread (Pollen Remedy, Falling Timber);
Urborg Lhurgoyf's mill as it enters and Bloodhusk Ritualist's sized
discard. An engine seat does not cast Comet Storm or Strength of the Tajuru
on its own.

The full suite passes 18,613 tests plus one expected failure across 1,099
files. A fresh four-seat Practice game finishes in 230 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,889 to 2,890 executable
buckets and from 5,700 to 5,701 served rows (Comet Storm, Consult the Star
Charts, Burst Lightning, Chocobo Kick); the fixed top 1,000, the presets and
the supplied corpus are unchanged. The top 5,000 goes from 4,608 to 4,610
executable buckets and from 9,313 to 9,315 served rows.

This is the ninth of ten clusters toward 0.94.0. Arbitrary valid Commander
deck support remains in progress.
