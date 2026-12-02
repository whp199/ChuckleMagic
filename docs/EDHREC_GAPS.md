# EDHREC gap audit

The latest [0.99.0 audit](milestones/mutations-and-dungeons-0990.md) covers
clusters 551–558, each a family of cards sharing one mechanism, measured over
every Commander-legal card: mutate; sneak, web-slinging, beam me up and
teamwork; empower, increment, storied and paradigm; cumulative upkeep's other
costs, learn, storage lands, jump-start, kinship and forecast; the dungeons
and the initiative; energy got and paid by an amount; bending in its other
forms; and poison, toxic and corrupted. The [0.98.0
audit](milestones/archmages-and-partners-0980.md) covered clusters 549 and
550, and the [0.95.0 audit](milestones/ballots-and-battles-0950.md) clusters
539–548. The fixed top 1,000 still serves every row: 1,822/1,822 served rows
and 995/1,000 executable buckets. After clusters
[559](milestones/edhrec-splice-559.md)–[563](milestones/edhrec-detain-timetravel-behold-563.md)
(splice, provoke, amplify, rampage, poisonous, absorb, haunt, recover, epic,
ripple, offering, gravestorm, transfigure, aura swap, fortify, detain, time
travel, and behold), the top 5,000 stands at 4,661/5,000 executable cards and
9,476/10,063 served rows (presets 547/553 and 988/993). The historical
inventory below is the cluster 148 checkpoint; use a fresh coverage report to
select the next batch, 564–568, from the top-5,000 dead rows grouped by
mechanism and from sentences printed on many cards across the whole Commander
pool.

## Historical inventory after cluster 148

The fixed top-1,000 audit has 34 cards with an unserved ability or face-access
row. A served row is a classifier result, not proof that every interaction works.
Continue by shared mechanism and keep behavioral checks for false credit.

Etali is fully served by [cluster 46](milestones/edhrec-etali-entry.md) and
[cluster 47](milestones/edhrec-poison.md). [Cluster 48](milestones/edhrec-infect.md)
fixes infect/wither's existing keyword credit with real damage behavior.
[Cluster 49](milestones/edhrec-attached-damage.md) supplies attached tap-damage
abilities. [Cluster 50](milestones/edhrec-split-second.md) serves split second.
[Cluster 51](milestones/edhrec-combat-evasion.md) serves landwalk and combined
blocking restrictions. [Cluster 52](milestones/edhrec-pact-payments.md) serves
Pact upkeep payments. [Cluster 53](milestones/edhrec-win-loss-prevention.md)
adds continuous win/loss prevention. [Cluster 54](milestones/edhrec-fight.md)
serves fight, the fight spells, the target-power sweep and "that much"
damage-received triggers (Brash Taunter, Bridgeworks Battle, Chandra's
Ignition). [Cluster 55](milestones/edhrec-imprint.md) serves imprint from hand:
Chrome Mox's imprinted-colour mana and Isochron Scepter's free copy.
[Cluster 56](milestones/edhrec-reanimation-auras.md) serves the reanimation
Auras: Animate Dead's graveyard target and return, the leave-sacrifice both it
and Necromancy print, and Necromancy's self-flash with its cleanup sacrifice.
[Cluster 57](milestones/edhrec-gift.md) serves gift: the promise made at cast,
the "If the gift was promised" gates, the gift delivered before the spell's
other effects, and a player's own hexproof until end of turn.
[Cluster 58](milestones/edhrec-dash.md) serves dash (haste and the end-step
return to hand as entry riders) and Ragavan's Treasure-and-impulse trigger
on the damaged player's library.
[Cluster 59](milestones/edhrec-hand-puts.md) serves the hand-to-battlefield
puts: Sneak Attack's pick with its haste and end-step sacrifice riders,
Elvish Piper, Quicksilver Amulet and Through the Breach (its splice line is a
property, which also serves Desperate Ritual).
[Cluster 60](milestones/edhrec-graveyard-exile.md) serves the typed graveyard
exile with riders: Deathrite Shaman's three abilities (the life drains and
the any-colour mana) and Scavenging Ooze's conditional counter and life.
[Cluster 61](milestones/edhrec-extra-combat.md) serves the additional combat
phase: Aggravated Assault, Aurelia, Moraug, Combat Celebrant's exert, and the
family that prints the same sentences (Relentless Assault, Seize the Day,
World at War, Port Razer, Godo, Scourge of the Throne with dethrone, Hellkite
Charger, Karlach, Najeela).
[Cluster 62](milestones/edhrec-multi-blink.md) serves the multi-target blink
and the mass phase-out on the fixed-target session: Ghostly Flicker, Eerie
Interlude's end-step return, Clever Concealment, Displace, Brago's trigger and
Guardian of Faith's entry.
[Cluster 63](milestones/edhrec-attack-payoffs.md) serves the attack payoffs:
Adeline's per-opponent attacking tokens, Hero of Bladehold's battle cry and
Soldiers, Goblin Rabblemaster's compelled Goblins and attacking-count pump,
Legion Warboss's mentor and haste-and-must-attack token, Shared Animosity and
Reconnaissance.
[Cluster 64](milestones/edhrec-mass-reanimation.md) serves the symmetric
mass reanimation: Living Death's swap, Twilight's Call and Balthor's
"each player returns", Rally the Ancestors' X cap with its upkeep exile, and
Thrilling Encore's died-this-turn pile.
[Cluster 65](milestones/edhrec-conditional-spells.md) serves the conditional
spells: Flare of Fortitude's turn-long life lock, Unbreakable Formation's
addendum, Tragic Slip's morbid, Culling Ritual's capped sweep and mana, All
Is Dust's sacrifice by colour, and Approach of the Second Sun's second cast.
[Cluster 66](milestones/edhrec-card-selection.md) serves the card-selection
spells: Gitaxian Probe's look at a player's hand, Expressive Iteration's
hand-bottom-exile split with the exiled card's play window, Valakut
Awakening's any-number hand-to-bottom choice, and Sea Gate Restoration's
sized draw with its no-maximum-hand-size flag.
[Cluster 67](milestones/edhrec-copy-riders.md) serves the self-copy riders:
Sevinne's Reclamation's copy when cast from a graveyard, Chain of Vapor's
chain through each bounced permanent's controller, and Mizzix's Mastery's
copy-cast from the caster's own graveyard with its self-exile and overload.
[Clusters 68–72](milestones/edhrec-support-68-72.md) add targeted ability
copies, the consultation tutors, Thassa's Oracle, improvise, and the land and
mana-limited entry copies. The [local-pod audit](milestones/local-pod-0200-audit.md)
repairs Cyberdrive, The Valeyard's villainous replacement, Golbez, local
request deadlines and debug-history replay. Kappa's own entry trigger and
Golbez's rider were behavioral bugs hidden by previous coverage credit.

