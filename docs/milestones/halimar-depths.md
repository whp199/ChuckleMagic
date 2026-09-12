# Halimar Depths ordering

A fresh four-seat Practice game exposed two unresolved Halimar Depths triggers.
Its ordering effect now resolves through a persistent choice: the controller
looks at the current top three cards and picks their order. The next actual
draw follows that order. Practice keeps the printed order without invoking
the fallback. Looking at an empty library does not count as drawing from it.

The trigger stays on the stack during the choice. Capture/restore preserves
the cards and controller; invalid selections cannot move cards. Source
removal does not stop the effect, and responses that change the library before
resolution change the cards inspected.

Validation: 14 behavioral tests cover every seat, short libraries, source
removal, countering, repeated triggers, invalid answers and mirrored captures.
Four browser scenarios cover the real ordering controls, saved choices and
the next draw. The full suite passes 9,707 tests plus one expected failure
across 518 files; lint and build pass with standing warnings.

Halimar Depths is outside the fixed top-1000 snapshot, so coverage remains
884 executable card buckets, 1,553/1,764 served effect rows and 171 cards with
gaps. Version remains 0.14.0.
