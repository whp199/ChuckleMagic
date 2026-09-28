# EDHREC cluster 193 — comparative combat rewards

Battle Angels of Tyr now checks each of its three rewards when its damage
trigger resolves. The damaged player must lead every other remaining player
in the relevant quantity: cards in hand, lands controlled, or life. Ties fail
only that reward. Each trigger, including Myriad copies and additional trigger
instances, keeps its own damaged player and sees changes from earlier triggers.

The comparisons use the shared conditional-effect path. Draw, Treasure and
life replacements still apply, and a paused draw replacement preserves the
later comparisons through capture/restore. Derived land types count; phased
permanents do not. The ordinary stack allows responses and countering.

Departures now retain hand, land and life counts for effects asking about a
specific player who left the game. This covers conceding with the trigger on
the stack and lethal combat damage. The snapshot is taken before departure,
including simultaneous departures, and contains no hidden card identities.
Other departed players do not participate in the comparison.

The official [Baldur's Gate release notes](https://magic.wizards.com/en/news/feature/commander-legends-battle-baldurs-gate-release-notes-2022-06-01)
specify independent resolution-time checks. The
[Comprehensive Rules, 800.4h](https://media.wizards.com/2020/downloads/MagicCompRules%2020200417.pdf)
require last known information about a specific departed player.

**Validation.** 12,968 tests pass, plus one expected failure, across 720 files.
Focused cases cover all controller seats, ties, changed comparisons, derived
types, phasing, eliminated players, source removal, countering, replacement
effects, multiple triggers, Myriad and capture/restore. The browser drive sends
the original and two Myriad copies at three opponents: their separate triggers
draw one card, create one Treasure and gain three life. Capturing all three
triggers preserves their recipients, and the end-of-combat exile leaves the
Treasure on the battlefield. Lint has zero errors and two existing hook
warnings; build and precon checks pass.

All four coverage comparisons have zero card or ability regressions. The fixed
audit remains 981/1,000 executable buckets and 1,793/1,823 served rows. The top
3,000 gains Battle Angels' damage row, reaching 2,647/3,000 and 5,214/5,917.
The supplied corpus remains 298/310 and 545/584; the seven presets are unchanged
and included precons retain zero classified gaps across 353 unique cards.

A fresh four-seat Practice game reaches game over after 139 seconds with zero
stalls and zero validator refusals; its table-talk audit passes.

This is the fifth cluster toward 0.41.0. Arbitrary valid Commander deck support
remains in progress.
