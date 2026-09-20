# Commander support priorities

Current checkpoint: 2026-09-20, after the
[local-pod audit](milestones/local-pod-0200-audit.md) and
[clusters 68–72](milestones/edhrec-support-68-72.md) and
[73–77](milestones/edhrec-support-73-77.md), plus
[mobilize](milestones/edhrec-mobilize.md) and
[echo/life ward](milestones/edhrec-echo-life-ward.md), followed by
[creature lands](milestones/edhrec-creature-land.md) and
[conditional graveyard casting](milestones/edhrec-graveyard-permission.md), then
[self-sacrifice](milestones/edhrec-self-sacrifice.md),
[graveyard grants](milestones/edhrec-graveyard-grants.md) and
[mill selection](milestones/edhrec-mill-selection.md), followed by
[paid mill recovery](milestones/edhrec-mill-payment.md) and
[counter-scaled anthems](milestones/edhrec-counter-anthems.md) and
[counter/keyword grants](milestones/edhrec-counter-grants.md), followed by
[restricted modes](milestones/edhrec-restricted-modes.md) and
[temporary characteristics](milestones/edhrec-temporary-characteristics.md) and
[continuous creature types](milestones/edhrec-continuous-types.md), followed by
[Ashaya’s creature lands](milestones/edhrec-creature-land-grants.md) and
[continuous attack requirements](milestones/edhrec-attack-requirements.md),
[transmute](milestones/edhrec-transmute.md) and
[searched-library events](milestones/edhrec-library-searched.md), followed by
[riot](milestones/edhrec-riot.md) and
[equip/type grants](milestones/edhrec-equip-grants.md), followed by
[land animation](milestones/edhrec-land-animation.md) and
[modal target ranges](milestones/edhrec-modal-target-ranges.md), followed by
[counter movement](milestones/edhrec-counter-movement.md) and
[counter storage](milestones/edhrec-counter-storage.md) and
[targeted mana-tap triggers](milestones/edhrec-mana-tap-targets.md) and
[shuffle/exile activations](milestones/edhrec-shuffle-impulse.md), then
[cumulative upkeep](milestones/edhrec-cumulative-upkeep.md),
[the removal riders](milestones/edhrec-removal-riders.md) and
[the hand as the resource](milestones/edhrec-hand-and-diamond.md). The user authorized release 0.21.0 after cluster 103 and release 0.22.0 after cluster 106. Subsequent work is to finish the fixed EDHREC top 1,000, then expand toward arbitrary valid
Commander decks. The authoritative remaining-card list is
[EDHREC_GAPS.md](EDHREC_GAPS.md): 62 cards still have classified gaps;
962/1,000 executable buckets and 1,748/1,830 served rows. The supplied corpus
is 288/310 buckets and 518/586 rows. Preserve the included-precon gates,
four-seat behavior, announced targets, human decisions and exact persistence
throughout this work. A classifier bucket is not a full-card guarantee.

The older priorities and measurements below are historical context and are
superseded by this checkpoint and `NEXT_SESSION.md`.

Checkpoint: 2026-09-12, after [EDHREC gaps through the board mana bonuses](milestones/edhrec-mana-bonus.md),
following [EDHREC gaps through reflected mana, the entering subject and the wheel](milestones/edhrec-mana-entry.md).
The target is full printed behavior in four-player Commander pods. An executable
card bucket or a served effect row is a triage signal, not acceptance evidence.

## Work order

1. Preserve the included-precon evidence in [NEXT_SESSION.md](NEXT_SESSION.md).
   All five precons have zero classified effect gaps and the named Lorehold
   behavior review is complete. Carry remaining shared replacements, phasing and
   observation gaps into the supplied-deck work rather than certifying every
   possible precon interaction from the classifier.
2. Complete supplied deck D, then C, then A, including each commander's full
   behavior and interactions. Keep the established A–D labels; deck B remains
   part of the regression corpus without taking priority over this work.
3. Address the remaining EDHREC most-played gaps in rank order, grouping cards
   when they share an engine mechanism. Refresh the cached ranking before that
   phase; this checkpoint is not a live September ranking.

For each claimed card, verify costs, optional choices, announced targets,
source/target identity, response windows, relevant replacements, all four seats,
human controls and persistence. Add behavioral tests and a real browser case
for new choice/payment paths. Retain full-suite and per-card/per-ability corpus
comparisons at each milestone.

