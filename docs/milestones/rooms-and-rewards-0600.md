# 0.60.0 — Rooms and Rewards

Five Commander rules clusters serve rows that did nothing before. Some were
wrong rather than missing:
- a Room's locked door could never be unlocked, so no "When you unlock this
  door" ever triggered;
- "Otherwise, …" after a conditional sentence was unread, so the whole
  ability was (Unholy Annex's end step);
- a damage prevention with a payoff prevented the damage and dropped the
  payoff, or did nothing at all.

## 279 — Prevention with a payoff

A prevention may carry a payoff, applied after the damage: counters on the
creature spared (**Vigor**), a mill of each opponent (**The Mindskinner**),
that much damage back at the source or its controller (**Comeuppance**,
**Deflecting Palm**). **Mutational Advantage** shields each permanent with
counters, and **Selfless Squire** reads an event for each prevention of
damage to its player. Deflecting Palm's source is chosen as it resolves: a
human picks it in a question that survives save and resume.

## 280 — Abilities granted until end of turn

A quoted ability granted for the turn is added to the permanent's text until
the cleanup step: **Herd Heirloom**'s trample and card draw, **Vorpal
Sword**'s "that player loses the game", and **Hunter's Insight**'s "draw that
many cards" on its target. **Not Dead After All**'s death return creates its
Wicked Role on the returned creature.

## 281 — Rooms

A Room permanent has the characteristics of its unlocked doors. Casting a
door unlocks it as the Room enters; any other entry locks both. Its
controller unlocks a locked door as a sorcery for that door's mana cost, a
special action from the Room's card menu, and "When you unlock this door"
triggers for that door only: **Ritual Chamber**'s Demon, **Awakening
Hall**'s return, **Mirror Room**'s Reflection and **Forgotten Cellar**'s
graveyard turn. **Fractured Realm** doubles its controller's triggers,
**Dazzling Theater** gives creature spells convoke and **Inquisitive
Glimmer** discounts each unlock.

## 282 — Abilities that name their own permanent

An ability reads its own permanent by any name its text calls it:
**Skithiryx** and **Ink-Eyes** regenerate, **Arcanis the Omnipotent**
returns to its owner's hand, and **Questing Beast** can't be blocked by
creatures with power 2 or less. "Tap it" after the permanent's own grant
taps it (**Underrealm Lich**, **Witch-king of Angmar**, **Tyvar, the
Pummeler**, whose cost taps another creature). **Jumbo Cactuar**'s ability
word begins with a number, **Cid, Freeflier Pilot** flies on its
controller's turn, and **Murkfiend Liege** untaps green and blue creatures at
other players' untap steps.

## 283 — A free cast once each turn, and convoke from exile

**As Foretold**, **Darksteel Monolith**, **Warped Space** and **One with the
Multiverse** give one free cast a turn, within their limits. A human is
asked, since the use can be saved for a dearer spell. **Hoarding Broodlord**
and **Party Thrasher** give spells cast from exile convoke.

## Every seat

Each mechanic works for the human, model seats and the practice AI.

## Verification

Focused suites cover all four seats:
- 14 tests for prevention with a payoff;
- 10 for abilities granted until end of turn;
- 18 for Rooms;
- 13 for abilities that name their own permanent;
- 11 for the free casts and convoke from exile.

The browser driver `scripts/drive-keywords-279-283.mjs` (scenario
`keywords-279-283`) plays six flows through the table:
- the AI's Lightning Bolt turned back by the human's Deflecting Palm;
- Vigor's counters for the Bolt aimed at the Grizzly Bears;
- Hunter's Insight drawing six for the Craw Wurm's attack;
- Unholy Annex cast, then Ritual Chamber unlocked from the card menu;
- Tyvar's cost paid by tapping the Grizzly Bears in the cost modal;
- As Foretold's free Divination, asked first, and the Bears paid after it.

Every cluster's fresh four-seat Practice game finished with zero stalls or
validator refusals.

The full suite passes 14,593 tests plus one expected failure across 840 files.
Lint has no errors and one existing hook warning; the build and
included-precon checks pass. The five included precons keep zero classified
gaps across 353 unique cards.

The coverage comparisons with 0.59.0 have no card or ability regressions:

| Report | Executable buckets | Served rows |
| --- | --- | --- |
| Fixed top 1,000 | 993/1,000, unchanged | 1,819/1,822, unchanged |
| Top 3,000 | 2,714 → 2,727 of 3,000 | 5,341 → 5,375 of 5,907 |
| Presets | 546/553, unchanged | 986 → 987 of 993 |
| Supplied corpus | 299/310, unchanged | 550/584, unchanged |

## Remaining scope

Not yet served, among others:
- Opposition Agent's search lines and Archdruid's Charm, the last cards of
  the fixed top 1,000 with unserved rows;
- spree modes that need a choice (Smuggler's Surprise, Lively Dirge, Final
  Showdown) and Great Train Heist's extra combat;
- Hoarding Broodlord's search into exile and Lethal Scheme's connive;
- Legolas's Quick Reflexes' "becomes tapped" trigger and Massacre Girl's
  trigger for the turn.

Classifier coverage is an inventory, not proof of arbitrary-deck support.
Continue with five clusters per release, starting with 284–288.
