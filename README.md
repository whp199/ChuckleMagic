# ChuckleMagic 🔥

**AI-Powered Playtest Harness — test your decks against an AI opponent.**

A deck-playtesting tool in the spirit of Moxfield's playtester, with an
opponent on the other side of the table: paste any two decklists (or use the
built-in ones) and test yours against an AI that plays lands, casts spells,
attacks, blocks, and trash-talks — powered by the LLM of your choice, or by a
built-in practice opponent that needs no account at all. Or seat a **pod of
up to four**: three AI personas around the table, your seat played by you or
by a fourth AI, and one conversation with four voices.

Version **0.100.1 — Clean Casts and Splices** fixes a 0.100.0 regression
where untargeted human casts (such as Turn 1 `Wayfarer's Bauble`) and
commander casts crashed on a `null` additional-cost selection, alongside
seventeen audit fixes across splicing, `{X}` and Offering commanders,
`ManaPaymentModal` X/life-X (`Toxic Deluge`) and Overload handling,
human-controlled Auras on opponents' creatures (`Arcanum Wings`, `Cage of
Hands`), Behold `chosenType` matching, no-mana-cost free casts (`Evermind`
under `Omniscience`), Epic round-trips, and four-seat target transposition
([release notes](docs/milestones/clean-casts-and-splices-01001.md)).

Version 0.100.0 — Splices, Haunts and Ripples cleared every remaining
keyword from the whole-pool survey alongside ten more mechanics across
clusters 559–563: **Splice** onto Arcane and instant/sorcery (`Desperate
Ritual`, `Through the Breach`), **Provoke**, **Amplify**, **Rampage**,
**Poisonous** and **Absorb** (`Hunter Sliver`, `Kilnmouth Dragon`), **Haunt**,
**Recover** and **Epic** (`Orzhov Pontiff`, `Enduring Ideal`), **Ripple**,
**Offering**, **Gravestorm**, **Transfigure**, **Aura Swap** and **Fortify**
(`Thrumming Stone`, `Blast-Furnace Hellkite`, `Bitter Ordeal`), and
**Detain**, **Time Travel** and **Behold** (`Lavinia of the Tenth`, `The
Tenth Doctor`, `Champions of the Perfect`) ([release
notes](docs/milestones/splices-and-haunts-01000.md)).

Version 0.99.1 — Brew to Go lets a Brew Night deck leave the app as
text: **Finish…** now copies the list, or saves it as a .txt, laid out for a
deck site (Moxfield, Archidekt — the commander under its own heading) or for
a shop's paste box (Card Kingdom, TCGplayer — a quantity and a name a line,
basic lands left out if you like) ([release
notes](docs/milestones/brew-to-go-0991.md)).

Version 0.99.0 — Mutations and Dungeons read eight more families of
cards across the whole Commander pool. A creature cast for its **mutate**
cost merges with one of yours into a single creature with every card's
abilities (Gemrazer). The **dungeons** and **the initiative** are in: venture
room by room, choose each fork, complete a dungeon (White Plume Adventurer).
The newest sets' casting keywords — sneak, web-slinging, beam me up and
teamwork (Spider-Sense) — and empower, increment, storied and paradigm play,
as do six older keywords from cumulative upkeep to forecast, energy got and
paid by an amount (Galvanic Discharge), bending in its other forms (Avatar's
Wrath) and poison, toxic and corrupted (Skrelv, Defector Mite). Three faults
from a Brew Night game are fixed too, Perplexing Chimera and Theater of
Horrors among them ([release
notes](docs/milestones/mutations-and-dungeons-0990.md)).

Version 0.98.0 — Archmages and Partners made the rules engine run the
commander that Rule 0 was built for, and let two commanders lead a deck.
**Tasha, Unholy Archmage**'s three loyalty abilities resolve — a watch that
lasts until your next turn, an opponent's creature card of their choice put
under your control, a library revealed until three creatures show — and so do
the cards that share her lines (Vraska the Unseen; Visions of Dread; Open the
Way; Mind Grind). **Partners** share the command zone: Partner,
Partner with, the partner groups and Doctor's companion, each commander with
its own tax and commander damage, on the home screen, in an imported list and
at Brew Night. Spells that cost less for the right target (Price of Fame),
spells cast only in the declare attackers step (Heavy Fog), and companion and
draft-only lines are read too ([release
notes](docs/milestones/archmages-and-partners-0980.md)).

Version 0.97.0 — Rule Zero let a Brew Night table agree to what the
format does not allow. Switch on **Rule 0** and a banned or Arena-only card
can be added and any card but a land can lead — a planeswalker with no
commander line, say; the room marks and counts each one, calls the deck what
it is (legal once your table agrees) and hands you the ask to send them.
Colour identity, one copy and a hundred cards still hold. A decklist can
name its own commander (`*CMDR*`), so the home screen seats the right card
([how it works](#5-brew-night), [release notes](docs/milestones/rule-zero-0970.md)).
Brew Night itself — sit down with one to three of the planeswalkers, open
simulated packs for the fun of it, and build a Commander deck together from
any card in the game — arrived in 0.96.0
([release notes](docs/milestones/brew-night-0960.md)).

Version 0.95.0 — Ballots and Battles brought votes and choices every player
makes (Expropriate; Council's Judgment; Wheel of Misfortune; Tivit, Seller of
Secrets); Auras and Equipment that move (Mantle of the Ancients; Ardenn,
Intrepid Archaeologist; Sunforger); extra phases, ended turns and untap limits
(Sphinx of the Second Sun; Sundial of the Infinite; Winter Orb); planeswalker
ultimates and emblems (Tezzeret, Cruel Captain; Liliana of the Veil; The Chain
Veil); and the other face of 160 double-faced cards — battles, with all
thirty-six Sieges attacked, defeated and cast transformed (Invasion of
Zendikar); craft on twenty-four cards (Tithing Blade); the Kamigawa flip cards
and the prepared creatures; cards that leave and return transformed (Ojer
Pakpatiq; Sorin of House Markov; Liliana, Heretical Healer); and permanents
that transform in place (Sephiroth, Fabled SOLDIER; Brass's Tunnel-Grinder;
Archangel Avacyn) ([release
notes](docs/milestones/ballots-and-battles-0950.md)).

Version 0.94.0 — Dice and Daylight brought whole families of cards at a
time: twenty-sided tables (Delina, Wild Mage; Ancient Brass Dragon; Treasure
Chest); modes bought with a budget (Great Train Heist; the four Seasons; Tooth
and Nail); free casts off the top of a library (Sunbird's Invocation; Jodah,
the Unifier; Geode Golem); other players' cards played from exile (Grenzo,
Havoc Raiser; Gonti, Night Minister; Thief of Sanity); copies with exceptions
(Brudiclad; Saheeli, Sublime Artificer; Court of Vantress); day and night,
with seventy-eight Werewolves and their kin; printed untap choices and combat
restrictions on 171 cards; prevention shields, redirection and regeneration on
185; kicker's "instead", two-cost and non-mana forms on 86 (Comet Storm); and
soulshift, replicate, enlist, champion, phasing, reinforce and rampage on 96
([release notes](docs/milestones/dice-and-daylight-0940.md)).

Version 0.93.1 — Blocks and Rewinds fixed a four-seat game that hung when
a spell was cast before blocks: Confirm Blocks is always on screen while your
blocks are owed, nothing goes on the stack until every defender has declared,
and an attack aimed at you waits for you before blocks and after them whenever
you could act. Undo and the Judge's rewind now go back past an answered
question, the AI seats never read the table's notices to you, and pod chat
knows who said what ([release
notes](docs/milestones/blocks-and-rewinds-0931.md)).

Version 0.93.0 — Graces and Grafts brought every mode of a Fungus and a Bow
(Insidious Fungus; Bow of Nylea); bought back with a land (Constant Mists);
second from the top, spell or permanent (Commit // Memory); no more than your
lands (Lavinia, Azorius Renegade); what it leaves behind (Grafted
Exoskeleton); two for a gift (Wear Down); a shield for a legend (Eiganjo
Castle); cards and life by creature type (Pact of the Serpent); not this turn
(Angel's Grace); and like for like (Kozilek, the Great Distortion) ([release
notes](docs/milestones/graces-and-grafts-0930.md)).

Version 0.92.0 — Charms and Daggers brought choose one: the fight
(Bushwhack; Decisive Denial); lands for lands (Scapeshift; Planar
Engineering); a creature's power at any target (Soul's Fire); two of a kind,
unblocked (Secret Tunnel); first strike against Goblins and Orcs (Sting, the
Glinting Dagger); any graveyard, any player (Naya Charm; Thraben Charm); an
edict, then a Wizard (Cornered by Black Mages); one creature, or all of a
player's (Galadriel's Dismissal); burning what it blocks (Tinder Wall); and
cheaper when aimed at a creature (Killian, Ink Duelist) ([release
notes](docs/milestones/charms-and-daggers-0920.md)).

Version 0.91.0 — Bridges and Baneslayers brought back into the library from
the graveyard (Kogla and Yidaro); cheaper and uncounterable at five (Thryx,
the Sudden Storm; Privileged Position); seven Thrulls (Endrek Sahr, Master
Breeder); the hand that holds the bridge (Ensnaring Bridge); protection from
Demons and from Dragons (Baneslayer Angel); under the chosen creature's power
(Mandate of Abaddon); not that name again (Reflector Mage); everything but the
sea (Slinn Voda, the Rising Deep); becomes a Dragon (Nogi, Draco-Zealot); and
back into the library, and blue mana (The Bath Song) ([release
notes](docs/milestones/bridges-and-baneslayers-0910.md)).

Version 0.90.0 — Hatchers and Huntsmen brought pain for all (Pain for All);
an Egg for a Dinosaur (Palani's Hatcher); toughness drawn, power discarded
(Felothar the Steadfast); unspent green mana (Omnath, Locus of Mana); one pump
or the other (Pemmin's Aura); colours among the legends (Sisay, Weatherlight
Captain); a Dinosaur dealt damage (Marauding Raptor); named artifact tokens
(Roxanne, Starfall Savant; Weapons Manufacturing); a loyalty counter for each
Garruk (Garruk, Cursed Huntsman); and a quote inside a quote (Nesting Dragon)
([release notes](docs/milestones/hatchers-and-huntsmen-0900.md)).

Version 0.89.0 — Amulets and Archfiends brought a fight by name (Gargos,
Vicious Watcher); life for the greatest sacrifice (Shadowgrange Archfiend);
madness with more than mana (Shadowgrange Archfiend; Emrakul, the World Anew);
a transform at four charge counters (Primal Amulet); a transform once the
graveyard holds seven (Search for Azcanta); a party of eight (Champions from
Beyond); the fifth card each turn (Alandra, Sky Dreamer); a colour of your
choice for every creature (Akroma's Blessing, Brave the Elements);
non-Phyrexian (Phyrexian Censor); and a creature type of your choice, on entry
(Selfless Safewright) ([release
notes](docs/milestones/amulets-and-archfiends-0890.md)).

Version 0.88.0 — Sculptors and Survivors brought the Mind Sculptor (Jace,
the Mind Sculptor's +2 and −12); two to the X (Mathemagics); stronger against
the land-rich (Elturel Survivors); exiled instead, and a token for it
(Kalitas, Traitor of Ghet; Nemata, Primeval Warden); compleated (Vraska,
Betrayal's Sting; Nissa, Ascended Animist); a creature made a Treasure
(Vraska's −2); sacrifice, then draw (Thalia and The Gitrog Monster); there and
back again (There and Back Again); a new hand every draw step (Teferi's Puzzle
Box); and a token that enters blocking (Brimaz, King of Oreskos) ([release
notes](docs/milestones/sculptors-and-survivors-0880.md)).

Version 0.87.0 — Beacons and Brainstones brought flash for every spell and
for creature cards (Tidal Barracuda; Teferi, Mage of Zhalfir); one more
counter, by type (Mauhúr, Uruk-hai Captain); a Liliana's triumph (Liliana's
Triumph); triggers for the rest of the turn (Vizkopa Guildmage, Rite of
Harmony); a keyword of your choice (Orcish Medicine, Angelic Skirmisher);
cards put back (Brainstone; Aminatou, the Fateshifter's +1); back from any
graveyard (Beacon of Unrest); exalted granted (Sublime Archangel; Rammas
Echor, Ancient Shield); Treefolk and Forests (Sapling Nursery); and lore for
each Saga (Satsuki, the Living Lore) ([release
notes](docs/milestones/beacons-and-brainstones-0870.md)).

Version 0.86.0 — Mazes and Mutineers brought returning itself as a cost
(Shigeki, Jukai Visionary); revolt (Fatal Push); Gates with different names
(Maze's End); protection for an enchantment (Alseid of Life's Bounty); a look
at a random card (Urza's Bauble); taps that hold (Tamiyo, Field Researcher's
−2); flash by colour (Yeva, Nature's Herald); discard, then draw eight (Blood
for the Blood God!); kept by a tap (Command Bridge); and exiled for a
Salamander (Amphin Mutineer) ([release
notes](docs/milestones/mazes-and-mutineers-0860.md)).

Version 0.85.0 — Walls and Wins brought graveyards shuffled back (Perpetual
Timepiece); blockers' own triggers (Wall of Frost, Shield Sphere); damage
dealt to you (Darien, King of Kjeldor, Dissipation Field); artifacts to an
opponent's graveyard (Viridian Revel); expend (Wandertale Mentor, Trailtracker
Scout); attacking with three (Legion's Landing); counters enough to win
(Darksteel Reactor); artifact cards leaving the graveyard (Imotekh the
Stormlord); lands to the graveyard, once a turn (Crawling Sensation); and
monstrous by X (Hydra Broodmaster) ([release
notes](docs/milestones/walls-and-wins-0850.md)).

Version 0.84.0 — Rings and Riots brought counters put, damage dealt (All
Will Be One); damage that costs its source (Phyrexian Obliterator); creature
types bid (Patriarch's Bidding); different names (Eerie Ultimatum); mana taps
watched (Vorinclex, Voice of Hunger, Treasure Nabber); married opponents
(Wedding Ring); a land awakens (Nissa, Who Shakes the World's +1); a cast that
waits for blood (Rakdos, Lord of Riots); a graveyard window by type (Zul
Ashur, Lich Lord); and a massacre counted live (Swarmyard Massacre) ([release
notes](docs/milestones/rings-and-riots-0840.md)).

Version 0.83.0 — Renewals and Returns brought what a discarded card was
(Grab the Prize, Reckless Handling); repeated processes (Ad Nauseam, Grist,
the Hunger Tide's +1, Sphinx's Tutelage); upkeep payoffs (Twilight Prophet,
Defense of the Heart); token and death batches (Kambal, Profiteering Mayor,
The Skullspore Nexus); each player may (Will of the Jeskai, Snort, Kwain,
Itinerant Meddler); graveyard returns (Meren of Clan Nel Toth, Faith & Grief);
Ugin, the Ineffable's +1; turn ledgers (Smuggler's Share); each player may put
counters (Agitator Ant, Orzhov Advokist); and targets of different players
(Run Away Together) ([release
notes](docs/milestones/renewals-and-returns-0830.md)).

Version 0.82.0 — Borrowers and Batches brought batches entering and leaving
(Ingenious Artillerist, Celes, Rune Knight, Dour Port-Mage, Aang, Airbending
Master); life for mana (K'rrik, Son of Yawgmoth, the Defilers, Arena of
Glory); copies from graveyards and costs (Ardyn, the Usurper, Hashaton,
Scarab's Fist, Cleaver Skaab); offers to opponents (Charismatic Conqueror,
Kazuul, Tyrant of the Cliffs); divided damage spells (Forked Bolt, Arc
Lightning, Electrolyze, Fire // Ice, Rolling Thunder, Pyrokinesis, Fire
Covenant, Shatterskull Smashing); the top card, revealed and routed (Thrasios,
Triton Hero, Nylea, Keen-Eyed, Fecund Greenshell); borrowed activated
abilities (Marvin, Murderous Mimic, Necrotic Ooze, Drana and Linvala);
abilities of exiled cards (Agatha's Soul Cauldron, Hazel's Brewmaster);
numbers chosen (Talion, the Kindly Lord, Expel the Interlopers); and lands
that count lands (Valakut, the Molten Pinnacle, Arid Archway) ([release
notes](docs/milestones/borrowers-and-batches-0820.md)).

Version 0.81.0 — Offers and Imprints brought combat damage payoffs
(Quartzwood Crasher, Broodcaller Scourge, Orochi Soul-Reaver, Rev, Tithe
Extractor); attack triggers (Drakuseth, Maw of Flames, Phelia, Exuberant
Shepherd, Hazel's Brewmaster, Star Athlete, Kroxa, Titan of Death's Hunger);
puts from a hand or graveyard (Bonny Pall, Clearcutter, Hakbal of the Surging
Soul, Danitha, Benalia's Hope, Kastral, the Windcrested); offers (Professor
Onyx, Rakdos, Patron of Chaos, Indulgent Tormentor, Fandaniel, Telophoroi
Ascian); deaths at a price (Athreos, God of Passage, Meathook Massacre II, Nim
Deathmantle, Nether Traitor); sweeps and riders (Nibelheim Aflame, Witch's
Oven, Sire of Stagnation, Exalted Flamer of Tzeentch); imprint (Semblance
Anvil, Ugin's Labyrinth); types (Planar Nexus, Mycosynth Lattice, Eluge, the
Shoreless Sea, Ultima, Origin of Oblivion); the Expertise cycle (Sram's
Expertise, Kari Zev's Expertise, Baral's Expertise); and triggers with several
targets (Reveillark, Smile at Death, Marang River Regent) ([release
notes](docs/milestones/offers-and-imprints-0810.md)).

Version 0.80.0 — Survivors and Shields brought player locks and exchanges
(Platinum Emperion, Solitary Confinement, Grievous Wound, Spider-Punk,
Solemnity, Tree of Perdition, Tree of Redemption); prevention shields (Kor
Haven, The Wanderer, Take the Bait, Moonmist, Surge of Salvation); attack and
block restrictions (Combat Calligrapher, Rite of the Raging Storm, Eriette of
the Charmed Apple, Archangel of Tithes, Culling Mark, Oviya, Automech
Artisan); cascade, storm and Treasure mana (Maelstrom Nexus, Wildsear,
Scouring Maw, Rain of Riches, Prismari, the Inspiration, Alchemist's Talent);
control changes (Sower of Temptation, Coercive Recruiter, Flayer of Loyalties,
Blue Sun's Twilight, Threaten, Mob Rule); phasing and the Marches (March of
Swirling Mist, March of Otherworldly Light, Oubliette, Out of Time); survival
and main-phase triggers (Kona, Rescue Beastie, Reluctant Role Model, Cautious
Survivor, Savior of the Small, Shrewd Storyteller, Veteran Survivor, Acrobatic
Cheerleader, Lost Monarch of Ifnir, Shadow of the Goblin); spell copies (Fork,
Increasing Vengeance, Bonus Round, Kalamax, the Stormsire); one-line effects
(Welding Jar, Ioreth of the Healing House, Overmaster, Ajani, Strength of the
Pride, Wakening Sun's Avatar, The Endstone, Stinkweed Imp); and protection and
riders (Shelter, Gods Willing, Sorin, Imperious Bloodlord, Dauntless
Dismantler, Absolute Virtue) ([release
notes](docs/milestones/survivors-and-shields-0800.md)).

Version 0.79.0 — Prepare and Proliferate brought granted activated
abilities (The Odd Acorn Gang, Squirrel Nest, Rain of Filth, Retraction Helix,
Song of Freyalise, The Grand Evolution, Skittering Invasion, Spawning Bed);
prepare (Studious First-Year, Void Extrapolator, Theorix Metamage, Emeritus of
Woe, Grave Researcher, Scheming Silvertongue, Harmonized Trio); doubles and
twice (Vorel of the Hull Clade, Aetheric Amplifier, The Millennium Calendar,
Doubling Cube, Surgehacker Mech, Banquet Guests, Junk Winder, Neriv, Heart of
the Storm); amounts sized by a creature (Berserk, Ancestral Anger, Thickest in
the Thicket, Shadowheart, Dark Justiciar, Otepec Huntmaster, Brallin, Skyshark
Rider, Iron Spider, Stark Upgrade); pumps until end of turn (Charix, the
Raging Isle, Jazal Goldmane, Bladewing the Risen, Devilish Valet, Might of the
Meek, Hidden Hideout, Secluded Starforge); one-line spells and abilities
(Aether Gale, Argoth, Sanctum of Nature, Reckoner's Bargain, Restless Cottage,
Lembas, Ghostway, Barkform Harvester, Open the Vaults, Children of Korlis,
Noxious Ghoul, Roadside Reliquary); counted and conditional amounts (Goblin
War Strike, Galvanic Blast, Psychotic Fury, Cerulean Wisps, Labyrinth of
Skophos, Kaya, Geist Hunter); keyword actions by the count (Spymaster's Vault,
Raffine, Scheming Seer, Maester Seymour, Avenger of the Fallen, Tromell,
Seymour's Butler, Warden of the Grove, Serum Snare, Contaminant Grafter);
named and chosen tokens (Michelangelo, Weirdness to 11, The Ooze, Mutable
Explorer, Overlord of the Hauntwoods, Transmutation Font, Increasing Devotion,
Fade from History, Fractured Identity); and attachments and animations (Sword
of the Squeak, Shielded by Faith, Blacksmith's Talent, The Aetherspark, Mech
Hangar, Peacewalker Colossus, Ajani's Chosen) ([release
notes](docs/milestones/prepare-and-proliferate-0790.md)).

Version 0.78.0 — Wraths and Wellsprings brought counter payoffs (Shalai and
Hallar, Wildwood Scourge, Nest of Scarabs, Hapatra, Vizier of Poisons, Obelisk
Spider, Flourishing Defenses, Rikku, Resourceful Guardian); mill payoffs
(Hedge Shredder, Colossal Grave-Reaver, Sidisi, Brood Tyrant, Glowing One,
Crawling Infestation); activation conditions (Tectonic Edge, Speaker of the
Heavens, Goro-Goro, Disciple of Ryusei, Lilypad Village, Bloodsoaked Champion,
Diamond City, Metallurgic Summonings); conditional statics and defined power
(Svyelun of Sea and Sky, Agent Frank Horrigan, Armored Scrapgorger, Lyse Hext,
K-9, Mark I, Lumbering Worldwagon, Toph, the Blind Bandit, Abomination of
Llanowar); mana grants and echoes (Tyvar Kell, Joraga Treespeaker, Brightcap
Badger, Path of Annihilation, Ultima, Origin of Oblivion, Roxanne, Starfall
Savant, Zhur-Taa Druid); board wipes with riders (Kaya's Wrath, Phyrexian
Rebirth, Villainous Wrath, Terminus, Ravnica at War, Elspeth Tirel, Condemn);
enter and leave triggers (Whitemane Lion, Shrieking Drake, Kor Skyfisher,
Ethereal Investigator, Fanatic of Mogis, Hare Apparent, Rapacious Guest,
Omnath, Locus of the Roil); card draw variants (Visions of Beyond, Tezzeret,
Artifice Master, Flow of Knowledge, Keep Watch, Soul's Majesty, Kaito, Bane of
Nightmares); combat and end step triggers (Jenova, Ancient Calamity, Maester
Seymour, Wall of Reverence, Howlsquad Heavy, Odric, Lunarch Marshal); and
scry, proliferate, token and tap payoffs (Matoya, Archon Elder, Ezuri, Stalker
of Spheres, Staff of the Storyteller, Treebeard, Gracious Host, Kilo, Apogee
Mind) ([release notes](docs/milestones/wraths-and-wellsprings-0780.md)).

Version 0.77.0 — Backgrounds and Bodyguards brought damage dealt to a
creature instead and damage prevented with a payoff (Pariah, With Great Power
. . ., Pariah's Shield, Ancient Adamantoise, Fiendish Duo, Temple Altisaur,
Anti-Venom, Horrifying Healer, Angel of Suffering); Backgrounds that grant
their abilities to their controller's commanders (Inspiring Leader, Agent of
the Iron Throne, Guild Artisan, Folk Hero, Passionate Archaeologist); more
attack payoffs (Valley Rotcaller, Big Mother Mouser, Level Up, Terisian
Mindbreaker, Kellan, Inquisitive Prodigy, Finneas, Ace Archer, Blossoming
Bogbeast, MacCready, Lamplight Mayor, Aclazotz, Deepest Betrayal, Paladin
Class); death and sacrifice payoffs (Garna, Bloodfist of Keld, Vincent
Valentine, Blowfly Infestation, Marchesa, the Black Rose, Baloth Prime); and
Auras that grant abilities (Pemmin's Aura, Light of Promise, Well Rested,
Idolized, Martial Impetus) ([release
notes](docs/milestones/backgrounds-and-bodyguards-0770.md)).

Version 0.76.0 — Clones and Counters brought hexproof from a quality
(Elenda, Saint of Dusk, Volatile Stormdrake, Breaker of Creation, Dragonfire
Blade) with "Equip commander" and "Equip planeswalker" (Commander's Plate,
Luxior, Giada's Gift); combat damage by toughness (Assault Formation, Felothar
the Steadfast, Bedrock Tortoise, Baldin, Century Herdmaster, Walking Bulwark);
counters spent as costs and counted as abilities resolve (Fain, the Broker,
O'aka, Traveling Merchant, Dawn of a New Age, Reckoner Bankbuster's and
Shorikai's Pilots, Treasure Map, Strixhaven Stadium, Gemstone Mine); attack
payoffs (Hermes, Overseer of Elpis, Merry, Esquire of Rohan, Bitter Work,
Within Range, Paladin Class, Seasoned Dungeoneer); and clones with exceptions
(Sakashima the Impostor, Sakashima's Student, Deceptive Frostkite, Altered
Ego, Echoing Deeps, Vizier of Many Faces) ([release
notes](docs/milestones/clones-and-counters-0760.md)).

Version 0.75.0 — Lords and Lieutenants brought Equipment that doubles
damage, gives prowess, mobilize or a type (Mjölnir, Hammer of Thor,
Inquisitor's Flail, Wizard's Staff, Infantry Shield, Caduceus, Staff of
Hermes, Black Mage's Rod, Nim Deathmantle); triggers on activated abilities
and on combat damage to a player (Runic Armasaur, Harsh Mentor, Satoru
Umezawa, The Cabbage Merchant, Gix, Yawgmoth Praetor, Vincent, Vengeful
Atoner); lords of two types, of flyers and of every player's creatures
(Silver-Fur Master, Empyrean Eagle, Elvish Champion, Goblin King, Lord of
Atlantis, Lord of the Undead, On Wings of Gold); granted melee, dethrone,
afflict, riot and skulk (Adriana, Captain of the Guard, Marchesa, the Black
Rose, Cyberman Patrol, Spider-Punk, Behind the Scenes); and statics that hold
while a condition does (Voice of the Blessed, Elenda, Saint of Dusk, Angelic
Field Marshal, Dion, Bahamut's Dominant, Yuna, Hope of Spira, Ozai, the
Phoenix King) ([release
notes](docs/milestones/lords-and-lieutenants-0750.md)).

Version 0.74.0 — Digs and Dominions brought picks from the top of the
library (Karumonix, the Rat King, Winota, Joiner of Forces, Genesis Ultimatum,
Trail of Crumbs, Horn of the Mark); death triggers that read the creature that
died (the God-Eternals, Lifeblood Hydra, Essence Channeler, Death's Presence,
Rakdos Joins Up); effects on each player or on whoever's step it is (Seizan,
Perverter of Truth, Braids, Cabal Minion, Fevered Visions, Burning Inquiry,
Heartless Hidetsugu); triggers on a cast spell (Memory Erosion, Rug of
Smothering, Lord of the Nazgûl, Ichormoon Gauntlet, Lurking Predators,
Cori-Steel Cutter); and commander abilities that work from the command zone
(Edgar Markov, Arahbo, Roar of the World, Inalla, Archmage Ritualist, Oloro,
Ageless Ascetic, Hellkite Courser) ([release
notes](docs/milestones/digs-and-dominions-0740.md)).

Version 0.73.0 — Frogs and Forgeries brought manlands that grow as they
attack and base sizes until end of turn (Raging Ravine, Den of the Bugbear,
Lair of the Hydra, Cactus Preserve, Allosaurus Shepherd, Biomass Mutation);
copies that keep their own name (Silent Hallcreeper, For the Common Good,
Sunfrill Imitator, Irma, Part-Time Mutant); spells aimed at several players
(Singularity Rupture, Call the Coppercoats, Scheming Symmetry, Tinybones Joins
Up, Communal Brewing); hand disruption and one player's board or graveyard
(Duress, Thoughtseize, Inquisition of Kozilek, River's Rebuke, Crypt
Incursion, Canoptek Scarab Swarm); and abilities lost until end of turn (Turn
to Frog, Sudden Spoiling, Polymorphist's Jest, Merfolk Trickster, Azure
Beastbinder) ([release notes](docs/milestones/frogs-and-forgeries-0730.md)).

Version 0.72.0 — Gates and Gambits brought optional gates paid as an
ability resolves (Formidable Speaker, Sanctum of Ugin, Sauron, the Dark Lord,
Ingenious Prodigy, Vraska, Golgari Queen, Tevesh Szat, Doom of Fools,
Witherbloom Charm); gates paid in an amount (Mask of Griselbrand, Tymna the
Weaver, Necrodominance, Well of Lost Dreams); any number of cards or
permanents, then that many cards (Brass's Tunnel-Grinder, Celes, Rune Knight,
God-Eternal Bontu, Neheb, Dreadhorde Champion, Tolarian Winds, Cathartic
Pyre); gates that pick and aim (Temur Sabertooth, Masked Vandal, Conspiracy
Theorist, Animation Module); and effects for several target players (Court of
Cunning, Priest of Forgotten Gods, Gleaming Splendor, Riverchurn Monument)
([release notes](docs/milestones/gates-and-gambits-0720.md)).

Version 0.71.0 — Slivers and Emblems brought untaps (Tezzeret the Seeker,
Teferi, Temporal Archmage, Teferi, Hero of Dominaria, Betor, Kin to All, Quest
for Renewal, Pip-Boy 3000, Siege Smash); Sliver lords (Crystalline Sliver,
Gemhide Sliver, Manaweft Sliver, Sliver Legion, Quick Sliver, The First
Sliver, Diffusion Sliver, Thrumming Hivepool, Katilda, Dawnhart Prime,
Marrow-Gnawer); emblems for opponents and more emblem triggers (Ob Nixilis
Reignited, Chandra, Awakened Inferno, Vraska, Golgari Queen, Teferi, Temporal
Archmage); and grants and animations until a player's next turn (Vivien,
Champion of the Wilds, Dihada, Binder of Wills, Emeria's Call, Venat, Heart of
Hydaelyn, Ral, Leyline Prodigy, Wrenn and Realmbreaker, Nissa, Vital Force,
Karn, the Great Creator) ([release
notes](docs/milestones/slivers-and-emblems-0710.md)).

Version 0.70.0 — Blocks and Bounties brought Treasure makers (Bloodroot
Apothecary, Ancient Adamantoise, Bottle-Cap Blast, Beza, the Bounding Spring,
Cloud, Ex-SOLDIER, Jolene, the Plunder Queen, Kheru Goldkeeper); blocking
restrictions (K-9, Mark I, Merfolk Sovereign, Gingerbrute, Hungering Hydra,
Azure Beastbinder, Locke, Treasure Hunter, Norman Osborn) and "must be blocked
if able" with the other block requirements (Anzrag, the Quake-Mole, The
Masamune, Khârn the Betrayer, Shifting Sliver, Serpent of Yawning Depths, The
Black Gate, Legion Loyalist, Frontline Medic, Frontier Warmonger); counter
payoffs (Nadir Kraken, Oakhollow Village, Forge of Heroes, Emiel the Blessed,
Deepglow Skate); and copies (Skyclave Relic, Nullpriest of Oblivion, Sarkhan,
Soul Aflame, Machine God's Effigy, Flesh Duplicate, Estrid's Invocation)
([release notes](docs/milestones/blocks-and-bounties-0700.md)).

Version 0.69.0 — Chapters and Comebacks brought combat damage payoffs (Ikra
Shidiqi, the Usurper, Waterbender Ascension, Xyris, the Writhing Storm, RMS
Titanic, Vexing Radgull, Spawning Kraken); Saga chapters (One Ring to Rule
Them All, Phyrexian Scriptures, The Mending of Dominaria, The Eldest Reborn,
Urabrask's The Great Work, Fable of the Mirror-Breaker, Summon: Ixion, Summon:
Leviathan, Elspeth Conquers Death); graveyard returns with "up to one",
"another", caps, subtypes and counters (Metamorphosis Fanatic, Yuna, Hope of
Spira, Gixian Puppeteer, Carmen, Cruel Skymarcher, Guardian Scalelord,
Bladewing the Risen, Heliod, the Radiant Dawn, Unnatural Restoration, Revive
the Shire) and the finality counter; and the pick after a mill (Blossoming
Tortoise, Teval, the Balanced Scale, Tyvar, Jubilant Brawler, Zoological
Study, Fetch Quest) ([release
notes](docs/milestones/chapters-and-comebacks-0690.md)).

Version 0.68.0 — Spies and Spellfire brought Opposition Agent's control of
an opponent's search, the last unserved card of the fixed top 1,000; fights
and bites with riders (Prizefight, Smell Fear, Primal Might, Ancient Animus,
Tail Swipe, Windswift Slice, The Last Agni Kai); X spells (Banefire, Jaya's
Immolating Inferno, Hell to Pay, Damnable Pact, Stinging Study, Champion of
Dusk, Dread Summons); landfall payoffs (Zo-Zu the Punisher, Ankh of Mishra, Ob
Nixilis, the Fallen, Mightform Harmonizer, Chocobo Racetrack, The Necrobloom,
Omnath, Locus of Creation, Valakut Exploration); and impulse draws (Chandra,
Torch of Defiance, Blazing Crescendo, Glimpse the Impossible, Bonehoard
Dracosaur, Stolen Strategy, Fallen Shinobi, Tablet of Discovery, Savvy Trader)
([release notes](docs/milestones/spies-and-spellfire-0680.md)).

Version 0.67.0 — Tutors and Torrents brought tutors with their own
destinations, caps and conditions (Archdruid's Charm, Flare of Cultivation,
Demonic Counsel, Beseech the Queen, Grim Servant, Shared Summons); searches of
another player's library and face-down finds (Bribery, Inevitable Betrayal,
Praetor's Grasp, Hoarding Broodlord, Fertilid); the search hosers (Aven
Mindcensor, Ashiok, Dream Render, Ob Nixilis, Unshackled); modal cards whose
last mode was unread (Final Act, Will of the Mardu, Astarion, the Decadent,
Retreat to Coralhelm, Glorious Sunrise, Amazing Acrobatics); and counted
damage and drains (Sanctum of Stone Fangs, Tezzeret, Master of the Bridge,
Volcanic Torrent, Thundering Raiju, Raid Bombardment, Kambal, Profiteering
Mayor) ([release notes](docs/milestones/tutors-and-torrents-0670.md)).

Version 0.66.0 — Denials and Doubles brought mana of a chosen colour from
spells, triggers and loyalty abilities (Manamorphose, Burnt Offering,
Coalition Relic, Carpet of Flowers, Chandra, Hope's Beacon); energy paid by
symbol and counted for the turn (Aether Hub, Unstable Amulet, Aetherworks
Marvel, Izzet Generatorium, Lightning Runner); counterspells' riders and taxes
(Memory Lapse, Remand, Render Silent, Dazzling Denial, Spell Stutter,
Spellstutter Sprite, Mana Sculpt); Aura returns and sacrifice gates (Angelic
Destiny, Ghoulish Impetus, Gift of Immortality, Wilhelt, the Rotcleaver, Folio
of Fancies); and spell copies (Expansion, Storm of Saruman, Double Major,
Tataru Taru) ([release notes](docs/milestones/denials-and-doubles-0660.md)).

Version 0.65.0 — Tops and Tallies brought casting from the top of the
library by type, power and mana value (Conspicuous Snoop, Sigarda, Font of
Blessings, Thundermane Dragon, Glarb, Calamity's Augur, Fortune Teller's
Talent); Equipment bonuses counted by their own counters and the board
(Excalibur II, Chainsaw, Luxior, Giada's Gift, Staff of Titania, Bilbo's
Ring); upkeep payoffs (Akroan Horse, Phyrexian Swarmlord, Wojek Investigator,
Chitterspitter); divided damage and phasing (Inferno Titan, Dragonlord Atarka,
Fireball, Robe of Stars); and counted mana (Vivi Ornitier, Neheb, the Eternal,
Karn, Legacy Reforged, Shrine of the Forsaken Gods, Astral Cornucopia)
([release notes](docs/milestones/tops-and-tallies-0650.md)).

Version 0.64.0 — Copies and Combats brought token copies of targets and for
the turn (Clone Legion, Octomancer, Flamerush Rider, Hazel of the Rootbloom,
Twinflame, Mimic Vat, Rionya, Fire Dancer, Nightmare Shepherd); untaps and
additional combats (Full Throttle, All-Out Assault, Fear of Missing Out, Tifa,
Martial Artist); goad's other forms (Geode Rager, Alela, Cunning Conqueror,
Bothersome Quasit, The Sound of Drums, Baeloth Barrityl); and cost reductions
(Alisaie Leveilleur, Fortune Teller's Talent, Heartstone, Zirda, the
Dawnwaker, Scion of Draco) ([release
notes](docs/milestones/copies-and-combats-0640.md)).

Version 0.63.0 — Reflexes and Radiation brought reflexive "When you do"
triggers after a sacrifice, a discard, a payment or an instruction (Grist, the
Hunger Tide, Ziatora, Minsc & Boo, Inti, Electro, Guide of Souls, The Balrog
of Moria); "Whenever you discard one or more cards" once per discard (Magmakin
Artillerist, Cryptcaller Chariot); rad counters and their payoffs (The Wise
Mothman, Mirelurk Queen, Nuclear Fallout); the Courts' monarch branches (Court
of Ire, Court of Ardenvale, Court of Garenbrig) and Aragorn, King of Gondor
([release notes](docs/milestones/reflexes-and-radiation-0630.md)).

Version 0.62.0 — Modes and Misdeeds brought crimes (Magda, the Hoardmaster,
Gisa, the Hellraiser, Vadmir, New Blood, Forsaken Miner); populate (Trostani,
Selesnya's Voice, Rootborn Defenses, Determined Iteration) and incubate
(Chrome Host Seedshark, Sunfall, Converter Beast); the modes that were missing
from Umezawa's Jitte, Heartless Act, Glissa Sunslayer, Tifa's Limit Break and
The Spear of Leonidas; and the Sieges' modes, from Frostcliff Siege's Temur to
Frontier Siege's mana in both main phases
([release notes](docs/milestones/modes-and-misdeeds-0620.md)).

Version 0.61.0 — Coins and Charges brought coin flips (Krark, the
Thumbless and Krark's Thumb, Okaun and Zndrsplt, Tavern Scoundrel, Mirror
March, Mana Crypt); attack triggers that make attacking tokens (Brimaz,
Parhelion II, Soaring Lightbringer) or pump and burn by a count (Rampaging
Brontodon, Smaug); Equipment payoffs from Batterskull to Sword of Body and
Mind, Mage Slayer and both Andúrils; cast triggers sized by the spell (Ovika,
Saruman) and composite wards; and conditions on the turn's events, with
decayed (Jadar, The Chain Veil, Luminarch Ascension)
([release notes](docs/milestones/coins-and-charges-0610.md)).

Version 0.60.0 — Rooms and Rewards brought Duskmourn's Rooms, whose
doors unlock from the card menu (Unholy Annex // Ritual Chamber, Mirror Room
// Fractured Realm); damage prevention with a payoff (Vigor, Comeuppance,
Deflecting Palm); abilities granted until end of turn (Herd Heirloom, Vorpal
Sword, Hunter's Insight); abilities that name their own permanent, from
Skithiryx's regeneration to Questing Beast; and a free spell once each turn
with As Foretold, Darksteel Monolith and One with the Multiverse
([release notes](docs/milestones/rooms-and-rewards-0600.md)).

Version 0.59.0 — Temptations and Targets brought mana that remembers how
it was spent (Pyromancer's Goggles, Path of Ancestry, Cavern of Souls);
Tempt with Bunnies, Vengeance, Glory and Reflections; "for each opponent"
targets, from Grasp of Fate to Sheoldred's True Scriptures and Sepulchral
Primordial; X-count targets for Pest Infestation, Crackle with Power,
Doppelgang, Silkguard and Heliod's Intervention; and Thirst for Knowledge's
"discard two cards unless you discard an artifact card"
([release notes](docs/milestones/temptations-and-targets-0590.md)).

Version 0.58.0 — Summons and Shields brought The Soul Stone's harness
and ∞ and Springheart Nantuko; Sword of Wealth and Power's and Thunderclap
Drake's "when you next cast" copies and Delay; protection from creatures,
instants and other card types, with Serra's Emissary's chosen type; Rings of
Brighthearth, Wandering Archaic, Vantress Visions and Nalfeshnee's copies;
and the Final Fantasy summon sagas, from Bahamut's Mega Flare to Primal
Odin's Zantetsuken
([release notes](docs/milestones/summons-and-shields-0580.md)).

Version 0.57.0 — Hostages and Holdouts brought Buster Sword, Saw in
Half, Sword of Hearth and Home and Hydroelectric Specimen; Tibalt's Trickery
and Beseech the Mirror; X damage to any target and Electrodominance;
Banishing Light, Hostage Taker and Skyclave Apparition's exiles, now held
only until they leave; and Time Wipe, Traverse the Outlands, Grapple with the
Past and Liliana of the Dark Realms' −3
([release notes](docs/milestones/hostages-and-holdouts-0570.md)).

Version 0.56.0 — Robots and Recursion brought assist and cipher; the
Transformers' converted casts, living metal and convert; Muldrotha's,
Lurrus's and the other graveyard casting permissions; Chromatic Orrery's
any-color mana and more casting from the top of the library; and two-target
attachments and Yawgmoth's Will
([release notes](docs/milestones/robots-and-recursion-0560.md)).

Version 0.55.0 — Clashes and Convergence brought afterlife, and surge
and spectacle as ways to cast; converge's count of the colors spent, and
ingest; clash, with its top-or-bottom choice; escalate's remaining forms and
tribute's choice for an opponent; and awaken, which turns a land into a
hasty Elemental creature
([release notes](docs/milestones/clashes-and-convergence-0550.md)).

Version 0.54.0 — Maps and Manacles brought explore and its Map tokens;
bloodthirst, bolster and support; Pacifism and the other Auras that lock a
creature down, now enforced; bushido, flanking and renown in combat; and
exert, unleash and scavenge
([release notes](docs/milestones/maps-and-manacles-0540.md)).

Version 0.53.0 — Prototypes and Prowlers brought six more ways to cast
a card: prototype, emerge (Herigast's grant included), prowl and
freerunning after combat damage, sunburst's counters for the colors spent,
bloodrush from the hand, and cleave without the bracketed words
([release notes](docs/milestones/prototypes-and-prowlers-0530.md)).

Version 0.52.0 — Secrets and Sacrifices brought hideaway (the hidden card
face down, seen only by its hider), gift's unpromised and permanent forms,
control Auras such as Control Magic and Mind Control, harmonize and mayhem
graveyard casts, and casualty and conspire copies
([release notes](docs/milestones/secrets-and-sacrifices-0520.md)).

Version 0.51.0 — Peeks and Pauses was about the table itself: combat in
one row with one obvious next step, a **View battlefield** peek from every
choice, the hover zoom in every dialog (and never stuck), stops on any step
of an opponent's turn, keyword and summoning-sickness icons with live power
and toughness on the battlefield, boards that fit their lanes, and AI seats
that skip the model call when they have nothing to do — with a poker face,
so how fast they pass never gives their hand away
([release notes](docs/milestones/peeks-and-pauses-0510.md)).

Version 0.50.0 — Emblems and Evidence brought planeswalker emblems'
triggers and statics, saddle, suspect and collect evidence
([release notes](docs/milestones/emblems-and-evidence-0500.md)).

Version 0.49.0 — Roles and Raceways brought a planeswalker's −X abilities,
Role tokens, exhaust, speed, ravenous and training
([release notes](docs/milestones/roles-and-raceways-0490.md)).

Version 0.48.0 — Levels and Bargains brought job select, backup, level up,
bargain, and the removal that exiles a creature if it would die this turn
([release notes](docs/milestones/levels-and-bargains-0480.md)).

Grab the latest installer from the [Releases page](https://gitgud.io/PunishedChuckle/ChuckleMagic/-/releases):

Version 0.100.1 includes Brew Night and Rule 0, Commander rules clusters 109–563, the card menu, the
table-talk setting, the fixes from the 0.24.0 and 0.32.0 play reports, the
in-app updater and the 0.51.0 table rework. See the [release notes](docs/milestones/clean-casts-and-splices-01001.md).
Full arbitrary-deck support remains in progress; see the [remaining EDHREC gaps](docs/EDHREC_GAPS.md)
and [included-deck support notes](docs/PRECON_SUPPORT.md).

| Your computer | Download | After downloading |
|---|---|---|
| **Windows** | `ChuckleMagic-Setup-x.y.z.exe` | Windows may show a blue **"Windows protected your PC"** screen because the app isn't code-signed. Click **More info → Run anyway**. |
| **Linux** | `ChuckleMagic-x.y.z.AppImage` | Make it executable (right-click → Properties → allow executing, or `chmod +x` it), then double-click. A `.deb` is also available for Debian/Ubuntu. |

**Staying up to date.** From 0.25.0 the desktop app looks for a newer release
when it starts (turn that off under **Appearance & profile → Updates**), and
clicking the version number on the home screen checks on demand. Nothing is
downloaded until you choose **Download and install**; the Windows installer and
the AppImage then update themselves with **Restart to update** (or the next
time you quit). An AppImage is replaced in its own folder under the new
version's name. The `.deb` is only told a new version exists and opens the
download page, since installing a system package needs administrator rights.

### 2. Pick your AI opponent

On first launch a setup wizard walks you through it. Your options:

- **Practice Mode** — zero setup. Plays against a built-in scripted opponent.
  Great for learning the app (it plays competently but won't outwit you).
- **Google Gemini** *(recommended)* — free API tier that covers a one-on-one
  game. The wizard links you to [aistudio.google.com/apikey](https://aistudio.google.com/apikey);
  sign in, click *Create API key*, paste it in, test, done (~3 minutes). A
  four-seat pod makes three AI seats' worth of requests, more than a free key
  allows per minute: enable billing on the key's project, or run Gemini
  through OpenRouter.
- **OpenRouter** — one key for hundreds of models (Claude, GPT, Gemini, free
  Llama models…). Get a key at [openrouter.ai/keys](https://openrouter.ai/keys)
  and pick a model in the wizard.
- **Advanced / Local** — any OpenAI-compatible endpoint, including fully local
  models via Ollama (`http://localhost:11434/v1`, set `OLLAMA_ORIGINS=*`) or
  LM Studio (enable CORS in its server settings).

