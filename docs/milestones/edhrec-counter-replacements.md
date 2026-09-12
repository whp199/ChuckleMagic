# EDHREC counter replacements

Ozolith, the Shattered Spire adds one +1/+1 counter when counters are put on
an artifact or creature its controller controls. An artifact creature qualifies
once. The placing player does not change the recipient restriction; current
card types and counters placed while entering are respected.

Its sorcery-speed activation pays mana and taps before the response window,
then uses the common counter replacement path. Hardened Scales and Doubling
Season combine with the same path. Phased-out sources and permanents that
lost their abilities no longer apply counter, token, or damage replacements.

Validation: 10 behavioral tests and three browser scenarios, including a saved
activation, the combined six-counter result, and Walking Ballista cast with
X=2 entering with three counters. The full suite passes 9,662 tests plus one
expected failure across 515 files; lint and build pass with standing warnings.
The fixed top-1000 audit has 882 executable card buckets, 1,550/1,764 served
effect rows, and 173 cards with gaps. Version remains 0.14.0.
