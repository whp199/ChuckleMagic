# 0.63.0 — Reflexes and Radiation

Five Commander rules clusters serve rows that did nothing before. Some were
wrong rather than missing:
- "Whenever you discard one or more cards" triggered once for each card
  discarded, not once for the discard;
- every "When you do" outside Kroxa's graveyard gate was dead;
- energy, experience and rad counters were invisible at the table.

## 294 — Reflexive triggers after a sacrifice or a discard

A reflexive ability ("When you do, …", CR 603.12) triggers once the
sacrifice or discard before it is done. It has the same source and
controller, goes on the stack with that resolution's other triggers, and is
aimed there; "that creature" is the sacrificed one as it last existed. The
sacrifice gate now works on an activation as on a trigger, names any type or
its own permanent, and lets an instruction printed first happen before the
choice. Served: **Grist, the Hunger Tide**'s −2, **Sorin, Imperious
Bloodlord**'s +1, **Ziatora, the Incinerator**, **Minsc & Boo, Timeless
Heroes**' −2 (with its Hamster's draw), **Eden, Seat of the Sanctum**,
**Inti, Seneschal of the Sun** and **The Restoration of Eiganjo**; a capped
graveyard return may enter tapped (**Helping Hand**).

## 295 — Discard batches and the next end step

Every discard path (a spell's or ability's, a cost's, the cleanup step's, a
human's pick and an engine seat's) raises one event per player for the
whole discard, with how many cards; "that much" and "that many" read it
(**Magmakin Artillerist**, **Cryptcaller Chariot**, **Inti**'s second
ability). "Until your next end step" closes as its player's next end step
begins (**Inti**, **Haste Magic**).

## 296 — Reflexive triggers after a payment or an instruction

"You may pay {X}" and "any amount of {R}" ask the human how much; "you may
pay {E}{E}{E}" asks whether. An engine seat pays the most it can when the
payoff would find a target. X and "that much" are the amount paid
(**Electro, Assaulting Battery**, **Leyline Tyrant**, **Guide of Souls**).
A may's payoff triggers once its instruction did something (**Generous
Plunderer**, **The Balrog of Moria**); after a mandatory instruction it
always does (**Ajani, Nacatl Avenger**'s 0, **Earthbender Ascension**).
"When you do, if …" is an intervening if. Counters of several kinds named
once go on one target (**Qarsi Revenant**, **Kheru Goldkeeper**).

## 297 — Rad counters

A player's rad counters trigger as their precombat main phase begins. The
trigger mills that many cards, and each nonland card milled costs 1 life and
a rad counter. Served: **The Wise Mothman**, **Mirelurk Queen**, **Feral
Ghoul**, **Screeching Scorchbeast**, **Tato Farmer**'s landfall, **Glowing
One**, **Nuclear Fallout** and **Struggle for Project Purity**'s Enclave.
"Whenever one or more nonland cards are milled" triggers, and each player's
energy, experience and rad counters show on their plate.

## 298 — Courts and the monarch

A monarch branch that restates the base instruction with a new number or
destination is that instruction, at the announced target (**Court of
Ire**'s 7, **Court of Ardenvale**'s return to the battlefield). Also served:
**Court of Garenbrig**'s distribution among up to two creatures, then the
monarch's doubling; **Aragorn, King of Gondor**'s "can't block" for one
creature or, for the monarch, all; and **Forth Eorlingas!**'s crown for the
turn's combat damage.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 24 tests for reflexive triggers after a sacrifice or a discard;
- 16 for discard batches and the next end step;
- 24 for reflexive triggers after a payment or an instruction;
- 20 for rad counters;
- 17 for the Courts and the monarch.

The browser driver `scripts/drive-keywords-294-298.mjs` (scenario
`keywords-294-298`) plays ten flows through the table:
- Grist's −2 sacrificing the Elves for the AI's Hill Giant;
- Eden's mill, its own sacrifice, and a Hill Giant card back to hand;
- Magmakin Artillerist's one trigger for Faithless Looting's two discards;
- Inti's discard as the human attacks: the reflexive counter, and a card
  playable until their next end step;
- Electro's {X} = 3 for the AI2 seat the human chooses;
- Guide of Souls' three energy for counters and an Angel;
- three rad counters milling at the human's precombat main phase;
- Mirelurk Queen's two rad counters for the player the human chooses;
- Court of Garenbrig's two creatures, doubled for the monarch human;
- Court of Ire's 7 at the monarch human's upkeep.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,834 tests plus one expected failure across 855 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.62.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,735 → 2,739 of 3,000 | 5,389 → 5,400 of 5,907 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 299/310, unchanged | 551/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,088 to
4,104 executable buckets and from 8,261 to 8,296 served rows.

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- divided damage beyond triggers (Fire Covenant, Fireball, Inferno Titan's
  "one, two, or three targets", Magma Opus);
- Caesar, Legion's Emperor's reflexive modes, the d20 reflexive abilities
  (Ancient Bronze and Brass Dragons) and Swashbuckler Extraordinaire;
- Court of Cunning, Court of Locthwain and Court of Vantress; goad's other
  forms (Bothersome Quasit, Agitator Ant, The Sound of Drums).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 299–303.
