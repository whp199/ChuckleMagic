# EDHREC cluster 165 — discard triggers

**Every discard clause is observed.** The discard observer on the event bus
read only the FIRST "whenever … discard … card" sentence on a card, so Bone
Miser's and Waste Not's land clause never fired behind their creature
clause; it now reads every clause, as the draw observer does, and the
matcher still picks the clause that fires.

**"A noncreature, nonland card"** is one qualifier: the trigger split keeps
the list whole, and every negated type refuses (Bone Miser's and Waste Not's
third clause draws). The qualifier reader (`discardQualifierOk`) is shared by
the observer and the matcher; "a permanent card" is any permanent type.

**A discard paid as a cost is a discard.** Cycling's "discard this card" and
"Discard a card: …" costs (Wild Mongrel) now announce the discard event —
so "Whenever you cycle or discard another card" (Archfiend of Ifnir) is
reachable, and every discard trigger sees a cost discard.

**The discarded card in the graveyard.** "Exile that card from your
graveyard" (Necropotence, Currency Converter), and Containment Construct's
"… If you do, you may play that card this turn" (exiled, then a play
permission for the turn).

**Tergrid, God of Fright.** "Whenever an opponent sacrifices a nontoken
permanent or discards a permanent card, you may put that card from a
graveyard onto the battlefield under your control" — both events, read
narrowly so It That Betrays keeps its own sacrifice-return path.

**Drive.** `scripts/drive-discards-165.mjs`: cycling a second Archfiend of
Ifnir kills AI's Llanowar Elves with a -1/-1 counter; Faithless Looting's
discards beside Bone Miser make {B}{B} and draw a card.

**Not done.** Tinybones, Bauble Burglar (stash counters), Inti's "one or more
cards" batch, Necropotence's other lines, Currency Converter's linked-exile
ability.
