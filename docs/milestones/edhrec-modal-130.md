# EDHREC cluster 130 — the modal leftovers

The modal spells the top 3,000 printed and the engine refused, and an
honesty fix underneath them.

## A mode must do something

A modal spell's chosen modes resolve through the one effect emitter, which has
no case for an atom only a dedicated rung serves (a search, a fight, an
impulse, a variable or any-colour mana). Such a mode did **nothing at all**
when chosen, while the card was credited as working and so never reached the
model enactor. A modal is now served only when every mode emits, or is a
decision the single-mode cast hands to its own rung: the counter-unless-pay
tax (Izzet Charm now really asks its payer) and the printed-audience edict
(Sheoldred's Edict) join the change-target, stack-copy and opponent-impulse
modes that already went to their rungs. The audit lowers the cards this
exposed rather than keep false credit: Jeska's Will (#99 — both of its modes
did nothing), Prismari Command, Insatiable Avarice, Bushwhack, Thirsting Roots
and the modal abilities of Atsushi, Insidious Fungus, Silverback Elder, Kogla
and Yidaro and Voracious Hydra. With a model configured they now go to the
enactor, which is better than a silent no-op; serving them properly (a search
or fight inside a modal, Jeska's Will's impulse beside its mana) is the next
modal step.

## The mode atoms

- **"Tap all creatures your opponents control."** every opponent's field
  (Cryptic Command). The engine seat answers a spell with Cryptic Command (or
  Silumgar's Command) choosing its counter and a second useful mode.
- **"Destroy all Dragon creatures." / "tapped" / "untapped"** — a creature
  subtype head and a tapped state on the sweep (Crux of Fate, Split Up).
- **"Return all creature tokens / nontoken creatures to their owners' hands."**
  (Perplexing Test).
- **"All creatures get -1/-1 until end of turn."** and **"Regenerate each
  creature you control." / "Regenerate target creature."** (Golgari Charm,
  Wrap in Vigor, Dawn Charm, Asceticism).
- **"Counter target multicolored spell."** (Null Elemental Blast) and **"Counter
  target spell that targets you / a permanent you control"** (Dawn Charm,
  Rebuff the Wicked) — the counter's controller is now asked about.
- **"Each opponent sacrifices a creature token / a planeswalker of their
  choice."** (Sheoldred's Edict).
- **The Eldrazi Scion and Spawn** with "Sacrifice this token: Add {C}." as its
  own text, the "({C} represents colorless mana.)" reminder, and "with power or
  toughness 1 or less" (Warping Wail; also Glaring Fleshraker, Pawn of Ulamog,
  Awakening Zone, Basking Broodscale).
- **"Put X +1/+1 counters on target creature, where X is …"** reads its X
  (Will of the Sultai; Halana and Alena's "its power" form is refused rather
  than putting a corrupt "X" on a creature), **"Return all land cards from your
  graveyard to the battlefield tapped"** inside a sentence list (Lumra), and
  **"Target player mills twice X cards"** (Drown in Dreams).

## The header forms

- **"Choose three. You may choose the same mode more than once."** A mode
  chosen twice is treated as if it appeared twice (CR 700.2d), so the modes are
  expanded when the card is compiled: each printed mode appears three times,
  "(second time)", "(third time)", each with its own target (Fiery Confluence).
  Mystic Confluence stays refused: its tax mode is a decision.
- **"Choose one. If you control a Wizard as you cast this spell, you may choose
  two instead."** (Flame of Anor), beside the commander form.
- **Entwine** (Savage Beating, Tooth and Nail): pay it and choose every mode.
- **"Cast this spell only during combat on your turn."** (Savage Beating).

The model's prompt lists a Confluence's expanded indices, entwine's cost and
the live mode count of a Wizard-bonus spell.

## Found in review

An adversarial review of the change found seven more defects, all fixed with
tests: an Entwine card whose modes are not served (Tooth and Nail) could no
longer be cast at all — the entwine mode check now applies only to a served
modal; a split card's half on the stack kept both halves' colours, so Wear
read as multicolored (a half is now its own colour, CR 709.3b); the engine
seat's choose-two counter never filled a targeted second mode (Silumgar's
Command held its counter; Cryptic Command now also bounces); the practice seat
weighed a Confluence's copies one at a time and could wipe its own board with
three "1 damage to each creature" (they are judged together now); the practice
seat never cast a served Entwine card; a second destroy of a permanent already
in the graveyard moved it again (a destroy acts only on a permanent, CR 400.7);
and the human's mode chooser now names the entwine cost.

## Validation

Twenty-seven tests (`src/engine/__tests__/edhrec-modal-130.test.js`, fixture
`edhrec-modal-130.json`, real Scryfall text), including a sweep asserting that
every mode of every served modal in the fixture emits or is a decision. Two
older negative pins moved to wordings still unread.

Driven in the browser (`scripts/drive-modal-130.mjs`, `scenarios/modal-130.json`),
six scenes: Cryptic Command's tap-all and draw across three opponents; an
engine seat answering Divination with Cryptic Command (the counter and a
second mode — the bounce of the human's Dragon);
Fiery Confluence's "2 damage to each opponent" three times; Crux of Fate's
Dragons; Sheoldred's Edict's token; Savage Beating refused in a main phase. A
fresh four-seat Practice pod passed in 105 s with no stalls or refusals.

The fixed top 1,000 reads 975/1,000 and 1,780/1,825 (Jeska's Will honestly
refused); the live top 3,000 reads 2,282/3,000 and 4,515/5,939 (16 cards
gained, 11 honestly refused); the supplied corpus 292/310 and 527/586
(Perplexing Test); the Golgari Elves preset gains Golgari Charm.

Deferred: Mystic Confluence and Eldrazi Confluence, Heritage Reclamation's
"up to one target card from a graveyard" in a mode, Heliod's Intervention,
Kozilek's Command, Archdruid's Charm and Tooth and Nail (searches and puts in
modes), the Wills of Mardu and Jeskai, Inscription of Abundance's kicked
header, and the spree cards' remaining modes.
