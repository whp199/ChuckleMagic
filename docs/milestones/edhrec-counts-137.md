# EDHREC cluster 137 — counts that size an effect

"For each", "equal to the number of" and "where X is": Brass's Bounty,
Elven Ambush, Garruk's Wurms, Mycoloth, Thalisse, The Battle of Bywater,
Kabira Takedown, Consuming Corruption, Arabella, The Water Crystal, Tomb of
the Spirit Dragon, Freyalise, One with the Machine, Earthshaker Dreadmaw,
Basilisk Gate, Night of the Sweets' Revenge, Tyvar, Olivia's Wrath,
Mutilate, Summon: Titan, Fists of Flame, Xenagos, and the doubled powers of
Bulk Up, Unleash Fury, Legion Leadership, The Skullspore Nexus, Two-Handed
Axe, Tifa Lockhart and Thrakkus. The cluster also fixes counts the audit
credited while the game made the wrong amount.

## One vocabulary

The shared count vocabulary (`parseCountPhrase`) reads a closed list of
adjectives before its noun: a colour, "colorless", "multicolored",
"legendary", "basic", "snow", "token" and "nontoken", "non<card type>" and
"non-<creature type>" ("green creature you control", "basic Swamp you
control", "creature tokens you control"). A count without one stays exactly as
it was. "Tokens" counts the token flag, since a token copy carries the copied
type line.

The X vocabulary (`parseXDescriptor`) also reads:

- the "for each" forms of a counter tally ("for each +1/+1 counter on this
  creature", "for each counter on it" of any kind);
- "this creature's power" and "<Name>'s power";
- "creatures you control with power 2 or less";
- the per-turn tallies of cards drawn and tokens created this turn.

An "other" count now knows who is asking, so Earthshaker Dreadmaw never counts
itself. `creatureTypeNames` no longer builds a regular expression per type on
each call. A count that reads every permanent's creature types stays cheap,
and the answer is unchanged over every cached type line.

## Read as it applies

A count is read when its effect applies (CR 608.2h). When an earlier
instruction in the same ability changes what is counted, the effect is
emitted once at a unit X and wrapped in `COUNT_SIZED`. The wrapper's applier
reads the count on the board as it then stands and scales the fields X sizes:

- Assemble the Legion's new muster counter, then its Soldiers;
- The Battle of Bywater's wipe, then its Foods;
- Fists of Flame's draw, then its pump.

Atoms that share one printed X ride one wrapper, so the count is read once:
Descent into Avernus's Treasures and damage for each player, and Consuming
Corruption's damage and life. A count of zero is logged. A saved continuation
holding a wrapper is checked when a save is restored:

- the count must be a live one;
- it may hold one to eight parts, and never another wrapper;
- every unit must be finite.

## What the audit credited while the game was wrong

- **A counter's "for each"** was read as part of the recipient, so one
  counter was placed. Immaculate Magistrate now counts its Elves. Bane of
  Progress ("for each permanent destroyed this way") refuses, since that count
  is not in the vocabulary.
- **A bare or tailed X on counters** became the string "1X":
  - Blast Zone and Black Sun's Zenith now read their paid X.
  - Railway Brawler puts its counters on the entering creature, sized by that
    creature's power, instead of on itself.
- **A token's "for each"** was swallowed into its keyword list, making one
  token. Hangarback Walker, Assemble the Legion, Twitching Doll and Crowded
  Crypt now make one token per count, off the last known counters when the
  source has left.
- **"X mana of any one color, where X is …"** made one mana. Sanctum Weaver,
  Kami of Whispered Hopes (its power under anthems), Baldur's Gate and Arbor
  Adherent now make X. An X this cannot read makes nothing: The Core no longer
  makes its wrong single mana. Cabal Stronghold's "basic Swamp" count now
  produces mana.
- **The damage template swallowed an earlier instruction** in its sentence.
  It no longer reads a damage clause when the text before "deals" holds a
  quote or an instruction verb followed by "and". That affected:
  - Descent into Avernus's Treasures;
  - Vivi Ornitier's counter, now served as the counter and then the damage;
  - the quoted token triggers of Circle of Power and Transpose, now honestly
    unread.

## The atoms that take a count

- **Tokens:** "create N <token> for each <count>", and the count said first
  ("For each land you control, create a Treasure token.").
- **Damage:** "deals damage equal to <count> to <target>"; an X damage aimed
  at a creature or planeswalker asks for its target.
- **Damage and life, one X:** "… deals X damage to … and you gain X life,
  where X is …".
- **Mill:** "each opponent mills cards equal to <count>".
- **Pumps:**
  - "target creature gets +X/+X …, where X is";
  - "creatures you control get +X/+X …";
  - "all creatures get -1/-1 until end of turn for each Swamp you control";
  - "each non-Vampire creature gets -X/-X …", where a Changeling is a Vampire
    and is spared;
  - target pump-and-grants with an X: Xenagos's "that creature's power",
    Summon: Titan and Fists of Flame.
- **Doubling a power** (CR 701.9): a target's, the equipped attacker's, the
  source's by name, and each creature of a type. A negative power goes further
  down.

## The seats

- **Practice seat:**
  - holds a card or ability sized wholly by a count that is zero, unless the
    effect's own draw raises it;
  - casts a count-sized shrink only when it kills more of the opponents'
    creatures than its own;
  - casts a count-sized pump or a doubling in its own turn before combat, on a
    creature that can attack;
  - aims X damage at an opponent's creature.
- **Model seat:** told "Now: X = 3 now (gates you control)" on the card and on
  the activatable ability's row.
- **Human seat:** sees the same note in the card menu's ability and cast
  details.

## Also found

- **Alchemist's Talent's level 3** and **Caesar, Legion's Emperor's attack
  trigger** would have been credited with a condition or an instruction
  swallowed:
  - Alchemist's Talent's "if mana from a Treasure was spent" was lost by the
    new damage "equal to" template, whose subject may not now hold a comma or
    start with a condition word.
  - Caesar's "you may sacrifice another creature. When you do" was a trigger
    header nothing reads.
  - The audit's modal credit, on both measures, now requires a trigger the
    event bus delivers, and a header ending in "When you do" is not one.
- The routing sweep found further cards now served, each tested: Jacked Rabbit,
  Elenda, Regal Force, Avenger of Zendikar, Elvish Promenade, Hooded Hydra and
  Phylath.

## Found in review

An adversarial review confirmed six defects, all fixed with tests:

- **A late-bound draw counted its X twice.** The draw emitter ignored the unit
  X, so the wrapper multiplied the full count by the live count. No printed
  card reaches that pair yet; the test composes two real atoms.
- **Elenda's Vampires missed her anthems.** A source that has left is now read
  at the power stamped as it left (CR 608.2h), with anthems and equipment
  included.
- **A count of zero dropped what X does not size.** Fists of Flame whose draw
  was replaced still grants trample at +0/+0.
- **The practice seat held a spell whenever one part's count read zero.** It
  kept The Battle of Bywater with no creature of its own, which is when the
  wipe is worth most. A spell or ability is held at zero only when the count
  sizes everything it does.
- **The practice seat aimed an activated pump at a creature that could not
  attack.** Basilisk Gate and The Skullspore Nexus now go on the biggest
  creature that can attack, or are kept.
- **The model's note for a card it may cast from another seat's exile**
  counted from the owner's seat. It counts from the caster now.

The review also noted that the audit still credits The Core's mana row by its
kind although the row now makes nothing. That is the recorded X-mana
over-credit (cluster 136), and it is not claimed.

## Validation

Sixty-one tests (`edhrec-counts-137.test.js`, fixture
`edhrec-counts-137.json`, real Scryfall text). Each fix was reverted once and
a test failed. The faster creature-type reader is pinned against the old one
over every cached type line. 12,125 passing tests plus one expected failure
across 662 files; lint and the vite build pass.

Driven in the browser (`scripts/drive-counts-137.mjs`,
`scenarios/counts-137.json`), ten scenes, through the real controls:

- Basilisk Gate, with the card menu saying "X = 3 now" and a capture round
  trip.
- Brass's Bounty, with the hand menu saying the count.
- The Battle of Bywater's Foods after the wipe.
- Fists of Flame after an Opt.
- Mutilate.
- Bulk Up and Legion Leadership.
- Xenagos's beginning-of-combat target.
- Assemble the Legion's upkeep.
- Sanctum Weaver's three mana.
- Descent into Avernus for all four seats.

Fresh four-seat Practice pods passed in 123 s and 108 s with no stalls or
refusals.

The fixed top 1,000 is unchanged at 976/1,000 and 1,782/1,825, and the
presets are unchanged. The supplied corpus stays at 532/586: One with the
Machine gains, and Astarion's Thirst refuses honestly. The live top 3,000
reads 2,353/3,000 and 4,660/5,935, up from 2,332 and 4,630.

The losses are honest refusals:

- Bane of Progress;
- Circle of Power and Transpose, whose tokens' quoted triggers were dropped.

A corpus routing sweep named every changed card, and each is served with a
test or refuses honestly.

## Deferred

- **Static power and toughness counts** (Ethereal Armor, Jarad, Multani, Kor
  Spiritdancer, Bruenor, Heroes' Podium, Beanstalk Giant, Haughty Djinn, the
  token CDAs) and the end-anchor over-credit in the attach scan: cluster 138.
- **Casualty counts** ("for each creature destroyed this way": Fumigate,
  Decree of Pain, Blood Money, Bane of Progress, Terastodon).
- **Per-player scope:**
  - "that player controls": Price of Progress, Sunspine Lynx, Sword of War and
    Peace;
  - "their hand": Folio of Fancies.
- **Arithmetic:** half, twice, plus, a difference.
- **Other counts:** creatures that died this turn (Mahadi); a sacrificed
  creature's stats on a spell's cost (Fling).
- **Cost reductions sized by a count:** Embercleave, Ancient Stone Idol.
- **Card-specific:**
  - Valley Rotcaller's ", and" list;
  - Liliana of the Dark Realms' sign choice;
  - Swarmyard Massacre's exclusion list;
  - Astarion's Thirst's exiled power (it had written the string "X");
  - Alchemist's Talent's Treasure condition;
  - Caesar's reflexive sacrifice;
  - the quoted token triggers.
- **The Core and Crypt of Agadeem:** both need the graveyard in the mana
  context.
