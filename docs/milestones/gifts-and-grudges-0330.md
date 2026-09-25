# 0.33.0 — Gifts and Grudges

This release fixes the 0.32.0 play report and adds five more rules families
for arbitrary Commander decks:

- halved life totals, libraries and counts, and set life totals;
- puts from hand of several cards, or by several players;
- graveyard tutors and the searches that split their finds;
- control changes — stolen, exchanged, given away and handed back;
- the drawback creatures, whose price falls on whoever controls them.

Running copies of 0.32.0 are offered this release by the in-app updater.

## The 0.32.0 play report ([details](play-report-0320.md))

- **A frozen game.** An engine seat's plan, parked behind an ability the
  human activated, was never woken once a graveyard pick answered it: the
  seat stayed "executing" with nothing to do and the game sat still. The
  pick, its cancel, and the may and pay prompts now wake a parked plan, and a
  backstop wakes any parked plan nothing else will.
- **The Beamtown Bullies** now do what they print: the opponent whose turn it
  is takes the nonlegendary creature card, hasty and goaded, and it is exiled
  at the next end step. It used to come back under its owner's control.
- **Illusionist's Bracers** copy an equipped creature's activated ability.

## Halves and life totals ([cluster 149](edhrec-halves-149.md))

- Half a life total, a library or a count, rounded as printed: Ebonblade
  Reaper, Quietus Spike, Traumatize, Maddening Cacophony's kicker, Peer into
  the Abyss, Wan Shi Tong, The Goose Mother, Endless Ranks of the Dead.
- "That player's life total becomes N", Soulgorger Orgg's "lose all but 1
  life", and Master of Cruelties (it attacks alone, and a player it hits
  unblocked goes to 1 life).

## Puts from hand ([cluster 150](edhrec-hand-puts-150.md))

- Any number of cards, or one card for each of several players, entering
  together once everyone has chosen: Ghalta, Stampede Tyrant; Wrenn and
  Seven; Ugin, the Spirit Dragon; Tempting Wurm; Hunted Wumpus.
- Kodama of the East Tree, Horizon of Progress and PuPu UFO.

## Graveyard tutors ([cluster 151](edhrec-graveyard-tutors-151.md))

- Searches that split their finds between hand and graveyard, the chooser
  being you or the targeted opponent: Final Parting, Jarad's Orders,
  Intuition, Gifts Ungiven, Oriq Loremage.
- Unmarked Grave's nonlegendary search, Fauna Shaman's "Discard a creature
  card", Old Stickfingers.

## Control changes ([cluster 152](edhrec-control-152.md))

- Kellogg, Zealous Conscripts, Captivating Vampire, Humble Defector, Homeward
  Path, Insurrection, Gilded Drake (the exchange that still resolves when its
  target is gone, or sacrifices the Drake), Coveted Jewel.
- Alexios, Deimos of Kosmos passes to each player at their upkeep, can't be
  sacrificed and can't attack its owner.
- Bronze Bombshell's trigger fires whenever a player other than its owner
  controls it.
- **Fixed:** a plain "gain control of target creature" (Agent of Treachery,
  Keiga's death trigger) no longer ends when its source leaves — Keiga's
  creature used to go straight back.

## Drawback creatures ([cluster 153](edhrec-drawbacks-153.md))

- Phyrexian Negator, Mindslicer, Eater of Days (its controller skips their
  next two turns), Leveler, Inverter of Truth, Worldgorger Dragon, Bane of
  Bala Ged, Breaker of Armies (every creature able to block it must),
  Hellcarver Demon and Boldwyr Heavyweights.
- Magus of the Wheel, Sting, the Glinting Dagger, Lure.

## Validation

12,542 passing tests plus one expected failure across 679 files. The fixed
top 1,000 reads 980/1,000 and 1,786/1,825 (979/1,000 and 1,785/1,825 at
0.32.0). The live top 3,000 reads 2,464/3,000 and 4,856/5,933 (2,442/3,000
and 4,821/5,933 at 0.32.0). The supplied corpus reads 295/310 and 539/586
(294/310 and 538/586 at 0.32.0). Each cluster was driven through the table.