[Clusters 73–77](milestones/edhrec-support-73-77.md) add conditional self
statics, dice-result tokens, library-top casting, scoped variable attack
taxes and persistent creature anthem emblems.
[Cluster 78](milestones/edhrec-mobilize.md) adds mobilize and one grouped
delayed sacrifice for all tokens from that trigger.
[Clusters 79–80](milestones/edhrec-echo-life-ward.md) add echo and life-paid ward,
including ward granted to other creatures.
[Cluster 81](milestones/edhrec-creature-land.md) verifies creature lands, fixes
land spell-casting and removes a phantom reminder-text ability.
[Cluster 82](milestones/edhrec-graveyard-permission.md) adds Gravecrawler's
conditional self graveyard casting permission.
[Cluster 83](milestones/edhrec-self-sacrifice.md) adds stacked self-sacrifice.
[Cluster 84](milestones/edhrec-graveyard-grants.md) adds escape/retrace grants
and explicit selection between graveyard casting routes.
[Cluster 85](milestones/edhrec-mill-selection.md) serves Six's mill and land
selection from the cards milled this way.
[Cluster 86](milestones/edhrec-mill-payment.md) adds optional mana/life payment
to recover a card from that batch, serving Ripples of Undeath.
[Cluster 87](milestones/edhrec-counter-anthems.md) fixes Banner of Kinship's
chosen-type entry count and counter-scaled anthem.

[Cluster 88](milestones/edhrec-counter-grants.md) adds counter-and-keyword
grants and announces Felidar Retreat’s modes before priority.

[Cluster 89](milestones/edhrec-restricted-modes.md) adds choices restricted
to once per mode per turn, serving Monument to Endurance.

[Cluster 90](milestones/edhrec-temporary-characteristics.md) adds temporary
base values and type changes for Mirror Entity and Liquimetal Torque.

[Cluster 91](milestones/edhrec-continuous-types.md) adds Maskwood Nexus’s
continuous creature types, including casting and card selection.

[Cluster 92](milestones/edhrec-creature-land-grants.md) adds Ashaya’s
continuous creature-to-land grants and their consumers.

[Cluster 93](milestones/edhrec-attack-requirements.md) adds continuous
attack requirements for Bident of Thassa and Kardur, Doomscourge.

[Cluster 94](milestones/edhrec-transmute.md) adds transmute and exact-value
library searches.

[Cluster 95](milestones/edhrec-library-searched.md) adds search events and
Archivist of Oghma’s stacked life/draw trigger.

[Cluster 96](milestones/edhrec-riot.md) adds riot and Rhythm of the Wild’s
entry grant.

[Cluster 97](milestones/edhrec-equip-grants.md) adds equip and attachment type grants.
[Cluster 98](milestones/edhrec-land-animation.md) adds targeted land animation.

[Cluster 99](milestones/edhrec-modal-target-ranges.md) adds modal target ranges
and single-mode retargeting.

[Cluster 100](milestones/edhrec-counter-movement.md) adds Nesting Grounds’s
announced counter movement and timestamped counter keywords.

[Cluster 101](milestones/edhrec-counter-storage.md) adds The Ozolith’s departure
storage and optional all-counter transfer.

[Cluster 102](milestones/edhrec-mana-tap-targets.md) fixes Forbidden Orchard’s
targeted Spirit trigger for manual floating and automatic payment.

[Cluster 103](milestones/edhrec-shuffle-impulse.md) adds Urza’s shuffle/exile
activation and its free-play window.

[Cluster 104](milestones/edhrec-cumulative-upkeep.md) serves cumulative
upkeep: Mystic Remora's age counters and priced bill, Glacial Chasm's life
form, the human's choice and the engine seat's policy. The row was already
credited (to the registry) before it worked; the audit totals do not move.

