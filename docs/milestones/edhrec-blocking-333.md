# EDHREC cluster 333 — Blocking restrictions II

Blocking rules that did nothing:
- Khârn the Betrayer: "Khârn the Betrayer attacks or blocks each combat if
  able.";
- Shifting Sliver: "Slivers can't be blocked except by Slivers.";
- Serpent of Yawning Depths: "Krakens, Leviathans, Octopuses, and Serpents
  you control can't be blocked except by Krakens, Leviathans, Octopuses, and
  Serpents.";
- Anzrag, the Quake-Mole: "{3}{R}{R}{G}{G}: Anzrag must be blocked each
  combat this turn if able.";
- The Masamune: "As long as equipped creature is attacking, it has first
  strike and must be blocked if able.";
- The Black Gate: "{1}{B}, {T}: Choose a player with the most life or tied
  for most life. Target creature can't be blocked by creatures that player
  controls this turn.";
- Legion Loyalist's battalion: "creatures you control gain first strike and
  trample until end of turn and can't be blocked by creature tokens this
  turn.", and Frontline Medic's: "creatures you control gain indestructible
  until end of turn.";
- Frontier Warmonger: "Whenever one or more creatures attack one of your
  opponents or a planeswalker they control, those creatures gain menace
  until end of turn.";
- Imotekh the Stormlord: "another target artifact creature you control gets
  +2/+2 and gains menace until end of turn.";
- Secret Tunnel: "This land can't be blocked.";
- Abomination of Llanowar's keyword line "Vigilance; menace".

**Reads.** "Must be blocked if able" is a requirement on the defending
player (CR 509.1c), obeyed by blocking that attacker with at least one
creature. The block plans count it beside "blocks each combat if able" and
Lure, and a refused plan names the attacker. A printed "attacks or blocks
each combat if able" is both requirements. A typed lord's "can't be blocked
except by" reaches every Sliver, or only its controller's Krakens,
Leviathans, Octopuses and Serpents. "As long as equipped creature is
attacking" is a host condition. The Black Gate's player is chosen as it
resolves among those with the most life; an engine seat names an opponent
among them, and the target can't be blocked by that player's creatures this
turn. Battalion is a qualified attack declaration: the creature and at least
two more among the declared attackers. Frontier Warmonger's trigger belongs
to the declaration, and "those creatures" are the attackers aimed at its
controller's opponents. A keyword line split by a semicolon is a keyword
line.

**Validation.** 36 focused tests, most at three engine seats:
- the reads;
- Khârn's required block;
- Shifting Sliver's restriction on every seat's Slivers, and Serpent of
  Yawning Depths' on its controller's Krakens only;
- Anzrag required to be blocked once its ability resolves, and not before;
- The Masamune's attacking host with first strike and a required block;
- The Black Gate: the leader's creatures can't block the target, and a tie
  with an opponent names the opponent;
- Legion Loyalist's battalion: first strike, trample, and no blocks by
  creature tokens;
- Frontline Medic's battalion: indestructible for three attackers, and no
  trigger with one partner;
- Frontier Warmonger's menace on an attack against an opponent, and none on
  an attack against its controller;
- Imotekh's +2/+2 and menace on an Ornithopter;
- Secret Tunnel unblockable;
- a human choosing among the players tied for the most life, and refused an
  empty block against Anzrag.

The browser drive `scripts/drive-keywords-329-333.mjs` adds two flows:
- the human's Grizzly Bears may not block the AI's Muscle Sliver beside
  Shifting Sliver; their own Muscle Sliver may;
- the human's empty block against an Anzrag that must be blocked is
  refused, and their Grizzly Bears blocking it is accepted.

The full suite passes 15,545 tests plus one expected failure across 890 files.
A fresh four-seat Practice game finishes in 142 seconds with zero stalls or
validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,482 to 5,485 served
rows (The Black Gate, Secret Tunnel and Anzrag, the Quake-Mole); the fixed top
1,000, the presets and the supplied corpus are unchanged. The top 5,000 goes
from 4,250 to 4,256 executable buckets and from 8,578 to 8,589 served rows.

The Masamune's quoted second ability is not served, so the report still
counts its attacking line as partly dead with the card. Also not yet
served: Khârn's Sigil of Corruption and The Betrayer, Imotekh's Phaeron,
Abomination of Llanowar's count, Neyith of the Dire Hunt's pay gate with a
targeted payoff, Secret Tunnel's two targets that share a creature type,
Rikku's counters trigger and its counter move, Skrelv's chosen color,
Archangel of Tithes' block tax while attacking and Brave the Sands' extra
block.

This is the fifth cluster toward 0.70.0. Arbitrary valid Commander deck
support remains in progress.
