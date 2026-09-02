# 0.8.2 — "Riders"

**Tagged 2026-09-02.** Two roadmap clusters on the mana model and one on
granted abilities, in one release. Prefixes S13–S14.

## S13 — mana read off the board, tap riders, the Wild Growth bonus

**Board-sized mana.** "Choose a color. Add an amount of mana of that color
equal to your devotion to that color" (Nykthos, Shrine to Nyx), "… equal to
the number of creatures you control of the chosen type" (Three Tree City),
and "For each color among permanents you control, add one mana of that
color" (Faeburrow Elder, Bloom Tender). None begins with "Add", so the mana
scan never read them; each is minted as options sized by the battlefield
the solver is handed, and the compiler files the two-sentence forms as one
mana ability (matched whole, ahead of the sentence split).

**Tap riders.** 0.8.1 gave a mana line's options a pain rider. Two triggers
the engine has no tap event for join it: "Whenever this land becomes
tapped, it deals 1 damage to you" (City of Brass) is pain on every option,
and "Whenever you tap this land for mana, target opponent creates a 1/1
colorless Spirit creature token" (Forbidden Orchard) is a rider the tap-plan
applier materialises for the opponent. Both fire at the tap now, from every
payment site and both float paths.

**The Wild Growth bonus.** An Aura's "whenever enchanted land is tapped for
mana, its controller adds an additional {G}" (Wild Growth, Overgrowth) or
"one mana of the chosen color" (Utopia Sprawl) is stamped on the host by
the statics scan and added to every option the land produces — which is
exactly what the autotapper needs, and the amount is what the card says.

**Granted protection.** "Equipped creature gets +2/+2 and has protection
from black and from green" (the Swords): the colours are a keyword
parameter of the attach grant, and `protectionFrom` reads them off the
statics map for the targeting half and the blocking half alike. "That
player discards a card" and "untap all lands you control" are atoms (the
Swords' triggers, Wilderness Reclamation).

**Quoted-trigger Auras.** A static's `has "Whenever this creature attacks,
…"` (Bear Umbra; Combat Research, Security Bypass, Power Fist) becomes a
DERIVED triggered ability of the Aura, scoped to its host. The event bus has
fired host-bound observers for the attached permanent's attack and combat
damage since 0.7.3; what was missing was a compiled ability for the
resolution to run. Derived rows are not printed lines: the report skips
them, and the static row carrying the quote is the one that scores.

## S14 — Phyrexian mana

{G/P} is the colour or 2 life. The parsed cost keeps Phyrexian pips as their
own list; the solver enumerates each beside the hybrid choices, colour
first, so mana pays whenever it can and life only when it must — and never
the last of it: the payer's life rides the solver context from both seats,
and an attempt that would cost the game fails. The life paid rides the
payment and is paid (not dealt) with the taps at every site. The reminder
sentence printed as rules text is a property the solver serves.

## Measured

| corpus | 0.8.1 | 0.8.2 |
|---|---|---|
| EDHREC top 1000, cards · abilities | 717 · 1287/1787 | **723 · 1295/1781** |
| merged playtest corpus | 265/310 · 466/577 | **267/310** · 466/577 |
| presets | 423/553 · 758/1015 | 423/553 · 758/1015 |
| suite | 3294 + 1 xfail, 236 files | **3311** + 1 xfail, 238 files |

Ability totals fell where Phyrexian reminder lines became properties.

## The rules this release adds

- A mana line's options carry everything the line does: the mana, the pain, the rider.
- A quoted ability belongs to the host; the compiler derives it, the report does not count it.
- Life is a mana source of last resort, and never the last of it.
