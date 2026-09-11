# EDHREC gaps through life and draw events

The second pass over the cached top 1,000's unserved rows, again taking the
shared mechanism rather than the card. Sanguine Bond, Vito, Thorn of the Dusk
Rose, Enduring Tenacity, Exquisite Blood, Bloodthirsty Conqueror and
Sheoldred, the Apocalypse each printed one of three sentences the engine
could not read, and none of the three was about the card:

- **A `lifeGained` event**, the mirror of the loss event the bus already
  carried. The three life writers emit it — the CHANGE_LIFE applier, the
  lifelink hit writer and the combat ledger — after the "can't gain life"
  prohibition and the doubling replacement have had their say, so the
  payload's amount is what actually landed, and a forbidden gain emits
  nothing. "Whenever you gain life" and "whenever an opponent gains life"
  route to it through the trigger map; it uses the stack, as the loss event
  does, because Sanguine Bond and Exquisite Blood together are a loop the
  table has to be able to watch.
- **"That much"** is the firing event's amount — the life just gained, the
  life just lost — nowhere in the card's text. The life atom carries it as
  an event-sized amount with the sign and the audience beside it; the
  emitter reads it off the trigger payload, and the pre-scan refuses the
  whole sentence when no event supplied one, the rule the spell's X already
  followed. The rung resolves these with the payload in hand.
- **"They"** is the event's actor, the seat "that player" already named:
  Sheoldred's "they lose 2 life" is the drawer. The seat a life or draw
  event happened to is also stamped as the seat a "that player" audience
  resolves to, so the same reading serves damage and mill atoms.

One bus fix fell out of the measurement: the draw observer read only the
FIRST draw clause on a card, so Sheoldred's "Whenever you draw a card" hid
her "Whenever an opponent draws a card" from the bus entirely. It now reads
every clause and observes the event when any admits the drawer.

The implementation follows [CR 119.3, 119.4, 603.2, 603.3, 702.15b and 704.5a](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **17 new behavioral tests** cover the compiled shapes and their
  reachability, the refusal without an event amount, each card at two seats
  (a gain atom, an opponent's loss, its controller's own loss, a draw either
  way, Ajani's Pridemate, a forbidden gain, non-combat lifelink, combat
  lifelink beside the loss the damage reports) and at four seats (the AI's
  chosen opponent, the human's parked choice answered through the request,
  every opponent heard and never the controller, the drawer alone charged),
  and the bond-and-blood loop at both table sizes: at two seats it stops
  where the game does, at four the loop walks the whole table and stops
  when no opponent is left.
- **Two real-browser cases** (`scripts/drive-life-drain.mjs`,
  `scenarios/life-drain.json`): at four seats the human casts a real 5-life
  spell, Sanguine Bond's trigger asks which opponent, the answer goes
  through the seat chip and that seat alone loses 5; then Sheoldred charges
  an AI seat's draw-step draw and Exquisite Blood gains the human that much
  with nothing to ask.
- The full suite passes **9,012 tests plus one expected failure across 468 files**. Lint and the production build
  pass with their standing warnings; `precon-support --check` reports zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **115 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and eight fallbacks in its 1,079-line log, all on the precon seats: Plaxcaster Frogling's graft trigger (seven) and a Decree of Savagery cast onto an empty board, both shapes the release engine resolves the same way.
- The cached top 1,000 is **789/1000 executable card buckets** (from 786) and **1400/1775 served effect rows** (from 1394), 313 cards with unserved rows (from 316): Sanguine Bond, Exquisite Blood and Bloodthirsty Conqueror
  became executable; Sheoldred, Vito and Enduring Tenacity gained their last
  row. The merged corpus and the seven presets are unchanged; no card or
  ability regressed.

Known limitations, recorded rather than claimed:

- Orcish Bowmasters ("except the first one they draw in each of their draw
  steps", then amass) and Faerie Mastermind ("their second card each turn")
  need a per-turn, per-seat draw count the draw event does not carry yet.
- Razorkin Needlehead's "deals 1 damage to them" is not claimed: the damage
  atom's face vocabulary does not read "them", and its other row ("first
  strike during your turn") is a statics reader not yet written.
- At two seats the game's end after the loop is the service layer's call,
  as it always was; state-based actions eliminate seats only at a wider
  table.
