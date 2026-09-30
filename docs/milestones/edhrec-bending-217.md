# EDHREC cluster 217 — firebending and waterbend

Firebending (about 26 Commander-legal cards) and waterbend (about 28) were
unread keywords from the Avatar set. This cluster serves firebending and
waterbend as the cost of an activated ability.

**Firebending N.** "Whenever this creature attacks, add N {R}. This mana
lasts until end of combat." It compiles as an attack trigger. The mana is
kept at the boundaries between the declare attackers, declare blockers,
combat damage and end of combat steps, including the first-strike damage
step, and is emptied when combat ends. An additional combat starts without
it. Keyword lists such as "Trample, firebending 4, haste" are split so the
firebending line compiles. "Firebending X, where X is …" reads the
creature's own power (Firebending Student, Fire Lord Zuko), the creatures you
control (Sun Warriors) and your experience counters (Zuko, Firebending
Master).

**Waterbend {N}.** "While paying a waterbend cost, you can tap your artifacts
and creatures to help. Each one pays for {1}." "Waterbend {N}:" and
"Waterbend {N}, {T}:" are read as mana costs that untapped artifacts and
creatures can help pay, one generic mana each. The rule works like improvise
over artifacts and creatures, and creatures can help the turn they enter. A
permanent whose {T} is part of the same cost cannot help. Colored mana still
needs mana. When a seat's mana cannot pay the whole cost, the automatic
payment taps noncreature artifacts first, then the smallest creatures, and
the ability's source last. The human's payment panel opens a Waterbend picker
with the candidates and a suggested payment. The practice AI does not
waterbend before its own combat unless its mana can pay the whole cost. Model
prompts explain the cost, and card text shows "Waterbend {3}".

Not served: waterbend as a spell's additional cost ("As an additional cost to
cast this spell, (you may) waterbend {N}/{X}" and its "if the additional cost
was paid" riders), "discard a card unless you waterbend {2}", ward —
waterbend, Hama's waterbend cast, "whenever you waterbend … firebend"
payoffs, firebending on tokens, and Ozai's unspent-mana riders.

**Validation.** 15 focused tests cover all four seats: firebending parsing,
the mana through each combat step and gone after it, X from power, creature
count and experience counters, a Lightning Bolt cast in combat with the red
mana, the waterbend cost reading, Katara's Waterbend {6} paid with lands,
creatures and an artifact, a {T} source that cannot help and a refused
short payment, the solver's order and its colored-mana limit, and the
practice AI's timing. The browser drive attacks with Fire Lord Azula and
records the pool through each combat step, then pays Giant Koi's
Waterbend {3} through the payment panel's picker with no lands. The full suite
passes 13,305 tests plus one expected failure across 744 files. A fresh
four-seat Practice game finishes in 96 seconds with zero stalls or validator
refusals.

Coverage has no regressions and no counted change: the firebending and
waterbend cards rank below the audited top 3,000.

This is the fourth cluster toward 0.46.0. Arbitrary valid Commander deck
support remains in progress.
