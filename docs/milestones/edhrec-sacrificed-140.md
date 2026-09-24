# EDHREC cluster 140 — what a sacrifice took

Fling, Kazuul's Fury, Life's Legacy, Momentous Fall, Nasty End, Sacrifice,
Neoform, Birthing Pod, Oswald Fiddlebender, Jarad's drain, Dina's pump, Syr
Ginger's life, Conclave Mentor's death, Chatterfang's +X/-X, and the
creatures that sacrifice another as they resolve: Disciple of Bolas,
Disciple of Freyalise, Ruthless Technomancer and Sephiroth.

## One record of what the cost took

A spell's additional sacrifice and an activated ability's sacrifice cost now
record the same thing: the permanent as it last existed, at payment (the
record cluster 139's casualty ledger keeps, `engine/lastKnown.js`) — its
power and toughness with every counter and anthem, its mana value, whether
it was legendary, who controlled and who owned it. A spell reads it as it
resolves; a copy of the spell reads the same record.

- "Fling deals damage equal to the sacrificed creature's power to any
  target": the target is chosen as the spell is cast (Kazuul's Fury too).
- "Draw cards equal to the sacrificed creature's power" (Life's Legacy);
  "You draw cards equal to the sacrificed creature's power, then you gain
  life equal to its toughness" (Momentous Fall).
- "If the sacrificed creature was legendary, draw three cards instead"
  (Nasty End).
- "Add an amount of {B} equal to the sacrificed creature's mana value"
  (Sacrifice).
- "a creature card with mana value equal to 1 plus the sacrificed creature's
  mana value" (Birthing Pod, Neoform, Oswald's artifact): exactly that value;
  Neoform's creature enters with its +1/+1 counter.
- "Each opponent loses life equal to the sacrificed creature's power"
  (Jarad); "Dina gets +X/+0 …" (a card called by its own name).
- "You gain life equal to its power": the source's own record when it
  sacrificed itself (Syr Ginger), the creature as it died for a death
  trigger (Conclave Mentor). Anywhere else "its" is not read.
- Chatterfang: "+X/-X", X the Squirrels sacrificed.

## The sacrifice gate

"(You may) sacrifice another creature. (If you do,) …" is asked as the
ability resolves (`engine/sacrificeGate.js`). The chosen creature's record is
taken just before it goes, and "that creature's power" is read from it:
Disciple of Bolas (not optional), Disciple of Freyalise, Ruthless
Technomancer's Treasures, Sephiroth's card. Nissa, Voice of Zendikar's −7
("You gain X life and draw X cards, where X is …") reads on the way.

## The three seats

- The practice seat gives up what the effect wants (one rule,
  `engine/sacrificePreference.js`), and never its commander while another
  creature will do:
  - for a spell or a gate sized by power or toughness (Momentous Fall,
    Life's Legacy, the Disciples), the smallest creature worth giving up
    (3 or more) — not the biggest, which is usually its best threat — and
    never a draw its library cannot pay; with nothing that big, the spell is
    held;
  - Fling and Kazuul's Fury only to finish an opponent: the smallest
    creature that does, aimed at that opponent;
  - for Nasty End, a legendary creature counted as two power smaller, so a
    small legend goes before a token and a 7/7 legend does not;
  - for Neoform, a creature whose mana value plus one is still in its
    library, the biggest such upgrade;
  - Sacrifice and Culling the Weak are not cast: mana it has no plan for.
- The abilities it fires on its own weigh the creature their cost gives up
  (the least valuable, the commander last): Syr Ginger's life only at 10
  life or less, Jarad's drain only for a kill or paid with a token, Greater
  Good only for more cards than it discards.
- At a gate, a "may" only for a creature of power 3 or more; for any other
  payoff (Sephiroth's card) it gives up the least valuable creature, a token
  weighed one power smaller, and a "may" only for a 1/1 or a 2/2 token.
- A model is shown the creatures it may sacrifice and what the spell reads;
  when it names none, it pays with the practice seat's choice — for
  Birthing Pod and Oswald, the plus-one pick above.
- The human is asked the gate at resolution (none for a "may").

## Not done

- Plumb the Forbidden, Rottenmouth Viper, March of Swirling Mist: optional
  sacrifices of any number, with a copy or a cost reduction per sacrifice.
- Food Chain's mana ("1 plus the exiled creature's mana value").
- Ruthless Technomancer's "Sacrifice X artifacts: Return target creature card
  with power X or less".
- "Deals damage equal to the sacrificed creature's power to" anything
  narrower than any target (Brion Stoutarm).

## The review

Two reviewers (the records and the gate; the parser, the audit and the
seats) found:

- the engine seat's power-sized draws (Momentous Fall, the Disciples)
  drawing past its library and losing the game;
- Birthing Pod and Neoform giving up the most expensive creature when the
  library held no upgrade, and Greater Good, Altar of Dementia and
  Ghoulcaller Gisa taking the biggest creature once the preference reached
  them;
- the practice seat firing the newly read Syr Ginger at 40 life and Jarad
  with its commander, and flinging Craterhoof Behemoth at a full-life face;
- a gate whose pick left before the answer, the gate's payoffs that target,
  a token of any size counted as the cheapest sacrifice, the damage template
  claiming a narrower target, and the model prompt's wording for Momentous
  Fall.

All are fixed with tests. Every one of the 18 cards the parser newly reads
was checked through a live path.

## Validation

12,237 passing tests plus one expected failure across 665 files (31 new).
The live top 3,000 reads 2,386/3,000 and 4,710/5,935 (+14 cards, +18 rows,
no regression); the fixed top 1,000 gains Disciple of Freyalise (977/1,000,
1,782/1,825); the supplied corpus and the presets are unchanged. Six scenes
were driven through the table (`scripts/drive-sacrificed-140.mjs`).
Four-seat Practice pods passed in 89 s and 90 s with no stalls, refusals or
fallbacks.
