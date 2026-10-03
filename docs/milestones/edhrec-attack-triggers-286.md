# EDHREC cluster 286 — attack triggers: attacking tokens, pumps and damage

Attack triggers whose payoff was an attacking token, a pump sized by a count,
or damage sized by a count did nothing:
- Brimaz, King of Oreskos: "Whenever Brimaz attacks, create a 1/1 white Cat
  Soldier creature token with vigilance that's attacking.";
- Parhelion II: "… create two 4/4 white Angel creature tokens with flying and
  vigilance that are attacking.";
- Soaring Lightbringer: "Whenever you attack a player, create a 1/1 white
  Glimmer enchantment creature token that's tapped and attacking that
  player.";
- Rampaging Brontodon: "Whenever this creature attacks, it gets +1/+1 until
  end of turn for each land you control.", and Muxus, Goblin Grandee: "… for
  each other Goblin you control.", with its entry: "reveal the top six cards
  of your library. Put all Goblin creature cards with mana value 5 or less
  from among them onto the battlefield and the rest on the bottom of your
  library in a random order.";
- Orcish Siegemaster: "… it gets +X/+0 until end of turn, where X is the
  greatest power among creatures you control.";
- Smaug the Magnificent: "Whenever Smaug attacks, he deals damage equal to
  the number of Treasures you control to any target.";
- Chocobo Knights: "Whenever you attack, creatures you control with counters
  on them gain double strike until end of turn.";
- Oliphaunt: "… another target creature you control gets +2/+0 and gains
  trample until end of turn.", and Restless Ridgeline: "… another target
  attacking creature gets +2/+0 until end of turn. Untap that creature."

**The reads.**
- A token "that's attacking" enters attacking. The trigger's defender is
  only the default: the token's controller chooses whom it attacks (CR
  508.4), so the human is asked. "Attacking that player" names the defender,
  and nobody is asked.
- "It gets +N/+N … for each …" and "+X/+0 …, where X is …" size the
  attacker's own pump by the count.
- A count of permanents you control may be dealt "to any target".
- "Another target creature … gets +2/+0 and gains trample" grants the
  keyword with the pump.
- A trigger naming a legendary by its first name ("Whenever Smaug attacks")
  is the card's own: the event bus now reads the names `cardNames.js`
  already gave every other self-reference.
- "Put all … cards with mana value 5 or less from among them onto the
  battlefield" is a dig that takes every matching card under the cap.

**Validation.** 13 focused tests:
- the reads;
- at three engine seats: Brimaz's Cat Soldier and Soaring Lightbringer's
  tapped Glimmer join the attack on the same player;
- at three engine seats: Parhelion II, crewed, makes two attacking Angels,
  and Restless Ridgeline, animated, pumps and untaps the Hill Giant
  attacking beside it;
- at three engine seats: Muxus's entry puts the two Raging Goblins among the
  top six onto the battlefield, not the second Muxus (mana value 6), and the
  rest on the bottom;
- at three engine seats: Rampaging Brontodon, Muxus, Orcish Siegemaster,
  Smaug with three Treasures, Chocobo Knights and Oliphaunt.

The browser drive `scripts/drive-keywords-284-288.mjs` adds two flows:
- the human attacks AI2 with Brimaz and Rampaging Brontodon: Soaring
  Lightbringer's Glimmer joins unasked, the human sends the Cat Soldier at
  AI2 too, and AI2 takes 14;
- the human casts Muxus: the two Raging Goblins among the top six enter.

The full suite passes 14,630 tests plus one expected failure across 843
files. A fresh four-seat Practice game finishes in 119 seconds with
zero stalls or validator refusals.

Coverage has no regressions. These cards rank past 3,000, so the fixed top
1,000, the top 3,000, the presets and the supplied corpus are unchanged;
the top 5,000 goes from 4,064 to 4,068 executable buckets and from 8,203 to
8,214 served rows across the ten cards above.

Not yet served: Brimaz's block trigger ("… that's blocking that creature"),
Generous Plunderer's damage equal to the artifacts the defending player
controls, Valley Rotcaller's count of several creature types, and Within
Range.

This is the third cluster toward 0.61.0. Arbitrary valid Commander deck
support remains in progress.
