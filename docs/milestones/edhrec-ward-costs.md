# EDHREC cluster 126 — ward paid other than with mana

Ward {N} and "Ward—Pay N life" were served; ward paid with permanents or cards
was read as nothing, so targeting Valgavoth cost nothing at all. In the live top
3,000: Valgavoth, Terror Eater ("Ward—Sacrifice three nonland permanents"),
Ulamog, the Defiler ("two permanents"), Maha, Its Feathers Night ("Ward—Discard
a card"), Ygra, Eater of All ("a Food"), Vein Ripper ("a creature"), Gold-Forged
Thopteryx and Nowhere to Run.

**The ward** (`engine/wardShape.js`, `engine/targeting.js`). The sacrifice and
discard wards join the ward costs a permanent carries; when an opponent's spell
or ability targets it, the ward trigger goes on the stack with that payment
(`engine/targetEvents.js`), and as it resolves (`engine/ward.js`) the targeting
player pays or the spell or ability is countered:

- the human picks exactly the permanents or cards the ward asks for in the
  picker — only the ones it may take are offered — or confirms with none and
  lets the spell be countered;
- an engine seat pays when it can, with its least valuable permanents (tokens
  first, its commander last) or its cheapest cards; it does not aim at a
  permanent warded this way in the first place;
- a model seat is told, when an opponent's permanent has ward, what targeting
  it costs.

**The grants**: Gold-Forged Thopteryx's "Each legendary permanent you control
has ward {2}". Nowhere to Run: "Creatures your opponents control can be the
targets of spells and abilities as though they didn't have hexproof. Ward
abilities of those creatures don't trigger." — both stamped by the statics
layer on the other seats' creatures, read by the targeting check and the ward
readers.

Not read: The Unagi of Kyoshi Island's "Ward—Waterbend {4}", and Combat
Research (its conditional ward works; its quoted draw trigger for the enchanted
creature does not, which leaves the card's rows unclaimed).

Ten tests (`src/engine/__tests__/edhrec-ward-costs.test.js`, fixture
`edhrec-ward-costs.json`): the ward lines, the engine seat paying a sacrifice
ward and a discard ward, a seat that cannot pay, the human's pick paid and
declined, Ygra's Food, the model's note and its absence, the engine seat's
targeting restraint, Gold-Forged Thopteryx and Nowhere to Run. Driven in the
browser through the real controls (`scripts/drive-ward-costs.mjs`,
`scenarios/ward-costs.json`), three scenes: the human pays Valgavoth's ward by
picking three nonland permanents; the human declines Vein Ripper's and the Bolt
is countered; Nowhere to Run keeps Vein Ripper's ward from triggering.
