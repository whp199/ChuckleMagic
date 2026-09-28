# EDHREC cluster 194 — enchanted-player attack rewards

Curse of Opulence, Verbosity, Vitality, Disturbance and Bounty now share a
complete attack trigger and reward path. A declaration attacking the enchanted
player creates one trigger, regardless of attacker count. Attacking only a
planeswalker does not. The trigger rewards its controller and each opponent
still attacking that player at resolution; the attacking controller never
receives the reward twice. Source departure, control changes and reattachment
do not redirect an existing trigger. The
[Commander 2017 release notes](https://magic.wizards.com/en/news/feature/commander-2017-edition-release-notes-2017-08-11)
describe the recipient and timing rules.

Draw, life, token and untap instructions use the ordinary mutation paths.
Replacement choices preserve later rewards, including through capture/restore.
Named scenarios preserve player attachments. Grouped attack events now retain
their creature causes, so Isshin and Wulfgar add the appropriate extra trigger
instance, including for existing declaration triggers.

Gold exposed a related payment gap: automatic payment required a tap symbol
even though Gold sacrifices without tapping. The shared token payment path
now records whether tapping is required. Gold remains usable while tapped
or summoning sick, receives no tap-based mana bonus, and causes no tap trigger.
Treasure still requires tapping, and a granted tap ability stays unavailable
while its source is tapped.

**Validation.** 28 focused tests and 12,997 full-suite tests pass, plus one
expected failure, across 721 files. The browser drive resolves all five Curses
under an opponent's control, captures/restores a pending reward, keeps Bounty's
untapped attacker in combat, and spends the generated Gold on an instant.
Lint has zero errors and two existing hook warnings; build and precon checks
pass. A fresh four-seat Practice game finishes after 76 seconds with zero
stalls or validator refusals, and its table-talk audit passes.

All four coverage comparisons have zero card or ability regressions. The
fixed audit rises to 982/1,000 executable buckets and 1,794/1,823 served rows;
the top 3,000 rises to 2,648/3,000 and 5,215/5,917. The supplied corpus remains
298/310 and 545/584; the seven presets are unchanged, and included precons
retain zero classified gaps across 353 unique cards.

This is the first cluster toward 0.42.0. Arbitrary valid Commander deck support
remains in progress.
