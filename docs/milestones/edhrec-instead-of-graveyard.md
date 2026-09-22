# EDHREC cluster 127 — instead of the graveyard

The "put into a graveyard from anywhere" family was read as nothing: a
sacrificed Blightsteel Colossus stayed in its owner's graveyard, Rest in Peace
exiled nothing, Kozilek's shuffle never happened. In the live top 3,000:
Blightsteel Colossus and Dauthi Voidwalker (both in the fixed top 1,000),
Kozilek, Butcher of Truth; Vigor; Valgavoth, Terror Eater; Ulamog, the
Infinite Gyre; The Darkness Crystal; Liesa, Forgotten Archangel; Nexus of
Fate; Rest in Peace; Worldspine Wurm; Darksteel Colossus; Gisa, Glorious
Resurrector — and Leyline of the Void, which prints the same sentence.

**The replacements** (`engine/graveyardReplacementShape.js` reads the lines,
`engine/graveyardReplacementCore.js` and `engine/graveyardReplacement.js`
apply them):

- a card's own "If Blightsteel Colossus would be put into a graveyard from
  anywhere, reveal Blightsteel Colossus and shuffle it into its owner's
  library instead" (Darksteel Colossus, Nexus of Fate) — the card goes into its
  owner's library, shuffled;
- "If a card or token would be put into a graveyard from anywhere, exile it
  instead" (Rest in Peace), "If a card would be put into an opponent's
  graveyard from anywhere, exile it instead" (Leyline of the Void), "…
  instead exile it with a void counter on it" (Dauthi Voidwalker), "If a card
  you didn't control would be put into an opponent's graveyard from anywhere,
  exile it instead" (Valgavoth — not a card its controller controlled as it
  moved);
- "If a creature an opponent controls would die, exile it instead" (Liesa,
  Gisa) and "If a nontoken creature an opponent controls would die, instead
  exile it and you gain 2 life" (The Darkness Crystal).

Where they apply. A death asks `deathDestination`, which answers "Exile", so
the creature never dies — no dies trigger sees it — and every death site
stamps the exiled card: the void counter (carried through the departure
cleanup that strips a new object's counters), the link to the source
("exiled with ~"), the life to gain, paid as the card arrives. Every other
road to a graveyard — a spell resolving or countered, a discard (the human's
discard prompt and the resolved Brainstorm now pass the arrival observer
too), a mill, a death some site did not route — is settled first thing in
`observeGraveyardArrivals`, before any graveyard observer looks, so nothing
sees the card arrive. A Colossus's own shuffle is settled there even from a
death, so a dies trigger can still see a sacrificed Colossus go. Sources on the
battlefield before or after the event both count (a Rest in Peace destroyed
with the cards it exiles still applies).

**The self-arrival triggers**: "When Kozilek is put into a graveyard from
anywhere, its owner shuffles their graveyard into their library" (Ulamog, the
Infinite Gyre) and "When Vigor is put into a graveyard from anywhere, shuffle
it into its owner's library" (Worldspine Wurm) go on the stack as the card
arrives, controlled by its owner; Vigor's shuffle does nothing if the card has
left the graveyard by then. Under Rest in Peace neither triggers.

**Dauthi Voidwalker's play**: "{T}, Sacrifice this creature: Choose an exiled
card an opponent owns with a void counter on it. You may play it this turn
without paying its mana cost." The human chooses among the cards with a void
counter; an engine seat takes the most expensive spell. The card gets a free
play permission for the turn, read by the ghost hand and every cast path.

Not read: Gisa's upkeep return of the creatures exiled with her (decayed is
not implemented), The Darkness Crystal's reanimation of a card exiled with it,
Valgavoth's play-from-exile line, Yawgmoth's Will's turn-long replacement and
Walk-In Closet's.

Thirteen tests (`src/engine/__tests__/edhrec-instead-of-graveyard.test.js`,
fixture `edhrec-instead-of-graveyard.json`): the lines and their claims, a
sacrificed Blightsteel and a discarded Nexus of Fate shuffled away, Rest in
Peace's mill and death, Leyline of the Void's opponents-only reach, Dauthi's
void counter on a death, Valgavoth sparing a card its controller controlled,
Liesa on a lethal-damage death, The Darkness Crystal's wipe with its life and
a token dying as usual, Kozilek's trigger, Vigor's and its no-op once gone,
Kozilek under Rest in Peace, and Dauthi's play for an engine seat and the
human. Driven in the browser through the real controls
(`scripts/drive-instead-of-graveyard.mjs`, `scenarios/instead-of-graveyard.json`),
four scenes: Rest in Peace exiling a bolted creature and the Bolt; Dauthi
exiling a bolted creature with a void counter, then its ability pressed in the
card menu and the card cast free; Faithless Looting discarding Blightsteel
Colossus and Kozilek; an engine seat's Darkness Crystal exiling the human's
creature and gaining 2 life.
