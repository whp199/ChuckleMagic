# 0.43.0 — Opening Moves

Five Commander rules clusters add opening-hand land actions, a discard-to-enter
replacement, draw-and-return choices, exerted mana with haste, and activation
payment restricted to a chosen color.

## 199 — Gemstone Caverns

After all mulligans, a player other than the starting player can begin with
Gemstone Caverns on the battlefield with a luck counter. Its controller then
exiles a card from their remaining hand before taking another opening action.
The human choice survives capture; AI seats re-read the hand after each action.
The starting player cannot use the ability. A luck counter changes its mana
production to any color; a normal land play or blink does not create one.
Existing Leyline opening actions use the same ordered flow.

## 200 — Mox Diamond

Discarding a land is an entry replacement. Casting Mox Diamond requires no
land, and its controller chooses whether to discard only when it would enter.
Declining, or having no land, sends it to its owner's graveyard without an entry
or death event. Discard triggers and graveyard replacements still apply.

The shared entry path also handles reanimation, blink and entering as a copy.
Simultaneous entries reserve distinct lands, with human decisions made before
the entries complete. Entry choices and their remaining instructions survive
capture. The classifier accepts the complete replacement instruction.

## 201 — Sylvan Library

The draw-step trigger offers two additional draws, completes their replacement
choices, and selects up to two cards actually drawn this turn that are still in
hand. Earlier draws qualify; cards returned to the hand without being drawn do not.
For each selected card, its controller pays 4 life or returns it to the library.
The selected return order determines the resulting top cards.

Every selection can be saved and resumed, including an intervening dredge
choice. Draw expansion, stolen draws and draw limits use the existing draw
pipeline. Paying to zero is allowed when the payment is legal; state-based
actions wait until the ability finishes. AI seats apply the same rules.

## 202 — Arena of Glory

The second mana ability pays red, taps and exerts the land, then adds two red
mana without using the stack. Automatic payment does not silently exert it.
Exertion prevents its next untap, even if another effect untaps it first.

The mana pool records which mana grants haste. Spending that mana on a creature
spell grants haste through the end of that turn, including after capture or the
land's departure. Spending it only to activate a mana filter does not grant
haste to a spell paid with the filter's output. Noncreature spells, copies,
blink and resolution in a later turn do not inherit the grant.

## 203 — Throne of Eldraine

The draw ability spends only mana of the color chosen for that permanent.
Generic activation reductions apply before the color restriction. Other colors
can pay for mana filters, but the final activation payment must use the chosen
color. The Throne's mana restricted to monocolored spells cannot pay for this
ability. Human controls, AI execution and payment validation share the rule.

## Verification

The five focused suites cover every seat, human choices, replacement effects,
entry copies, mana provenance, cleanup and saved continuations. The durable
browser driver is `scripts/drive-openings-payments-199-203.mjs`, with
`scenarios/openings-payments-199-203.json`. It exercises all five features and
restores the opening, entry, draw, life-payment and mana states through the
real table. A fresh four-seat Practice game finishes in 72 seconds with zero
stalls or validator refusals; the table-talk audit passes.

The final suite has 13,135 passing tests plus one expected failure across
730 files. Lint has no errors and two existing hook warnings; the build and
included-precon checks pass. The five included precons retain zero classified
gaps across 353 unique cards.

All four coverage comparisons have no per-card or ability regressions. The
fixed top 1,000 improves from 984 to 985 executable buckets and from 1,796 to
1,801 served rows out of 1,823. The top 3,000 improves from 2,650 to 2,651
executable buckets and from 5,218 to 5,223 served rows out of 5,917. Each of the
five newly served rows belongs to a card verified in this batch. The supplied
corpus stays at 298/310 buckets and 545/584 rows; the seven presets are unchanged.

Rules reference: [Magic Comprehensive Rules](https://magic.wizards.com/en/rules),
particularly opening actions (103.6), state-based actions (704), entry replacement
(614), mana abilities (605), exert (701), and spell-to-permanent continuity (400.7).

Arbitrary legal Commander deck support remains in progress. Classifier coverage
records which execution paths are recognized; it is not proof of every printed
interaction. Continue with five clusters per release.
