# 0.15.1 — Poison, Pacts, and Protection

Eight shared-mechanism clusters extend Commander gameplay after 0.15.0.
Etali's entry and poison effects, Pact payments, and continuous win/loss
protection now resolve through the shared engine. Human and AI seats use the
same rules, with paid actions and pending-state capture/Resume checks.

## Card and gameplay changes

- **Etali, Primal Conqueror:** its entry exiles cards from each library until a
  nonland card appears and offers the eligible spells to cast without paying
  their mana costs. Its transformed face's combat trigger supplies poison.
- **Poison and proliferate:** poison belongs to each seat, ten counters cause a
  loss, and proliferate offers eligible players and permanents. Pending choices
  survive saving and ordinary Resume.
- **Infect and wither:** player damage from infect gives poison; creature damage
  gives persistent -1/-1 counters. Lifelink, deathtouch, simultaneous damage,
  commander damage, and counter replacements use the actual damage event.
- **Attached damage abilities:** Viridian Longbow and matching Aura grants expose
  the tap ability on their host. The host pays the cost and deals the damage,
  including its infect or lifelink. Attachment changes and ability loss update
  the available activations.
- **Split second:** Krosan Grip and matching spells block spell casting and
  nonmana activations while anywhere on the stack. Mana abilities and triggered
  abilities still work; removing the spell restores the normal permissions.
- **Combat evasion:** landwalk reads the defending player's current lands,
  including nonbasic status and type changes. Combined blocking restrictions
  cover Changeling Outcast; Trailblazer's Boots grants nonbasic landwalk.
- **Pact payments:** resolving Pacts schedule separate next-upkeep obligations.
  Payment spends actual mana; declining or being unable to pay causes a loss.
  Stifle can counter the delayed trigger. Countered or fizzled spells create no
  obligation, and Summoner's Pact finishes its search before scheduling payment.
- **Win/loss protection:** Platinum Angel, Abyssal Persecutor, and matching
  complete continuous clauses use current control, phasing and ability loss.
  Removing protection releases lethal life, poison or commander damage.
  Prevented Pact losses and failed empty-library draws leave no deferred loss.
  Concessions and the last remaining player's victory retain their rules.

## Validation and remaining work

The full suite passes **10,509 tests plus one expected failure across 557 files**.
Each cluster has focused engine tests, a browser driver, capture/Resume checks,
and a complete four-player Practice game. The final game finishes in **143
seconds** with zero stalls or validator refusals; all game/chat criteria pass
and its complete **2,191-line** log contains no unresolved-effect fallback.
Lint and production builds pass with the standing hook and bundle-size warnings.
The included-deck classifier retains zero gaps across 353 unique cards.

Linux AppImage and Debian packages and the Windows installer were built locally.
The Windows archive passes its integrity check; both update manifests match
filenames, hashes and sizes, and all six assets are below the registry limit.
Linux and Windows contain the same application archive. Packaged-source and
Debian metadata privacy checks pass. The packaged desktop passes first-run
Practice setup, profile/theme persistence, a real match, and native filesystem
save/ordinary Resume; its development hooks are absent.

The fixed top-1,000 audit advances from 902 to **904 executable card buckets**
and from 1,648 to **1,654/1,836 served ability/access rows**. **144 cards retain
listed gaps**, down from 149. Preset and supplied-corpus comparisons show no
regressions. Several changes repair behavior behind existing classifier credit;
these counts do not establish complete support for every card interaction.

Full arbitrary Commander-deck support remains in progress. Intervention Pact's
prevention effect, conditional or temporary win/loss restrictions, fight and
damage-received effects, and the other [listed gaps](../EDHREC_GAPS.md) need
further work. The individual cluster milestones are linked in
[Project State](../PROJECT_STATE.md). Development pauses after this release at
the user's request.