[Cluster 105](milestones/edhrec-removal-riders.md) serves the removal riders:
Tear Asunder's kicked target (and the kicker question for every printed Kicker
line) and Sundering Eruption's "creatures without flying can't block this
turn" riding its land destruction and its victim's basic-land search.

[Cluster 106](milestones/edhrec-hand-and-diamond.md) serves Last March of the
Ents (the toughness-sized draw, then any number of creature cards from hand)
and Lion's Eye Diamond (its instant-timing line restricts nothing).

[Cluster 107](milestones/edhrec-shared-searches.md) serves the shared
searches: Field of Ruin's search by every player (the engine seats by policy
before the human's own picker), The World Tree's any number of God cards,
Wishclaw Talisman's wish counters and its hand-over to the opponent of the
controller's choice, and Finale of Devastation's library-or-graveyard search
with its threshold pump.

[Cluster 108](milestones/edhrec-counters.md) serves the counters family:
The Earth Crystal's distribution decided by the target count, Midnight
Clock's twelfth hour (counters of every kind are an event now), Innkeeper's
Talent's ward for countered permanents and its putter-keyed, level-gated
doubling (players included), and Terrasymbiosis's once-a-turn draw of the
counters its controller put.

[Cluster 109](milestones/edhrec-graveyard-family.md) serves the graveyard
family: Life from the Loam's up-to-three land return (distinct grouped
targets) and its dredge (a draw replacement read from the graveyard, parked
as a choice), Agadeem's Awakening's graveyard X session (X first, then
creature cards of distinct mana values), and Conduit of Worlds' once-only
cast window with its no-spell condition and its self lock.

[Cluster 110](milestones/edhrec-counters-leftovers.md) serves the counters
leftovers: Forgotten Ancient's upkeep movement of any number of counters onto
other creatures (the divided-damage session with counters as the currency)
and Elspeth, Storm Slayer's "those creatures gain flying until your next
turn" (the first grant that outlives the turn).

[Cluster 111](milestones/edhrec-vows-and-ripples.md) serves vows and
ripples: Promise of Loyalty's each-player vow (the keep-sacrifice walk
keeping one, the survivor countered and locked out of attacking the caster
for as long as the counter stays) and Ripples of Potential's proliferate
followed by a choice of which of the chooser's own grown permanents phase
out.

[Cluster 112](milestones/edhrec-breach-and-tempt.md) serves Breach the
Multiverse (the per-player graveyard take after the mill, one question per
graveyard for the human, the permanent Phyrexian type on the caster's
creatures) and Tempt with Discovery (the tempting offer: each engine
opponent answers by policy, a human opponent may search, the caster gets one
more land per acceptance).

[Cluster 113](milestones/edhrec-dusk-dawn.md) serves Dusk // Dawn's
aftermath half: a split card is cast as one face — Dusk from the hand for
its own cost, Dawn from the graveyard for its own cost and exiled afterwards
— with the physical card restored whenever a face leaves the stack; the
audit's face rows learn the aftermath access path.

[Cluster 114](milestones/edhrec-split-halves.md) serves the half choice: a
split card without aftermath is cast as either half — the human asked, an
engine seat naming it on the action, the practice seat weighing each half —
for that half's cost and with that half's targets. No card in the fixed
audit, the presets or the corpus changes; the gain is for arbitrary
decklists.

[Cluster 115](milestones/edhrec-modal-costs.md) serves the modal costs:
escalate as mana (Collective Resistance pays {G} more per mode beyond the
first) and spree (Return the Favor's "+ {1} —" lines are a costed modal whose
copy mode and change-target mode are served one at a time).

[Cluster 116](milestones/play-report-0240.md) fixed the 0.24.0 play report
(the human's tax payment, engine-seat reanimation targets, Threefold
Thunderhulk's Gnomes, Deflecting Swat's redirect).

## Past the fixed top 1,000