Your key is stored only on your computer and is sent only to the provider you chose.

**Fewer requests (0.51.0).** An AI seat no longer asks its model when it
has nothing it could do — no land, no castable spell, no usable ability,
nothing able to attack — and by default it is asked in response windows only
when they concern it (it is targeted or attacked, a sweeper is coming, it
holds a counter, or it is the end step before its turn). A model can also
say it is done for the turn. **Settings & Judge → Response windows → every
window** restores the old behaviour. The **AI poker face** setting (on by
default) makes a seat that passes without asking its model pause and show
"thinking" just as long as a real decision would, so its speed never reveals
whether it holds an answer; turn it off for faster AI turns.

### 3. Set up the match

Everything happens on one screen: **your side** on the left, **your opponent**
on the right.

- **Your deck** — open the **deck box** to pick a saved deck, use a built-in
  one, or paste any decklist (one card per line; set codes, `1x` prefixes, foil
  markers and double-faced names are all handled). Copy from your deck site's
  plain-text export — Moxfield's is **⋯ → Export → Copy to clipboard**. There is
  no link import: Moxfield blocks it at their end, so paste is the route.
- **Seven decks ship with the app**, all legal 100-card lists: two built for
  ChuckleMagic (Lathril elves, Aesi ramp) and five official preconstructed
  decks — **Planar Portal** (Prosper), **Draconic Rage** (Vrondiss),
  **Lorehold Legacies** (Osgir), **Mind Flayarrrs** (Captain N'ghathrod) and
  **Forces of the Imperium** (Inquisitor Greyfax). The precons were chosen by
  measuring how much of each deck this engine can actually run, with the
  commander weighted heaviest — see
  [`docs/PROJECT_STATE.md`](docs/PROJECT_STATE.md) §2o for the numbers.
- Every deck you start a match with is saved to the deck box automatically, and
  you can name, rename or delete them there.
- Misspelled a card? The importer catches it and suggests corrections.
- The **commander picker** sits in the deck slot — the usual pick is already
  selected, so most of the time you just hit Start.
- **Your opponent** — choose the planeswalker you want to face: Jace, Liliana,
  Chandra, Nissa, Teferi, Saheeli or Elspeth. Each one has a portrait, and plays
  and talks in character, both with a connected model and in Practice Mode. Give
  them a deck the same way you picked yours.
- Starting life is per side, and **Sandbox mode** turns rules enforcement off
  if you want a free-form tabletop.
- **Pods of up to four** (0.10.0). Set the pod size to 3 or 4 and the screen
  becomes a row of seat cards in turn order: you, then up to three AI
  personas, each with its own deck and starting life — or tick **Let an AI
  play my seat** and watch four AIs go at it. The table draws a lane per
  opponent, every attacker is aimed at one player and only that player's
  creatures may block it, a seat that loses leaves the game and the pod
  plays on to the last one standing, and the scoreboard keeps every
  commander's damage to every seat. A pod of two is exactly the two-player
  game.

### 4. Play

- Double-click cards in hand to play them; mana is auto-tapped when you cast —
  including Signets, karoo lands, and other multi-color sources.
- **Combat is one bar** (0.51.0) between the lanes: it says whose combat it
  is and offers one main action for the step — **Attack (n)** / **No
  attacks**, **Confirm Blocks**, **Pass to Damage**. In your declaration or
  block window, double-click a creature to mark it as an attacker or arm it
  as a blocker, then click the attacker it blocks.
- **Keyboard**: **Space** presses the combat bar's main action, or Next Step
  / Pass Priority; **Escape** cancels an armed blocker or closes a browser or
  panel.
- **View battlefield**: every choice — a sacrifice, a discard, a search, a
  payment — has a **View battlefield** handle (or press **Space**). The
  dialog steps aside with your picks kept, the candidates are ringed on the
  board, and Space, Escape or **Back to choice** returns.
- **Stops**: the pause button beside the phase ribbon sets where the game
  waits for you, on your turn and on opponents' turns — say at an opponent's
  upkeep or beginning of combat, to use a commander's {T} ability right
  then. During an opponent's turn you can also click a step on the ribbon.
  A stop pauses only when you could act there. Being attacked always waits
  when you could act, set or not: in the attacker's declare attackers step
  (the last moment to remove an attacker before blocks) and again after you
  confirm your blocks (the last before damage). Only auto-pass everything
  turns that off. Spells and abilities wait until every defender has
  declared blockers — nobody has priority before that.
- **Battlefield icons**: creatures show flying, reach, double strike, first
  strike, deathtouch and trample, summoning sickness (or haste while it
  matters), and their live power and toughness — green when raised, red when
  lowered or damaged.
- **Hover any card** — on the board, in a dialog, on the stack — for a large,
  readable copy beside the pointer.
- **Click a card** for what it can do right now (0.28.0): Play land, Cast,
  Cycling, Tap for mana, Attack in your declare attackers step, Block when
  you are attacked, and each activated ability with its cost. What it can't
  do yet is shown greyed out with the reason — the land drop is used, the
  ability is sorcery-speed, the creature has summoning sickness. Another
  player's card offers only a look at its other face; the manual tools
  (counters, return to hand, exile, destroy, discard) belong to Sandbox mode.
- Your opponent's portrait sits above their battlefield, and everything they
  say — reactions to your plays, replies to you, unprompted needling — appears
  in **Table Talk**. It is flavor only and has zero rules authority.
- On a big monitor? **Ctrl+= / Ctrl+-** zoom the whole app; **F11** goes fullscreen.
- The **phase ribbon** at the top shows every step — click a later step to skip
  ahead, or hit **End Step** to fast-forward your turn. Table speed,
  Settings & Judge, Appearance & profile, Leave table and Concede are in the
  **⋯** menu beside it.
- Special lands do their thing: shock lands ask about the 2 life, Temples let
  you scry, surveil lands surveil, karoos bounce, check lands check.
- A unified trigger bus fires ETB, landfall, upkeep, end-step, combat-damage,
  **death, cast, and attack** triggers automatically — Rhystic Study-style
  "unless you pay" effects give you the choice, and unknown cards go on the
  stack for the AI to interpret.
- **Auras and Curses attach for real**: creature auras stack under their host,
  Curses mark the enchanted player and fire on their upkeep, and killing the
  host sends the aura to the graveyard.
- **Counters come in types** — +1/+1, −1/−1, time, charge, fade — with per-type
  chips on the card. Vanishing and fading creatures (Deep Forest Hermit!) tick
  down every upkeep and sacrifice themselves when the last counter goes.
- **Lords and anthems actually buff**: Dwynen-class "other Elves get +1/+1"
  effects, plus equipment and auras that grant stats or keywords, flow into
  combat math, and a creature dropped to 0 toughness dies on the spot.
- **Equipment works**: click an equipment, pick one of your creatures, pay the
  equip cost, and the boost applies. Kill the creature and the equipment
  survives, ready to be re-equipped.
- **Targeting got rules-teeth**: shroud, hexproof, and protection from a color
  block illegal picks outright; Ward makes you pay or your spell is countered;
  and a spell whose targets all vanished fizzles instead of whiffing silently.
- **Raise the dead**: Reanimate-class spells open your graveyard and put a
  creature straight back onto the battlefield (life cost included where printed).
- **Abilities actually work, on any card**: the game now *reads* oracle text
  instead of recognising a list of card names. Click a permanent and its menu
  lists its real abilities with their real costs — `{2}{G}`, tap,
  pay 3 life, sacrifice a creature, discard two cards, remove a counter — each
  charged exactly as printed, with a picker when a card has more than one.
- **The AI uses its board**: sacrifice outlets, mana sinks, pump effects,
  tap-to-draw engines and equip costs. It pays for them like you do.
- **Triggers fire from the card, not a lookup table**: "whenever an opponent
  casts a spell", "when this dies", "at the beginning of your upkeep" and the
  rest resolve straight from the text — no round trip to the AI.
- **Planeswalkers**: loyalty counters, plus/minus/zero abilities (one per turn,
  sorcery speed), destroyed at 0 loyalty, and you can send attackers at them
  instead of at your opponent's face.
- **Lands behave**: triomes and check lands enter tapped or untapped by their
  real condition, and a three-colour land taps for one mana of your choice —
  not two at once.
- **Graveyards give things back**: Reanimate, Persist, Unburial Rites and
  Regrowth-class recursion open your graveyard and let you pick.
- **Ramp works from the card**: Solemn Simulacrum, Farhaven Elf and friends
  fetch a basic land without needing to be on a hand-written list.
- **Cost reducers reduce**: "Artifact spells you cast cost {1} less" actually
  makes your next artifact cheaper.
- **Table talk**: the AI now chats back — smack talk, table politics, and
  event taunts on board wipes, commander casts, and when your life gets low.
  Flavor only; it can't touch the game state. Mute it with one click.
- Choose your **starting life totals** (per side, defaults to 40) right on the
  deck screen.
- Click any **graveyard or exile pile** to browse it. Telepathy-style effects
  reveal hands for real.
- Board wipes, targeted removal, and more resolve through a scripted effects
  engine — anything unscripted falls back to your connected LLM.
- Made a mistake? **Undo** rolls back any action, and the **AI Judge** answers
  rules questions mid-game (needs a connected LLM provider). An action that
  asked a question (a Rhystic Study tax, a choice, a search) is undone
  together with its answer, and Undo or a Judge rewind that lands with
  something on the stack gives you a window before it resolves.

### 5. Brew Night

The **Brew Night** button at the top of the home screen (0.96.0) opens a
room for making a deck rather than playing one.

- **Ask one to three planeswalkers over**, then **Deal us a brief** (a
  boundary, a theme and a twist — keep what you like, deal the rest again),
  say **I already have an idea**, or **Bring a list** you already have.
- **The deck is built from any card.** Your guests are dealt real candidates
  from the whole Commander pool and hold cards up for you to take or pass;
  the **Any card** tab is your own search; the row for each job on the deck
  bench ("Ramp 4 / 10") asks the table for exactly that.
- **Packs are for fun.** Tear one open and turn the cards over — a Legends
  pack to find a commander, a Brew pack made for this deck, a guest's own, any
  booster set. They are simulated (a random pool, the app's own odds) and never
  rationed. Nothing is bought and nothing is won: the prices are what the
  real cards sell for as singles, for interest.
- **Rules are chips.** A budget, a price per card, a tribe, commons and
  uncommons, nothing from the thousand most-played cards, engine-run cards
  only… Commander's own rules bind everyone. The brief's rules bind your
  guests — and you only as far as you let them: **Add anyway** is always
  there, and is counted.
- **Rule 0 is a switch.** A table may agree to cards the format does not
  allow. Under **+ rule → The table**, switch on **Rule 0** and the search
  covers every card in the game, a banned or Arena-only card can be added,
  and any card but a land can lead — a planeswalker with no commander line,
  say. Each such card is marked, counted, and listed in the finish dialog
  with text to send your table (**Copy the ask**). Colour identity, one copy
  and a hundred cards still hold; your guests may hold such cards up but
  only you take them, and **Finish it for me** never adds one. Switch it off
  and those cards step out to the Maybe board. The saved list names a Rule 0
  commander itself (`*CMDR*`), so the home screen seats the right card.
- **Two commanders.** A commander with Partner, Partner with, a partner
  group or Doctor's companion, or a Time Lord Doctor, takes a second
  commander, as one that chooses a Background does. **Stand beside** seats
  it; for a partner, crowning it swaps the two and the saved list tags both.
- **Honest numbers.** Prices are approximate (Scryfall's daily data) and say
  "about"; a card with no price is "$?"; a legality nobody could check is
  "unverified", never a pass.
- **Finish…** for the guests' verdicts and a name, **Save to Deck Box**, or
  **Play it now — against us** to sit straight down to a game with tonight's
  guests in the other chairs.
- **Take the list elsewhere** (in Finish…, 0.99.1): copy the deck or save it
  as a .txt for a deck site (Moxfield, Archidekt: `Commander` and `Deck`
  headings) or a shop (Card Kingdom, TCGplayer: a quantity and a name a
  line, plain basics left out by default).

It needs no model: in Practice Mode the guests answer from a script, in
their own voices, and pick by the same tastes. With a model connected, one
guest answers each thing you do — never on a timer — and a table has sixty
calls before it asks whether you want more.

---

## Reporting a bug

Bug reports go to the [issue tracker](../../issues). **Please attach a JSON
debug log** — it is the difference between a fix and a "cannot reproduce."

Most rules bugs here are decided by something that never appears on the board:
a trigger that was never put on the stack, a priority window that opened and
closed, the exact JSON the AI sent back. A screenshot cannot show any of that.
The log can.

To make one:

1. Open **Settings & Judge** (the gear button at the top of the sidebar, or
   **⋯ → Settings & Judge…** in the header).
2. Turn on **Debug capture**.
3. **Reproduce the problem** — capture records from the moment you switch it on,
   so this step has to come after it.
4. Click **Save Debug Log**. The game log prints the path.

| Where it lands | |
|---|---|
| **Linux** | `~/.config/chucklemagic/debug/` — timestamped, plus `latest.json` |
| **Windows** | `%APPDATA%\chucklemagic\debug\` |
| **In a browser** | your Downloads folder |

Logs are 1–4 MB and compress by about 90%, so zip one before attaching it.

The log holds the game state at every transition, the game log, both decklists
by card name, and the full prompts and responses exchanged with the AI. It does
**not** hold your API key, and contains no file paths, username, or server
address. The decklists and the AI prompts are the parts worth knowing about
before you post one publicly.

If the AI simply stopped playing, that is a bug too — and the log is the only
thing that can tell a stalled model from a stalled game.

To review a captured playtest, run
`npm run debug-report -- /path/to/debug.json --md /path/to/report.md`.
The report lists cards sent to the AI judge and flags missing-target claims,
validator refusals, and explicit failures for review. It can also read older
captures. Log events are evidence to inspect, not a guarantee that every
ability on a card worked. Current Commander coverage and priorities are in
[`docs/COMMANDER_SUPPORT.md`](docs/COMMANDER_SUPPORT.md).

---

## For developers

```bash
npm install
npm run dev        # web app at http://localhost:5173
npm run dev:app    # same, inside the Electron shell
npm test           # vitest unit suite (rules engine, combat, validators)
npm run lint
npm run deck-report -- deck.txt        # what can the compiler READ?
npm run coverage-report -- --top 200   # what does the engine EXECUTE? (scoping)
npm run coverage-report -- --presets   # regression floor, what CI measures
npm run coverage-report -- --abilities "Prosper, Tome-Bound"   # one card, rung by rung
npm run verify-oracle                  # local card text vs live Scryfall (CI runs this weekly)
npm run dist:linux # build AppImage + deb into release/
npm run dist:win   # build Windows NSIS installer (run on Windows / CI)
```

The unit suite defaults to four workers with a 1 GiB heap limit per worker;
`npm test` also limits the coordinator heap to 2 GiB. Run verification jobs
one at a time and wait for each process to exit before starting its replacement.

### Releasing

Releases are built locally because the project has no working shared CI runner.
Run the full test, browser, coverage and packaging gates before tagging:

```bash
npm run build
npx electron-builder --linux AppImage deb --win nsis --publish never
```

Windows cross-builds require Wine. Upload the installers and update manifests
to the GitGud package registry, then create the release with its asset links.
The in-app updater reads the newest release's `latest.yml` /
`latest-linux.yml` links and downloads the files they name, so every release
needs all six assets, with the installer names in the manifests matching the
uploaded (hyphenated) names.
Push only explicitly named public branch and tag refs. The complete process,
including artifact and metadata checks, is in [NEXT_SESSION.md](docs/NEXT_SESSION.md#1-the-release-process).

### Architecture map

| Area | Where |
|---|---|
| Game state & turn loop | `src/components/Tabletop.jsx` (single `gameState`, inline reducers) |
| Pure engine: mutations, battlefield entry, resolution | `src/engine/mutations.js`, `src/engine/resolution.js` |
| Card ownership & control change (owner ≠ controller) | `src/engine/ownership.js` |
| Coverage diagnostics (what the engine EXECUTES) | `scripts/coverage-report.mjs`, `docs/DECK_REPORT.md` |
| AI action executor (the AI's eight verbs, pure) | `src/engine/aiExecutor.js` |
| Unified trigger event bus (all MTG trigger events) | `src/engine/events.js` |
| Ability compiler: oracle text → cost/effect IR | `src/engine/abilities.js` |
| Decklist text parsing (paste import), and a list that names its commander | `src/services/decklist.js` |
| Ability cost checking & payment | `src/engine/abilityCosts.js` |
| Compiled triggered abilities | `src/engine/abilityTriggers.js` |
| Planeswalkers (loyalty, attacks, SBA) | `src/engine/planeswalkers.js` |
| Statics layer (lords/anthems/grants) | `src/engine/statics.js` |
| State-based actions (0-toughness deaths, orphan sweeps) | `src/engine/sba.js` |
| Equipment (equip cost, attach/detach, AI heuristic) | `src/engine/equipment.js` |
| Targeting rules (ward, protection, shroud) | `src/engine/targeting.js` |
| Scripted effects registry (counters, wipes, removal…) | `src/engine/effects.js` |
| Aura/Curse attachment (P4) | `src/engine/auras.js` |
| Special-land entry (shock/check/karoo/scry/surveil/fetch) | `src/engine/landEntry.js` |
| Revealed-hands / public-info computation | `src/engine/visibility.js` |
| Phase engine, zones, draws | `src/services/gameEngine.js` |
| Rules: mana production/payment solver, timing, win/loss, keywords | `src/services/rules.js` |
| Combat resolution (first strike, trample, deathtouch…) | `src/services/combat.js` |
| Named trigger overrides (exact entries the templates get wrong) | `src/services/triggers.js` |
| LLM prompts + providers + JSON hardening | `src/services/gemini.js` |
| LLM output validation (anti-cheat) | `src/services/aiValidation.js` |
| Practice-mode scripted opponent | `src/services/dummyAi.js` |
| Provider config (single localStorage blob) | `src/services/aiConfig.js` |
| Card data: Scryfall batch fetch + cache | `src/services/scryfall.js` |
| Opponent roster (personas, banter, accents) | `src/services/opponents.js` |
| The seat vocabulary (N seats, live seats, APNAP order, zone keys) | `src/engine/seats.js` |
| The transposition (any seat into the AI's chair; one AI code path) | `src/engine/mirror.js` |
| Elimination (loss as an SBA, CR 800.4a departure, standings) | `src/engine/elimination.js` |
| Whom to attack, whom to drain (the practice AI's politics) | `src/engine/threat.js` |
| Multi-seat questions (the APNAP walk that collects and settles once) | `src/engine/requests.js` |
| Table pacing (the one delay table) and table talk (who replies) | `src/services/pacing.js`, `src/services/tableTalk.js` |
| Portrait lookup | `src/services/portraits.js` |
| Brew Night: the room and the one way it changes | `src/services/hangoutRoom.js`, `src/services/hangoutTypes.js` |
| Brew Night: the night's order (everything the screen calls) | `src/services/hangoutController.js` |
| Brew Night: the gate and the brief's rules; deck arithmetic and legality | `src/services/hangoutConstraints.js`, `src/services/deckRules.js` |
| Brew Night: a guest's turn (prompt, reply, gate), who speaks, the scripted partner | `src/services/hangoutAi.js`, `src/services/hangoutDirector.js`, `src/services/hangoutPractice.js` |
| Brew Night: card search, packs, EDHREC, engine-support index | `src/services/cardCatalogue.js`, `src/services/cardQuery.js`, `src/services/packCollation.js`, `src/services/edhrec.js`, `src/services/engineSupport.js` |
| Brew Night: the screen | `src/components/hangout/` |
| Electron shell | `electron/main.cjs` |

Card behaviour resolves down a three-rung ladder, used identically for spells,
activated abilities and triggers:

```
named registry (exact overrides)  →  compiled from oracle text  →  LLM enactor
```

Anything the compiler cannot read *faithfully* produces no result and falls to
the next rung — a confident wrong answer is worse than delegating. For a spell
this is all-or-nothing: one unreadable clause and the whole card goes to the
next rung rather than half-resolving.

The AI opponent works in four LLM roles: a **turn actor** (decides plays), a
**judge** (rules questions / rollbacks), an **enactor** (resolves cards the
compiler couldn't read, by emitting bounded state mutations), and a **chat**
voice with no rules authority. Every model output passes through
`aiValidation.js` before it can touch game state — and for abilities the model
only ever picks an id from a list derived from the card's own text, so it can
never invent a cost or an effect.

A fuller picture of what is and isn't implemented lives in
[`docs/PROJECT_STATE.md`](docs/PROJECT_STATE.md).


---

## License

ChuckleMagic is free software under the
[GNU Affero General Public License, version 3 or later](LICENSE). You may use,
study, modify and redistribute it; if you distribute a modified version, or run
one as a network service that other people interact with, they are entitled to
its source under the same terms.

**That grant covers this project's own code and assets — not the game content
it works with.** Magic: The Gathering, its card names, its rules text and its
characters are the property of Wizards of the Coast LLC, which has not endorsed
this project and is not affiliated with it. The author holds no copyright in any
of that material and grants no rights in it. Official decklists here come from
MTGJSON, and some are crossover products belonging to other rights-holders
again. Card art is never redistributed — it is fetched from Scryfall at runtime
and cached on your own machine.

[`NOTICE`](NOTICE) says exactly which files that carve-out applies to, and
covers the third-party software bundled into the binary releases (Electron,
Chromium, an LGPL ffmpeg, and the npm packages whose notices ship inside the app
as `THIRD-PARTY-NOTICES.txt`). Read it before forking or redistributing.
