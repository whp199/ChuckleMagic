# EDHREC cluster 174 — planeswalker abilities and turn shields

- A planeswalker's loyalty search is served by the search rung (Liliana of
  the Dark Realms' +1, Tezzeret, Cruel Captain's −3); the coverage report now
  credits the loyalty kind beside the activated one. Driven at the table.
- "Untap up to one target creature" (Tyvar, Jubilant Brawler's +1).
- "If it's an artifact creature, put a +1/+1 counter on it" (Tezzeret,
  Cruel Captain's 0): the counter only when the target has every type.
- "Then if your library has no cards in it, you win the game" (Jace, Wielder
  of Mysteries' −8): a live condition the applier checks after the seven
  cards are drawn.
- "Creature spells you cast this turn can't be countered" (Domri, Anarch of
  Bolas' +1) and "Spells you control can't be countered this turn" (Veil of
  Summer): a seat shield for the rest of the turn, read wherever a counter
  applies, cleared at the turn's end, mirrored and saved like the next-spell
  shield.

**Drive.** `scripts/drive-loyalty-174.mjs`: Liliana of the Dark Realms'
search and Tyvar's untap at the table.

**Not done.** "−X" loyalty costs (Tezzeret the Seeker, Ugin), multi-target
tap and untap (Tezzeret the Seeker's +1, Tamiyo's −2), emblems with
triggered abilities.
