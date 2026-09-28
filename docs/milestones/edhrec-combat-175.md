# EDHREC cluster 175 — attack and combat-damage payoffs

- "Put a +1/+1 counter on each attacking creature you control" (Drana,
  Liberator of Malakir): counter sweeps read "attacking".
- "Tap all lands that player controls and untap all lands you control"
  (Nature's Will): the damaged player's lands.
- "It deals damage to defending player equal to the number of artifacts they
  control" (Generous Plunderer's attack).
- "Then create a 2/2 red Rebel creature token that's tapped and attacking
  for each experience counter you have" (Otharri): X is the player counter,
  the one this ability just gave included.
- "You may sacrifice a Food. If you do, draw a card" (The Goose Mother): the
  sacrifice gate names its type now (Food, Treasure, Clue, artifact, …), not
  only another creature.
- "Create a number of 1/1 blue Faerie Dragon creature tokens with flying
  equal to the result" (Ancient Gold Dragon): the keyword rider before
  "equal to".

**Drive.** `scripts/drive-combat-175.mjs`: Drana and Grizzly Bears attack;
Drana's first-strike damage grows both before the Bears hit.

**Not done.** Ink-Eyes' reanimation from the damaged player's graveyard,
Battle Angels of Tyr, Aclazotz's "for each opponent who can't", Valley
Rotcaller's subtype-list X.
