// Preset decklists — the decks shipped with the app.
//
// Data, not UI: extracted from DeckImporter.jsx (0.3.3 U1) so the diagnostic
// scripts can score them without loading a React component. The user's real
// playtest lists are gitignored (`/deck-*.txt`), so these are the only decks
// CI can measure — and every one is a legal 100-card Commander deck pinned by
// `__tests__/presetDecks.test.js`, which makes them a baseline any checkout
// reproduces.
//
// Two kinds of deck live here (0.6.1 F9):
//
//   HOUSE decks (`elves`, `lands`) were built against this engine and score
//   highest on `npm run coverage-report` — 84.6% and 79.5% executable. They
//   are the trend baseline the roadmap steers by; do not retune them casually.
//
//   OFFICIAL PRECONS carry a `set` and are transcribed verbatim from MTGJSON's
//   deck data, not typed out by hand. They score lower — that is the point:
//   they measure the engine against decks nobody tuned for it. They were
//   picked from a 15-deck field on two numbers, and the ranking flipped when
//   the second one was added: the three decks with the highest executable
//   coverage (Animated Army 75.0%, Food and Fellowship 73.6%, Blood Rites
//   71.6%) all have a commander with NO rung at all, which is the one card
//   guaranteed to be cast every game. These five are the best decks whose
//   COMMANDER executes. See PROJECT_STATE §2o.
//
// Card counts are expanded counts: `13 Forest` is thirteen cards, not a line.
// Any assertion about deck size has to expand the quantities (§2n).

