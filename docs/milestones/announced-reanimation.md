# Announced reanimation and revealed-hand choices

Priest of Fell Rites now chooses a creature card in its controller's graveyard
before paying its tap, three-life and sacrifice costs. The activated ability
keeps the chosen graveyard object's identity through responses, copies and
captures. Countering it or moving the target does not refund the costs, and a
card that leaves and returns to the graveyard is a new object. Its printed
sorcery timing and summoning-sickness restriction remain enforced. Practice
now proposes the activation when a legal target exists.

The shared return resolver also handles The Cruelty of Gix's third chapter:
it announces a creature card from any player's graveyard, returns it under the
controller's control and preserves its owner. The Saga remains until its last
chapter finishes. The first chapter announces an opponent, reveals their whole
hand and lets the controller choose a creature or planeswalker for that opponent
to discard. Empty or ineligible hands finish without an impossible choice.
Actual discard events use the shared mutation path and their triggers wait for
the chapter to finish.

Human choices, every AI seat and saved resolution choices share these paths.
The unpaid activation target picker retains the existing cancellable draft
behavior; capture is supported after activation commits. The revealed-hand
choice supports exact capture and ordinary Resume without revealing or
discarding twice. Read Ahead and Unearth are still separate gaps. Reanimation
with additional type/color riders is outside the exact simple-return reader.

Validation:

- **38 new behavioral tests**. Full suite: **8,720 passed plus one expected
  failure across 452 files**.
- Five human browser scenarios cover cancellation before payment, a captured
  paid activation, Stifle, revealed-hand capture and Resume, opposing-graveyard
  ownership, final-chapter sacrifice and a hand containing only a land. Both
  new choice surfaces were inspected visually.
- A fresh four-seat Practice regression pod completes in **119 seconds**,
  with zero stalls or validator refusals and all game/chat-audit criteria
  satisfied. The retained trace contains no dynamic fallbacks; it does not
  include these new abilities, which the targeted scenarios verify.
- Lint has no errors and the two existing Tabletop hook warnings. The
  production build passes with its standing bundle-size advisory.
- The coverage comparison changes only Gix's first chapter. The merged supplied
  corpus reaches **277/310 executable card buckets and 483/576 served effect
  rows**; deck D reaches **88/100 and 147/177**, with 23 cards having unserved
  rows. Other supplied decks, all seven presets and the cached top 1,000 are
  unchanged. All five included precons retain zero classified gaps.

The prior report already counted the older reanimation registry as served;
these target and response-window corrections therefore improve behavior
without increasing those rows. Broader supplied-deck support remains in progress.
