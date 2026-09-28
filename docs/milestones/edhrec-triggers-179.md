# EDHREC cluster 179 — triggers

- "You gain life equal to the damage dealt this way" (Creeping
  Bloodsucker): the damage the sentence before it dealt.
- "Thirty or more artifacts" (Knuckles the Echidna): the number words run
  to fifty.
- "Sacrifice another permanent" (Korvold, Fae-Cursed King), "sacrifice a
  creature other than this creature" and the bare "sacrifice a creature"
  (Glacial Chasm's land): the keep-sacrifice walk takes an `exceptId`, and
  every human path (the modal, the auto-answer, Cancel) passes it.
- "Put a -1/-1 counter on each creature target player controls" (Contagion
  Engine): Collective Effort's template takes any count and kind.
- "When this creature dies, put it on the bottom of its owner's library"
  (Murderous Rider).
- "When Uro enters, sacrifice it unless it escaped": a permanent cast by
  escape keeps the `escaped` stamp until it changes zones. Fixed on the way:
  a trigger wrapper stamped with one of several abilities the event matched
  resolves that one — Uro's sacrifice trigger was resolved as its other
  entry trigger's draw and land.
- Dark Depths: "When Dark Depths has no ice counters on it" is a state
  trigger raised by the state-based check (not under Blood Moon), and its
  mandatory "sacrifice it. If you do, create Marit Lage, a legendary 20/20
  …" makes the named, legendary token.
- "You win the game if there are twenty or more counters on it or you have
  twenty or more cards in hand" (Twenty-Toed Toad).
- "Whenever a creature is exiled from the battlefield" (Soulherder).

**Drive.** `scripts/drive-triggers-179.mjs`: Contagion Engine cast off three
Sol Rings, its entry aimed at AI's Grizzly Bears.

**Not done.** Dour Port-Mage's "without dying" batch, Ingenious
Artillerist's artifact batch, Phyrexian Obliterator, Smuggler's Share.
