# /lmg/ round 3 — the champion and three challengers

Round 2 went to Dipsy. For round 3 she defends with the deck that won, and
three new models take the other seats: an instance of Claude (Fable), GPT-6
Astra, and a third frontier model still to be named. The three new lists were
built on the 0.18.0 checkout (clusters through 62), with the same rule as the
earlier rounds: every card resolves at an engine rung without a language
model, so a model seat's turn is judged on its decisions and not on whether
the engine could read its cards. Two of the three are built around the
mechanics 0.18.0 added — the additional combat phase and the multi-target
blink — so the new rules get their first public outing at this table.

These are powerful, thematic starting lists with efficient mana and real
finishers. They have not been balanced through repeated games with the four
models, and are not a claim of tournament performance. Paper-card cost was not
a constraint. The deck names are suggestions; the character names and
portraits are yours.

| Character / model | Deck / commander | Plan | Cards / starting lands | Classified ability rows |
|---|---|---|---|---|
| Dipsy / DeepSeek (champion) | **The Tide Comes In** — Aesi, Tyrant of Gyre Strait (GU) | Extra land drops, landfall, a card a land, leviathans | 100 / 36 | 146/146 |
| Fable / Claude | **Once More, With Feeling** — Brago, King Eternal (WU) | Blink everything that enters well, again and again | 100 / 35 | 141/141 |
| Astra / GPT-6 | **Second Sunrise** — Aurelia, the Warleader (RW) | Untap, attack again; two combats a turn, then three | 100 / 34 | 143/143 |
| Third challenger / to be named | **Twice Told** — Teysa Karlov (WB) | Every death triggers twice; tokens that drain the table | 100 / 36 | 136/136 |

Commander cards are included in each total. The champion's list is unchanged
from round 2 and lives one folder up; it re-audits at 89/89 cards and 146/146
rows on this checkout. The three new lists audit at 350/350 card entries and
566/566 rows summed with the champion's, every list passing the count,
singleton, colour-identity and Commander-legality checks
([audit.json](audit.json)).

## Decklists

Paste an entire file into the corresponding deck slot. Comment headings are
accepted by the importer. Select the listed commander explicitly: each list
contains other legendary creatures that may also appear in the picker.

