# EDHREC cluster 129 — the other face

Two layouts put a second castable face on one card, and neither could be cast
as that face: an **adventurer** (CR 715 — Murderous Rider // Swift End,
Brazen Borrower // Petty Theft, the Virtues, Beanstalk Giant, the Final
Fantasy Towns) and a **modal double-faced card whose back face is not a land**
(CR 712.12 — Birgi // Harnfel, Horn of Bounty, Tergrid // Tergrid's Lantern,
Halvar // Sword of the Realms, Esika // The Prismatic Bridge, Wandering
Archaic // Explore the Vastlands). Only an MDFC's land face could be played.

## A real-play bug under all of it

The deck importer (`services/deckImport.js buildCompleteCard`) built every
card from a fixed list of fields that left out `layout`, `cardFaces` and
`backRulesText`. Every deck built on the home screen, presets included, went
through it, so in a real game **no card had faces at all**: a modal
double-faced land's back, a split card's halves (clusters 113–114), Dusk //
Dawn's aftermath half and every transforming card worked in scenarios, tests
and the audit — which build cards another way — and never at the table. The
importer now keeps the faces (and heals an adventurer's cost, below). The
four-seat Practice pod now runs with faces in its presets for the first time.

## The face to cast

`engine/castFaces.js` is the one answer every cast path asks — the human's
entry, card menu and commander button, the engine seat's validator and
executor, the practice seat's candidates and response rung, the priority
walk, the model's prompt and the audit:

- **Split** cards keep their halves (`splitFaces.js`).
- **An adventurer** is its card or its Adventure from the hand, the command
  zone, the library top or an exile it was impulse-cast from; once exiled
  **on an adventure** only its card. A Town's land face is played, never cast,
  so a Town in hand offers only its Adventure as a spell.
- **A modal double-faced card** is each face that is not a land.

The Adventure goes on the stack as its own name, cost, mana value, colours
(read from its cost — Scryfall gives an Adventure face none) and text over the
whole card, like a split half; an MDFC back face uses the `modalFront` shape
the land faces already used, so a Harnfel stays Harnfel on the battlefield and
every zone sweep and departure turns it back into Birgi (its own mana value,
stats, colours, loyalty and legendary status while it is the back face).

## On an adventure

When an Adventure **resolves** (CR 715.4) the applier's disposal exiles the
whole card to its owner's exile with `castPermission {by: the caster,
adventure: true}` (plus `includeLands` for a Town) — no expiry, so its caster
may cast the card from exile later, at normal cost and timing, the same turn
or any later one. The marker is read off the resolving card, never a stack
flag: a **countered** or **fizzled** Adventure goes to the graveyard (every
fizzle path now tells the disposal so — `declineWith`, fight, the graveyard
return, change-target, the copy riders, the revealed hand, counter-unless-pay,
the opponent sequence), a **copy** ceases to exist, and the resolutions that
file a spell by hand (the human's library search, Brainstorm, the graveyard
pick, the choose-one intake, the scripted fallback) share one filing rule.
Every face leaving the stack is the whole card again, without the permission
it was cast under (`restoreCastFace`; `restoreSplitFace` no longer brings
back an impulse permission snapshot before the cast spent it). An engine seat
leaves an adventuring commander in exile rather than sending it home.

## The controls

- **The human** is asked which face (the split-face prompt, now worded per
  layout; a face whose timing forbids it is shown disabled with the reason).
  The card menu offers each castable face as its own item with its own cost
  and timing — Bonecrusher Giant and "Stomp — Adventure" — and a Town offers
  "Play land" beside its Adventure. A card on an adventure is cast from the
  hand fan or the exile browser without a question. A modal double-faced or
  adventurer commander asks too, taxed on the chosen face.
- **An engine seat** names the face on its action (`castFace`; `faceIndex`
  is read as the same word); the validator refuses an Adventure from exile
  ("it is on an adventure") and a land face named for a cast (use PLAY_LAND).
- **The practice seat** weighs each face as its own candidate — faces are
  expanded before the land filter and the held-for-response rule, so a Town's
  Adventure is a spell and an instant Adventure is held while its creature is
  cast; its response rung names the face.
- **The priority walk** (`respondableOptions`) sees faces, so a player holding
  only an instant Adventure is not auto-passed.
- **The model** reads a "CARDS WITH A FACE TO CHOOSE" block (hand and command
  zone) and each exiled card on an adventure is marked as such.

## Found in review

An adversarial review of the change found five more places a face had to be
read as itself, all fixed with tests: a free-cast permission capped by mana
value (Villainous Wealth, the damage impulses) is judged face by face — Birgi
exiled at X=3 does not free-cast the five-mana Harnfel, and Beanstalk Giant is
stamped at X=3 for its three-mana Adventure; a top-of-library permission for
creature spells does not reach an instant Adventure or a noncreature back face
(priority walk, validator, executor, the human's prompt and menu); the
practice seat plays a real land before a modal spell's land back now that
imported cards have faces; a card record cached by an older build, whose
faces carry no cost or text, keeps no faces (it plays as its front, as before)
and the Scryfall cache refreshes it; and an engine seat's commander left on an
adventure no longer holds up another seat's commander return (a cast card also
forgets that choice).

## Validation

Twenty-five tests (`src/engine/__tests__/edhrec-other-face.test.js`, fixture
`edhrec-other-face.json`, real Scryfall text): the faces per layout and zone,
the face cards, Swift End resolving on an adventure, countered and fizzled
Adventures filed in the graveyard, a copy ceasing to exist, a Town's land left
playable from exile, Harnfel entering as Harnfel and dying as Birgi, a
resolved modal sorcery face filed whole, the validator's face rules, the
instant Adventure as a response, the importer keeping the faces, and the five
review fixes.

Driven in the browser (`scripts/drive-other-face.mjs`, `scenarios/other-face.json`),
five scenes, three runs each: Murderous Rider asked, cast as Swift End at the
Shivan Dragon for 2 life, on an adventure, then cast from exile as the Rider
unasked; Birgi cast as Harnfel for five lands; Midgar played from exile; an
engine seat's Petty Theft named on the action, the Adventure refused from
exile, the Faerie cast from there; the card menu's two faces. A fresh
four-seat Practice pod passed in 93 s with no stalls or refusals.

The audit reaches the faces (`by: 'adventure'`, `'modalFace'`) and stops a
false credit: a non-modal card with a land front (the four Towns, Westvale
Abbey) had its back face scored as the front land's rows. The fixed top 1,000
gains Birgi's Harnfel (976/1,000, 1,781/1,825, 38 gap cards); the live top
3,000 reads 2,277/3,000 and 4,511/5,955 (24 rows gained, the Towns and
Westvale Abbey corrected); the supplied corpus gains Virtue of Persistence's
Locthwain Scorn (291/310, 526/586); presets unchanged.

Not served: Bonecrusher Giant's Stomp ("Damage can't be prevented this turn"),
the Towns' Adventures and Zoological Study / Vantress Visions as effects,
Beanstalk Giant's power, casting from exile opening a response window (the
priority walk does not look into exile — the ghost fan still casts it),
Grave Researcher's "prepare" layout, and the Edgewall Innkeeper payoffs.
