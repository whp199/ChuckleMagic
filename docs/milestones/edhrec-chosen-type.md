# EDHREC gaps through the chosen type and colour

The tenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: "the chosen type" and
"the chosen color" — one phrase on seven cards, spread over five small seams.

- **The cast-time "Choose a creature type." ahead of a MASS effect** —
  "Destroy all creatures that aren't of the chosen type" (Kindred
  Dominance), "Return all creatures that aren't of the chosen type to their
  owners' hands" (Raise the Palisade), "Draw a card for each permanent you
  control of that type" (Distant Melody) — rides the type decision Crippling
  Fear already uses: the same request, the same AI policy. The options are
  built on the live board at resolution (`creatureTypeEffectOptions`), a
  sweep naming the creatures NOT of the type by id and scored as what the
  opponents lose minus twice what the chooser loses (a type nobody has
  sweeps the whole table, and at four seats that tied with the type that
  spares the chooser's board — the tie went to the alphabet). The human
  picks from the list; an AI seat takes the best. `BOUNCE_ALL` learned
  `cardIds`, as `DESTROY_ALL` already knew it.
- **"Add one mana of the chosen color"** (Heraldic Banner) and Throne of
  Eldraine's "four mana of the chosen color" read the colour chosen as the
  permanent entered (CR 614.12); with no choice stamped they add NOTHING —
  an unstamped Banner tapping for any colour is the over-claim direction.
  Throne's "Spend this mana only to cast monocolored spells of that color"
  joins the restriction vocabulary, checked against the spell's colours and
  the source's choice at payment time.
- **Cloud Key** prints its card-type choice as a LIST ("choose artifact,
  creature, enchantment, instant, or sorcery"), so the as-enters choice
  offers exactly the printed five, the default is the type the deck holds
  most among them, and the cost reducer statics.js already reads "of the
  chosen type" from counts as a reader on the same terms as Reflections of
  Littjara's copy trigger.
- **Metallic Mimic**'s "Each other creature you control of the chosen type
  enters with an additional +1/+1 counter on it" is a CR 614.1c entry
  replacement printed on ANOTHER permanent: read off the controller's
  battlefield as each creature enters, one counter per such source whose
  chosen type the creature has (a changeling has every type), never for the
  opponent's creatures, nothing without a chosen type. It sits in the
  seeding chain so the CR 614.1c pass (Doubling Season) still sees it.

The implementation follows [CR 601.2b, 614.1c, 614.12 and 701.7](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **11 new behavioral tests** cover the compiled shapes, Kindred
  Dominance's best option sparing the caster (the human asked and the
  answer applied; the AI choosing the same and logging it), Raise the
  Palisade sending a token out of the game and a card home, Distant Melody
  drawing per permanent of the type with a changeling counting, the
  four-seat sweep sparing only the caster's creatures, Heraldic Banner's
  colour and its nothing-before-the-choice, Throne of Eldraine's four mana
  paying a monocolored spell of its colour and refusing a gold or off-colour
  one, Cloud Key's five options and default and its reducer reading the
  choice, and Metallic Mimic's counter on an Elf and a changeling but not on
  a Bear, an unchosen Mimic or the opponent's creature.
- **Four real-browser cases** (`scripts/drive-chosen-type.mjs`,
  `scenarios/chosen-type.json`): the human casts Kindred Dominance and
  picks Bear in the type modal — every other seat's non-Bears die while its
  own Bears and the third seat's live; Heraldic Banner, red as it entered,
  taps for {R} toward a red creature beside a lone Swamp; Cloud Key asks
  exactly its printed five card types as it enters and the human's Creature
  is stamped; and Grizzly Bears enters with an extra +1/+1 counter beside a
  Metallic Mimic that chose Bear.
- The full suite passes **9,115 tests plus one expected failure across 476 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **78 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallbacks at all in its 958-line log.
- The cached top 1,000 is **812/1000 executable card buckets** (from 806) and **1447/1773 served effect rows** (from 1440), 274 cards with unserved rows (from 280): Distant Melody, Kindred Dominance, Raise the Palisade, Heraldic Banner, Throne of Eldraine and Metallic Mimic became executable, and Cloud Key's as-enters row is served. The coverage report's mana hooks
  now probe a "chosen color" line wearing a colour, as its mana-scale probe
  already did. The seven presets and the merged corpus are unchanged; no
  card or ability regressed.

Known limitations, recorded rather than claimed:

- Throne of Eldraine's second ability ("Spend only mana of the chosen color
  to activate this ability") is an activation-payment restriction the cost
  path does not express; the row stays refused.
- Banner of Kinship's counter-scaled anthem and its entry count of the
  chosen type, and Realmwalker's cast-from-the-top permission, are other
  shapes.
