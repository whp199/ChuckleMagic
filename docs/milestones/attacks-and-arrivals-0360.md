# 0.36.0 — Attacks and Arrivals

This release adds five more rules families for arbitrary Commander decks:

- mana triggers — a permanent tapped for mana makes more;
- discard triggers, including a discard paid as a cost;
- attack triggers that count or qualify the declared attackers;
- entering and dying triggers that read what the creature was;
- cards leaving a graveyard, and cast triggers with a qualifier.

Running copies of 0.35.0 are offered this release by the in-app updater.

## Mana triggers ([cluster 164](edhrec-mana-triggers-164.md))

- Leyline of Abundance and Badgermole Cub (a creature tapped for mana),
  Kinnan (nonland permanents), Mana Flare, Heartbeat of Spring, Dictate of
  Karametra and Zhur-Taa Ancient (every player's lands), Gauntlet of Power,
  Fertile Ground, Regal Behemoth, Virtue of Strength.

## Discard triggers ([cluster 165](edhrec-discards-165.md))

- Every discard clause on a card is watched (Bone Miser's and Waste Not's
  land clauses never fired before); "a noncreature, nonland card".
- A discard paid as a cost is a discard (cycling, Wild Mongrel), so
  Archfiend of Ifnir's "cycle or discard" works.
- Necropotence, Currency Converter, Containment Construct, Tergrid.

## Attack declarations ([cluster 166](edhrec-attacks-166.md))

- "Whenever you attack with two or more creatures" (Firemane Commando,
  Twenty-Toed Toad), "one or more Dragons you control attack" (The
  Ur-Dragon draws that many, then puts a permanent from hand), "creatures
  you control with power 4 or greater" (The Earth King fetches that many
  basic lands), "non-Gnome" (Anim Pakal), "this creature and/or your
  commander" (Ainok Strike Leader).
- Mangara's and Firemane Commando's count of attackers at you; Akiri's
  equipped attacker; Duelist's Heritage.

## Entering and dying ([cluster 167](edhrec-arrivals-167.md))

- A death trigger that names a creature type now checks it (Wilhelt fired on
  every death before); "without flying" (Luminous Broodmoth), "with a -1/-1
  counter on it" (Necroskitter), "enters tapped" (Amulet of Vigor).
- Unstoppable Slasher, Massacre Girl, Known Killer, Chainer, Liesa,
  Forgotten Archangel, Enduring Courage, Hero's Blade, Thornbite Staff,
  Intruder Alarm, Junk Winder, Lord Skitter.
- Energy and experience counters (Guide of Souls, Meren); an energy cost is
  now checked and paid — before this release energy costs were free.

## Graveyard-leave and cast triggers ([cluster 168](edhrec-casts-168.md))

- "Whenever one or more cards leave your graveyard" (Teval, Insidious Roots,
  Teval's Judgment), including a spell cast from the graveyard.
- "Their first spell each turn", "their first multicolored spell each turn"
  (Zenith Chronicler), "a spell they don't own" (Gonti, Night Minister),
  Liberator's mana-spent condition, Jeskai Ascendancy, Black Waltz No. 3.

## Validation

12,728 passing tests plus one expected failure across 694 files. The fixed
top 1,000 reads 981/1,000 and 1,789/1,825 (980/1,000 and 1,787/1,825 at
0.35.0). The live top 3,000 reads 2,583/3,000 and 5,044/5,926 (2,552/3,000
and 4,989/5,926 at 0.35.0). The supplied corpus reads 297/310 and 541/585
(296/310 and 539/585) and the included decks are unchanged. Each cluster was
driven through the table, and a four-seat practice game ran to its end on
the finished release.
