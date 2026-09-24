# 0.31.0 — Quotes and Casualties

This release adds five more rules families for arbitrary Commander decks:

- what a removal took "this way";
- what a sacrifice took;
- effects sized by the event that fired them;
- abilities granted in quotation marks, in two parts.

It also fixes a set of triggers that fired for the wrong event or stacked a
phantom for the enactor. Running copies of 0.30.0 are offered this release by
the in-app updater.

## The casualty ledger ([cluster 139](edhrec-casualties-139.md))

- Effects that read what their own removal took: Fumigate, Decree of Pain,
  Blood Money, Bane of Progress, Terastodon, Winds of Abandon (and its
  overload), Settle the Wreckage, Starfall Invocation, Rise of the
  Witch-king.
- A permanent that survived was not taken: an indestructible one, or one
  saved by regeneration. One that Rest in Peace exiled was destroyed, but was
  not "put into a graveyard this way".
- **Cards that were wrong before:** Noxious Gearhulk's life and Demonic
  Junker's counters were paid even when the destroy failed.

## What a sacrifice took ([cluster 140](edhrec-sacrificed-140.md))

- The sacrificed permanent as it last existed, read by the spell or ability
  that took it: Fling, Kazuul's Fury, Life's Legacy, Momentous Fall, Nasty
  End, Sacrifice, Neoform, Birthing Pod, Oswald Fiddlebender, Jarad, Dina,
  Syr Ginger, Conclave Mentor, Chatterfang, and the Disciples.
- The practice seat gives up the smallest creature worth giving up, and flings
  only for a kill.

## Event amounts ([cluster 141](edhrec-events-141.md))

- "That much" and "that many" read the event that fired the trigger: the
  damage, the life, the counters. Vilis, Cold-Eyed Selkie, Niv-Mizzet,
  Visionary, Kediss, Stuffy Doll, Repercussion, Angel of Destiny, Hornet
  Nest, Simic Ascendancy, Quilled Greatwurm, Nykthos Paragon, Questing
  Beast, Chandra's Incinerator and the Wrathful Dragons.
- **Triggers that fired wrongly:** Coastal Piracy never drew for its own
  attacker; a trampler's hit on a blocker spent its hit on the player; Alela,
  Cunning Conqueror fired on your own turn.

## Quoted granted abilities ([cluster 142](edhrec-grants-142.md), [cluster 143](edhrec-grants-143.md))

- A token created "with" an ability has it (Sedgemoor Witch's Pests,
  Fable's Goblin Shaman, Freyalise's Elf Druid).
- "Until end of turn, target creature gains "When this creature dies,
  return it …"" (Undying Malice, Feign Death, Fake Your Own Death).
- An Aura's or Equipment's trigger fires for its creature (Combat Research,
  Sticky Fingers, Kaldra Compleat).
- Mana abilities granted to a class or an attached permanent (Paradise
  Mantle, Abundant Growth, Insidious Roots, Great Divide Guide).
- Activated abilities granted to the permanents that use them (Umbral
  Mantle, Thornbite Staff, Bootleggers' Stash, Zombie Master).
- Emblems: Chandra, Torch of Defiance's, Nissa, Who Shakes the World's,
  Liliana of the Dark Realms' and Ral, Crackling Wit's.
- **Phantoms fixed:** a planeswalker no longer observes its own emblem's
  quote, and a token's creator no longer observes the token's.

## Validation

12,333 passing tests plus one expected failure across 668 files; lint and the
vite build pass with the standing warnings.

The fixed top-1,000 audit reads 977 executable buckets and 1,783/1,825 served
rows, up from 976 and 1,781 (Disciple of Freyalise and Bear Umbra's line). The
supplied corpus reads 294/310 and 538/586, up from 293/310 and 532/586; the
Golgari Elves preset gains Elvish Warmaster's pump. The live top 3,000 reads
2,408/3,000 cards and 4,763/5,935 rows, up from 2,363 and 4,683; its one
demotion is honest — Ingenious Artillerist's "that much" counts entering
artifacts, which no event carries.

Every new choice was driven in the dev browser through the real controls.
Each cluster also passed:
- an adversarial review, with its defects fixed with tests;
- fresh four-seat Practice pods with zero stalls or validator refusals.
