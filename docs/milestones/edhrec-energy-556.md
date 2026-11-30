# EDHREC cluster 556 — Energy by the amount

A family measured over every Commander-legal card: the energy lines the
engine could not yet execute, after fixed amounts were served (clusters 167
and 310) — energy got or paid by an amount. Most of the 63 cards rank past
5,000; one reader per wording serves every card that prints it.

- "You get an amount of {E} equal to …", "you get that many {E}" and "If
  you would get one or more {E}, you get twice that many {E} instead" — 29
  cards (Volatile Stormdrake, Aetherflux Conduit, Aether Refinery, Sphinx of
  the Revelation, Electrosiphon); served on 17 of the family's cards, with
  "you get six {E}", "{E} for each …" and "Whenever you get one or more {E}".
- "Pay X {E}", "Pay eight {E}", "you may pay one or more / any amount of
  {E}", "unless you pay {E}{E}" — energy paid by an amount, 28 cards
  (Volatile Stormdrake, Chthonian Nightmare, HELIOS One, Rush of
  Inspiration // Crackling Falls, Aetherflux Conduit); served on 13.
- Every other dead line with {E} — 63 cards in all; served besides on
  Liberty Prime, Recharged, Inventor's Axe and Aethersphere Harvester.

**Reads.** Getting energy by an amount is the player-counter atom with an X
read as it resolves: the mana spent to cast the spell a cast trigger names
(Aetherflux Conduit), the event's number (Sphinx of the Revelation's life
gained, Peema Trailblazer's combat damage), a count or a stat on the board
(Sentry Bot, Aetherwind Basker, Rampaging Aetherhood, Peema Aether-Seer —
Scurry of Gremlins counts after its own Gremlins enter), the spell's X
(Wrath of the Skies), a number word (Aethertide Whale), and the countered
spell's mana value, read off the stack before it leaves (Electrosiphon). An
X of zero gets nothing and says so. Aether Refinery's "twice that many" is a
replacement beside Izzet Generatorium's "plus one", applied in the same
place to the player who controls it; with both, the player takes the
larger order (CR 616.1): each "plus one", then each doubling. "Whenever you
get one or more {E}" (Aether Revolt, Fabrication Module, Territorial
Gorger, Brotherhood Scribe "during your turn") listens to the energy its
controller gets, whoever gives it, and "that much" is the energy got.
Solemnity stops both the energy and the trigger.

**Reads.** Energy paid as an effect resolves is one step after what the
effect does first (CR 608.2c): Galvanic Discharge and Harnessed Lightning
get {E}{E}{E} and then pay any amount for that much damage to the target
announced on cast; Die Young shrinks by -1/-1 for each {E} paid; Wrath of
the Skies destroys each artifact, creature and enchantment with mana value
up to the amount paid — zero included, which still destroys what costs
zero, since "any amount" is always paid and only "one or more", a mana
value or an "unless" can be declined; Aether Refinery and Pia Nalaar make an X/X for one
or more {E}, and Rampaging Aetherhood takes that many +1/+1 counters;
Confiscation Coup gains control of its target for an amount equal to its
mana value; Rush of Inspiration discards at random and Electrozoa taps
unless {E}{E} or {E} is paid; Greenbelt Rampager pays {E}{E} whenever it can
and otherwise returns to hand with {E}. Paying {E} removes that many energy
counters (CR 107.14), never more than the player has. The human is asked
with the energy and any cards just drawn in hand — a choice those draws
raise (dredge, a revealed first draw) comes first, and the payment waits
behind it — the spell on top of the stack above anything the energy
triggered, offered every amount up to the energy they have; an engine seat pays what
kills its target, the sweep that takes more from its opponents than from
itself, everything for a token or counters, and an "unless" or a mana
value whenever it can.

