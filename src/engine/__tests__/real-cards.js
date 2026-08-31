// Real Scryfall card data, embedded verbatim.
//
// 0.7.9 — this file exists because `.scryfall-cache/` is GITIGNORED. Six test
// files added in this release read their fixtures out of that directory at run
// time, which works locally and fails in CI with ENOENT — the tag build caught
// it and the suite had been green on every local run. Real oracle text is
// non-negotiable in this project (a fixture written from memory reproduces the
// assumption, not the card), so the text moves HERE rather than the rule being
// relaxed.
//
// Regenerate with scripts/verify-oracle.mjs against the live cache; every field
// below was copied from it, not typed.

export const REAL_CARDS = {
  "reanimate": {
    "name": "Reanimate",
    "type_line": "Sorcery",
    "oracle_text": "Put target creature card from a graveyard onto the battlefield under your control. You lose life equal to that card's mana value.",
    "mana_cost": "{B}",
    "keywords": [],
    "cmc": 1
  },
  "molten gatekeeper": {
    "name": "Molten Gatekeeper",
    "type_line": "Artifact Creature — Golem",
    "oracle_text": "Whenever another creature you control enters, this creature deals 1 damage to each opponent.\nUnearth {R} ({R}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)",
    "mana_cost": "{2}{R}",
    "keywords": [
      "Unearth"
    ],
    "cmc": 3,
    "power": "2",
    "toughness": "3"
  },
  "archon of cruelty": {
    "name": "Archon of Cruelty",
    "type_line": "Creature — Archon",
    "oracle_text": "Flying\nWhenever this creature enters or attacks, target opponent sacrifices a creature or planeswalker of their choice, discards a card, and loses 3 life. You draw a card and gain 3 life.",
    "mana_cost": "{6}{B}{B}",
    "keywords": [
      "Flying"
    ],
    "cmc": 8,
    "power": "6",
    "toughness": "6"
  },
  "blackblade reforged": {
    "name": "Blackblade Reforged",
    "type_line": "Legendary Artifact — Equipment",
    "oracle_text": "Equipped creature gets +1/+1 for each land you control.\nEquip legendary creature {3}\nEquip {7}",
    "mana_cost": "{2}",
    "keywords": [
      "Equip"
    ],
    "cmc": 2
  },
  "grizzly bears": {
    "name": "Grizzly Bears",
    "type_line": "Creature — Bear",
    "oracle_text": "",
    "mana_cost": "{1}{G}",
    "keywords": [],
    "cmc": 2,
    "power": "2",
    "toughness": "2"
  },
  "sol ring": {
    "name": "Sol Ring",
    "type_line": "Artifact",
    "oracle_text": "{T}: Add {C}{C}.",
    "mana_cost": "{1}",
    "keywords": [],
    "cmc": 1
  },
  "priest of fell rites": {
    "name": "Priest of Fell Rites",
    "type_line": "Creature — Human Warlock",
    "oracle_text": "{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B} ({3}{W}{B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)",
    "mana_cost": "{W}{B}",
    "keywords": [
      "Unearth"
    ],
    "cmc": 2,
    "power": "2",
    "toughness": "2"
  },
  "outpost siege": {
    "name": "Outpost Siege",
    "type_line": "Enchantment",
    "oracle_text": "As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.",
    "mana_cost": "{3}{R}",
    "keywords": [],
    "cmc": 4
  },
  "cityscape leveler": {
    "name": "Cityscape Leveler",
    "type_line": "Artifact Creature — Construct",
    "oracle_text": "Trample\nWhen you cast this spell and whenever this creature attacks, destroy up to one target nonland permanent. Its controller creates a tapped Powerstone token.\nUnearth {8}",
    "mana_cost": "{8}",
    "keywords": [
      "Unearth",
      "Trample"
    ],
    "cmc": 8,
    "power": "8",
    "toughness": "8"
  },
  "unburial rites": {
    "name": "Unburial Rites",
    "type_line": "Sorcery",
    "oracle_text": "Return target creature card from your graveyard to the battlefield.\nFlashback {3}{W} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    "mana_cost": "{4}{B}",
    "keywords": [
      "Flashback"
    ],
    "cmc": 5
  },
  "island": {
    "name": "Island",
    "type_line": "Basic Land — Island",
    "oracle_text": "({T}: Add {U}.)",
    "mana_cost": "",
    "keywords": [],
    "cmc": 0
  },
  "xander's lounge": {
    "name": "Xander's Lounge",
    "type_line": "Land — Island Swamp Mountain",
    "oracle_text": "({T}: Add {U}, {B}, or {R}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
    "mana_cost": "",
    "keywords": [
      "Cycling"
    ],
    "cmc": 0
  },
  "faithless looting": {
    "name": "Faithless Looting",
    "type_line": "Sorcery",
    "oracle_text": "Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    "mana_cost": "{R}",
    "keywords": [
      "Flashback"
    ],
    "cmc": 1
  },
  "breach the multiverse": {
    "name": "Breach the Multiverse",
    "type_line": "Sorcery",
    "oracle_text": "Each player mills ten cards. For each player, choose a creature or planeswalker card in that player's graveyard. Put those cards onto the battlefield under your control. Then each creature you control becomes a Phyrexian in addition to its other types.",
    "mana_cost": "{5}{B}{B}",
    "keywords": [
      "Mill"
    ],
    "cmc": 7
  },
  "weatherlight": {
    "name": "Weatherlight",
    "type_line": "Legendary Artifact — Vehicle",
    "oracle_text": "Flying\nWhenever Weatherlight deals combat damage to a player, look at the top five cards of your library. You may reveal a historic card from among them and put it into your hand. Put the rest on the bottom of your library in a random order. (Artifacts, legendaries, and Sagas are historic.)\nCrew 3",
    "mana_cost": "{4}",
    "keywords": [
      "Flying",
      "Crew"
    ],
    "cmc": 4,
    "power": "4",
    "toughness": "5"
  },
  "phyrexian revoker": {
    "name": "Phyrexian Revoker",
    "type_line": "Artifact Creature — Phyrexian Horror",
    "oracle_text": "As this creature enters, choose a nonland card name.\nActivated abilities of sources with the chosen name can't be activated.",
    "mana_cost": "{2}",
    "keywords": [],
    "cmc": 2,
    "power": "2",
    "toughness": "1"
  },
  "zagoth triome": {
    "name": "Zagoth Triome",
    "type_line": "Land — Swamp Forest Island",
    "oracle_text": "({T}: Add {B}, {G}, or {U}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
    "mana_cost": "",
    "keywords": [
      "Cycling"
    ],
    "cmc": 0
  },
  "watery grave": {
    "name": "Watery Grave",
    "type_line": "Land — Island Swamp",
    "oracle_text": "({T}: Add {U} or {B}.)\nAs this land enters, you may pay 2 life. If you don't, it enters tapped.",
    "mana_cost": "",
    "keywords": [],
    "cmc": 0
  },
  "overlord of the balemurk": {
    "name": "Overlord of the Balemurk",
    "type_line": "Enchantment Creature — Avatar Horror",
    "oracle_text": "Impending 5—{1}{B} (If you cast this spell for its impending cost, it enters with five time counters and isn't a creature until the last is removed. At the beginning of your end step, remove a time counter from it.)\nWhenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.",
    "mana_cost": "{3}{B}{B}",
    "keywords": [
      "Impending",
      "Mill"
    ],
    "cmc": 5,
    "power": "5",
    "toughness": "5"
  },
  "savai triome": {
    "name": "Savai Triome",
    "type_line": "Land — Mountain Plains Swamp",
    "oracle_text": "({T}: Add {R}, {W}, or {B}.)\nThis land enters tapped.\nCycling {3} ({3}, Discard this card: Draw a card.)",
    "mana_cost": "",
    "keywords": [
      "Cycling"
    ],
    "cmc": 0
  },
  "momentary blink": {
    "name": "Momentary Blink",
    "type_line": "Instant",
    "oracle_text": "Exile target creature you control, then return it to the battlefield under its owner's control.\nFlashback {3}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    "mana_cost": "{1}{W}",
    "keywords": [
      "Flashback"
    ],
    "cmc": 2
  },
  "zombify": {
    "name": "Zombify",
    "type_line": "Sorcery",
    "oracle_text": "Return target creature card from your graveyard to the battlefield.",
    "mana_cost": "{3}{B}",
    "keywords": [],
    "cmc": 4
  },
  "serra's emissary": {
    "name": "Serra's Emissary",
    "type_line": "Creature — Angel",
    "oracle_text": "Flying\nAs this creature enters, choose a card type.\nYou and creatures you control have protection from the chosen card type.",
    "mana_cost": "{4}{W}{W}{W}",
    "keywords": [
      "Flying"
    ],
    "cmc": 7,
    "power": "7",
    "toughness": "7"
  },
  "sewer nemesis": {
    "name": "Sewer Nemesis",
    "type_line": "Creature — Horror",
    "oracle_text": "As this creature enters, choose a player.\nSewer Nemesis's power and toughness are each equal to the number of cards in the chosen player's graveyard.\nWhenever the chosen player casts a spell, that player mills a card.",
    "mana_cost": "{3}{B}",
    "keywords": [
      "Mill"
    ],
    "cmc": 4,
    "power": "*",
    "toughness": "*"
  },
  "underground mortuary": {
    "name": "Underground Mortuary",
    "type_line": "Land — Swamp Forest",
    "oracle_text": "({T}: Add {B} or {G}.)\nThis land enters tapped.\nWhen this land enters, surveil 1. (Look at the top card of your library. You may put it into your graveyard.)",
    "mana_cost": "",
    "keywords": [
      "Surveil"
    ],
    "cmc": 0
  },
  "ignite the future": {
    "name": "Ignite the Future",
    "type_line": "Sorcery",
    "oracle_text": "Exile the top three cards of your library. Until the end of your next turn, you may play those cards. If this spell was cast from a graveyard, you may play cards this way without paying their mana costs.\nFlashback {7}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)",
    "mana_cost": "{3}{R}",
    "keywords": [
      "Flashback"
    ],
    "cmc": 4
  },
  "cavern of souls": {
    "name": "Cavern of Souls",
    "type_line": "Land",
    "oracle_text": "As this land enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can't be countered.",
    "mana_cost": "",
    "keywords": [],
    "cmc": 0
  },
  "dimir signet": {
    "name": "Dimir Signet",
    "type_line": "Artifact",
    "oracle_text": "{1}, {T}: Add {U}{B}.",
    "mana_cost": "{2}",
    "keywords": [],
    "cmc": 2
  },
  "mind's eye": {
    "name": "Mind's Eye",
    "type_line": "Artifact",
    "oracle_text": "Whenever an opponent draws a card, you may pay {1}. If you do, draw a card.",
    "mana_cost": "{5}",
    "keywords": [],
    "cmc": 5
  },
  "creeping tar pit": {
    "name": "Creeping Tar Pit",
    "type_line": "Land",
    "oracle_text": "This land enters tapped.\n{T}: Add {U} or {B}.\n{1}{U}{B}: Until end of turn, this land becomes a 3/2 blue and black Elemental creature. It's still a land. It can't be blocked this turn.",
    "mana_cost": "",
    "keywords": [],
    "cmc": 0
  },
  "psychosis crawler": {
    "name": "Psychosis Crawler",
    "type_line": "Artifact Creature — Phyrexian Horror",
    "oracle_text": "Psychosis Crawler's power and toughness are each equal to the number of cards in your hand.\nWhenever you draw a card, each opponent loses 1 life.",
    "mana_cost": "{5}",
    "keywords": [],
    "cmc": 5,
    "power": "*",
    "toughness": "*"
  },
  "geth's grimoire": {
    "name": "Geth's Grimoire",
    "type_line": "Artifact — Book",
    "oracle_text": "Whenever an opponent discards a card, you may draw a card.",
    "mana_cost": "{4}",
    "keywords": [],
    "cmc": 4
  },
  "cyberdrive awakener": {
    "name": "Cyberdrive Awakener",
    "type_line": "Artifact Creature — Construct",
    "oracle_text": "Flying\nOther artifact creatures you control have flying.\nWhen this creature enters, each noncreature artifact you control becomes a 4/4 artifact creature until end of turn.",
    "mana_cost": "{5}{U}",
    "keywords": [
      "Flying"
    ],
    "cmc": 6,
    "power": "4",
    "toughness": "4"
  },

  // 0.7.15 ZG — the fifteen cards this milestone's death-observer guard is
  // built on. They live HERE for the reason this whole file exists: the first
  // cut of `zg-compound-self-dies.test.js` read them out of `.scryfall-cache`
  // at run time, which was green on every local run and took the RELEASE TAG
  // BUILD down with ENOENT — the same failure, caught the same way, as the six
  // files that created this file in 0.7.9. Copied from the cache, not typed.
  "ashen rider": {
    "name": "Ashen Rider",
    "type_line": "Creature — Archon",
    "oracle_text": "Flying\nWhen this creature enters or dies, exile target permanent.",
    "mana_cost": "{4}{W}{W}{B}{B}",
    "keywords": [
        "Flying"
    ],
    "cmc": 8,
    "power": "5",
    "toughness": "5"
  },
  "stitcher's supplier": {
    "name": "Stitcher's Supplier",
    "type_line": "Creature — Zombie",
    "oracle_text": "When this creature enters or dies, mill three cards. (Put the top three cards of your library into your graveyard.)",
    "mana_cost": "{B}",
    "keywords": [
        "Mill"
    ],
    "cmc": 1,
    "power": "1",
    "toughness": "1"
  },
  "rancor": {
    "name": "Rancor",
    "type_line": "Enchantment — Aura",
    "oracle_text": "Enchant creature\nEnchanted creature gets +2/+0 and has trample.\nWhen this Aura is put into a graveyard from the battlefield, return it to its owner's hand.",
    "mana_cost": "{G}",
    "keywords": [
        "Enchant"
    ],
    "cmc": 1
  },
  "audacity": {
    "name": "Audacity",
    "type_line": "Enchantment — Aura",
    "oracle_text": "Enchant creature\nEnchanted creature gets +2/+0 and has trample. (It can deal excess combat damage to the player or planeswalker it's attacking.)\nWhen this Aura is put into a graveyard from the battlefield, draw a card.",
    "mana_cost": "{G}",
    "keywords": [
        "Enchant"
    ],
    "cmc": 1
  },
  "ichor wellspring": {
    "name": "Ichor Wellspring",
    "type_line": "Artifact",
    "oracle_text": "When this artifact enters or is put into a graveyard from the battlefield, draw a card.",
    "mana_cost": "{2}",
    "keywords": [],
    "cmc": 2
  },
  "mycosynth wellspring": {
    "name": "Mycosynth Wellspring",
    "type_line": "Artifact",
    "oracle_text": "When this artifact enters or is put into a graveyard from the battlefield, you may search your library for a basic land card, reveal it, put it into your hand, then shuffle.",
    "mana_cost": "{2}",
    "keywords": [],
    "cmc": 2
  },
  "chaos defiler": {
    "name": "Chaos Defiler",
    "type_line": "Artifact Creature — Demon Construct",
    "oracle_text": "Trample\nBattle Cannon — When this creature enters or dies, for each opponent, choose a nonland permanent that player controls. Destroy one of them chosen at random.",
    "mana_cost": "{3}{B}{R}",
    "keywords": [
        "Battle Cannon",
        "Trample"
    ],
    "cmc": 5,
    "power": "5",
    "toughness": "4"
  },
  "sister repentia": {
    "name": "Sister Repentia",
    "type_line": "Creature — Human Warrior",
    "oracle_text": "Martyrdom — When this creature dies, you gain 2 life and draw two cards.\nMiracle {W}{B} (You may cast this card for its miracle cost when you draw it if it's the first card you drew this turn.)",
    "mana_cost": "{3}{W}{B}",
    "keywords": [
        "Miracle",
        "Martyrdom"
    ],
    "cmc": 5,
    "power": "5",
    "toughness": "1"
  },
  "flayer of the hatebound": {
    "name": "Flayer of the Hatebound",
    "type_line": "Creature — Devil",
    "oracle_text": "Undying (When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield under its owner's control with a +1/+1 counter on it.)\nWhenever this creature or another creature enters from your graveyard, that creature deals damage equal to its power to any target.",
    "mana_cost": "{5}{R}",
    "keywords": [
        "Undying"
    ],
    "cmc": 6,
    "power": "4",
    "toughness": "2"
  },
  "scrapyard recombiner": {
    "name": "Scrapyard Recombiner",
    "type_line": "Artifact Creature — Construct",
    "oracle_text": "Modular 2 (This creature enters with two +1/+1 counters on it. When it dies, you may put its +1/+1 counters on target artifact creature.)\n{T}, Sacrifice an artifact: Search your library for a Construct card, reveal it, put it into your hand, then shuffle.",
    "mana_cost": "{3}",
    "keywords": [
        "Modular"
    ],
    "cmc": 3,
    "power": "0",
    "toughness": "0"
  },
  "haunted one": {
    "name": "Haunted One",
    "type_line": "Legendary Enchantment — Background",
    "oracle_text": "Commander creatures you own have \"Whenever this creature becomes tapped, it and other creatures you control that share a creature type with it each get +2/+0 and gain undying until end of turn.\" (When a creature with undying dies, if it had no +1/+1 counters on it, return it to the battlefield under its owner's control with a +1/+1 counter on it.)",
    "mana_cost": "{2}{B}",
    "keywords": [],
    "cmc": 3
  },
  "scrap trawler": {
    "name": "Scrap Trawler",
    "type_line": "Artifact Creature — Construct",
    "oracle_text": "Whenever this creature dies or another artifact you control is put into a graveyard from the battlefield, return to your hand target artifact card in your graveyard with lesser mana value.",
    "mana_cost": "{3}",
    "keywords": [],
    "cmc": 3,
    "power": "3",
    "toughness": "2"
  },
  "assault intercessor": {
    "name": "Assault Intercessor",
    "type_line": "Creature — Astartes Warrior",
    "oracle_text": "First strike, menace\nChainsword — Whenever a creature an opponent controls dies, that player loses 2 life.",
    "mana_cost": "{1}{W}{B}",
    "keywords": [
        "First strike",
        "Menace",
        "Chainsword"
    ],
    "cmc": 3,
    "power": "3",
    "toughness": "2"
  },
  "poison-tip archer": {
    "name": "Poison-Tip Archer",
    "type_line": "Creature — Elf Archer",
    "oracle_text": "Reach (This creature can block creatures with flying.)\nDeathtouch (Any amount of damage this deals to a creature is enough to destroy it.)\nWhenever another creature dies, each opponent loses 1 life.",
    "mana_cost": "{2}{B}{G}",
    "keywords": [
        "Reach",
        "Deathtouch"
    ],
    "cmc": 4,
    "power": "2",
    "toughness": "3"
  },
  "sanguinary priest": {
    "name": "Sanguinary Priest",
    "type_line": "Creature — Astartes Cleric",
    "oracle_text": "Lifelink\nBlood Chalice — Whenever another creature you control dies, this creature deals 1 damage to any target.",
    "mana_cost": "{3}{B}",
    "keywords": [
        "Lifelink",
        "Blood Chalice"
    ],
    "cmc": 4,
    "power": "2",
    "toughness": "4"
  }
};

/** A battlefield/zone-ready card object built from the real data. */
export const realCard = (key, over = {}) => {
  const c = REAL_CARDS[key];
  if (!c) throw new Error(`no embedded fixture for "` + key + `" — add it from .scryfall-cache`);
  return {
    instanceId: over.instanceId || ("fx_" + key.replace(/\W/g, "")),
    owner: over.owner || "player",
    name: c.name,
    typeLine: c.type_line,
    rulesText: c.oracle_text || "",
    manaCost: c.mana_cost || "",
    keywords: c.keywords || [],
    cmc: c.cmc || 0,
    power: c.power,
    toughness: c.toughness,
    loyalty: c.loyalty,
    counters: {},
    ...over
  };
};
