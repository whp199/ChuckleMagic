# Precon artifact choices, timing and targets

The remaining named Lorehold behavior review now covers Combustible Gearhulk,
Myr Battlesphere, Quicksmith Genius, Rout, Secret Rendezvous, Dispatch and Laelia.
This is an implementation checkpoint toward arbitrary Commander support, not a
claim that every interaction or supplied deck is complete.

Gearhulk announces its opposing player before priority. That player chooses
whether to allow the draw without seeing hidden cards. Declining mills the
controller's cards and deals damage based on their mana values, using the damage
engine and the source's last known abilities. An illegal target stops the whole
ability. The fixed mill/damage reader leaves Palantír's different life-loss
instruction separate.

Battlesphere chooses untapped Myr during resolution, including changelings and
summoning-sick Myr. Taps, the power bonus and noncombat damage resolve together.
A departed attacker still damages its former defender; a new battlefield visit
cannot receive its bonus. Planeswalker defenders retain their entry identity.
Quicksmith Genius likewise saves its optional discard choice and draws only
after a card is discarded. All three choices support capture and ordinary Resume.

Rout's printed surcharge grants instant timing and participates in the shared
mana calculation before reductions. Its ordinary cost applies in a sorcery
window or with a separate flash/casting permission. Secret Rendezvous and
matching activated draw abilities announce an opposing player before responses,
recheck that target, and draw in active-player-first turn order. A first-draw
reveal can pause and resume that sequence without repeating earlier draws.

Single battlefield targets now record the chosen object's entry when the spell
is cast. Copies preserve that identity or record the replacement target's entry.
Dispatch uses this identity and evaluates metalcraft against the resolving board.
Laelia's exile observation now uses a separate counterable trigger. Each bulk
exile instruction produces one event, while separate top-card exile instructions
produce separate events. A later instruction removing Laelia does not erase an
already-triggered ability, and blinking her cannot transfer its counter.

The first pod exposed a spurious Digsite Engineer trigger when Chain Reaction
was cast. The broad event observer checked creature and instant/sorcery filters
but ignored artifacts. It now checks card-type qualifiers, including alternatives
and exclusions, before creating a trigger. Nonartifact and artifact-creature
casts have explicit regressions in all four seats and a browser reproduction.

Rules references: [Gearhulk's release notes](https://magic.wizards.com/en/news/feature/kaladesh-release-notes-2016-09-16),
[Battlesphere's publisher rulings](https://scryfall.com/card/tdc/322/myr-battlesphere),
[Laelia's current Oracle text and rulings](https://scryfall.com/card/soc/246/laelia-the-blade-reforged),
and [rules 121.2c, 601.2, 608.2 and 701.17](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- 87 new behavioral tests; full suite **8,620 passed plus one expected failure
  across 449 files**.
- Eleven human browser cases in `scripts/drive-precon-artifact-choices.mjs`, with
  direct dialog interactions, exact captures, ordinary Resume and visual checks.
- A fresh four-seat Lorehold Practice pod passes in **99 seconds**, with zero
  stalls or validator refusals and every game/chat-audit criterion satisfied.
  Its detailed trace has no dynamic-resolution failures.
- Lint: no errors and the two standing Tabletop hook warnings. Production build
  passes with the existing bundle-size advisory.
- Five-precon audit: 353 unique cards and zero classified gaps. All per-card
  records are unchanged across seven presets, the merged supplied corpus and
  the cached EDHREC top 1,000.
- Baselines remain 536/553 card buckets and 968/994 effect rows for seven
  presets; 276/310 and 481/576 for the merged supplied corpus; 777/1000 and
  1376/1775 for the cached top 1,000.

General draw/mill replacements, broader exile-until sequencing, some legacy
inline observations and complete phasing interactions still need shared engine
work. Consecutive individual exile moves currently represent one bulk choice or
cost; the mutation vocabulary does not identify every possible instruction
boundary. Continue with supplied deck D, followed by C, A and the remaining
most-played gaps, preserving these limitations in the acceptance review.
