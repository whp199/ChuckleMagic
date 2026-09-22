# EDHREC cluster 123 — toxic and the poison family

CR 702.180: "Toxic N" means "Players dealt combat damage by this creature also
get N poison counters." Poison counters, the ten-counter loss and proliferate
have been served since [cluster 47](edhrec-poison.md) and infect since
[cluster 48](edhrec-infect.md); toxic, the sentences that hand out poison
directly, and corrupted were not. In the live top 3,000: Skrelv, Defector
Mite, Myr Convert, Bloated Contaminator, Venerated Rotpriest, Blightbelly Rat,
Skrelv's Hive, Mirrex, Vraska's Fall, Infectious Inquiry, Prologue to
Phyresis, Fynn, the Fangbearer, Vraska, Betrayal's Sting, Glistening Sphere,
and the infect grants Triumph of the Hordes, Tainted Strike and Inkmoth Nexus.

**Toxic** (`engine/toxic.js`, `services/combat.js`). A creature's toxic is the
sum of its "Toxic N" keyword lines (a Phyrexian Mite token carries the same
line), plus a grant until end of turn. When it deals combat damage to a player
the damage is dealt as usual and the poison is added beside it — not instead
of it, as infect does — once per damage step, so double strike gives it twice.
A blocked creature, one whose damage is prevented, damage to a planeswalker and
a creature that has lost its abilities give none. The log names the sources:
"Combat: AI2 gets 1 poison counter(s) from toxic ("Blightbelly Rat" 1; …)".

**The Phyrexian Mite**: "create a 1/1 colorless Phyrexian Mite artifact
creature token with toxic 1 and "This token can't block."" — Skrelv's Hive's
upkeep (with its 1 life), Mirrex's activation.

**Poison given outright** (ADD_PLAYER_COUNTER, the applier combat poison and
proliferate use): "Each opponent gets a poison counter" (Infectious Inquiry,
Prologue to Phyresis), "target opponent gets a poison counter" (Venerated
Rotpriest's trigger), "that player gets two poison counters" (Fynn, whose
trigger now watches "a creature you control with deathtouch" — the dealer must
have the keyword), and Vraska's −9: a target player with fewer than nine
poison counters gets the difference. Vraska's Fall: "Each opponent sacrifices
a creature or planeswalker of their choice and gets a poison counter" — the
edict's filter learns "creature or planeswalker" (which also serves The Eldest
Reborn's chapter I, Sheoldred's entry and Demon's Disciple), and every seat
asked gets the counter whether or not it had anything to sacrifice.

**Corrupted**: Glistening Sphere's "Activate only if an opponent has three or
more poison counters" is an activation condition every surface checks (its
three mana is a manual activation, not an automatic payment); Skrelv's Hive's
"As long as an opponent has three or more poison counters, creatures you
control with toxic have lifelink" is a conditional grant read live by the
statics layer.

**Infect until end of turn**: infect and wither join the grantable keywords
(enforced on every damage path since clusters 47–48), so Tainted Strike's
pump, Triumph of the Hordes' "Until end of turn, creatures you control get
+1/+1 and gain trample and infect" and Inkmoth Nexus's animation compile.

Not read: Skrelv, Defector Mite's activated grant (hexproof from a chosen
colour and "can't be blocked by creatures of that color" have no vocabulary),
White Sun's Twilight's X Mites and its conditional wipe, and Infectious Bite's
one-sided "deals damage equal to its power" — the bite family (Ram Through,
Stump Stomp, Bite Down, Soul's Fire, Archdruid's Charm's third mode) is its own
mechanism.

Sixteen tests (`src/engine/__tests__/edhrec-toxic.test.js`, fixture
`edhrec-toxic.json`): the toxic total, toxic in a real combat damage step
(unblocked, blocked, two attackers, beside infect, to ten poison and the
seat's loss), the Mite, each poison sentence, Fynn through real combat,
Vraska's −9, both corrupted forms, Tainted Strike and Inkmoth Nexus dealing
poison in combat, Triumph of the Hordes, Vraska's Fall and Venerated
Rotpriest. Driven in the browser through the real controls
(`scripts/drive-toxic.mjs`, `scenarios/toxic.json`), three scenes: the human
attacks with Blightbelly Rat — 2 damage and a poison counter, shown on the
table; Infectious Inquiry gives each opponent a poison counter; Vraska's Fall
takes a creature or planeswalker from each opponent, the engine seats keeping
their best, and gives each a poison counter.
