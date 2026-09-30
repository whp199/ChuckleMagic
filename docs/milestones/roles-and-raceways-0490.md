# 0.49.0 — Roles and Raceways

Five Commander rules clusters serve a planeswalker's "−X" abilities, Role
tokens, exhaust, speed, ravenous and training. Three of them also close bugs
where a printed rule was silently ignored:
- exhaust abilities could be activated every turn;
- "Max speed" abilities worked at any speed;
- ravenous creatures entered as 0/0 and died.

Together the clusters cover about 150 Commander-legal cards.

## 229 — X loyalty abilities

A planeswalker's "−X:" line is a loyalty ability: the activator names X, up to
the walker's loyalty, and the cost removes that much. The human names it in a
loyalty prompt, a model seat passes `xValue` (its ability list says so), and
the practice AI aims lethal damage or picks the sweep that helps it most. The
X reaches damage, Ugin's colored exile, "mills three times X", Kasmina's
Fractal (which enters with its counters), stun counters and Tezzeret the
Seeker's search.

## 230 — Role tokens

The seven Role tokens are game-defined Aura tokens, created attached to the
ability's target, to "it" (its target or the creature that entered), or to
each creature of a "for each". A player keeps only their newest Role on a
permanent. Wicked Role's graveyard trigger and Young Hero Role's attack
counter work. A Role sentence that would need a second target stays unread
rather than landing on the wrong creature.

## 231 — Exhaust

An exhaust ability is activated once per object; before, the "Exhaust —"
word was dropped and the ability could be used every turn. The card menu
labels it and disables it once spent. Boom Scholar discounts other
permanents' exhaust abilities, and Elvish Refueler lets its controller reuse
one spent exhaust ability on each of their turns.

## 232 — Speed

Each seat has a speed. Start your engines! starts it at 1, and an opponent's
life loss on the seat's turn raises it once a turn, to 4. "Max speed —"
abilities need speed 4, whether static, activated, mana, triggered, a
discount or a draw replacement. Several of them used to work at any speed
(Muraganda Raceway's {C}{C}, Racers' Scoreboard's discount). Samut, the
Driving Force reads "your speed". The scoreboard shows each seat's speed,
and the model seats are told it.

## 233 — Ravenous and training

A ravenous creature enters with X +1/+1 counters, the cast's X, and draws a
card when X was 5 or more; before, a Tervigon cast for X = 5 entered as a 0/0
and died. Training puts a +1/+1 counter on a creature that attacks beside a
creature with greater power, including Torens's tokens.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats: 21 tests for X loyalty, 20 for Role
tokens, 13 for exhaust, 14 for speed and 12 for ravenous and training. The
browser driver `scripts/drive-keywords-229-233.mjs` (scenario
`keywords-229-233`) covers all five clusters through the table:
- Chandra Nalaar's −X, with X = 2, killing the Grizzly Bears;
- Monstrous Rage's Monster Role, replaced by Royal Treatment's Royal Role;
- Greenbelt Guardian's exhaust, disabled once spent;
- Muraganda Raceway's speed on the scoreboard, raised by combat damage;
- Tervigon cast for X = 5, and Hopeful Initiate training.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 13,492 tests plus one expected failure across 760 files.
Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

All four coverage comparisons with 0.48.0 have no card or ability
regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 988/1,000, unchanged | 1,808/1,822, unchanged |
| Top 3,000 | 2,662/3,000, unchanged | 5,253 → 5,258 of 5,911 |
| Presets | 546/553, unchanged | 986/993, unchanged |
| Supplied corpus | 298/310, unchanged | 547/584, unchanged |

In the top 3,000, Ugin, the Spirit Dragon, Tezzeret the Seeker, Muraganda
Raceway, Amonkhet Raceway and Jacked Rabbit gain rows. Most cards these
clusters serve rank below the audited top 3,000; measured on their own:
- nine of the 17 X-loyalty walkers' −X rows execute;
- 27 of the 38 Role cards execute;
- 29 of the 36 exhaust cards execute;
- 32 of the 40 speed cards execute;
- all 23 ravenous and training cards execute.

## Rules references and remaining scope

Behavior follows the Comprehensive Rules for loyalty abilities (606), X
(107.3) and replacement effects (614).

Not yet served:
- X damage split among several targets (Chandra, Hope's Beacon; Jeska;
  Huatli), and −X from a graveyard or exile (Sorin, Vengeful Bloodlord;
  Tamiyo; Ashiok);
- a Role beside a second target (Shatter the Oath, Cut In), and a Role behind
  "you may pay … when you do";
- exhaust effects the compiler does not read (Riverchurn Monument, Mindspring
  Merfolk);
- "where X is your speed" outside statics and cost (The Speed Demon), and
  Hazoret's max-speed attack restriction;
- "whenever this creature trains", living metal, mutate, saddle, craft and
  cipher.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 234–238.