`node scripts/coverage-report.mjs --top 3000 --dead-rows dead.json` surveys the
live ranking (the `--top` cap is 5,000; the fixed top-1,000 cache is keyed per
N and unaffected) and writes every unserved clause with its full text for
clustering. The live top 3,000 read 2,202/3,000 cards and 4,352/5,971 rows
executable before cluster 117 — a long tail. The largest shared families, by
rows and by play rank: token copies with riders; the pitch alternative costs
(Force of Will's family and the evoke elementals, cast only for mana today);
extra turns; damage prevention ("prevent all combat damage"); ward paid other
than with mana; equipment granting a quoted ability; ninjutsu; toxic; Station
and Warp (cluster 119); offspring, foretell, living weapon, reconfigure and umbra armor; and
the unreachable back faces of transforming cards.

[Cluster 117](milestones/edhrec-token-copies.md) serves the token-copy
vocabulary (Kiki-Jiki, Molten Duplication, Quantum Misalignment,
Electroduplicate, Orthion, Jaxis's activation, The Jolly Balloon Man, Miirym,
Extravagant Replication, Three Steps Ahead) and three clones (Clever
Impersonator, Glasspool Mimic, Phantasmal Image): the live top 3,000 reads
2,215/3,000 and 4,367/5,971.

[Cluster 118](milestones/edhrec-prevention.md) serves the prevention family:
the static lines (Iroas, Dolmen Gate, Glacial Chasm, Crystal Barricade, Fog
Bank, and Frenzied Baloth's and Questing Beast's "can't be prevented") and the
this-turn spells (Obscuring Haze, Arachnogenesis, Galadhrim Ambush, Riot
Control, Selfless Squire's entry): the live top 3,000 reads 2,226/3,000 and
4,381/5,971.

[Cluster 119](milestones/edhrec-station-warp.md) serves Station and Warp:
charge counters from the tapped creature's power, the "N+ |" bands as
stages, a Spacecraft's creature band through the statics layer, and warp's
end-step exile with the later-turn cast from exile — fifteen of the sixteen
cards whole (Exploration Broodship's graveyard cast is left). On the way, a
tutor restriction the search filter could not hold stopped being dropped:
power and toughness caps, "legendary", the either-of phrases (Waterlogged
Teachings, Moonsilver Key) and Protean Hulk's total are read, and any other
"card with …" refuses. The live top 3,000 reads 2,231/3,000 and 4,405/5,964.

[Cluster 120](milestones/edhrec-pitch-costs.md) serves the pitch costs — the
alternative costs paid with life, a card of the colour exiled from hand, a
creature sacrificed, or other mana under a condition (Force of Will, Force of
Negation, Force of Vigor, Force of Despair, Misdirection, Commandeer, Snuff
Out, Mindbreak Trap, Blasphemous Edict, Baleful Mastery with its gift, the
five Flares), and evoke paid by pitching with the elementals' entries
(Solitude, Endurance, Fury) — for the human, the engine seat and model seats.
An alternative cost is not an audit row, so the fixed set does not move; the
live top 3,000 reads 2,235/3,000 and 4,409/5,961.

[Cluster 121](milestones/edhrec-banding.md) serves **banding** (CR 702.22),
added at a user's request: attacking bands (the human's Band button, the
engine seat's policy, a model seat's `band` label), a band blocked as a
group, and the banding side dividing the combat damage — the human in the
damage modal, an engine seat by the division that loses the least. No
banding card is in the live top 3,000, so the audits do not move; "bands
with other" is not read.

[Cluster 122](milestones/edhrec-extra-turns.md) serves **extra turns** (CR
500.7): a queue taken newest first, the turn order resuming after the chain,
an ordinal that keeps every earlier duration pointed at the turn it named, and
the family's sentences — "take an extra turn" (Nexus of Fate, Temporal
Mastery, Time Sieve, Rise of the Eldrazi, Teferi's −10), "target player takes
…" (Time Warp), Final Fortune's loss at that turn's end step, Savor the
Moment's skipped untap step, Perch Protection's extra-turn gift, Trouble in
Pairs' skip and its three-event draw trigger, and Teferi, Master of Time's
instant-speed loyalty. Trouble in Pairs leaves the residual table; the live
top 3,000 reads 2,242/3,000 and 4,421/5,961.

[Cluster 123](milestones/edhrec-toxic.md) serves **toxic** (CR 702.180) and
the poison family: toxic's poison beside combat damage, the Phyrexian Mite
token, "each opponent / target opponent / that player gets N poison counters",
Vraska's −9, Vraska's Fall (the edict's "creature or planeswalker", which also
serves The Eldest Reborn, Sheoldred's entry and Demon's Disciple), corrupted
(Glistening Sphere's activation, Skrelv's Hive's lifelink), and infect granted
until end of turn (Tainted Strike, Triumph of the Hordes, Inkmoth Nexus). The
fixed set does not move; the live top 3,000 reads 2,252/3,000 and
4,442/5,961. The one-sided bite (Ram Through, Stump Stomp, Bite Down, Soul's
Fire, Infectious Bite) is its own mechanism, not yet read.

[Cluster 124](milestones/edhrec-ninjutsu.md) serves **ninjutsu** (CR 702.49):
the hand ability (commander ninjutsu from the command zone) open once blockers
are declared, the unblocked attacker returned as its cost, the ninja entering
tapped and attacking that attacker's player, Silver-Fur Master's discount — for
the human, the engine seat and model seats. The fixed set does not move; the
live top 3,000 reads 2,252/3,000 and 4,451/5,961 (the ninjas' other
combat-damage payoffs are mostly still unread).

[Cluster 125](milestones/edhrec-bite-fight.md) serves **the bite and the fight
gaps**: the one-sided bite (Rabid Bite, Stump Stomp, Bite Down, Ram Through's
trample excess, Infectious Bite's poison), the fight trigger (Kogla, Apex
Altisaur), the two-target fight on an ability (Domri, Anarch of Bolas's −2,
Ulvenwald Tracker), damage equal to a creature's power to players (Gleeful
Arsonist, Giggling Skitterspike with a new block event) and Ezuri's Predation.
The fixed set does not move (Archdruid's Charm's modes are still unread); the
live top 3,000 reads 2,261/3,000 and 4,463/5,961, the supplied corpus 290/310
and 522/586.

[Cluster 126](milestones/edhrec-ward-costs.md) serves **ward paid other than
with mana**: sacrifice wards (Valgavoth, Ulamog, the Defiler, Ygra, Vein
Ripper) and the discard ward (Maha) — the human picks the permanents or cards
or lets the spell be countered, an engine seat pays with its least valuable —
plus Gold-Forged Thopteryx's legendary ward and Nowhere to Run. The fixed set
does not move; the live top 3,000 reads 2,262/3,000 and 4,470/5,961, the
supplied corpus 290/310 and 523/586.

[Cluster 127](milestones/edhrec-instead-of-graveyard.md) serves **instead of
the graveyard**: the self-shuffle replacement (Blightsteel Colossus, Darksteel
Colossus, Nexus of Fate), the exile-instead replacements (Rest in Peace,
Leyline of the Void, Dauthi Voidwalker's void counter and its free play,
Valgavoth), the would-die replacements (Liesa, Gisa, The Darkness Crystal's
2 life) and the self-arrival shuffles (Kozilek, Butcher of Truth; Ulamog, the
Infinite Gyre; Vigor; Worldspine Wurm). The fixed set reads 976/1,000 and
1,779/1,825 (Dauthi Voidwalker and Blightsteel Colossus); the live top 3,000
2,270/3,000 and 4,484/5,961; the supplied corpus 291/310 and 524/586.

[Cluster 128](milestones/edhrec-eldrazi-cast.md) serves **the Eldrazi**: the
cast triggers of Ulamog, the Ceaseless Hunger (two target permanents), Kozilek,
the Great Distortion (draw to seven), Hydroid Krasis (half X), Ulamog, the
Defiler (half a library), Ugin, Eye of the Storms (a coloured permanent, also on
a colorless cast), Emrakul, the World Anew (every creature of a player) and
Conduit of Ruin (a colorless creature with mana value 7 or greater to the top),
Ulamog's attack exile, Ulamog, the Defiler's entry counters and annihilator X,
Emrakul's departure and Conduit's first-creature discount. The fixed set does
not move; the live top 3,000 reads 2,277/3,000 and 4,498/5,961, the supplied
corpus 291/310 and 524/586.

[Cluster 129](milestones/edhrec-other-face.md) serves **the other face**: an
adventurer cast as its Adventure (exiled on an adventure when it resolves, its
card cast from exile afterwards; a Town's land played from there) and a modal
double-faced card cast as its nonland back face (Birgi's Harnfel, Tergrid's
Lantern, Halvar's Sword of the Realms, Esika's Prismatic Bridge, Wandering
Archaic's Explore the Vastlands) — for the human, the engine seat, the
practice seat and model seats. It also fixes the deck importer, which dropped
every card's faces: split halves, aftermath, modal land backs and transforming
cards had never worked in a real game. The audit stops crediting a Town's (and
Westvale Abbey's) back face with the front land's rows. The fixed set gains
Harnfel (1,781/1,825); the live top 3,000 reads 2,277/3,000 and 4,511/5,955;
the supplied corpus 291/310 and 526/586.

[Cluster 130](milestones/edhrec-modal-130.md) serves **the modal leftovers**
and makes modal credit honest: a mode whose atom only a dedicated rung serves
did nothing when chosen, so such a modal is no longer credited (Jeska's Will,
Prismari Command, Bushwhack and eight more are refused, and reach the enactor
with a model), while the counter-unless-pay and edict modes go to their rungs.
New: Cryptic Command (and the engine seat's choose-two counter), Crux of Fate,
Split Up, Perplexing Test, Golgari Charm, Wrap in Vigor, Null Elemental Blast,
Dawn Charm, Rebuff the Wicked, Sheoldred's Edict, Warping Wail and the Scion and
Spawn tokens, Will of the Sultai, Drown in Dreams, the Confluences' repeated
modes (Fiery Confluence), Flame of Anor's Wizard bonus, entwine and Savage
Beating's combat-only timing. The fixed set reads 975/1,000 and 1,780/1,825;
the live top 3,000 2,282/3,000 and 4,515/5,939; the supplied corpus 292/310 and
527/586.

[Cluster 131](milestones/edhrec-ring-131.md) serves **the Ring tempts you**: the
Ring emblem and its level, the Ring-bearer (asked of the human, chosen by policy
for an engine seat), the four Ring abilities (legendary and the power block
restriction, the attack loot, the blocker sacrificed at end of combat, the
drain), "whenever the Ring tempts you" and "whenever you choose a creature as
your Ring-bearer", the "other than X" condition, and a life pay-gate ("you may
pay 2 life. If you do"). Boromir, Warden of the Tower's sacrifice line, Fiery
Inscription, Call of the Ring, There and Back Again's first chapter and Nazgûl
are served; Nazgûl's "up to nine" is a deckbuilding property. The fixed set
reads 975/1,000 and 1,781/1,825; the live top 3,000 2,284/3,000 and
4,522/5,938; the supplied corpus 292/310 and 527/586.

[Cluster 132](milestones/edhrec-stax-132.md) serves **the stax locks and cast
limits**: the type activation locks (Cursed Totem, Null Rod, Collector Ouphe,
Stony Silence, Damping Matrix, Clarion Conqueror, Linvala, Keeper of Silence,
Karn, the Great Creator), The Immortal Sun's loyalty lock and extra draw,
Pithing Needle and Sorcerous Spyglass (a lock that spares mana abilities),
Grand Abolisher's ability half on the same stamp, the cast count limits
(Archon of Emeria, Rule of Law, Deafening Silence, Ethersworn Canonist),
Teferi, Time Raveler (sorcery timing, its +1 and −3), Void Winnower (even mana
values, casting and blocking) and the lands that enter tapped (Archon, Kismet).
Its second half serves the attack and block limits (Silent Arbiter,
Crawlspace, The Eternal Wanderer, Mirri, Pathrazer of Ulamog, Troll of
Khazad-dûm, Moat, Stormtide Leviathan, Sandwurm Convergence, Brazen Borrower).
The fixed set is unchanged; the live top 3,000 reads 2,299/3,000 and
4,550/5,938.

[Cluster 133](milestones/edhrec-flashback-133.md) serves **flashback, granted
and on every path**: a card cast by flashback is exiled however it leaves the
stack (the exile rides the card), so printed flashback is offered on every
instant and sorcery; flashback with life or sacrifice costs (Deep Analysis,
Dread Return); Snapcaster Mage, Flashback, Past in Flames and Lier's grants;
Lier's "Spells can't be countered."; Torrential Gearhulk's free cast. The
fixed set is unchanged; the live top 3,000 reads 2,303/3,000 and 4,562/5,938.

[Cluster 134](milestones/edhrec-digs-134.md) serves **library digs**: one
`libraryDig` atom folded from the printed head, picks and rest (Grisly
Salvage, Satyr Wayfinder, Malevolent Rumble, Professor Onyx, Wrenn and Seven,
Experimental Augury, Sleight of Hand, Planar Genesis, Turntimber Symbiosis,
Genesis Wave, Gishath, Ojer Kaslem, Risen Reef, Explorer's Scope, The Regalia,
Clifftop Lookout, Hermit Druid, The Prismatic Bridge, Heroes' Podium, Fomori
Vault, Icon of Ancestry); the search vocabulary's "Dragon creature",
"non-Human creature", "historic" and "permanent" (Kinnan, Ureni, Weatherlight,
Monumental Henge); Wrenn and Realmbreaker's mill-pick. The fixed set is
unchanged; the live top 3,000 reads 2,320/3,000 and 4,591/5,938.

[Cluster 135](milestones/edhrec-modal-135.md) serves **the modal second
pass**:
- a one-mode trigger whose modes each work alone collapses to the mode
  chosen as it goes on the stack (Kogla and Yidaro, Voracious Hydra, Atsushi,
  Aether Channeler);
- once-each-turn modes that each resolve alone (Gala Greeters);
- spell-mode adapters for impulses, player draws, Treasures, loots and
  searches (Jeska's Will, Prismari Command, Insatiable Avarice, Thirsting
  Roots);
- Tiered (Restoration Magic).

The fixed set gains Jeska's Will. The live top 3,000 reads 2,331/3,000 and
4,601/5,935.

[Cluster 136](milestones/edhrec-transform-136.md) serves **transforming
double-faced cards' paths to the back face**:
- the audit reaches a back face through any served front ability that carries
  a transform (Venat);
- six activation conditions (Bloodline Keeper, Matzalantli, Temple of
  Cultivation, Temple of the Dead, Urabrask, Sheoldred);
- Westvale Abbey's transform-then-untap and Dowsing Dagger's "this
  Equipment";
- exile, then return transformed (Urabrask, Sheoldred, Fable of the
  Mirror-Breaker's chapter III);
- Kefka's edict followed by its transform.

The fixed set is unchanged; the supplied corpus gains Kefka. The live top
3,000 reads 2,332/3,000 and 4,630/5,935 (The Core's X mana is credited but
makes one mana — the X-mana family is a known over-credit). Rooms are next
in line for this family.

[Cluster 137](milestones/edhrec-counts-137.md) serves **counts that size an
effect**:
- the shared count's adjectives and the X vocabulary's tallies and powers;
- counts read as their effect applies (`COUNT_SIZED`);
- count-sized tokens, damage, life, mill and pumps (Brass's Bounty, Elven
  Ambush, Garruk, Mycoloth, Thalisse, The Battle of Bywater, Kabira Takedown,
  Consuming Corruption, Arabella, The Water Crystal, Basilisk Gate, Tyvar,
  Olivia's Wrath, Mutilate, Summon: Titan, Fists of Flame, Xenagos);
- doubled powers (Bulk Up, Unleash Fury, Legion Leadership, The Skullspore
  Nexus, Two-Handed Axe, Tifa Lockhart, Thrakkus);
- the counts the audit credited while the game made the wrong amount
  (counters, tokens, X mana, the swallowing damage template).

The fixed set is unchanged; the live top 3,000 reads 2,353/3,000 and
4,660/5,935.

[Cluster 138](milestones/edhrec-statics-138.md) serves **static power and
toughness counts**:
- counting statics (Ethereal Armor, Lion Sash, Sage's Reverie, Jarad, Multani,
  Kor Spiritdancer, Beanstalk Giant, Haughty Djinn, Daxos, Renata, Karn);
- per-creature anthems and +X lords (Bruenor, Heroes' Podium, Toxrill, Mirror
  Box, Jodah);
- layer-7b base sets (Wrecking Ball Arm, Super State, Aettir and Priwen, Maha,
  Porcelain Gallery);
- tokens with a quoted definition (Wrenn and Seven, Thousand Moons Smithy);
- the legend-rule exemption (Mirror Box, Sakashima).

The audit now refuses attach sentences it half reads (Colossus Hammer,
Eldrazi Conscription, Dance of the Dead, Blade of Selves). The fixed set reads
1,781/1,825; the live top 3,000 reads 2,363/3,000 and 4,683/5,935.

[Cluster 139](milestones/edhrec-casualties-139.md) serves **the casualty
ledger** — effects that read what their own removal took "this way":
- counts (Fumigate, Decree of Pain, Blood Money, Bane of Progress);
- per controller (Terastodon's Elephants), and after an exile (Winds of
  Abandon and its overload, Settle the Wreckage);
- returns (Starfall Invocation's gift, Rise of the Witch-king).

Noxious Gearhulk's life and Demonic Junker's counters are paid only for what
their destroy took, and an overloaded Damn is a wipe again. "You don't
control" in a wipe also serves Vandalblast's overload and Plague Wind. The
fixed set is unchanged; the live top 3,000 reads 2,372/3,000 and 4,692/5,935.
Next: what a sacrifice took (Fling, Kazuul's Fury, Life's Legacy, Momentous
Fall, Nasty End, Sacrifice, Neoform, Birthing Pod, Oswald Fiddlebender, Jarad,
Dina, Disciple of Bolas and Freyalise, Ruthless Technomancer).

[Cluster 140](milestones/edhrec-sacrificed-140.md) serves **what a sacrifice
took** — a spell or ability reading the permanent its sacrifice gave up, as
it last existed:
- its power or toughness (Fling, Kazuul's Fury, Life's Legacy, Momentous
  Fall, Jarad, Dina, Syr Ginger, Conclave Mentor), whether it was legendary
  (Nasty End), its mana value (Sacrifice, and Birthing Pod, Neoform and
  Oswald's exact search);
- Chatterfang's +X/-X;
- the gate that sacrifices as the ability resolves (Disciple of Bolas and
  Freyalise, Ruthless Technomancer, Sephiroth).

The fixed set gains Disciple of Freyalise; the live top 3,000 reads
2,386/3,000 and 4,710/5,935. Next: event amounts ("that much", "that many":
Hornet Nest, Simic Ascendancy, Quilled Greatwurm, Power Fist).

[Cluster 141](milestones/edhrec-events-141.md) serves **event amounts** —
"that much" and "that many" read off the event that fired the trigger:
- the life lost or gained, the damage dealt or received, the counters put
  (Vilis, Body of Knowledge, Cold-Eyed Selkie, Starwinder, Niv-Mizzet,
  Visionary, Nykthos Paragon, Simic Ascendancy, Hornet Nest, Quilled
  Greatwurm, Power Fist);
- dealt by the trigger's subject to the faces the event names (Kediss, Super
  State, Balefire Dragon, Stuffy Doll, Repercussion, Angel of Destiny);
- aimed at what the event hit (Questing Beast, Chandra's Incinerator, the
  Wrathful Dragons).

Damage triggers now fire only for the damage they name, which fixes Coastal
Piracy and several phantoms. The fixed set is unchanged; the live top 3,000
reads 2,397/3,000 and 4,730/5,935. Next: quoted granted abilities (75 dead
rows in the top 3,000).

[Cluster 142](milestones/edhrec-grants-142.md) serves **quoted granted
abilities, part one** — an ability in quotation marks belongs to what
receives it:
- a token created "with" it (Beledros Witherbloom, Sedgemoor Witch, Circle of
  Power, Mage Siege, Fable of the Mirror-Breaker, Freyalise);
- a creature that gains "When this creature dies, return it …" until end of
  turn (Undying Malice, Feign Death, Supernatural Stamina, Fake Your Own
  Death);
- the creature an Aura or Equipment is attached to (Combat Research, Sticky
  Fingers, Kaldra Compleat, Bear Umbra, Diamond Pick-Axe, Snake Umbra).

The fixed set gains Bear Umbra's line; the live top 3,000 reads 2,403/3,000
and 4,750/5,935. Next: granted mana and activated abilities and emblems.

[Cluster 143](milestones/edhrec-grants-143.md) serves **quoted granted
abilities, part two**:
- mana abilities granted to a class or to the permanent an Aura or Equipment
  is on (Paradise Mantle, Abundant Growth, Insidious Roots, Springleaf
  Parade, Night of the Sweets' Revenge, Great Divide Guide);
- activated abilities compiled as the permanent that has them (Umbral
  Mantle, Thornbite Staff's ping, Bootleggers' Stash, Zombie Master);
- emblems whose quote the engine reads (Chandra, Torch of Defiance; Nissa,
  Who Shakes the World; Liliana of the Dark Realms; Ral, Crackling Wit).

The fixed set is unchanged; the live top 3,000 reads 2,408/3,000 and
4,763/5,935. Still open among the quotes: Thornbite Staff's untap trigger,
Zombie Master's swampwalk for every Zombie, and the emblems of Tezzeret,
Cruel Captain, Tamiyo, Field Researcher, Wrenn and Realmbreaker and
Sephiroth.

[Cluster 144](milestones/edhrec-conditions-144.md) serves **intervening
conditions** — "if you gained 3 or more life this turn", "if you have 40 or
more life", "if an opponent is the monarch", "if you control at least five
other Mountains" and their family, asked at the event and at resolution (The
Gaffer, Felidar Sovereign, Queen Marchesa, Valakut, Kederekt Parasite,
Keeper of the Accord, Ghirapur Orrery, Angel of Destiny, Cosmos Elixir and
more). The fixed set is unchanged; the live top 3,000 reads 2,418/3,000 and
4,780/5,935. Still open: the Courts' "if you're the monarch … instead", the
effects beside a read condition (Ocelot Pride, Witch of the Moors, Alesha,
Defense of the Heart, Proft's Eidetic Memory), and Valakut (simultaneous
entry for searched lands, and the entry observer's land clauses).

[Cluster 145](milestones/edhrec-discover-145.md) serves **discover and
granted cascade** — Chimil, the Inner Sun (in the fixed set), Trumpeting
Carnosaur, Hit the Mother Lode, Monstrous Vortex, Pantlaza, Imoti and
Zhulodok; Quintorius Kand's −3 and Buried Treasure discover too, and Up the
Beanstalk's cast half and the Unsealings' "4, 5, or 6" are read. The fixed set
gains Chimil (978/1,000, 1,784/1,825); the live top 3,000 reads 2,426/3,000
and 4,786/5,933. Digsite Conservator's paid discover and the mana-source
discovers (Tecutlan, Rain of Riches) wait.

[Cluster 146](milestones/edhrec-nth-146.md) serves **the Nth time an ability
resolves** — Rumor Gatherer, Tannuk, Scythecat Cub, Nissa, Resurgent Animist,
Ashling, Flame Dancer and Sephiroth — with the rummage (Fear of Missing Out),
"each opponent and each creature they control" damage (End the Festivities,
Tectonic Hazard) and mana kept as steps end (Leyline Tyrant, Electro). The
fixed set is unchanged; the live top 3,000 reads 2,434/3,000 and
4,798/5,933.

[Cluster 147](milestones/edhrec-punisher-147.md) serves **the punishers and
the Courts' monarch branch** — Torment of Hailfire (in the fixed set),
Painful Quandary, Tergrid's Lantern, Rottenmouth Viper, Mogis, Court of
Ambition and Court of Grace. The fixed set gains Torment of Hailfire
(979/1,000, 1,785/1,825); the live top 3,000 reads 2,438/3,000 and
4,805/5,933. Court of Garenbrig (distributed counters on a trigger), Court
of Cunning (any number of target players) and Regal Behemoth (a
monarch-gated mana bonus) wait.

[Cluster 148](milestones/edhrec-conditional-148.md) serves **statics that
hold "as long as"** — Bloodghast, Serra Ascendant, Dragon's Rage Channeler,
Righteous Valkyrie, Thunderfoot Baloth, Fecund Greenshell, Tendershoot Dryad,
Illustrious Wanderglyph, Jetmir and more. The fixed set is unchanged; the
live top 3,000 reads 2,442/3,000 and 4,821/5,933.

The fixed set now has 979 executable buckets and 1,785/1,825 served rows
(the dredge, aftermath, escalate and spree lines are casting properties,
and spree's costed lines are one modal row — the denominator shrinks with
each).
Kappa's keyword and Monument's modal grouping merge four rows, so compare individual cards as well
as totals. The work below remains; arbitrary valid Commander decks are not
fully supported.

## Remaining shared mechanisms

- Casting permissions and costs: additional library-casting permissions,
  harmonize, bargain, offspring, the "prepare" layout; fuse (both halves of a split card at once)
  is not offered — such a card is cast as one half; a spree whose modes are
  decisions (Return the Favor) is cast with one mode.
- Entry and replacements: manifest/face-down objects, Mox Diamond's
  replacement, opening-hand Gemstone Caverns, untapped land entry and umbra
  armor.
- Continuous effects: conditional control/permission effects.
- Modal spells: a search, a fight, an impulse or variable mana inside a mode
  (Jeska's Will, Archdruid's Charm, Bushwhack, Tooth and Nail), a decision
  mode beside others (Mystic Confluence's tax), "up to one" targets in a mode.
- Targets and continuations: conditional removal, modal mixed targets,
  optional repeated
  sacrifices, and combined blink/search.
- Events and linked state: multi-attacker triggers, draw-step replacement
  with delayed hand returns, temporary mana riders, and linked exile
  permissions.

Each implementation must reach actual payment/target/choice controls and
resolution before its row is marked served. The residual table is generated
from the fixed cached ranking; it does not claim a live September ranking.

| Card | Served rows |
| --- | --- |
| Gemstone Caverns | 1/2 |
| Mox Diamond | 1/2 |
| Sylvan Library | 0/1 |
| Reality Shift | 0/1 |
| Braids, Arisen Nightmare | 0/1 |
| Arena of Glory | 2/3 |
| Birgi, God of Storytelling // Harnfel, Horn of Bounty | 3/4 |
| Necropotence | 0/3 |
| Terror of the Peaks | 2/3 |
| Veil of Summer | 0/1 |
| Mindbreak Trap | 0/1 |
| Opposition Agent | 1/3 |
| Saw in Half | 0/1 |
| Tibalt's Trickery | 0/1 |
| Hydroelectric Specimen // Hydroelectric Laboratory | 4/5 |
| Mangara, the Diplomat | 2/3 |
| Archdruid's Charm | 0/1 |
| Caretaker's Talent | 4/5 |
| Windbrisk Heights | 2/4 |
| Springheart Nantuko | 1/2 |
| Curse of Opulence | 1/2 |
| Spelunking | 0/2 |
| Coruscation Mage | 1/2 |
| Liliana, Dreadhorde General | 3/4 |
| Colossus Hammer | 1/2 |
| Beseech the Mirror | 0/2 |
| Throne of Eldraine | 2/3 |
| Bear Umbra | 2/3 |
| Sword of Hearth and Home | 2/3 |
| Blade of Selves | 1/2 |
| Buster Sword | 2/3 |
| Nature's Rhythm | 1/2 |
| Kodama of the East Tree | 2/3 |
| The Soul Stone | 3/4 |

