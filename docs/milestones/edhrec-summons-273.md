# EDHREC cluster 273 — the summon sagas

The Final Fantasy "Summon:" Sagas in the top 3,000 whose chapters did
nothing:
- Summon: Bahamut IV: "Mega Flare — This creature deals damage equal to the
  total mana value of other permanents you control to each opponent.";
- Summon: Knights of Round V: "Ultimate End — Other creatures you control
  get +2/+2 until end of turn. Put an indestructible counter on each of
  them.";
- Summon: Yojimbo II and III: "Until your next turn, creatures can't attack
  you unless their controller pays {2} for each of those creatures." And IV:
  "Create X Treasure tokens, where X is the number of opponents who control
  a creature with power 4 or greater.";
- Summon: Primal Odin II: "Zantetsuken — This creature gains "Whenever this
  creature deals combat damage to a player, that player loses the game.""

Five more summons outside the top 3,000 now read too:
- Summon: Brynhildr: "When you next cast a creature spell this turn, it
  gains haste until end of turn";
- Summon: G.F. Cerberus: "copy it twice";
- Summon: Esper Ramuh: damage sized by the noncreature, nonland cards in its
  controller's graveyard;
- Summon: Valefor: "Tap up to one target creature and put a stun counter on
  it";
- Summon: Anima: "Each opponent sacrifices a creature of their choice and
  loses 3 life".

**Counts.** "The total mana value of other permanents you control" and "the
number of opponents who control a creature with power 4 or greater" are
counts the X vocabulary reads. "Noncreature, nonland cards" reads as
"noncreature nonland cards".

**A tax until your next turn** (Yojimbo) is Ghostly Prison's tax, on the
player only. It is recorded for the seat and lifted as that seat's next turn
begins.

**A gained ability** (Primal Odin). The permanent keeps the quoted ability
on its text while it remains this object. The printed text returns when it
leaves the battlefield, and a new object starts without it
(`engine/gainedText.js`). "That player loses the game" names the damaged
player.

**The rest.** "Put an indestructible counter on each of them" means the
creatures the mass pump before it named. Cluster 270's next-cast record now
copies twice or grants haste. The opponent sequence (sacrifice, discard,
lose life) skips a discard nobody printed.

**Validation.** 14 focused tests:
- the reads;
- Bahamut and Knights of Round at three engine seats: 6 damage to each
  opponent off Serra Angel and Sol Ring, and the indestructible counter on
  the other creature;
- Yojimbo at three engine seats: the tax for its controller only, lifted as
  its next turn begins; one Treasure for the one opponent with a 4-power
  creature;
- Primal Odin at three engine seats: its combat damage eliminates the
  damaged player and nobody else; a bounced Odin has its printed text again;
- the five smaller summons at three engine seats.

The browser drive `scripts/drive-keywords-269-273.mjs` adds three flows:
- Summon: Bahamut's Mega Flare dealing 6 to each opponent after the draw
  step;
- Summon: Yojimbo's tax on attacks against the human, with its log line;
- Summon: Primal Odin gaining Zantetsuken, and its combat damage making AI2
  lose the game.

The full suite passes 14,437 tests plus one expected failure across 830
files. A fresh four-seat Practice game finishes in 106 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The top 3,000 goes from 5,320 to 5,326 served
rows (Summon: Bahamut, Knights of Round, Primal Odin, and Yojimbo's three);
its executable buckets stay at 2,704, since these cards already counted
through their other chapters. The fixed top 1,000, the presets and the
supplied corpus are unchanged.

This is the fifth and last cluster toward 0.58.0. Arbitrary valid Commander
deck support remains in progress.
