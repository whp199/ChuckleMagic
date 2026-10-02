# 0.54.0 — Maps and Manacles

Five Commander rules clusters cover about 400 Commander-legal cards. They
serve explore and its Map tokens, three counter keywords, the Auras that
lock a creature down, three combat keywords, and exert, unleash and
scavenge. Several close gaps where a printed rule did nothing at all:
- an Aura's "Enchanted creature can't attack or block" (Pacifism and over a
  hundred others) was never enforced: the creature attacked, blocked,
  activated its abilities and untapped as usual. The practice AI even put
  a Pacifism on its own creature when no opponent had one;
- a bloodthirst creature never got its counters;
- a "Return this card from your graveyard" ability could not count for its
  card in the coverage report.

## 249 — Explore

One explore is one engine step: the top card is revealed, a land goes to
the hand, and otherwise the creature gets a +1/+1 counter. Its controller
then keeps the card on top or puts it into the graveyard. A human is asked
by name; an engine seat keeps a card it could cast soon. These read:
- every printed form, including "then it explores again", "X times",
  "target creature you control explores" and Hakbal's "each Merfolk";
- Topography Tracker's doubling and Twists and Turns' scry first;
- "Whenever a creature you control explores", with its land and nonland
  forms.

The Map token is predefined. 47 of the 53 explore cards execute (6
before).

## 250 — Bloodthirst, bolster and support

**Bloodthirst** adds its counters as the creature enters, from the turn's
record of damage dealt to opponents: N counters if any opponent was dealt
damage, or one per point for bloodthirst X. Bloodlord of Vaasgoth's
granted bloodthirst is added on top.

**Bolster** puts its counters on the creature with the least toughness,
chosen as it happens. A human picks between tied creatures, and anything
else the effect does waits for the answer.

**Support** puts a counter on each of up to N other target creatures. A
support spell's other instructions happen after the counters.

Also read: Skarrgan Firebird's damage condition, "Creatures with power less
than this creature's power can't block it", Rabble-Rouser, Gristleback,
Generous Patron and the "with a +1/+1 counter on it" mass effects.

19 of 23 bloodthirst (0 before), 21 of 24 bolster (2) and 15 of 19 support
(2) cards execute.

## 251 — The Aura locks

The statics scan now puts an Aura's lock on its host, any permanent:
- "can't attack or block", "can't attack" and "can't block";
- "its activated abilities can't be activated", with "unless they're mana
  abilities" and Serra Bestiary's "with {T} in their costs";
- "doesn't untap during its controller's untap step", with its counter and
  monarch conditions.

Combat, every activation boundary, the mana solver and the untap step
respect it. Also read: "Exile enchanted creature" (even after the Aura was
sacrificed to pay for it), "Return this Aura to its owner's hand", and the
upkeep "sacrifice this Aura unless you pay". A lock Aura now goes only on an
opponent's creature, and the AI holds it otherwise. 104 of the 115 Auras
with these locks now execute.

## 252 — Bushido, flanking and renown

- **Bushido** pumps the creature when it blocks or becomes blocked.
- **Flanking** gives each blocker without flanking -1/-1. Each blocker's
  block event is now seen by the attacker it blocks; Acolyte of the Inferno
  uses the same event to deal 2 damage to each of its blockers.
- **Renown** puts its counters on the creature the first time it connects
  with a player and marks it renowned. "Becomes renowned" triggers, "if it's
  renowned" conditions and "as long as this creature is renowned" statics
  read the mark.

35 of 37 bushido (10 before), 27 of 29 flanking (10) and 20 of 20 renown
(3) cards execute.

## 253 — Exert, unleash and scavenge

- **Exert**, in its plain "You may exert this creature as it attacks. When
  you do, …" form, joins Combat Celebrant's. Its payoff applies to the
  exerted creature, and "whenever you exert a creature" triggers.
- **Unleash** is asked as the creature enters, through riot's entry choice.
  An unleashed creature can't block while it has a +1/+1 counter.
- **Scavenge** exiles the card from the graveyard at sorcery speed. It
  puts counters equal to the card's own power on a target creature.

36 of 36 exert (11 before), 12 of 14 unleash (2) and 14 of 14 scavenge (2)
cards execute.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 7 tests for explore;
- 18 for bloodthirst, bolster and support;
- 10 for the Aura locks;
- 12 for bushido, flanking and renown;
- 14 for exert, unleash and scavenge.

The browser driver `scripts/drive-keywords-249-253.mjs` (scenario
`keywords-249-253`) covers all five clusters through the table:
- Cenote Scout's explore choice;
- Stormblood Berserker entering with its bloodthirst counters after a
  Shock;
- Dromoka's Gift's bolster choice between tied creatures;
- Aerie Auxiliary's support targets;
- Pacifism keeping the AI's Serra Angel from blocking;
- Goblin Glory Chaser becoming renowned;
- Dreg Mangler scavenged from the graveyard;
- Rakdos Cackler's "unleash?" choice.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,184 tests plus one expected failure across 810 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.53.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988 → 989 of 1,000 | 1,811/1,822, unchanged |
| Top 3,000 | 2,674 → 2,677 of 3,000 | 5,267 → 5,269 of 5,910 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547 → 548 of 584 |

Most cards these clusters serve rank below the top 3,000. There, Get Lost's
Map tokens, Reassembling Skeleton's graveyard return and Together
Forever's support now execute. In the supplied corpus, Wingspan Stride's
"Return this Aura to its owner's hand" is served.

## Remaining scope

Not yet served, among others:
- the paid Aura locks ("unless its controller pays {3}") and their escape
  options (Lost in Thought, Volrath's Curse);
- support X, bushido and unleash as grants, Glorybringer's targeted exert
  payoff, and the "Exert this creature:" activations;
- Worldwalker Helm's extra Map, Storm Fleet Negotiator's parley and
  Indoraptor's enrage.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 254–258.
