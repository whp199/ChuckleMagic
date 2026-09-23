# 0.29.0 — Rings and Restraints

Five more rules families for arbitrary Commander decks, and a quieter table:
adventures and modal back faces, the modal spells' leftovers, the Ring
tempting you, the stax pieces that lock what the table may do, and flashback
granted by Snapcaster Mage, Past in Flames and Lier. Running copies of 0.28.0
are offered this release by the in-app updater.

## How much the table talks ([milestone](table-talk-level.md))

- A table-talk setting, asked for from the last play-through: **chatty**,
  **only when it matters** (the new default — the model is asked to stay quiet
  unless a play is worth a remark, and remarks ride a spell, an ability or an
  attack, two a seat a turn) or **quiet**.

## The other face ([cluster 129](edhrec-other-face.md))

- Cast an adventurer as its Adventure: it goes on an adventure as it resolves
  and its creature is cast from exile afterwards (a Town's land is played from
  there). Cast a modal double-faced card as its nonland back face (Birgi's
  Harnfel, Tergrid's Lantern, Halvar's Sword of the Realms, Esika's Prismatic
  Bridge). The human's face prompt, the card menu and the commander button all
  ask the same question.
- **A real-play fix under it:** the deck importer dropped every card's faces,
  so split halves, aftermath, modal land backs and transforming cards only ever
  worked in scenarios; imported decks keep them now.

## The modal leftovers ([cluster 130](edhrec-modal-130.md))

- Cryptic Command (the engine seat counters with it, choosing two modes), Crux
  of Fate, Split Up, Perplexing Test, Golgari Charm, Dawn Charm, Sheoldred's
  Edict, Warping Wail and the Scion and Spawn tokens, the Confluences' repeated
  modes, Flame of Anor's Wizard bonus, entwine and combat-only timing.
- Modal credit is honest now: a mode the engine could not run no longer counts
  as served (Jeska's Will and ten others go to the model instead).

## The Ring tempts you ([cluster 131](edhrec-ring-131.md))

- The Ring and its four levels, the Ring-bearer chosen as it tempts you (asked
  of you, chosen by policy for an engine seat), shown on the scoreboard and on
  the bearer: legendary and hard to block, the attack loot, the blocker
  sacrificed at end of combat, and the 3-life drain. Boromir, Nazgûl, Call of
  the Ring (a new "pay 2 life" choice), Galadriel, Faramir, Gandalf, Frodo,
  Samwise, Ringwraiths and the tempt spells.

## The stax pieces ([cluster 132](edhrec-stax-132.md))

- **Activation locks**: Cursed Totem, Null Rod, Collector Ouphe, Stony
  Silence, Damping Matrix, Clarion Conqueror, Linvala, Karn, The Immortal Sun,
  Pithing Needle and Sorcerous Spyglass (which spare mana abilities), and Grand
  Abolisher (now stopping mana creatures too). What a lock refuses is greyed
  out in the card menu with the lock named.
- **Cast limits**: Archon of Emeria, Rule of Law, Deafening Silence, Ethersworn
  Canonist, Teferi, Time Raveler (and its +1 and −3) and Void Winnower (even
  mana values, judged again once X is chosen, and its block lock); nonbasic
  lands and Kismet's lands enter tapped.
- **Attack and block limits**: Silent Arbiter, Crawlspace, The Eternal
  Wanderer, Mirri, Pathrazer of Ulamog and Troll of Khazad-dûm (three or more
  blockers), Moat, Stormtide Leviathan, Sandwurm Convergence and Brazen
  Borrower.

## Flashback, granted ([cluster 133](edhrec-flashback-133.md))

- Snapcaster Mage and the Flashback instant give a card flashback until end of
  turn, Past in Flames gives it to every instant and sorcery in your
  graveyard, and Lier gives it for as long as it stays (and makes every spell
  uncounterable). The card shows in your hand fan with its routes.
- Flashback with other costs: Deep Analysis pays life, Dread Return sacrifices
  three creatures. Every card cast by flashback is exiled however it leaves
  the stack, which lets printed flashback run on every instant and sorcery
  (Unburial Rites, Momentary Blink, Galvanic Iteration and more).
- Torrential Gearhulk casts an instant from your graveyard for free and exiles
  it afterwards.

## Validation

11,946 passing tests plus one expected failure across 658 files; lint and the
vite build pass with the standing warnings. The fixed top-1,000 audit reads
975 executable buckets and 1,781/1,825 served rows (modal credit made honest,
Boromir's Ring line and Harnfel gained) with no regressions; the Golgari Elves
preset gains Golgari Charm and the supplied corpus reads 292/310 and 527/586.
The live top 3,000 reads 2,303/3,000 cards and 4,562/5,938 rows, up from 2,277
and 4,498. Every new choice was driven in the dev browser through the real
controls; each cluster passed an adversarial review (its defects fixed with
tests) and a fresh four-seat Practice pod with zero stalls or validator
refusals.
