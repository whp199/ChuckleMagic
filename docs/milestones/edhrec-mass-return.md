# EDHREC: mass graveyard returns

Rise of the Dark Realms returns creature cards from every live player's graveyard under its caster's control, keeping their owners for later zone changes. Splendid Reclamation and Aftermath Analyst return their controller's land cards tapped. The shared return transaction collects clone and other entry choices before moving any card, then enters the whole group together so entrants can observe one another.

Validation: nine new engine cases, 97 focused entry/Aura regressions, and real browser casts and activation for all three cards. Browser coverage includes four source graveyards, retained ownership, tapped basic and nonbasic lands, and a human clone choice that pauses and resumes the entire batch. Full suite: 9,328 passing tests and one expected failure; lint has zero errors and the two existing hook warnings; production build passes. All five included decks retain zero classified gaps across 353 unique cards.

The fixed top-1000 report has 852 executable buckets and 1,511/1,772 served effect rows; 218 cards still have unserved rows. The release remains pending the rest of that work. These tests do not establish support for every interaction with cards outside the corpus; in particular, Grafdigger's Cage's entry prohibition remains an additional arbitrary-deck gap.
