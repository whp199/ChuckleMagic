# EDHREC cluster 546 — Flipped for good, and prepared

Two kinds of two-faced card that are not transforming double-faced
permanents, measured over every Commander-legal card: 36 cards whose other
face the engine could not reach.

The Kamigawa flip cards — 19 cards (Rune-Tail, Kitsune Ascendant //
Rune-Tail's Essence, Budoka Gardener // Dokai, Weaver of Life, Nezumi
Graverobber // Nighteyes the Desecrator, Nezumi Shortfang // Stabwhisker the
Odious, Sasaya, Orochi Ascendant // Sasaya's Essence, Homura, Human Ascendant
// Homura's Essence): "flip Rune-Tail", "flip this creature", "you may flip
it" and "return it to the battlefield flipped". Eighteen of them flip.

**Reads.** A flip card is one card with two halves (CR 710). Flipping turns
the permanent upside down for good: it is the same object, with its counters,
damage and attachments, its colour and mana cost kept, and its other half's
name, type line, text, power and toughness; it never flips back, and in
every other zone it is the unflipped card again. The table turns the card
image over and marks it; a scenario names it by its unflipped card. Each
flip is an effect of the card that prints it, and only of that card:
- "When you have 30 or more life" (Rune-Tail) and "When this creature has
  flying" (Student of Elements) are state triggers, raised once while the
  condition holds and the permanent can still flip;
- "If you control ten or more lands/creatures" (Budoka Gardener, Orochi
  Eggwatcher), "If you have nine or more cards in hand" (Jushi Apprentice),
  "If no cards are in that graveyard" (Nezumi Graverobber) and "Then if that
  player has no cards in hand" (Nezumi Shortfang) are read as the ability
  resolves, after the land, the token, the draw, the exile or the discard
  before them — a human's own choice of land or discard included;
- "Reveal your hand:" is a cost that shows every card (Sasaya), and seven
  land cards flip it;
- the end step triggers read their intervening "if": three creatures died
  (Kuon), two Auras on it (Kitsune Mystic), two ki counters and "you may"
  (Callow Jushi, Cunning Bandit, Faithful Squire, Budoka Pupil, Hired Muscle);
- damage to an opponent flips Akki Lavarunner, and Bushi Tenderfoot flips
  when a creature it dealt damage to this turn dies — the turn now keeps
  which creature damaged which, so that trigger (Sengir Vampire's too) no
  longer answers every death;
- Homura returns from the graveyard flipped when it dies.
With the other half reachable its lines are judged like any other: Homura's
Essence gives the anthem, flying and the quoted {R} ability on one line,
Stabwhisker counts the cards an opponent's hand is short of three, Tok-Tok
adds 1 to a red source's damage to any player, Kenzo's "Double strike;
bushido 2" is two abilities, and Tomoya draws by its controller's hand.

Creatures that become prepared — 16 cards (Stensian Sanguinist //
Exsanguinate, Emeritus of Truce // Swords to Plowshares, Joined Researchers //
Secret Rendezvous, Sanar, Unfinished Genius // Wild Idea, Naktamun
Lorespinner // Wheel of Fortune, Tam, Observant Sequencer // Deep Sight).
All sixteen now become prepared.

**Reads.** Cluster 380 served the prepared creature's copy of its spell;
what was dead was the line that prepares it. "Sanar enters prepared." is the
entry line under the creature's own name; "Tam becomes prepared" and "it
becomes prepared" are the effect under a name or "it", for the card that
prints them only. The triggers were there — a land, a creature spell, an
attack, cards leaving a graveyard — and the conditions are read as
intervening "if"s: this creature isn't prepared, an opponent has more cards
in hand, a player has one or fewer, three or more artifact and/or creature
cards in the graveyard. Emeritus of Truce counts creatures after its Inkling
is made, for the player its controller named; Yavimaya Bloomsage reads the
power of the creature its counter was put on; Lluwen exiles a creature card
at sorcery speed; Sanar's Treasure waits for an instant or sorcery cast this
turn. Stensian Sanguinist's attack trigger gives its target deathtouch and
leaves a delayed trigger on that creature for this combat: when it deals
combat damage to a player, the Sanguinist becomes prepared. An engine seat
aims it at its own attacker.

One more — Henrika Domnathi // Henrika, Infernal Seer: "Transform Henrika."
is the card's own transform by the first name its two faces share, and the
Seer's {1}{B}{B} pumps each creature with flying, deathtouch and/or lifelink.

**Validation.** 95 focused tests at the three engine seats and the human's:
- each flip read, and refused on a card that is not a flip card, under
  another card's name, and for a coin; a flipped Budoka Gardener is the same
  object with its counters and cost, cannot flip again, and is the unflipped
  card in a hand, a graveyard and exile; a scenario and a seat's view carry it;
- Rune-Tail at 29 and at 30 life, its trigger raised once, and the Essence
  preventing a Lightning Bolt on a Grizzly Bears;
- Budoka Gardener's tenth land and its ninth, the flip with no land in hand,
  the human's land pick with the count behind it, taken and declined, and
  Dokai's 10/10 Elemental;
- Nezumi Graverobber emptying one opponent's graveyard, not another's;
  Nezumi Shortfang against a last card and against two, a human discarding
  first, a human choosing the opponent; Stabwhisker's life loss at each hand;
- the five ki-counter creatures at two counters and at one, the human's
  offer, and Ichiga, Scarmaker and Kaiso spending theirs;
- Homura dying, returning as the Essence, a Bears at 4/4 flying breathing
  fire, and the Essence not returning in turn;
- Sasaya's revealed hand at seven lands, six and none; Kuon, Kitsune Mystic,
  Student of Elements, Akki Lavarunner and Tok-Tok's extra damage, Bushi
  Tenderfoot only for a creature it damaged, Jushi Apprentice, Tomoya and
  Orochi Eggwatcher;
- Sanar, Lluwen and Jadzi entering prepared; each preparing trigger and
  condition holding and failing; the copies of Wild Idea, Pest Friend, Secret
  Rendezvous, Swords to Plowshares and Exsanguinate cast and gone;
- Stensian Sanguinist's watch, the hit, the delayed trigger, the next combat
  and the end of turn; Henrika transforming on her third mode.

On the family list (36 cards): 8 → 35
executable, 0 → 30 with every row served, and
15 of 128 → 121 of 129 rows served (Kenzo's keyword line now counts as two).

Not served: Initiate of Blood (its "When that creature dies this turn" is a
delayed trigger on a creature it damaged, which nothing reads yet), and
these lines of reachable faces — Sasaya's Essence's extra mana for lands of
one name, Autumn-Tail's moving of an Aura, Channel's life for mana, Soul
Tether's Heartwood token and Oracle's Gift's X Fractals. A "target player
draws" ability still draws for its controller (Tomoya).

No older test changed. The validator's withheld list names the two new
appliers (FLIP, WATCH_COMBAT_HIT), as `y2-enactor-verbs.test.js` asks.

The browser drive `scripts/drive-keywords-539-548.mjs` (scenario
`keywords-539-548`) adds three flows: the human attacks with a Grizzly Bears
beside Stensian Sanguinist, names the Bears for deathtouch, connects, sees
the Sanguinist prepared and casts its Exsanguinate copy from exile with
X = 2; with nine lands the human taps Budoka Gardener, puts the Forest from
their hand and the Gardener flips into Dokai, which then makes a 10/10
Elemental; and at the end step the table asks whether to flip a Callow Jushi
with two ki counters, and it becomes Jaraku the Interloper.

The full suite passes 19,312 tests plus one expected failure across 1,108
files. A fresh four-seat Practice game finishes in 124 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 goes from 4,637 to 4,638
executable buckets and from 9,403 to 9,406 served rows.

This is the eighth of ten clusters toward 0.95.0. Arbitrary valid Commander
deck support remains in progress.
