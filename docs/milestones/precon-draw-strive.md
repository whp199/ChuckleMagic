# Precon first draws, Miracle and Strive

Unreleased implementation checkpoint, 2026-09-10, following 0.12.0.

The five included precons now have **zero classified effect gaps across 353
unique cards**. This closes the last five entries on the generated gap list;
the older printed-behavior review remains necessary before certifying any
entire deck.

| Included deck | Served effect rows |
|---|---:|
| Planar Portal | 140/140 |
| Draconic Rage | 155/155 |
| Lorehold Legacies | 150/150 |
| Mind Flayarrrs | 151/151 |
| Forces of the Imperium | 153/153 |

## Resulting behavior

- Actual draws are counted per seat and reset on every turn. A failed draw or
  putting a card into hand does not consume first-draw eligibility. Multi-card
  draws pause for the first-card reveal before drawing the next card or applying
  the resolving effect's remaining instructions.
- Triumph of Saint Katherine, Zephyrim and Sister Repentia offer an optional
  private Miracle reveal, then a separate counterable trigger and a casting
  window with the actual alternative cost. Additional costs, taxes, reductions
  and Zephyrim's Squad payment still apply. Moving the card away and back does
  not preserve permission. An opponent sees only the individually revealed card.
- Inquisitor Eisenhorn offers its own first-draw reveal. Revealing an instant or
  sorcery stacks its legendary 4/4 black flying Cherubael token ability. Losing
  the revealed card does not cancel that ability. Combat damage to a player
  stacks one investigate instruction for each point of damage.
- Triumph's graveyard trigger follows its exact graveyard object. It exiles
  itself and six library cards face down, shuffles only that pile, and puts it
  above the untouched library remainder. If either the source or all six cards
  are unavailable, nothing moves. The exile is one event for Laelia.
- Launch the Fleet accepts zero or more distinct creature targets, charges
  Strive for each target beyond the first, and grants the attack ability to
  the legal battlefield objects. Each declaration creates a separate trigger.
  The human chooses whom each tapped 1/1 white Soldier attacks; entering
  attacking does not trigger another attack. Copies may retarget under their
  new controller's targeting rules. Grants respect ability-loss timestamps,
  control changes, source departure and turn cleanup, and appear in previews
  and AI context.

First-draw choices, Miracle casting windows, graveyard identity and attacking
defender choices survive exact capture and the tested ordinary Resume paths.
The real human casting path now bypasses its obsolete any-number-target
refusal when the shared target session recognizes the spell.

## Validation

- **83 new behavioral tests** in `first-draw.test.js` and
  `precon-final-gaps.test.js`; all four seats, costs, responses, object identity,
  copying, ability loss, private information and continuation ordering.
- Full suite: **8,484 passed plus one expected failure across 445 files**.
- Twelve human browser cases in `scripts/drive-first-draw.mjs` and
  `scripts/drive-precon-final-gaps.mjs`; screenshots of both choice modals were
  visually checked. These cover payment, decline, cancellation, insufficient
  mana/library, source removal, Squad, exact capture and ordinary Resume.
- The four-player Practice pod in `scenarios/pods/imperium.json` completes in
  **92 seconds with zero stalls and zero validator refusal lines**. Every
  driver and chat-audit criterion passes with `--max-rejections 0`. The pod
  uses Forces of the Imperium, Mind Flayarrrs, Planar Portal and Draconic Rage.
  Its chat audit spans twelve turns and 172 logged lines, respecting both caps.
  Trace review found two Mindcrank triggers aimed at opponents who had already
  been eliminated. They fell through the unavailable dynamic enactor to standard
  resolution and were removed. This did not stall the game, but the legacy
  resolution path should recognize that no-op directly; the driver pass does
  not certify that path as complete.
- `node scripts/precon-support.mjs --check` passes. The seven-preset comparison
  moves from 533/553 to **536/553 executable card buckets**, and from 964/998
  to **968/994 effect rows**. Four newly served effect rows and removal of four
  cost-property rows explain the change. Miracle and Strive payment have their
  own behavior tests; denominator changes do not prove payment support.
- The supplied corpus remains **276/310 cards, 481/576 rows**. The cached
  EDHREC top 1,000 remains **777/1000 cards, 1376/1775 rows**. All three
  comparisons have zero per-card or per-ability regressions.
- Lint has no errors and two existing hook warnings. The production build
  passes with the existing bundle-size advisory.

The complete dice regressions were rerun after the new resolution module's
imports were ordered behind the event/mutation dependencies. Loading the
low-level game engine first from that module caused the existing mocked-dice
tests to bind the real random source during a circular import.

## Rules and scope

Miracle and Eisenhorn follow the
[Warhammer Commander release notes](https://magic.wizards.com/en/news/feature/warhammer-40000-commander-release-notes-2022-09-19).
Launch follows the
[Journey into Nyx release notes](https://magic.wizards.com/en/news/feature/release-notes-2014-04-23).
For Triumph's short-library case, use the **2024-01-12 corrected Wizards ruling**
in its [Scryfall rulings record](https://api.scryfall.com/cards/cc5338e1-26a6-466e-9393-788f69370e15/rulings);
the original Warhammer note gives an obsolete answer.

This checkpoint does not implement arbitrary draw replacements, granted
Miracle, every Strive effect, or every temporary granted trigger. Other
variable-target spell shapes retain their explicit refusal. The
[remaining work order](../COMMANDER_SUPPORT_ROADMAP.md) is precon behavior
review, supplied decks D/C/A, then remaining EDHREC gaps.
