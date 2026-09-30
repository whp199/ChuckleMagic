# EDHREC cluster 223 — soulbond

Soulbond (about 25 Commander-legal cards) was unread. "You may pair this
creature with another unpaired creature when either of them enters. They
remain paired for as long as you control both of them" (CR 702.95). The
keyword now compiles as its two triggered abilities, each with an
intervening "if": this creature entering while another unpaired creature
you control is there, and another creature you control entering while both
are unpaired. The human chooses the partner, or declines, in the card panel.
The open choice survives capture. An engine seat pairs with its biggest
creature. A pair is recorded on both objects and unpairs as a state-based
action when either leaves, becomes a new object, changes controller or
stops being a creature. A pairing whose partner is already gone counts as no
pairing, so a flickered partner can pair again as it re-enters. The table
badges paired creatures.

"As long as this creature is paired with another creature, each of those
creatures has … / both creatures get …" applies to both creatures. Keywords
and power/toughness (Wingcrafter's flying, Silverblade Paladin's double
strike, Wolfir Silverheart's +4/+4) use the attachment grants. Quoted
activated abilities use the granted-activation channel. Deadeye Navigator
gives both creatures "{1}{U}: Exile this creature, then return it to the
battlefield under your control", now read as a self-flicker. Casting costs
written as a run of symbols ("{1}{U}:") are read in quoted grants as well as
comma lists.

Not served: quoted triggers granted to a pair (Tandem Lookout, Mirage
Phalanx, Breathkeeper Seraph), which stay honestly counted as unserved.

**Validation.** 9 focused tests cover all four seats: both compiled triggers,
Wolfir Silverheart pairing with the biggest creature and both getting +4/+4,
another creature entering to pair with Wingcrafter (flying for both), unpairing
on control change, death and blink with the flickered partner pairing again,
a human's choice or decline with capture, Deadeye Navigator's granted flicker
used and the pair restored, and the open choice's capture eligibility. The
browser drive casts Silverblade Paladin, restores a capture mid-choice, pairs
it with Grizzly Bears in the panel and Murders the Bears to unpair it. The
full suite passes 13,360 tests plus one expected failure across 750 files. A
fresh four-seat Practice game finishes in 180 seconds with zero stalls or
validator refusals.

Coverage has no regressions. Deadeye Navigator is fully served, and Tandem
Lookout gains its two soulbond rows (top 3,000: 2,661/3,000 and 5,249/5,912).
One correction came up during the work: a targeted blink ("exile target
creature you control, then return it …", Y'shtola Rhul) is still not read as
a self-flicker.

This is the fifth cluster of 0.47.0. Arbitrary valid Commander deck support
remains in progress.