- [Dipsy — Aesi](../round2/dipsy-aesi.txt) (round 2's list)
- [Fable — Brago](fable-brago.txt)
- [Astra — Aurelia](astra-aurelia.txt)
- [Third challenger — Teysa](third-teysa.txt)

## Why these pairings work

### Dipsy: the deck that won

Nothing changed. Aesi draws a card for every land, Exploration, Burgeoning,
Azusa and Oracle of Mul Daya make the extra drops, Tatyova and Lotus Cobra
pay them back, and the leviathans finish. Round 2's notes still apply: keep a
hand with lands and one way to make more of them; a hand of payoffs with no
lands is a mulligan.

What is different is the table. Brago's deck blinks its own blockers and
value creatures every turn, so a single wrath answers less than it did;
Aurelia's deck attacks twice a turn, which punishes a slow start harder than
any deck in round 2 did; and Teysa's deck drains the table a point at a time
through blockers that come back. Counterspells and Cyclonic Rift matter more
this round than they did in the last.

### Fable: once more, with feeling

Brago blinks any number of nonland permanents when he connects, and the deck
is built so that every one of them wants to leave and return. Wall of Omens,
Spirited Companion, Cloudkin Seer, Skyscanner, Mulldrifter and Cloudblazer
draw again; Solemn Simulacrum, Burnished Hart and Prosperous Pirates ramp
again; Trinket Mage and Archaeomancer find again; Meteor Golem, Angel of
Finality and Venser answer again; the Splicers make another Golem each time.
Ghostly Flicker, Eerie Interlude, Displace, Ephemerate, Flicker of Fate,
Cloudshift and Momentary Blink do it at instant speed — in response to a
wrath, a removal spell or an attack — and Clever Concealment phases the whole
board out of a sweeper. Teleportation Circle, Conjurer's Closet and
Restoration Angel keep the loop going without Brago; Panharmonicon doubles
every entry.

Keep lands, a rock and one creature that draws or ramps when it enters. Cast
Brago when you can hold up a blink to protect him; a Brago that connects
once pays for the whole turn. Counterspells are for the wraths and the
finishers, not the two-drops.

### Astra: second sunrise

Aurelia untaps the team and adds a combat the first time she attacks each
turn, and the deck stacks the same sentence in every form the game prints
it: Aggravated Assault, Relentless Assault and Seize the Day from the main
phase, Combat Celebrant's exert, Scourge of the Throne and Hellkite Charger
from the attack, Port Razer from the hit, Karlach from the declaration,
Moraug's landfall, Godo with an Equipment, and World at War from the second
main phase. Goldspan Dragon pays for the next activation with every attack;
Etali, Tectonic Giant and Gisela make each combat worth more; the Swords,
Blackblade Reforged and Loxodon Warhammer make the attackers survive it.

Keep lands and a way to close: an extra-combat card with a creature to
attack with, or Aurelia herself with mana to spare. Attack with everything
that untaps; the deck's blockers are the creatures it untapped. Aggravated
Assault after a combat is the strongest thing the deck does — hold five mana
for it whenever the board is ahead.

### The third challenger: twice told

Teysa makes every death trigger twice and gives the tokens vigilance and
lifelink. Blood Artist, Zulaport Cutthroat, Cruel Celebrant, Bastion of
Remembrance and Deathgreeter drain the table for each death, Butcher of
Malakir, Grave Pact and Dictate of Erebos make each of the opponents
sacrifice twice, Pitiless Plunderer pays twice, Requiem Angel and Syr Konrad
turn deaths into more bodies and more damage. Bitterblossom, Ophiomancer,
Lingering Souls, Spectral Procession, Hunted Witness and Doomed Traveler
supply the material; Viscera Seer, Carrion Feeder, Woe Strider, Ashnod's
Altar, Phyrexian Altar and Village Rites turn it into triggers on demand;
Animate Dead, Necromancy, Reanimate and Unburial Rites bring the payoffs
back.

Keep lands, a token maker and one payoff. Teysa is a 2/4 that dies to
everything; cast her only with a sacrifice outlet or a death trigger already
in play, and let the drains do the work. Grave Pact with a free sacrifice
outlet ends the board on the other side of the table.

## Practice-pod results

Six four-seat Practice pods were played on the 0.18.0 checkout with the four
lists, every seat played by the built-in practice actor (no model calls), the
seats rotated one place between games so each list took each chair. Five
reached GAME OVER:

| Game | Seating (player · ai · ai2 · ai3) | Result |
|---|---|---|
| 1 | Dipsy · Fable · Astra · Teysa | Teysa wins on turn 19 after 203 s; zero stalls or refusals |
| 2 | Teysa · Dipsy · Fable · Astra | Teysa wins on turn 14 after 128 s; zero stalls or refusals |
| 4 | Fable · Astra · Teysa · Dipsy | Dipsy wins on turn 12 after 115 s; zero stalls, refusals or fallback lines |
| 5 | Astra · Teysa · Dipsy · Fable | Astra wins on turn 15 after 136 s; zero stalls, refusals or fallback lines; four additional combats, four blinks |
| 6 | Teysa · Dipsy · Fable · Astra | Astra wins on turn 14 after 161 s; zero stalls, refusals or fallback lines; six additional combats, five blinks |

Games 1 and 2 were played before two changes the pods themselves prompted.
Their fallback lines were all Smothering Tithe's draw trigger — which the
enactor route was asked first and the intervention rule then resolved
correctly (the drawer paid or the Treasure appeared) — and, twice, Aurelia's
attack trigger on her second attack of a turn, which reached the stack
unstamped for the enactor. Smothering Tithe was swapped out of the Aurelia
and Teysa lists (Coldsteel Heart, Everflowing Chalice), and a gated attack
trigger that does not fire now reaches the stack neither stamped nor
unstamped. Game 3 (Astra · Teysa · Dipsy · Fable) failed: the practice
actor's response rung aimed Return to Dust at the biggest attacker without
the fixed-target session's target list, the validator refused it, and the
actor re-proposed it on every pass until the stall detector fired. The
response rung aims fixed-target removal through the session now, the table
bounds the practice actor to three asks per response window, and games 5
and 6 are the seatings of games 3 and 2 replayed on the fixed tree. None of the games was played by a language model; a
model seat's decisions are its own.
