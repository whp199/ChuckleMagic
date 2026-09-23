# EDHREC cluster 135 — modal spells and triggers, second pass

Kogla and Yidaro, Voracious Hydra, Atsushi, Aether Channeler, Gala Greeters,
Jeska's Will, Prismari Command, Insatiable Avarice, Thirsting Roots and
Restoration Magic: modal cards whose modes each worked alone but not on the
modal path.

## A trigger's mode, chosen as it goes on the stack

A one-mode trigger whose modes cannot all resolve on the modal path, but each
can alone, is **collapsed**: its mode is chosen as the trigger is put on the
stack (CR 603.3c), and the trigger becomes that mode (`collapsedModeAbility`,
`modeSlice`). The mode then resolves at the rung that serves it alone: Kogla's
and Voracious Hydra's fight, Atsushi's impulse and Treasures, Aether
Channeler's Bird, bounce and draw. The rule is a closed list. A mode qualifies
when every atom emits and any printed target has a trigger spec, or when it is
a fight, a finite self-impulse or a finite look-pick. Modal triggers that
already resolved (Hullbreaker Horror, Monument to Endurance, Silverback Elder)
keep their paths.

- A mode whose required target has no candidate is not offered: Kogla's fight
  with no creature to fight.
- The engine seat takes a fight mode when it kills something and its creature
  survives (Voracious Hydra fights the Bears but doubles its counters against
  a Shivan Dragon). Otherwise it takes the first mode it can use.
- "Another target" (Aether Channeler's bounce) keeps the source out. The same
  bounce wording now reads on Dour Port-Mage's activated ability.

**Once each turn.** A trigger whose modes may each be chosen once per turn
("choose one that hasn't been chosen this turn") is served whenever every mode
resolves alone. Gala Greeters joins Monument to Endurance.

## Spell modes that work alone

A modal spell's mode that only a dedicated rung could serve now has an
adapter:
- the self-impulse (Jeska's Will);
- "target player draws N and loses N life" (Insatiable Avarice);
- "target player creates a Treasure token" and "target player draws two, then
  discards two" (Prismari Command);
- a search (Thirsting Roots, Insatiable Avarice).

Spell modes can also aim at a player or at any target:
- Prismari Command's 2 damage hits a face as damage.
- Jeska's Will's "for each card in target opponent's hand" counts that seat's
  hand as the spell resolves.

A search mode is credited once per card, as the first mode or in a one-mode
cast, so no earlier mode ever has to run before the human's search opens. The
human searches through the ordinary search request, and the modes after the
search ride it and run once the card is found (Avarice's card goes on top
before the three draws). An engine seat searches by policy.

## Tiered

Restoration Magic's "Tiered" bullets group into one modal whose chosen tier
adds its cost. It is a spree cast with exactly one mode, so every spree reader
serves it.

## A table fix found driving it

A resolution-time modal trigger (Hullbreaker Horror, Silverback Elder) asked
its mode twice. The answer stamped the mode on the stack item through a state
update and re-resolved on a zero timeout, which could read the item before the
update landed. The answer now stamps the state reference first.

## Approximations

- A human's collapsed fight picks its target at resolution, like Kogla, Apex
  Altisaur (cluster 125), and Esc declines it as every resolution-time target
  prompt does. The engine seat's fight is locked to its target when the mode
  is chosen.
- A human told by Prismari Command to loot is asked to discard after the rest
  of the spell resolves.
- The practice seat reads Jeska's Will's mana mode as no board change and casts
  the card for its impulse. Prismari Command is held for a response, like any
  instant with "destroy target".
- The practice seat takes Restoration Magic's first tier it can pay for, as it
  does with spree, and holds Insatiable Avarice: its veto reads a search to the
  top as no board change and "draws three, loses 3" at itself as self-harm.

## Found in review

An adversarial review confirmed four defects, all fixed with tests:

- **A collapsed fight is mandatory.** The engine seat's fight could resolve
  with no fight when its target grew in response, although a legal creature
  remained. The engine seat's target is now locked when the mode is chosen,
  and a fight that is not "up to one" fights the legal creature that hits
  back least when no kill is left (CR 603.3d).
- **"Any target" names the spell.** Prismari Command's damage mode did not
  carry the spell as its source, so the human's picker and the model's
  validator offered a creature with protection from red, and the cast was
  then refused with no message. The spec carries the spell now.
- **The practice seat's removal response** cast Prismari Command, a "choose
  two", with one mode, which the validator refused. It now fills the second
  mode the way its counter response does: a helping player mode aimed at
  itself, any other at an opponent.
- **The enactor prompt** described a mode aimed at a player as a target "no
  longer in any public zone". It names the player now.

The practice seat never casting Insatiable Avarice (its veto reads the search
as no board change and the self-aimed draw as self-harm) was judged its
standing valuation and is recorded above.

## Validation

Thirty-eight tests (`edhrec-modal-135.test.js`, fixture
`edhrec-modal-135.json`, real Scryfall text). The Jeska's Will pin in
`edhrec-modal-130.test.js` now pins it served, and the two prompt snapshots
change only on the modal-spell line. 12,035 passing tests plus one expected
failure across 660 files; lint and the vite build pass.

Driven in the browser (`scripts/drive-modal-135.mjs`, `scenarios/modal-135.json`),
nine scenes, three runs, through the real controls:

- Kogla and Yidaro's fight mode chosen on the stack, and its target clicked.
- Aether Channeler refusing itself and returning a Sol Ring.
- Silverback Elder's look mode digging a Forest.
- Gala Greeters' second trigger offering only the unused modes.
- Jeska's Will with a commander.
- Insatiable Avarice's search and draw.
- Thirsting Roots.
- Prismari Command's face damage and Treasure.
- Restoration Magic's Curaga tier.

Fresh four-seat Practice pods passed in 71 s and 122 s with no stalls or
refusals.

The fixed top 1,000 reads 976/1,000 and 1,782/1,825 (Jeska's Will, #98). The
live top 3,000 reads 2,331/3,000 and 4,601/5,935, up from 2,320 and 4,591 (the
denominator shrinks by three: Restoration Magic's bullets are one modal).

Eleven cards gained: Jeska's Will, Restoration Magic, Prismari Command,
Insatiable Avarice, Atsushi, Dour Port-Mage, Aether Channeler, Gala Greeters,
Thirsting Roots, Kogla and Yidaro and Voracious Hydra. There are no
regressions.

## Deferred

- Two-target modes (Bushwhack's fight, Archdruid's Charm, Inscription of
  Abundance).
- Mystic Confluence's pay-or-counter tax, for a human payer.
- Rankle's "any number" trigger header.
- The Seasons.
- Silent Hallcreeper.
- Glissa Sunslayer's counter removal.
- Ghalta and Mavren.
- Teval's Judgment.
- Insidious Fungus: the collapse is for triggers only.
- Lively Dirge and Tooth and Nail's other modes, Smuggler's Surprise,
  Kozilek's Command, the Wills, and Charming Prince: parser work.
- The targeted player modes that never ask which player: Sublime Epiphany's
  draw, Flame of Anor's, Archmage's Charm's, Drown in Dreams', Your Temple Is
  Under Attack's, Titan of Industry's life gain, and Boros Charm's and Rakdos
  Charm's player targets chosen by policy.
- The practice seat choosing Tiered's best affordable tier.
