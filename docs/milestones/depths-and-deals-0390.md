# 0.39.0 — Depths and Deals

This release adds five more rules families for arbitrary Commander decks:

- triggers read from the board and from departures — Dark Depths' state
  trigger among them;
- statics for colours, counts, taxes and lords;
- spell sentences: wheels, taxes and mass damage;
- activated abilities;
- combat and step payoffs.

Running copies of 0.38.0 are offered this release by the in-app updater.

## Triggers ([cluster 179](edhrec-triggers-179.md))

- Dark Depths is sacrificed for Marit Lage when its last ice counter goes
  (not under Blood Moon); Uro is sacrificed unless it escaped.
- Creeping Bloodsucker, Knuckles the Echidna, Korvold's "sacrifice another
  permanent", Contagion Engine, Murderous Rider, Twenty-Toed Toad,
  Soulherder.
- Fixed: a trigger stamped with one of several abilities its event matched
  resolves that one — Uro's sacrifice trigger was resolved as its draw
  trigger.

## Statics ([cluster 180](edhrec-statics-180.md))

- Allosaurus Shepherd, Defense Grid, Conqueror's Flail, Cover of Darkness,
  Leyline of the Guildpact, Death Baron.
- Nighthawk Scavenger and Tarmogoyf count the card types in graveyards.

## Spell sentences ([cluster 181](edhrec-spells-181.md))

- Timetwister, Echo of Eons, Winds of Change, Dark Deal, Debt to the
  Deathless, Earthquake, Hurricane, Stubborn Denial's Ferocious counter,
  Step Through and subtype typecycling.

## Activated abilities ([cluster 182](edhrec-activations-182.md))

- Spire of Industry, Siren Stormtamer, Swarmyard, Blast Zone, Tyrite
  Sanctum, Tezzeret the Seeker's −5, Arcane Lighthouse, Nezahal.

## Combat and step payoffs ([cluster 183](edhrec-payoffs-183.md))

- Sword of Forge and Frontier (its trigger reached the model seat's
  enactor before), Alesha, Proft's Eidetic Memory, Replicating Ring, Ghalta
  and Mavren.

## Validation

12,851 passing tests plus one expected failure across 709 files. The fixed
top 1,000 reads 981/1,000 and 1,792/1,823 (981/1,000 and 1,791/1,823 at
0.38.0). The live top 3,000 reads 2,630/3,000 and 5,173/5,916 (2,615/3,000
and 5,131/5,916 at 0.38.0). The supplied corpus reads 297/310 and 542/584,
and the Simic Ramp deck gains an ability (121/128). Each cluster was driven
through the table, and a four-seat practice game ran to its end on the
finished release.
