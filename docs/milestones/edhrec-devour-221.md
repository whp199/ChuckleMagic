# EDHREC cluster 221 — devour

Devour (about 23 Commander-legal cards) was counted as a keyword but never
applied. "As this enters, you may sacrifice any number of creatures. This
creature enters with N +1/+1 counters on it for each creature sacrificed
this way." It is now an as-enters choice on every entry path that brings a
card onto the battlefield: cast, reanimated or put into play. The typed forms
read "Devour land N" (Famished Worldsire), "Devour Food N" (Feasting Hobbit)
and "Devour artifact N" (Caprichrome).

The human is asked in the as-enters choice panel. It lists their own
permanents of the printed kind, never the entering creature, and any subset
is allowed, none included. The choice survives capture. An engine seat
devours its own small creature tokens, Food or artifact tokens, and never a
nontoken permanent or a land. The chosen permanents are sacrificed as the
creature enters, so their death triggers fire. The counters are stamped
before the entry replacement pass, so Doubling Season doubles them. Only what
actually left the battlefield counts, and the creature remembers how many it
devoured.

Not served: "for each creature it devoured" and "if it devoured a creature"
riders (Skullmulcher, Tar Fiend, Marrow Chomper, Voracious Dragon, Hellkite
Hatchling), Thromok's "Devour X", and devour on permanents entering in a
batch.

**Validation.** 8 focused tests cover all four seats: the parse of every form,
an engine seat devouring three Saproling tokens, a human's subset and empty
choice with Doubling Season, a refused invalid answer, capture of the open
choice, the typed land devour an engine seat declines, and a reanimated
devourer. The browser drive casts Mycoloth, picks Grizzly Bears and Llanowar
Elves in the panel and sees it enter with four counters. The full suite
passes 13,344 tests plus one expected failure across 748 files. A fresh
four-seat Practice game finishes in 126 seconds with zero stalls or validator
refusals.

Coverage has no regressions and no counted change: devour lines were already
counted as keywords (Mycoloth in the top 3,000), and now do what they say.

This is the third cluster toward 0.47.0. Arbitrary valid Commander deck
support remains in progress.
