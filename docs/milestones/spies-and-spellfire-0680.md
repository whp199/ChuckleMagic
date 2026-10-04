# 0.68.0 — Spies and Spellfire

Five Commander rules clusters serve rows that did nothing before, and the
fixed top 1,000 now serves every row. Four older defects surfaced while
building them, each fixed with its cluster:
- what follows a fight or bite (Infectious Bite's poison counter) was
  dropped when its own creature had left;
- the bare "Whenever a land enters" (Zo-Zu the Punisher) was read as its
  controller's landfall, which never fired for it;
- a graveyard target of a "permanent card" matched no card at all;
- a trigger's "choose a target" hint stayed on screen after the target was
  chosen.

## 319 — Opposition Agent

A player searching their own library under an opponent's **Opposition
Agent** no longer makes the search's choices: the Agent's controller does —
a human through the same search window over the searcher's library, an
engine seat by its own policy — and every find is exiled face up for the
Agent's controller to play with mana of any color. The searcher still
searched, Aven Mindcensor still limits them, and a "may search" under an
opponent's Agent is declined (**Path to Exile**'s land). Opposition Agent
was the last card of the fixed top 1,000 with unserved rows.

## 320 — Fights and bites with riders

A fight spell's other paragraphs resolve around it in printed order
(**Prizefight**'s Treasure, **Smell Fear**'s proliferate first, a human's
choice included), the pump may be the spell's X (**Primal Might**, which the
practice opponent now casts), a main-phase pump (**Tail Swipe**) or a
legendary fighter's counter (**Ancient Animus**), and excess damage becomes
tokens (**Windswift Slice**) or red mana kept for the turn (**The Last Agni
Kai**).

## 321 — X spells

**Banefire**'s "If X is 5 or more" read as it is countered and as its damage
is dealt, **Jaya's Immolating Inferno**'s three targets (a human picks them
in the target picker, faces included), **Hell to Pay**'s tapped Treasures
for the excess, **Damnable Pact**'s X draw and loss, **Stinging Study**'s
commander, **Champion of Dusk**'s Vampires and **Dread Summons**' Zombies.

## 322 — Landfall

"Whenever a land enters" is every player's land (**Zo-Zu the Punisher**,
**Ankh of Mishra**). **Ob Nixilis, the Fallen**'s drain and counters,
**Mightform Harmonizer**'s doubled power, **Chocobo Racetrack**'s
self-pumping Birds, **The Necrobloom**'s Plant or Zombie, **Omnath, Locus of
Creation**'s three resolutions a turn, and **Valakut Exploration**'s
unclocked exile and end-step burn.

## 323 — Impulse draws

**Chandra, Torch of Defiance**'s +1 opens a cast window at the card's own
cost, its damage for a card not cast. **Blazing Crescendo**'s pump and
window, **Glimpse the Impossible**'s end-step Spawn, **Bonehoard
Dracosaur**'s tokens for what it exiled, **Stolen Strategy** and **Fallen
Shinobi**'s cards from other libraries, **Tablet of Discovery**'s milled card
and **Savvy Trader**'s graveyard card, each played from where it went.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover the three engine seats; the browser drive covers the
human's:
- 19 tests for Opposition Agent;
- 27 for fights and bites with riders;
- 23 for X spells;
- 23 for landfall;
- 29 for impulse draws.

The browser driver `scripts/drive-keywords-319-323.mjs` (scenario
`keywords-319-323`) plays ten flows through the table:
- under the AI's Opposition Agent, the human's Diabolic Tutor chosen and
  exiled by the AI;
- the human's Fertilid making the AI search under the human's Agent, and
  the AI's Mountain played by the human;
- Smell Fear's proliferate choice, then the grown Grizzly Bears' fight;
- Primal Might for X=3;
- Hell to Pay for X=5 and its three tapped Treasures;
- Jaya's Immolating Inferno at the AI's Hill Giant and AI2;
- Ob Nixilis, the Fallen's player choice and counters;
- Mightform Harmonizer doubling the human's Hill Giant;
- Chandra, Torch of Defiance's window: Lightning Bolt cast for {R};
- Savvy Trader's Mind Stone cast from exile.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 15,291 tests plus one expected failure across 880 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.67.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 994 → 995 of 1,000 | 1,820 → 1,822 of 1,822 |
| Top 3,000 | 2,764 → 2,772 of 3,000 | 5,447 → 5,460 of 5,906 |
| Presets | 546/553, unchanged | 987/993, unchanged |
| Supplied corpus | 300/310, unchanged | 553/584, unchanged |

Most of this batch ranks past 3,000: the top 5,000 goes from 4,197 to 4,224
executable buckets and from 8,468 to 8,504 served rows.

## Remaining scope

Not yet served, among others:
- a fight mode of a modal spell (Bushwhack, Decisive Denial) and a fight or
  bite on a trigger with two targets (Hunter's Talent);
- divided X damage (Fire Covenant, Shatterskull Smashing) and Comet Storm's
  targets per kick;
- Nesting Dragon's Egg and the "one or more artifacts … enter" batch
  (Ingenious Artillerist);
- the other impulse draws of the top 5,000, each with its own rider (Court
  of Locthwain, Cunning Rhetoric, Mind's Desire).

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 324–328.
