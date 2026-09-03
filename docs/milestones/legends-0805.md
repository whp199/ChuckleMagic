# 0.8.5 — "Legends"

**Tagged 2026-09-03.** Four reports from two 0.8.4 games, each fixed and
adversarially verified before it landed, plus the gate that caught the
fix's own side effect. Prefix S19. The seat-model waves 0 and 1 (untagged,
no behaviour change for the two-player game beyond one accepted log line)
ship in this tag as well.

## The legend rule (CR 704.5j)

The engine never had one: two token copies of the opponent's legendary
commander (Esix's replacement copied it, Parallel Lives doubled it) stayed
on the battlefield together. Now a state-based action inside the existing
fixed-point sweep groups each player's legendary permanents by exact name.
An AI seat keeps by a stated policy (the card over a token copy, its own
over a stolen one, the most counters, the most attachments, untapped, not
summoning-sick, then the newest). The human is asked through a card pick
whenever the duplicates differ in anything at all — marked damage, combat
status, a chosen colour — and only two objects identical in every field but
their identity are settled without a question, keeping the newest. The rest
leave through the same departure funnel as a toughness death; tokens cease
to exist. The pick survives a save and the mirror, and a second name group
asked in the same sweep is logged once.

## Mana multipliers and land echoes

"If you tap a permanent for mana, it produces three times as much of that
mana instead." Nyxbloom Ancient resolved and did nothing; the report listed
it among the cards with no rung at all. A static now stamps the product of
a player's multipliers (Nyxbloom ×3, Mana Reflection ×2, both ×6, CR 616.1)
on every permanent that player controls, and the mana solver scales each
tap's yield at the one point every option is minted — the autotapper, the
AI's validator, the practice opponent, the payment modal and the manual
float all see it. Treasures are tapped for mana and multiply; Lion's Eye
Diamond never reaches the solver. The additional-mana shape is an echo on
lands only, added unscaled after the multiplier as the rulings say: Mirari's
Wake, Zendikar Resurgent, Caged Sun (nothing until its colour is chosen).
Every-player forms (Mana Flare, Heartbeat of Spring) are refused whole.

## Oko, Thief of Crowns

Both loyalty abilities were handed to the LLM judge and fizzled for want of
a target, because neither compiled. The +1 is a permanent vanilla-creature
stamp on the target: "Creature — Elk", green, no rules text, no keywords,
base 3/3 with counters and pumps on top, no longer an artifact; the printed
values ride along and come back when it leaves the battlefield. An Equipment
turned into a creature unattaches as a state-based action (CR 301.5c,
704.5p), and an Aura whose host it can no longer enchant goes to the
graveyard (CR 704.5m) — both found by the verifiers. The −5 is the first
two-target session with two different specs: you are asked for your
artifact or creature, then for their creature with power 3 or less; the
practice AI gives away a Food for their best eligible creature and never
aims at a warded one; the exchange happens whole or not at all (CR 701.10b).

## A fetched land's triggers

Sakura-Tribe Elder fetched an Island and Tireless Provisioner's landfall
trigger was logged as pushed and never resolved: the search completion ran
the entry funnel and then overwrote the stack with the snapshot taken when
the search opened. The stack is seeded first now, so the funnel pushes on
top of it.

## What the gate caught

The legend rule stamps an entry ordinal on every arrival so "the newest"
has a meaning. The table's identical-permanent stacking compared every
field but the instance id, so two tokens of one mint — and five untapped
Forests — never stacked again; the deterministic DOM captures lost their
"×3" and "×2" badges. The identity fields are one shared list now, read by
the legend rule's "indistinguishable" and the stack's "identical" alike.

## Measured

| corpus | 0.8.4 | 0.8.5 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 735 · 1317/1781 | **736 · 1319/1781** |
| merged playtest corpus | 269/310 · 468/577 | **270/310 · 471/577** |
| presets | 426/553 · 764/1015 | 426/553 · 764/1015 |
| suite | 3396 + 1 xfail, 243 files | **3868** + 1 xfail + 2 skipped, 260 files |

Per card: Caged Sun and Mirari's Wake (top-1000), Nyxbloom Ancient and
Oko's +1 and −5 (merged). Zero losses.

## The rules this release adds

- Two legendary permanents with one name under one player are a choice for that player, made as the state-based action is performed.
- Identity is the instance id and the entry ordinal; everything else is state.
- A multiplier scales what a tap produces; an echo adds to it afterwards.
- "Loses all abilities and becomes" is a stamp on the card, restored when it leaves.
- A two-target ability asks for each target in printed order and resolves whole or not at all.
