# Reflexive graveyard choices

Kroxa and Kunoros now resolves its graveyard ability in two stages. Its entry
or attack trigger has no target. The controller may exile exactly five cards,
then a separate reflexive trigger announces a remaining creature card before
players receive priority. Countering that second trigger does not refund the
exile. Declining, insufficient cards, and paying all five with no return target
are handled explicitly.

The shared graveyard target identity prevents a card that leaves and returns
from satisfying the old target. Source removal does not stop either ability.
Copies make independent choices, and copies of the return trigger do not pay
again. Laelia's exile trigger is ordered with the reflexive return after the
whole payment. Exact captures and ordinary Resume preserve both choice stages.
Older unstamped trigger wrappers migrate into the same path.

Optional exact payments now use a shared card-picker constraint: zero or the
full amount is valid; partial selections cannot be confirmed. Panharmonicon
and Ancient Greenwarden also recognize current Oracle's shorter “entering”
wording. Trigger doublers affect the original entry/attack ability, not a
reflexive ability created by it.

The implementation follows the [official Kroxa and Kunoros notes](https://magic.wizards.com/en/news/feature/march-of-the-machine-release-notes)
and [rules 603.2d, 603.3d and 603.12](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- 33 new behavioral tests; full suite **8,653 passed plus one expected failure
  across 450 files**. Older graveyard-gate tests now assert the separate trigger.
- Seven human browser cases cover command-zone tax, exact payment, declining,
  source removal, both countering windows, current trigger doubling, capture
  and ordinary Resume. Both graveyard dialogs were inspected visually.
- Lint has no errors and the two standing Tabletop hook warnings. Production
  build passes with the existing bundle-size advisory.
- Five included precons remain at zero classified gaps. Seven-preset and merged
  supplied-corpus card records are unchanged. The cached EDHREC top 1,000 moves
  to **778/1000 executable card buckets and 1378/1775 served effect rows**;
  only Panharmonicon and Ancient Greenwarden improve.

This checkpoint does not complete the supplied-deck or arbitrary-deck review.
Continue with the remaining graveyard and reanimation interactions.
