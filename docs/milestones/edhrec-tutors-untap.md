# EDHREC gaps through the sacrifice tutors and the untap-all effects

The eighteenth pass over the cached top 1,000's unserved rows, chosen by
measuring the remaining rows by shared mechanism: the tutors whose rung was
already there but unasked, a keyword line poisoning the search beside it,
and the untap-all class forms. Five cards, five rows.

- **Expedition Map** and **Inventors' Fair** — "{2}, {T}, Sacrifice this
  artifact: Search your library for a land card, reveal it, put it into your
  hand, then shuffle." The search rung has resolved a battlefield-activated
  sole search since 0.3.4 (the ability item hands its one search to the same
  request the spell form uses); the report's activated arm asked only the
  hand zone (typecycling), so every such row scored dead while the search
  modal opened in play. The arm now asks the rung for the ability in any
  zone. Inventors' Fair's "Activate only if you control three or more
  artifacts" is the COUNT form of the activation restriction, by effective
  type, enforced by validateCosts on every surface with the count in the
  refusal.
- **Nature's Rhythm** — "Harmonize {X}{G}{G}{G}{G}". The keyword line
  compiled as an unparsed spell effect and refused the whole card, search
  included. It is read as the keyword-cost line it is (an activated
  graveyard keyword, like flashback), REFUSED as a cast option — the
  graveyard cast with a creature-tap reduction and an X has no rung — and
  offered nowhere; as a casting modifier it is not part of resolution, so
  the spell's own "Search your library for a creature card with mana value
  X or less, put it onto the battlefield" stands alone and resolves at the
  X the payment modal took.
- **Unwinding Clock** — "Untap all artifacts you control during each other
  player's untap step." The untap-step static read only Seedborn Muse's
  "permanents"; the reader now returns the class word (permanents,
  artifacts, creatures, lands) and the untap step untaps a permanent when
  any source's class admits it by effective type, naming the source.
- **Dramatic Reversal** — "Untap all nonland permanents you control." The
  class form of the Swords' "untap all lands you control": every tapped
  permanent of that class the controller controls, one TAP_UNTAP_CARD each,
  with the log line. "Untap all creatures you control" reads the same way
  (Aggravated Assault's and Aurelia's extra-combat sentences keep those
  abilities refused).
- **Underneath.** The coverage probe board gained a tapped artifact, for the
  reason its lands are tapped: an untap of nothing emits nothing.

The implementation follows [CR 601.2, 602.5 and 502.3](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **7 new behavioral tests** (`edhrec-tutors-untap.test.js`) cover the
  Map's ability as the rung's sole search resolving a Forest to an AI seat's
  hand, the Fair's count restriction refusing beside two artifacts with the
  count and allowing beside three; Harmonize as an unparsed graveyard keyword
  offered nowhere with the search standing alone, and an AI seat resolving
  the spell at X=2 fetching the Bears and leaving the Titan; Unwinding Clock
  reading 'artifacts' (Seedborn Muse 'permanents'), the opponent's untap step
  untapping the controller's tapped artifact and not its creature or land
  with the log line, and the Muse's whole-board form still untapping
  everything; Dramatic Reversal untapping the tapped artifact and creature
  and not the land, and "creatures" only the creature.
- **Five real-browser cases** (`scripts/drive-tutors-untap.mjs`,
  `scenarios/tutors-untap.json`): the human's Expedition Map opening the
  search modal with only lands offered and putting the Forest in hand;
  Inventors' Fair refused beside two artifacts with the rules line and
  fetching Lightning Greaves beside three; Nature's Rhythm cast at X=2
  through the payment modal (four Forests tapped), the modal offering only
  the Bears and putting it onto the battlefield; at two seats Unwinding
  Clock untapping the human's Sol Ring and not its Bears during the
  opponent's untap step; and Dramatic Reversal untapping the Sol Ring and
  the Bears and leaving the tapped Forest.
- The full suite passes **9,215 tests plus one expected failure across 484
  files**. Lint and the production
  build pass with their standing warnings; `precon-support --check` reports
  zero gaps.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **97 seconds** with zero stalls, zero validator refusals and zero
  fallbacks, every game and chat-audit criterion held.
- The cached top 1,000 is **834/1000 executable card buckets** (from 831)
  and **1486/1773 served effect rows** (from 1481), 242 cards with unserved
  rows (from 246): Unwinding Clock, Dramatic Reversal and Nature's Rhythm
  became executable, and Expedition Map's and Inventors' Fair's rows are
  served. The seven presets are unchanged; the merged corpus is 285/310 ·
  502/574 (from 500): Inventors' Fair's and Scrapyard Recombiner's
  battlefield searches, served in play all along, now count. No card or row
  regressed.

Known limitations, recorded rather than claimed:

- Harmonize itself — the graveyard cast for its cost, the creature-tap
  reduction, the exile — is refused; the line is unparsed and never offered.
- Green Sun's Zenith's "green creature card" colour filter and its "shuffle
  this into its owner's library" disposal, Eldritch Evolution's X from the
  sacrificed creature and its self-exile, and Finale of Devastation's
  library-or-graveyard search are still refused: the search rung's disposal
  of the resolving spell is fixed to the graveyard.
- Aggravated Assault's and Aurelia's "untap all creatures you control" is
  read, but their additional combat phase is not, so both abilities stay
  refused whole.
