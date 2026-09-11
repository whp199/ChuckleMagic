# EDHREC gaps through Channel and the from-hand activations

The fourth pass over the cached top 1,000's unserved rows: the abilities a
card offers from the HAND. Cycling had been the only one; this checkpoint
teaches the hand surface the rest of the shape and the vocabulary each card
needed.

- **Channel** (Boseiju, Who Endures; Otawara, Soaring City; Eiganjo, Seat of
  the Empire; Sokenzan, Crucible of Defiance; Takenuma, Abandoned Mire).
  "Channel — {cost}, Discard this card: …" compiles as an activated ability
  whose zone is the hand: the ability word is stripped as the activated
  parse already strips others, "Discard this card" is the self-discard
  cycling pays, and the effect is read like any activation's. The printed
  "This ability costs {1} less to activate for each legendary creature you
  control" is a fact about the COST — hoisted onto the ability and taken
  off the generic by the mana cost whenever a board and a side are in hand,
  never below zero and never a pip; the human's activation, the AI's
  executor and validator, the practice planner and the priority responder
  all read it. The hand button names it "Channel".
- **The Spirit Guides** (Simian, Elvish): "Exile this card from your hand:
  Add {R}" is a mana ability paid from the hand — a self-exile the applier
  finds there — and the hand surface offers it; the table's finalize takes
  its mana branch, so nothing touches the stack.
- **Talon Gates of Madara**: "{4}: Put this card from your hand onto the
  battlefield" moves the source itself out of the hand it was activated in.
- **The vocabulary each effect needed**: "target attacking or blocking
  creature" (the damage targeting list and the filter read both combat
  flags), "nonbasic land" (a basic land is never a legal target for it),
  "That player may search their library for a land card with a basic land
  type" (the victim's search after a removal — the Assassin's Trophy shape
  the search rung already serves — with the restriction read past the
  filter phrase and any land with a basic type eligible), and "They gain
  haste until end of turn" folded onto the tokens the previous sentence
  makes (the token factory stamps the flag and lists it for the end-of-turn
  teardown).
- **The AI seats**: the cycle action carries a target now, bound by the
  validator exactly as an activation's is; the practice opponent channels a
  legendary land at the most valuable opposing permanent once its land drop
  is spent (or when it holds another land), and the unaimed printings in its
  first main phase. A mana ability from the hand is refused to the AI with
  the reason rather than charged onto the stack.

The implementation follows [CR 602.2, 605.3, 702.28 and 702.100](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **15 new behavioral tests** cover the five compiled shapes and the two
  from-hand ones, the discount with zero, two and five legends and against
  an opponent's legends, Eiganjo's and Boseiju's target legality, Boseiju's
  filter, paying the discard and the exile from the hand, each land's
  resolution at two seats (a bounce, four damage to an attacker, hasty
  Spirits that lose haste at cleanup, a mill and a return, Talon Gates'
  move), Boseiju at four seats (the victim — not another opponent — fetches
  a land with a basic type untapped), the AI validator's target binding and
  its refusal of a mana ability from hand, and the practice planner's
  channel with its land-drop rule.
- **Three real-browser cases** (`scripts/drive-channel.mjs`,
  `scenarios/channel.json`) through the hand card's own menu button: Otawara
  channeled for {2}{U} with one legendary creature out, aimed by the human,
  the opposing creature returning to its owner's hand; Sokenzan's two hasty
  Spirits with nothing to aim; Simian Spirit Guide's {R} from the hand with
  nothing on the stack.
- The full suite passes **9,044 tests plus one expected failure across 470 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **71 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and two fallbacks in its 991-line log, both on Brass's Tunnel-Grinder's end step (deck D's known transform row).
- The cached top 1,000 is **795/1000 executable card buckets** (from 793) and **1422/1775 served effect rows** (from 1415), 299 cards with unserved rows (from 306): the two Spirit Guides became
  executable; Boseiju, Otawara, Eiganjo, Sokenzan and Talon Gates gained their
  last row (the lands were already executable through their mana). The seven
  presets and the merged corpus are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- The practice opponent never exiles a Spirit Guide for mana: the mana
  solver reads tap sources and the cycle action is a stack path.
- A Channel land's "that player" search is performed by the seat model's
  policy for an AI victim and by the library picker for a human one, as
  Path to Exile's is.
- The discount counts legendary creatures by type line; an animated
  legendary land is not a creature to it until its type line says so.