export const PRESETS = {
  elves: {
    name: "Golgari Elves",
    commander: "Lathril, Blade of the Elves",
    set: null,
    colors: ['B', 'G'],
    blurb: 'Flood the board with Elves, tap ten of them, and drain half their life away.',
    decklist: `1 Lathril, Blade of the Elves
1 Llanowar Elves
1 Elvish Mystic
1 Fyndhorn Elves
1 Priest of Titania
1 Wellwisher
1 Elvish Visionary
1 Dwynen's Elite
1 Elvish Archdruid
1 Imperious Perfect
1 Lys Alana Huntmaster
1 Marwyn, the Nurturer
1 Dwynen, Gilt-Leaf Daen
1 Shaman of the Pack
1 Poison-Tip Archer
1 Reclamation Sage
1 Wood Elves
1 Elvish Warmaster
1 Elderfang Disciple
1 Skemfar Shadowsage
1 Skemfar Avenger
1 Harald, King of Skemfar
1 Ezuri, Renegade Leader
1 Joraga Warcaller
1 Immaculate Magistrate
1 Beast Whisperer
1 Eternal Witness
1 Elvish Harbinger
1 Canopy Tactician
1 Nath of the Gilt-Leaf
1 Elvish Champion
1 Golgari Findbroker
1 Deathrite Shaman
1 Elvish Rejuvenator
1 Llanowar Tribe
1 Cultivate
1 Kodama's Reach
1 Rampant Growth
1 Farseek
1 Elvish Promenade
1 Overwhelming Stampede
1 Sign in Blood
1 Night's Whisper
1 Read the Bones
1 Harmonize
1 Casualties of War
1 Putrefy
1 Abrupt Decay
1 Golgari Charm
1 Heroic Intervention
1 Beast Within
1 Village Rites
1 Return to Nature
1 Sol Ring
1 Arcane Signet
1 Golgari Signet
1 Commander's Sphere
1 Lightning Greaves
1 Swiftfoot Boots
1 Vanquisher's Banner
1 Eldrazi Monument
1 Moldervine Reclamation
1 Command Tower
1 Overgrown Tomb
1 Woodland Cemetery
1 Llanowar Wastes
1 Golgari Rot Farm
1 Jungle Hollow
1 Tainted Wood
1 Gilt-Leaf Palace
1 Underground Mortuary
1 Evolving Wilds
1 Terramorphic Expanse
1 Verdant Catacombs
1 Reliquary Tower
1 Myriad Landscape
13 Forest
11 Swamp`
  },
  lands: {
    name: "Simic Ramp",
    commander: "Aesi, Tyrant of Gyre Strait",
    set: null,
    colors: ['U', 'G'],
    blurb: 'An extra land every turn, a card for each one, and sea monsters to spend it all on.',
    decklist: `1 Aesi, Tyrant of Gyre Strait
1 Sakura-Tribe Elder
1 Coiling Oracle
1 Wood Elves
1 Farhaven Elf
1 Springbloom Druid
1 Llanowar Elves
1 Lotus Cobra
1 Tatyova, Benthic Druid
1 Ramunap Excavator
1 Eternal Witness
1 Oracle of Mul Daya
1 Tireless Provisioner
1 Solemn Simulacrum
1 Mulldrifter
1 Avenger of Zendikar
1 Scute Swarm
1 Nezahal, Primal Tide
1 Shipbreaker Kraken
1 Stormsurge Kraken
1 Arixmethes, Slumbering Isle
1 Kiora's Follower
1 Murkfiend Liege
1 Trygon Predator
1 Plaxcaster Frogling
1 Koma, Cosmos Serpent
1 Yavimaya Elder
1 Wall of Blossoms
1 Prime Speaker Zegana
1 Frilled Mystic
1 Cultivate
1 Kodama's Reach
1 Rampant Growth
1 Grow from the Ashes
1 Explore
1 Nissa's Pilgrimage
1 Harmonize
1 Urban Evolution
1 Explosive Vegetation
1 Blue Sun's Zenith
1 Rishkar's Expertise
1 Migration Path
1 Ponder
1 Counterspell
1 Arcane Denial
1 Negate
1 Brainstorm
1 Whelming Wave
1 Beast Within
1 Rapid Hybridization
1 Pongify
1 Growth Spiral
1 Cyclonic Rift
1 Fact or Fiction
1 Sol Ring
1 Arcane Signet
1 Simic Signet
1 Commander's Sphere
1 Lightning Greaves
1 Thought Vessel
1 Kiora Bests the Sea God
1 Shark Typhoon
1 Command Tower
1 Breeding Pool
1 Hinterland Harbor
1 Yavimaya Coast
1 Simic Growth Chamber
1 Temple of Mystery
1 Hedge Maze
1 Thornwood Falls
1 Evolving Wilds
1 Terramorphic Expanse
1 Misty Rainforest
1 Reliquary Tower
1 Myriad Landscape
1 Halimar Depths
12 Forest
12 Island`
  },
  prosper: {
    name: 'Planar Portal',
    commander: 'Prosper, Tome-Bound',
    set: 'Adventures in the Forgotten Realms Commander · 2021',
    colors: ['B', 'R'],
    blurb: 'Exiles the top of your library every end step and lets you play it — and pays you a Treasure when you do.',
    decklist: `1 Prosper, Tome-Bound
1 Chittering Witch
1 Fiend of the Shadows
1 Gonti, Lord of Luxury
1 Marionette Master
1 Ogre Slumlord
1 Piper of the Swarm
1 Pontiff of Blight
1 Dark-Dweller Oracle
1 Dire Fleet Daredevil
1 Dream Pillager
1 Etali, Primal Storm
1 Izzet Chemister
1 Tectonic Giant
1 Loyal Apprentice
1 Karazikar, the Eye Tyrant
1 Death Tyrant
1 Grim Hireling
1 Lorcan, Warlock Collector
1 Wild-Magic Sorcerer
1 Chaos Channeler
1 Consuming Vapors
1 Hex
1 Apex of Power
1 Disrupt Decorum
1 Ignite the Future
1 Phthisis
1 Light Up the Stage
1 Throes of Chaos
1 Vandalblast
1 Chaos Warp
1 Commune with Lava
1 Bedevil
1 Bituminous Blast
1 Rakdos Charm
1 Terminate
1 Danse Macabre
1 Hellish Rebuke
1 Reckless Endeavor
1 Fevered Suspicion
1 Hurl Through Hell
1 You Find Some Prisoners
1 Chaos Wand
1 Arcane Signet
1 Commander's Sphere
1 Fellwar Stone
1 Mind Stone
1 Orazca Relic
1 Rakdos Signet
1 Sol Ring
1 Talisman of Indulgence
1 Unstable Obelisk
1 Bag of Devouring
1 Fiendlash
1 Bucknard's Everfull Purse
1 Ebony Fly
1 Dead Man's Chest
1 Theater of Horrors
1 Shiny Impetus
1 Share the Spoils
1 Warlock Class
1 Exotic Orchard
1 Foreboding Ruins
1 Shadowblood Ridge
1 Smoldering Marsh
1 Spinerock Knoll
1 Bojuka Bog
1 Command Tower
1 Mortuary Mire
1 Rakdos Carnarium
1 Tainted Peak
1 Zhalfirin Void
1 Underdark Rift
14 Swamp
13 Mountain`
  },
  vrondiss: {
    name: 'Draconic Rage',
    commander: 'Vrondiss, Rage of Ancients',
    set: 'Adventures in the Forgotten Realms Commander · 2021',
    colors: ['R', 'G'],
    blurb: 'Dragons that hurt themselves to get bigger. Every point of damage Vrondiss takes leaves a 5/4 behind.',
    decklist: `1 Vrondiss, Rage of Ancients
1 Bogardan Hellkite
1 Demanding Dragon
1 Dragonmaster Outcast
1 Hoard-Smelter Dragon
1 Opportunistic Dragon
1 Scourge of Valkas
1 Shivan Hellkite
1 Skyline Despot
1 Skyship Stalker
1 Taurean Mauler
1 Terror of Mount Velus
1 Thunderbreak Regent
1 Chameleon Colossus
1 Atarka, World Render
1 Anger
1 Dragonlord's Servant
1 Savage Ventmaw
1 Dragonspeaker Shaman
1 Klauth, Unrivaled Ancient
1 Chaos Dragon
1 Vengeful Ancestor
1 Druid of Purification
1 Neverwinter Hydra
1 Dragonborn Champion
1 Wulfgar of Icewind Dale
1 Earth-Cult Elemental
1 Chain Reaction
1 Rishkar's Expertise
1 Shamanic Revelation
1 Rile
1 Cultivate
1 Explore
1 Rampant Growth
1 Magmaquake
1 Spit Flame
1 Decree of Savagery
1 Kindred Summons
1 Return of the Wildspeaker
1 Beast Within
1 Return to Nature
1 Berserker's Frenzy
1 Wild Endeavor
1 Klauth's Will
1 Dragon's Hoard
1 Arcane Signet
1 Commander's Sphere
1 Gruul Signet
1 Heirloom Blade
1 Sol Ring
1 Bag of Tricks
1 Component Pouch
1 Sword of Hours
1 Gratuitous Violence
1 Outpost Siege
1 Warstorm Surge
1 Colossal Majesty
1 Garruk's Uprising
1 Maddening Hex
1 Indomitable Might
1 Barbarian Class
1 Cinder Glade
1 Crucible of the Spirit Dragon
1 Exotic Orchard
1 Game Trail
1 Haven of the Spirit Dragon
1 Mossfire Valley
1 Mosswort Bridge
1 Command Tower
1 Desert
1 Gruul Turf
1 Path of Ancestry
1 Underdark Rift
12 Mountain
15 Forest`
  },
  osgir: {
    name: 'Lorehold Legacies',
    commander: 'Osgir, the Reconstructor',
    set: 'Commander 2021 (Strixhaven) · 2021',
    colors: ['R', 'W'],
    blurb: 'Break your artifacts for value, then exile them from the graveyard and rebuild each one twice.',
    decklist: `1 Osgir, the Reconstructor
1 Digsite Engineer
1 Losheel, Clockwork Scholar
1 Audacious Reshapers
1 Laelia, the Blade Reforged
1 Sun Titan
1 Feldon of the Third Path
1 Hellkite Igniter
1 Hellkite Tyrant
1 Hoard-Smelter Dragon
1 Pia Nalaar
1 Jor Kadeen, the Prevailer
1 Quicksmith Genius
1 Thopter Engineer
1 Combustible Gearhulk
1 Alibou, Ancient Witness
1 Angel of the Ruins
1 Bronze Guardian
1 Ruin Grinder
1 Triplicate Titan
1 Bosh, Iron Golem
1 Duplicant
1 Myr Battlesphere
1 Scrap Trawler
1 Solemn Simulacrum
1 Steel Hellkite
1 Steel Overseer
1 Sanctum Gargoyle
1 Burnished Hart
1 Meteor Golem
1 Pilgrim's Eye
1 Daretti, Scrap Savant
1 Excavation Technique
1 Wake the Past
1 Cleansing Nova
1 Rout
1 Chain Reaction
1 Secret Rendezvous
1 Reconstruct History
1 Rip Apart
1 Faithless Looting
1 Dispatch
1 Return to Dust
1 Boros Charm
1 Archaeomancer's Map
1 Battlemage's Bracers
1 Cursed Mirror
1 Key to the City
1 Sculpting Steel
1 Thousand-Year Elixir
1 Dispeller's Capsule
1 Arcane Signet
1 Boros Locket
1 Commander's Sphere
1 Hedron Archive
1 Ichor Wellspring
1 Mind Stone
1 Mycosynth Wellspring
1 Sol Ring
1 Unstable Obelisk
1 Monologue Tax
1 Darksteel Mutation
1 Battlefield Forge
1 Exotic Orchard
1 Slayers' Stronghold
1 Temple of Triumph
1 Lorehold Campus
1 Study Hall
1 Ancient Den
1 Boros Garrison
1 Command Tower
1 Darksteel Citadel
1 Forgotten Cave
1 Great Furnace
1 Myriad Landscape
1 Phyrexia's Core
1 Rogue's Passage
1 Secluded Steppe
1 Sunhome, Fortress of the Legion
1 Temple of the False God
12 Mountain
8 Plains`
  },
  nghathrod: {
    name: 'Mind Flayarrrs',
    commander: 'Captain N\'ghathrod',
    set: 'Commander Legends: Battle for Baldur\'s Gate · 2022',
    colors: ['U', 'B'],
    blurb: 'Horrors with menace mill whatever they hit, then N\'ghathrod reanimates the best of it on your end step.',
    decklist: `1 Captain N'ghathrod
1 Chasm Skulker
1 Forgotten Creation
1 Grazilaxx, Illithid Scholar
1 Hullbreaker Horror
1 Mind Flayer
1 Overcharged Amalgam
1 Sludge Monster
1 Wharf Infiltrator
1 Dark Hatchling
1 Dross Harvester
1 Guiltfeeder
1 Hunted Horror
1 Nighthowler
1 Nihilith
1 Sewer Nemesis
1 Woe Strider
1 Consuming Aberration
1 Nemesis of Reason
1 Dauthi Horror
1 Dusk Mangler
1 Phyrexian Rager
1 Plague Spitter
1 Ravenous Chupacabra
1 Zellix, Sanity Flayer
1 Aboleth Spawn
1 Grell Philosopher
1 Brainstealer Dragon
1 Uchuulon
1 Phyrexian Revoker
1 Psychosis Crawler
1 Spellskite
1 Fractured Sanity
1 Crippling Fear
1 Hex
1 In Garruk's Wake
1 Feed the Swarm
1 Syphon Mind
1 Extract from Darkness
1 Pull from Tomorrow
1 Curtains' Call
1 Memory Plunder
1 Fact or Fiction
1 Drown in the Loch
1 Psionic Ritual
1 From the Catacombs
1 Arcane Signet
1 Mind Stone
1 Dimir Keyrune
1 Dimir Signet
1 Everflowing Chalice
1 Herald's Horn
1 Lightning Greaves
1 Mindcrank
1 Sol Ring
1 Talisman of Dominance
1 Thought Vessel
1 Leyline of Anticipation
1 Reflections of Littjara
1 Black Market
1 Haunted One
1 Endless Evil
1 Choked Estuary
1 Creeping Tar Pit
1 Darkwater Catacombs
1 Drownyard Temple
1 Exotic Orchard
1 Nephalia Drownyard
1 River of Tears
1 Sunken Hollow
1 Temple of Deceit
1 Command Tower
1 Ash Barrens
1 Dimir Aqueduct
1 Myriad Landscape
1 Path of Ancestry
1 Port of Karfell
1 Rogue's Passage
1 Tainted Isle
1 Temple of the False God
9 Island
11 Swamp`
  },
  greyfax: {
    name: 'Forces of the Imperium',
    commander: 'Inquisitor Greyfax',
    set: 'Warhammer 40,000 Commander · 2022',
    colors: ['W', 'U', 'B'],
    blurb: 'A vigilant white-blue-black army: buff the team, tap down blockers, and draw off a pile of Clues.',
    decklist: `1 Inquisitor Greyfax
1 Bastion Protector
1 Marneus Calgar
1 Celestine, the Living Saint
1 Space Marine Devastator
1 Triumph of Saint Katherine
1 Ultramarines Honour Guard
1 Vexilus Praetor
1 Zephyrim
1 Sister of Silence
1 Vanguard Suppressor
1 Arco-Flagellant
1 Primaris Eliminator
1 Assault Intercessor
1 Callidus Assassin
1 Commissar Severina Raine
1 Company Commander
1 Epistolary Librarian
1 Inquisitor Eisenhorn
1 Neyam Shai Murad
1 Sister Hospitaller
1 Sister Repentia
1 Grey Knight Paragon
1 Space Marine Scout
1 Thunderwolf Cavalry
1 Sanguinary Priest
1 Primaris Chaplain
1 Belisarius Cawl
1 Cybernetica Datasmith
1 Redemptor Dreadnought
1 Sicarian Infiltrator
1 Collective Effort
1 Deploy to the Front
1 Fell the Mighty
1 Hour of Reckoning
1 Launch the Fleet
1 Martial Coup
1 Entrapment Maneuver
1 Utter End
1 Swords to Plowshares
1 Mortify
1 For the Emperor!
1 Exterminatus
1 And They Shall Know No Fear
1 Deny the Witch
1 Everflowing Chalice
1 Mind Stone
1 Skullclamp
1 Sol Ring
1 Talisman of Dominance
1 Talisman of Hierarchy
1 Talisman of Progress
1 Arcane Signet
1 Commander's Sphere
1 The Golden Throne
1 Inquisitorial Rosette
1 Knight Paladin
1 Reaver Titan
1 Thunderhawk Gunship
1 Reconnaissance Mission
1 Defenders of Humanity
1 Birth of the Imperium
1 The Flesh Is Weak
1 Choked Estuary
1 Darkwater Catacombs
1 Exotic Orchard
1 Port Town
1 Prairie Stream
1 Skycloud Expanse
1 Sunken Hollow
1 Arcane Sanctum
1 Ash Barrens
1 Memorial to Glory
1 Command Tower
1 Dismal Backwater
1 Evolving Wilds
1 Path of Ancestry
1 Scoured Barrens
1 Terramorphic Expanse
1 Tranquil Cove
5 Island
7 Swamp
8 Plains`
  }
};
