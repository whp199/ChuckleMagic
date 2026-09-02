# 0.8.0 — "Seats"

**Tagged 2026-09-02.** The first of the two long-term goals (§5a): an AI in
the human's seat, so two AIs can play a match while you watch, and personas
you add yourself. Then seven coverage clusters in the same release, because
one to four cards a release was not a rate worth tagging for. Prefixes S1–S11.

## S1 — seats, and the mirror

`state.seats` says which KIND of agent sits at each side. A state with no
seats is a human at `player` and an AI at `ai`, so every game played before
this release is unchanged. The interesting part is how the AI in the
player's seat is served. Everything that decides FOR an AI — the practice
actor, the prompt builder, the validator, the executor, the resolution's 65
inline answers — reads the `ai*` half of the state and writes `ai` into
controllers and stamps. Two seats' worth of that code exists only for one
side. Rather than teach it a side parameter (about 800 lines in the
executor alone), `engine/mirror.js` swaps a state to the other chair:
per-side keys, side-keyed maps, owners, controllers, stamps, and the
`player_`/`ai_` id prefixes ownership falls back on. It is its own inverse,
which the test pins on a state that uses every side-bearing field.

## S2 — the driver

An AI in the player's seat is served by reading the state mirrored, letting
the machinery act as "ai", and mirroring the result back, with the log
lines it appended re-labelled so PLAYER did what PLAYER did — and so the
OTHER seat's prompt reads a log that says so. The phase automation, the
priority loop, the mulligan, the AI queue and stack resolution route by
seat. Combat presses the two human buttons for an AI defender: the
opponent now blocks on its own when the human attacks (it used to wait for
"AI Declare Blockers"), and when both chairs are automated the damage
resolves on a timer. The prompts the resolver still opens for the seat — an
opponent's choice on the AI's own spell, a look, a tutor, a gate — are
answered through the same handlers the buttons call, with the opponent's
policies (rankForAi, keep the biggest, pay when affordable, first mode).

Driven headless in practice mode from the real home screen: a two-AI game
ran to a result in eight turns and 270 seconds — both seats keeping,
attacking, blocking (one chump), resolving damage, Lathril's tokens
arriving — with no stalls and one validator rejection, the practice actor's
own (an untargeted Immaculate Magistrate activation).

## S3 — character cards

A persona library (an Electron file under userData, localStorage in a plain
browser), an editor with portrait upload, and SillyTavern PNG/JSON import:
the card's description, personality and scenario become the persona's
description, `first_mes` the greeting, `mes_example` the sample dialogue,
and the PNG itself the portrait, downscaled on the way in. The card's own
system prompt and post-history instructions are deliberately ignored — a
persona is a VOICE at a Magic table; the game prompt says the rest. Custom
personas register behind `getOpponent`, so the prompt builder, the practice
banter and the HUD read them exactly as they read the built-in roster.
Either seat can be any persona.

## S4 — table talk between two AIs

Each AI seat keeps its own transcript: its lines as `ai`, the other voice as
`player`. When one speaks, the other answers in its own persona from its own
context — at most once per turn, so a chatty model cannot turn a game into a
transcript — and both are named in the panel. Flavor only, like every other
line there.

## S5 — count-scaled statics

"For each <count>" joined the ONE shared count vocabulary on both the
self-boost ("This creature gets +1/+0 for each artifact you control",
Storm-Kiln Artist) and the attach clause ("Equipped creature gets +1/+1 for
each land you control", Blackblade Reforged). The vocabulary grew a union
("artifact and/or enchantment", All That Glitters), an "other" that never
counts the source (Ancestral Mask), and a colours-among-permanents metric
(Conqueror's Flail, Faeburrow Elder). P5's rule stands — a magnitude nobody
can compute grants nothing — and these are now computed. The report probes
a count-scaled clause on a board where the count is non-zero, or it would
score a served sentence dead.

## S6 — lands from the top of the library

"You may play lands from the top of your library" (Oracle of Mul Daya,
Courser of Kruphix): the top card is a ghost-hand land entry under the
grant, the AI may PLAY_LAND it, the prompt names the revealed top card, and
"play with the top card revealed" / "you may look at the top card any time"
are served by the top card being shown — the engine keeps no hidden
information from a seat's own reader.

## S7 — the mana rocks that stay tapped

"Doesn't untap during your untap step" (Mana Vault, Basalt and Grim
Monolith) and "untap this artifact during each other player's untap step"
(Bender's Waterskin) are read by the untap step, off the printed text like
the land-play permissions; "{N}: Untap this artifact" is an activated untap
of the source; the draw step is a phase event; and "if this artifact is
tapped, <effect>" is an intervening-if read off the live card. Mana Vault
is whole.

## S8 — cost less by a board metric

"This spell costs {X} less to cast, where X is" the greatest power among
creatures you control (The Great Henge), the total power of creatures you
control (Ghalta), the total mana value of historic permanents you control
(Excalibur). A closed metric table, read through effectiveStats, claimed
only for metrics it has.

## S9 — the one opponent

"You and target opponent each draw a card" (Loran of the Third Path, Secret
Rendezvous) is each player drawing; "that player sacrifices a creature of
their choice" on an opponent's-upkeep trigger (Sheoldred, Whispering One)
is the opponent's keep-sacrifice. Basic landwalk, enforced at block time
since 0.7.1, is counted by the report now.

## S10 — The One Ring's burden counters

A counter tally named by the card's own name ("for each burden counter on
The One Ring") resolves against the source, read off the live permanent —
the compiled source is a snapshot, and counters move between cast and
resolution. "Draw a card for each burden counter" is counted at APPLY time
so the counter the same ability just placed is drawn for. The protection
line stays dead; the Ring is 3/4.

## S11 — three riders

"~ attacks each combat if able" (Toski) is part of every declaration for
either seat (CR 508.1d); "untap another target permanent" (Kiora's
Follower) is the untap verb; "you create a Treasure token" (Shiny Impetus,
Monologue Tax) is a create.

## Measured, not recalled

| corpus | 0.7.23 | 0.8.0 |
|---|---|---|
| EDHREC top 1000, cards | 707 | **714** |
| EDHREC top 1000, abilities | 1256 / 1790 | **1282** / 1790 |
| merged playtest corpus, cards | 261 / 310 | **264** / 310 |
| merged playtest corpus, abilities | 456 / 579 | **464** / 579 |
| presets, cards | 419 / 553 | **423** / 553 |
| presets, abilities | 750 / 1017 | **757** / 1017 |
| suite | 3239 + 1 xfail, 227 files | **3283** + 1 xfail, 235 files |

Every per-card change in the three diffs is a gain.

## The rules this release adds

- A seat is a kind of agent, not a side. Ask `seatIsAi`, never `=== 'player'`.
- What decides for an AI decides as "ai"; the mirror brings the other chair to it.
- A count that parses but cannot be evaluated grants nothing; a count that
  can be evaluated is the grant.
- Read a tally off the live permanent, and count at apply time when the same
  ability changed it.
- Never burst Scryfall: ten requests a second is the limit and the ban is
  real.
