# EDHREC cluster 544 — Under siege

The battles, measured over every Commander-legal card: 36 cards, every one
of them an "Invasion of …" — a Battle — Siege on the front of a double-faced
card. The engine played no battles at all: a Battle spell never reached the
battlefield, so each of the thirty-six was dead from its first line and its
back face could not be reached.

"(As a Siege enters, choose an opponent to protect it. You and others can
attack it. When it's defeated, exile it, then cast it transformed.)" — 36
cards (Invasion of Ikoria // Zilortha, Apex of Ikoria, Invasion of Zendikar
// Awakened Skyclave, Invasion of Segovia // Caetus, Sea Tyrant of Segovia,
Invasion of Fiora // Marchesa, Resolute Monarch, Invasion of Theros //
Ephara, Ever-Sheltering, Invasion of Tarkir // Defiant Thundermaw).

**Reads.** A battle is a permanent (CR 310): its spell resolves onto the
battlefield with defense counters equal to its printed defense, which the
card now carries from Scryfall through the deck import to the table. As a
Siege enters its controller names an opponent its protector — a human with
two or more opponents is asked before it is on the battlefield, with one
there is nothing to ask, and an engine seat names the opponent least able to
block. Any player but the protector may attack it, its controller included:
the attack choice lists it under the player protecting it, on whichever
battlefield it sits, and that player is the defending player, blocks for it
and is offered the block window. Damage dealt to it — combat damage, or a
spell's at "any target" — removes that many defense counters and reaches no
player. When the last counter is removed, by damage or by anything else, its
defeat trigger goes on the stack and the Siege waits for it; resolving, it
exiles the Siege and its controller may cast the card transformed without
paying its mana cost, through the free-cast window: the spell is the back
face — a creature, an enchantment, an artifact, a planeswalker with its
loyalty, or a sorcery that resolves and puts the whole card into its owner's
graveyard. Declined, the card stays in exile. A Siege with no counters and
no trigger left to wait for is put into its owner's graveyard; one that left
the battlefield in response is not exiled; a token copy ceases to exist. A
protector who leaves the game is replaced and the attack goes on. An engine
seat sends the creatures it is holding back from the players at its own
Siege, the strongest first and no more than its defense asks, when together
they defeat it this turn or the next; it leaves other players' Sieges alone
and blocks for one it protects as it does for a planeswalker. The table
names the protector on the battle, its defense is its counter chip, and
both, with the defeat, are kept by saves, scenario captures and every
seat's view.

The enters triggers — 24 of the 36 fronts read, 7 of them new (Invasion of
Fiora, Invasion of Theros, Invasion of Amonkhet, Invasion of Tolvada,
Invasion of New Capenna, Invasion of New Phyrexia, Invasion of Kamigawa).

**Reads.** "When this Siege enters" names the card, so Invasion of New
Phyrexia's "create X … Knight creature tokens" reads the X its cast paid.
Invasion of Fiora's "choose one or both" reads both modes, "legendary" and
"nonlegendary" off the type line. Invasion of Theros searches for "an Aura,
God, or Demigod card". Invasion of Amonkhet's mill, discard and draw are
three instructions in order. Invasion of Tolvada returns a "nonbattle
permanent card". Invasion of New Capenna's reflexive sacrifice takes "an
artifact or creature". Invasion of Kamigawa taps its target and puts a stun
counter on it.

The back faces — judged like any other card once the Siege can be defeated.

**Reads.** Every back face is reached by the cast above; its lines are
served or refused as they would be on a single-faced card. Two are read
here: Awakened Skyclave's "As long as this creature is on the battlefield,
it's a land in addition to its other types" makes it, and it alone, a land
as well as a creature; and Rooftop Saboteurs' "Whenever this creature deals
combat damage to a player or battle" triggers on either, once for each.

**Validation.** 56 focused tests at the three engine seats and the
human's:
- a Siege is a battle and a permanent with its printed defense, from
  Scryfall's card to the deck; a stated defense of none is kept;
- an engine seat casts Invasion of Zendikar: three counters, the opponent
  least able to block its protector, two basic lands; the human is asked
  among the three opponents only, and is not asked at a table of two;
- the controller and a third player may attack it, the protector may not
  (the declaration and the validator refuse it), and the protector is the
  defending player; two damage leaves a counter, six raises the defeat with
  the Siege still on the battlefield, and Awakened Skyclave is cast for
  nothing; a blocked attacker deals it no damage;
- the human marks their own Siege, is offered Serra Faithkeeper in the cast
  window, casts it or leaves the card in exile;
- Lightning Bolt and Shock at a battle; a creature-or-planeswalker target
  never names it; an engine seat's Bolt still goes at a player;
- the last counter removed by a plain removal; the trigger countered; the
  Siege bounced in response; a token copy; a protector who leaves the game;
- every chair's view, a scenario capture with an attack on the battle, and
  a save with the defeat trigger on the stack;
- an engine seat holding back sends just enough at its own Siege, two Bears
  at one they defeat next turn, nothing at one they cannot, and nothing at
  another seat's;
- the seven enters triggers above, each on its card, with the human's modes
  for Invasion of Fiora and sacrifice for Invasion of New Capenna, and
  Invasion of Segovia's Krakens;
- a sorcery back face (Valor's Reach Tag Team), a planeswalker (Teferi Akosa
  of Zhalfir), an enchantment (Belenon War Anthem), Awakened Skyclave as a
  land that dies as the whole card, and Rooftop Saboteurs' card for a player
  or a battle but not for a blocker.

On the family list (36 cards): 17 → 36 executable, 0 → 18 with every row
served, and 18 → 113 of 138 rows served.

Not served: the enters triggers of Invasion of Ikoria (a search of a library
and/or a graveyard for X), Invasion of Tarkir, Invasion of Shandalar,
Invasion of Kaldheim, Invasion of Gobakhan, Invasion of Arcavios, Invasion
of Alara, Invasion of Regatha, Invasion of Azgol, Invasion of Muraganda,
Invasion of Pyrulea and Invasion of Kylem, each its own sentence; and the
odd back-face lines — Zilortha's damage assignment, Marchesa's two
triggers, Ephara's conditional keywords, Lazotep Convert's copy of a
graveyard card, Lightshield Array's counters, Teferi Akosa's −3, Awaken the
Maelstrom, Guildpact Paragon, Overloaded Mage-Ring, Disciples of the
Inferno's replacement and Primordial Plasm keep refusing. A protector
replaced after one leaves the game is the engine's choice for every seat; an
engine seat that sends all its creatures at the players does not divert any
to its Siege; a token put onto the battlefield attacking cannot be aimed at
a battle.

"Destroy all nonlegendary creatures" used to be filed as a creature-type
exclusion, which spared only changelings; it reads the supertype now. The
fixture of `src/engine/__tests__/s2b-transposition.test.js` is extended with
the protector, as the mirror's registration rule asks.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds two flows: the human casts Invasion of Zendikar,
names Jace its protector, fetches two basic lands, finds their own Siege in
the attack choice beside the three opponents, removes its last counter with
a Craw Wurm and casts Awakened Skyclave from the cast window; and Chandra,
holding back from the players, attacks her own Invasion of Dominaria, the
human — its protector — is offered the block and lets it through, and she
casts Serra Faithkeeper.

The full suite passes 19,180 tests plus one expected failure across 1,106
files. A fresh four-seat Practice game finishes in 169 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 2,900 to 2,901 executable
buckets and from 5,732 to 5,734 served rows (Invasion of Ikoria, Invasion of
Zendikar, Invasion of Segovia, Invasion of Fiora); the fixed top 1,000, the
presets and the supplied corpus are unchanged. The top 5,000 goes from 4,636
to 4,637 executable buckets and from 9,394 to 9,400 served rows.

This is the sixth of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