## Supplied-deck baseline

The complete deduplicated regression corpus now has **285/310 executable card
buckets and 502/574 served effect rows**, following the
[sacrifice tutors checkpoint](milestones/edhrec-tutors-untap.md)
(Inventors' Fair's and Scrapyard Recombiner's battlefield searches, served
in play all along, now count; Security Bypass's rows are still refused).
The per-deck measurements below overlap; do not sum them into a corpus total.
Keep deck sources and raw reports outside tracked files.

| Deck | Executable card buckets | Served effect rows | Cards with one or more unserved rows |
|---|---:|---:|---:|
| D | 95/100 | 163/175 | 9 |
| C | 69/74 | 114/121 | 7 |
| A | 81/90 | 139/162 | 19 |
| B (regression coverage) | 81/88 | 138/170 | 22 |

The lists below contain classifier findings. Confirm the missing printed clause
before implementing: some reports undercount existing shared mechanisms, and
some apparently served legacy clauses still approximate the rules.

### Deck D

Ancient Brass Dragon; Animate Dead;
Brass's Tunnel-Grinder / Tecutlan, the Searing Rift; Breach the Multiverse;
Necromancy; Perpetual Timepiece; Serra's Emissary; Terror of the Peaks;
Valgavoth, Terror Eater.

Printed Annihilator resolves its defending-player sacrifice choice and the
separate sacrificed-permanent return mechanic now tracks the first public
destination, including replacement exile and saved pre-entry decisions.
Guiltfeeder's extra declaration-time attack trigger has also been removed.
Archfiend of Despair, Piru, the Volatile, Out of the Tombs, Incarnation
Technique, Tomb Fortress, Liliana's −7, Urborg, Phial of Galadriel and Flayer of
the Hatebound are printed behavior; the shared readers they brought (the
"can't gain life" prohibition and doubling, the ransom rung, the mass-damage
vocabulary, the mill-then-choose rung, the draw replacements, the land type
grant, the zone-qualified entry) are reusable for the EDHREC phase. Impending is
printed behavior on both Overlords. Of the remaining rows, Perpetual Timepiece's
shuffle is the next small one; Brass's Tunnel-Grinder needs transform, which the
engine does not have. The latest full pod log records
no fallback.

The [reflexive graveyard checkpoint](milestones/reflexive-graveyard.md) corrects
the two-stage exile/return mechanic and its saved choices. Continue reviewing
graveyard targets, optional exile/sacrifice costs and reanimation identities.
The new actual-draw accounting is a
prerequisite for Phial's draw replacement, not implementation of that replacement.

### Deck C

Defense of the Heart; Ezuri's Predation; Gruff Triplets; Perplexing Test;
Risen Reef; Terastodon; Threefold Thunderhulk.

Review token creation and copying as a batch, including the first-token-event
limit, declined copy choices, simultaneous entries and resulting triggers.
Preserve the existing shared token-entry transaction and human entry choices.

### Deck A

Coalstoke Gearhulk; Cyberdrive Awakener; Cybermen Squadron;
Insurrection; Inventors' Fair; Kefka, Court Mage / Kefka, Ruler of Ruin;
Metalwork Colossus; Missy; Nautiloid Ship; One with the Machine;
Padeem, Consul of Innovation; Scavenged Brawler; Scrapyard Recombiner;
Strionic Resonator; Tezzeret, Master of the Bridge; The Indomitable;
The Valeyard; Waste Not; Weatherlight.

Cityscape Leveler now has no classified gaps after Unearth, but its cast/attack
trigger and Powerstone rider still need behavioral review.

Review artifact animation, granted abilities, copying and temporary control
with their timestamps and cleanup. The existing optional copy/retarget path
should be reused where the new card actually has the same rules shape.

## EDHREC baseline

The cached top 1,000 now has **841/1000 executable card buckets and 1498/1773
served effect rows**, with 231 cards having at least one
unserved row. No card or ability regressed at this checkpoint. Sanguine Bond,
Exquisite Blood, Bloodthirsty Conqueror, Vito, Enduring Tenacity and Sheoldred,
the Apocalypse are served through the
[life and draw events checkpoint](milestones/edhrec-life-events.md); Elesh
Norn, Forsaken Monument, Flowering of the White Tree, Ohran Frostfang, the
Banners, Caged Sun, Dusk, Elspeth's −3, Blasphemous Edict, Accursed Marauder,
Liliana's −4 and Massacre Wurm through the
[statics vocabulary, power wipes and edicts checkpoint](milestones/edhrec-statics-edicts.md);
the five Channel lands, the Spirit Guides and Talon Gates of Madara through the
[Channel checkpoint](milestones/edhrec-channel.md); Deflecting Swat, Bolt Bend and
Imp's Mischief through the
[change-the-target checkpoint](milestones/edhrec-change-target.md); Rhythm of the
Wild, Hexing Squelcher, Chimil, Destiny Spinner and Mistrise Village through the
["can't be countered" checkpoint](milestones/edhrec-uncounterable.md); Spell Pierce,
Mental Misstep and Force of Negation through the
[counter-unless-pay checkpoint](milestones/edhrec-counter-tax.md); Redirect
Lightning through the [mana-or-life checkpoint](milestones/edhrec-mana-or-life.md);
Cryptolith Rite, Enduring Vitality, Jaheira, Goldspan Dragon's Treasures, Rishkar
and The World Tree through the [granted mana checkpoint](milestones/edhrec-granted-mana.md);
Kindred Dominance, Raise the Palisade, Distant Melody, Heraldic Banner, Throne of
Eldraine, Cloud Key and Metallic Mimic through the
[chosen type checkpoint](milestones/edhrec-chosen-type.md); Ojer Taq, Xorn,
Peregrin Took and Academy Manufactor through the
[token replacements checkpoint](milestones/edhrec-token-replacements.md); Idol of
Oblivion, Spire of Industry, Minas Tirith, Bonders' Enclave and Sensei's Divining
Top through the [activate-only-if checkpoint](milestones/edhrec-activate-only-if.md); Orcish
Bowmasters, Razorkin Needlehead and Faerie Mastermind through the
[opponent-draw checkpoint](milestones/edhrec-opponent-draw.md); Aetherflux
Reservoir, Sram, Boromir, Valley Floodcaller, Ledger Shredder and Mask of Memory
through the ["whenever you cast" conditions checkpoint](milestones/edhrec-cast-conditions.md);
Borne Upon a Wind, Emergence Zone, Sigarda's Aid's permission, Silence,
Ranger-Captain of Eos, Grand Abolisher and Drannith Magistrate through the
[casting permissions checkpoint](milestones/edhrec-cast-permissions.md); Mother
of Runes, Sejiri Shelter, Commander's Plate and the Swords' protections through
the [protection colour checkpoint](milestones/edhrec-protection-color.md);
Torbran, Solphim and Bloodletter of Aclazotz through the
[damage amplifiers checkpoint](milestones/edhrec-damage-amplifiers.md);
Expedition Map, Inventors' Fair, Nature's Rhythm's search, Unwinding Clock and
Dramatic Reversal through the
[sacrifice tutors checkpoint](milestones/edhrec-tutors-untap.md); Inspiring
Call, Greater Good, Altar of Dementia, Walking Ballista and The Meathook
Massacre through the [board-sized X checkpoint](milestones/edhrec-x-sized.md);
Reflecting Pool, Incubation Druid's mana, Dragon Tempest, Soul's Attendant and
Wheel of Fortune through the
[reflected mana checkpoint](milestones/edhrec-mana-entry.md); Crypt Ghast and
Forsaken Monument through the
[board mana bonuses checkpoint](milestones/edhrec-mana-bonus.md).

High-ranked findings include Chrome
Mox; Animate Dead; Sensei's Divining Top; Mirkwood Bats;
Orcish Bowmasters; Sylvan Library;
and Academy Manufactor. Urborg, Laboratory Maniac, Alhammarret's Archive,
Seedborn Muse, Aetherize, Dryad of the Ilysian Grove, Authority of the Consuls,
Nature's Claim, Kutzil and Branching Evolution are served. Some reported failures,
such as Everflowing Chalice, need classifier reconciliation against existing
behavioral evidence before new implementation.

Reproduce the reports with:

```bash
node scripts/precon-support.mjs --check
node scripts/coverage-report.mjs --presets --json before-presets.json
node scripts/coverage-report.mjs deck-playtest.txt --merge --json before-corpus.json
node scripts/coverage-report.mjs --top 1000 --json before-top.json
node scripts/coverage-diff.mjs before-presets.json after-presets.json
```

Keep generated reports untracked and compare the same cached card records on
both sides of each implementation change.
