# EDHREC: search completion and spell disposal

Green Sun's Zenith now searches for a green creature within the paid X limit, puts the chosen card onto the battlefield and shuffles itself into its owner's library. Eldritch Evolution records the sacrificed creature's mana value during payment, searches up to that value plus two and exiles itself. Both searches may fail to find. The mana value record survives subsequent graveyard changes and uses zero for X outside the stack.

The shared search completion path now honors spell copies, flashback, rebound and printed self-disposal after the human's choice, including deferred entry choices. Flashback also replaces explicit stack departures. Sources: [Eldritch Moon release notes](https://magic.wizards.com/en/news/feature/eldritch-moon-release-notes-2016-07-08), [Double Masters 2022 release notes](https://media.wizards.com/2022/downloads/2X2_Release_Notes/EN_MTG2X2_Release%20Notes_20220418.pdf).

Validation: fourteen engine regressions; real browser X payment, search selection, failing to find and additional sacrifice payment; existing Expedition Map, Inventors' Fair, Nature's Rhythm, Unwinding Clock and Dramatic Reversal browser driver. The full suite found one transposition-witness omission for the new search controller field, corrected with an explicit expected swapped value.

The fixed EDHREC top-1000 report moves from 841 to 843 cards with an executable bucket and from 1,498 to 1,500 of 1,773 served effect rows. There are still 229 cards with one or more unserved rows. This is a routing diagnostic; it does not establish complete rules support. The release remains pending the remaining clusters and final checks.