**Reads.** "Pay X {E}" as an activation's cost (Sphinx of the Revelation's
"Draw X cards") is an X its activator names before paying, up to the
energy they have — the human in the number prompt the loyalty X uses, an
engine seat with every {E} it has short of its library's last card — paid
off their counters with the turn's tally, and the X rides the stack item.
"Pay eight {E}" already read; Aethersquall Ancient's "Return all other
creatures to their owners' hands" now reads too. "You get {E}{E} and draw a
card" (Liberty Prime), "Equip—Pay {E}{E}" (Inventor's Axe) and "This
Vehicle gains lifelink" (Aethersphere Harvester) are the other lines served.

**Validation.** 45 focused tests at the three engine seats and the human's:
- Aetherflux Conduit gets three for a Divination; Sphinx of the Revelation
  four for four life; Peema Trailblazer six for six damage; Electrosiphon
  counters a Shivan Dragon and gets six; Aethertide Whale six; Scurry of
  Gremlins three with its two Gremlins on the board;
- Aether Refinery makes two into four, six beside Izzet Generatorium and
  eight beside another Refinery, and never another player's; Solemnity
  stops it; Aether Revolt and Fabrication Module trigger on their
  controller's energy only;
- Galvanic Discharge pays two of three to kill a Grizzly Bears and keeps the
  rest; Harnessed Lightning pays all it has; Die Young kills a Llanowar
  Elves; Wrath of the Skies with X = 4 pays four to take a Hill Giant and a
  Mind Stone and spare its own Shivan Dragon, and paying zero still takes
  three opposing 0-cost tokens (with X = 2 it keeps its own Bears that way);
- Aether Refinery's token is 4/4 with its own doubling; Rampaging
  Aetherhood puts four counters on; Confiscation Coup takes a Grizzly Bears
  and cannot afford a Shivan Dragon; Rush of Inspiration and Electrozoa pay
  or discard and tap; Greenbelt Rampager pays or returns with {E};
- the human chooses Galvanic Discharge's amount or none, every amount up to
  53 {E}; pays or declines Rush of Inspiration's {E}{E} with the two cards
  already drawn — after dredging Life from the Loam for the first draw,
  which is asked first; and "Pay nothing" for Wrath of the Skies still
  destroys two Memnites;
- Sphinx of the Revelation draws the X it pays, refuses an X above its
  energy, and the practice seat names every {E}; HELIOS One's and Chthonian
  Nightmare's X, which must match a target, keeps their lines unread and
  not activatable.

Over the family's 63 cards, executable cards go from 34 to 50, cards with
every row served from 0 to 27, and rows served from 80 to 112 of 154.

The browser drive `scripts/drive-keywords-549-558.mjs` (scenario
`keywords-549-558`) adds three flows: the human casts Rush of Inspiration //
Crackling Falls with {E}{E}, draws two and is asked to pay {E}{E} or discard
at random, and pays; aims Galvanic Discharge at AI's Craw Wurm and chooses
to pay all four {E}; and activates Sphinx of the Revelation, names X = 2 in
the number prompt and draws two.

Not served: an X bound to a target's mana value on an energy cost (Chthonian
Nightmare, HELIOS One) needs the target-first activation the mana {X}
binding has, built again for a non-mana X on both sides of the table; a
graveyard target (Jolted Awake), a payment chosen on a death trigger with a
reflexive payoff (Behemoth of Vault 0, Territorial Aetherkite), an exchange
before the payment (Volatile Stormdrake), a counter unless its controller
pays for each {E} (Aether Spike), alternative costs in energy (Nissa,
Worldsoul Speaker, Primal Prayers), unearth, reconfigure and replicate paid
in energy, and the count words the X reader does not know ("artifact
creatures", "nonbasic lands that player controls", excess damage) keep
refusing, as do Aetherflux Conduit's free casts on an activation.

The full suite passes 22,253 tests plus one expected failure across 1,152
files. A fresh four-seat Practice game finishes in 184 seconds with zero
stalls or validator refusals.

Coverage has no regressions. The fixed top 1,000, the top 3,000, the presets
and the supplied corpus are unchanged. The top 5,000 is unchanged: 4,652
executable buckets and 9,461 served rows.

This is the sixth of eight clusters toward 0.99.0. Arbitrary valid Commander
deck support remains in progress.
