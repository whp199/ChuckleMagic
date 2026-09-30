# EDHREC cluster 232 — speed

Forty Commander-legal cards use speed (Aetherdrift): "Start your engines!
(If you have no speed, it starts at 1. It increases once on each of your turns
when an opponent loses life. Max speed is 4.)" Their "Max speed —" lines are
abilities the card has only while its controller's speed is 4.

The engine tracked no speed, and the "Max speed —" word was dropped the way
an ability word is. Several of those abilities therefore worked at any speed:
- Muraganda Raceway tapped for {C}{C} and Amonkhet Raceway granted haste;
- Starting Column's draw and Leonin Surveyor's graveyard draw could be
  activated;
- Mendicant Core's and Risen Necroregent's triggers fired;
- Racers' Scoreboard discounted every spell.

The static ones (Nesting Bot's +1/+0, Burnout Bashtronaut's double strike)
never applied at all.

Each seat now has a speed. The state-based check starts it at 1 while the
seat controls a permanent with start your engines!. It then rises by one, once
on each of that seat's turns, after an opponent has lost life that turn, from
any source (combat damage, a Lightning Bolt, a drain). It stops at 4, never
goes down, and stays when the permanents that started it leave. A loss earlier
in a turn, before the seat had speed, does not count. Speed is carried
through the seat mirror, shown on the scoreboard ("Speed 2", "Max speed"),
and told to the model seats.

"Max speed —" now gates every kind of ability:
- activated abilities, mana abilities included, are refused below speed 4,
  with the reason;
- triggers fire only at max speed;
- statics are conditional grants that hold at max speed;
- the mana solver reads a "Max speed —" mana line only at max speed;
- the spell-cost reader reads a "Max speed —" discount only at max speed;
- the draw loop reads Vnwxt's "draw two cards instead" only at max speed.

"If you would draw a card, draw two cards instead" is now read wherever it
is printed (Thought Reflection).

"Your speed" is a count: Samut, the Driving Force's other creatures get +X/+0
and its noncreature spells cost {X} less, where X is the speed. The anthem
reader now takes one fixed half ("+X/+0").

**Validation.** 14 focused tests:
- speed at each of the four seats: it starts at 1, rises once a turn on
  that seat's own turn, stops at 4, and outlives its source;
- a loss before the seat had speed not counting;
- a Lightning Bolt at an opponent raising the caster's speed, at each seat;
- the max-speed gates on mana, statics, a discount and an activation, at
  speed 3 and 4;
- Risen Necroregent's trigger, and Vnwxt's draws;
- Samut's anthem and discount;
- the model seat's speed line.

The browser drive seats the player with Muraganda Raceway: the scoreboard
reads "Speed 1", and after the Grizzly Bears deal combat damage to an
opponent it reads "Speed 2". The full suite passes 13,480 tests plus one
expected failure across 759 files. A fresh four-seat Practice game finishes
in 192 seconds with zero stalls or validator refusals.

Coverage has no regressions. In the top 3,000, Muraganda Raceway and Amonkhet
Raceway credit their start your engines! lines (2 → 3 of 3 rows each; 5,255 →
5,257 of 5,911 served rows). Measured on their own, 32 of the 40 speed cards
execute (104 of 119 served rows).

Not yet served:
- "where X is your speed" outside statics and cost (The Speed Demon's end
  step, Momentum Breaker's life gain, Point the Way's search);
- Hazoret's "can't attack or block unless you have max speed";
- Lightwheel Enhancements' "you may cast this card from your graveyard";
- Far Fortune's damage replacement;
- Outpace Oblivion's "each player who doesn't have max speed".

This is the fourth cluster toward 0.49.0. Arbitrary valid Commander deck
support remains in progress.
