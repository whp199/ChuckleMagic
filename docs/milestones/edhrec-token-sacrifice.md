# EDHREC: token creation and sacrifice observers

Mirkwood Bats observes each token its controller creates or sacrifices, Mayhem Devil observes any player's sacrificed permanent, and Tireless Tracker observes its controller's sacrificed Clues. These events remain distinct from entering and dying. A sacrifice replaced by exile still triggers; a permanent spell copy that becomes a token is not a token creation. Simultaneous sacrifices use the battlefield before the group leaves, preserving departing observers and controller identity.

Seventeen new engine cases cover all four seats, simultaneous sacrifices, token copies, Treasure mana payments, replacement destinations, targeted damage, Clue subtypes and negative death cases. All 146 focused tests pass. Browser controls verify landfall into Clue creation, paying and sacrificing a Clue, capturing and restoring a trigger-order choice, and choosing Mayhem Devil's damage target after Mind Stone's sacrifice. Full validation: 9,345 passing tests plus one expected failure; lint has zero errors and two standing hook warnings; production build passes.

The fixed top-1000 report now has 854 executable card buckets and 1,514/1,772 served effect rows. There are 215 cards with unserved rows. Publication remains pending completion of the remaining corpus work.
