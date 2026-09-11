# 0.14.0 — The Top Thousand

The second release aimed at arbitrary Commander decklists. It bundles the
thirteen working checkpoints since 0.13.0, every one of them a pass over the
cached EDHREC top 1,000's unserved effect rows taken by SHARED MECHANISM: the
rows were measured, clustered by the sentence shape the engine could not read,
and each cluster was taught as a reader any card's printed text can reach,
then verified on the cards that asked for it. Full arbitrary-deck support
remains in progress; the numbers below are what the classifier counts, not a
claim that every printed interaction is complete.

## Play changes

- **Life and draw events:** "Whenever you gain life" and "whenever an
  opponent loses life" are events every life writer emits, and "that much"
  reads the amount off them — Sanguine Bond, Vito, Enduring Tenacity,
  Exquisite Blood, Bloodthirsty Conqueror, Sheoldred, the Apocalypse
  ([the checkpoint](edhrec-life-events.md)).
- **Statics, power wipes and edicts:** anthems by colour, combat state and
  legendary-ness (Elesh Norn, Forsaken Monument, Flowering of the White
  Tree, Ohran Frostfang, the Banners, Caged Sun); "destroy all creatures with
  power N or greater" (Dusk, Elspeth's −3); and the edict walk (Blasphemous
  Edict, Accursed Marauder, Liliana's −4, Massacre Wurm)
  ([the checkpoint](edhrec-statics-edicts.md)).
- **From the hand:** Channel on the five legendary lands, the Spirit Guides'
  exile-for-mana and Talon Gates of Madara join cycling as abilities a card
  offers from the hand ([the checkpoint](edhrec-channel.md)).
- **Counters and shields:** "change the target" and "you may choose new
  targets" (Deflecting Swat, Bolt Bend, Imp's Mischief)
  ([the checkpoint](edhrec-change-target.md)); "can't be countered" statics
  and Mistrise Village's one-shot (Rhythm of the Wild, Hexing Squelcher,
  Chimil, Destiny Spinner) ([the checkpoint](edhrec-uncounterable.md));
  "counter unless its controller pays" as the target controller's decision,
  with "mana value 1" and "exile it instead" (Spell Pierce, Mana Leak,
  Mental Misstep, Force of Negation) ([the checkpoint](edhrec-counter-tax.md)).
- **Costs:** the mana-or-life additional cost (Redirect Lightning) as a cost
  choice both cast paths pay ([the checkpoint](edhrec-mana-or-life.md));
  "Activate only if" conditions on a board type, a power threshold, tokens
  created and attackers declared this turn (Spire of Industry, Bonders'
  Enclave, Idol of Oblivion, Minas Tirith), and Sensei's Divining Top's two
  abilities ([the checkpoint](edhrec-activate-only-if.md)).
- **Mana and tokens:** quoted mana abilities a static grants (Cryptolith
  Rite, Enduring Vitality, Jaheira, Goldspan Dragon's Treasures, Rishkar, The
  World Tree) ([the checkpoint](edhrec-granted-mana.md)); "the chosen type"
  and "the chosen color" across cast-time and as-enters choices (Kindred
  Dominance, Raise the Palisade, Distant Melody, Heraldic Banner, Throne of
  Eldraine, Cloud Key, Metallic Mimic) ([the checkpoint](edhrec-chosen-type.md));
  token-creation replacements beyond the doublers (Ojer Taq, Xorn, Peregrin
  Took, Academy Manufactor) ([the checkpoint](edhrec-token-replacements.md)).
- **Qualified triggers:** an opponent's draw with an ordinal and the
  draw-step exception, "them" as the drawer, and amass (Orcish Bowmasters,
  Razorkin Needlehead, Faerie Mastermind)
  ([the checkpoint](edhrec-opponent-draw.md)); the "whenever you cast"
  conditions — the per-turn cast tally, a subtype list, "if no mana was spent
  to cast it", a cast ordinal with connive — and the equipped creature's
  combat-damage trigger (Aetherflux Reservoir, Sram, Boromir, Valley
  Floodcaller, Ledger Shredder, Mask of Memory)
  ([the checkpoint](edhrec-cast-conditions.md)).

## Validation

- The full suite passes **9,163 tests plus one expected failure across 480
  files** (from 8,995 and 467 at 0.13.0). Lint has no errors and the two
  standing warnings; the production build passes; the precon audit reports
  zero classified gaps.
- **Real-browser cases at every checkpoint** through the real controls,
  thirteen drivers from `drive-life-drain` to `drive-cast-conditions`, with a
  scenario file beside each.
- **A fresh four-seat Practice pod at every checkpoint** with deck D in the
  player's chair, each with zero stalls or validator refusals and every game
  and chat-audit criterion; the latest completed in 111 seconds.
- The cached top 1,000 is **822/1000 executable card buckets** and
  **1466/1773 served effect rows** (from 786 and 1394 at 0.13.0), 259 cards
  with an unserved row; the merged private corpus **285/310** and
  **500/574**; supplied deck D **95/100** and **163/175**. The seven presets
  are unchanged. No card or ability regressed in any comparison at any of
  the thirteen checkpoints.

## Known limitations

When the human attacks and the practice defender has no creatures or declines
to block, the defender holds priority in the declare-blockers step; the
"Resolve Damage & Clash" button still resolves the damage, and the stall is
filed for its own fix. Practice seats never exile a Spirit Guide for mana.
Cavern of Souls' shield, Flusterstorm's storm line, Throne of Eldraine's
payment restriction, Banner of Kinship, Realmwalker's cast-from-the-top,
Razorkin Needlehead's "first strike during your turn", Boromir's "The Ring
tempts you", Coat of Arms, Shared Animosity, Plaguecrafter's and All Is
Dust's edict shapes, Goldspan Dragon's attack trigger and The World Tree's
search remain on the fallback, and each checkpoint's record says so.
