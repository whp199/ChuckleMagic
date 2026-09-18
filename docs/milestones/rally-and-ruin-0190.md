# 0.19.0 — Rally and Ruin

Three shared-mechanism clusters extend Commander gameplay after 0.18.0, and
two hardening passes after the first round-3 games fix how a model seat's
refusal is read and how two spells resolved. The attack payoffs, the
symmetric mass reanimation and the conditional spells now resolve through
the shared engine. Human and AI seats use the same rules, with paid actions
and pending-state capture/Resume checks.

## Card and gameplay changes

- **The attack payoffs (cluster 63):** Adeline's "for each opponent, create
  a … token that's tapped and attacking that player" makes one token per
  opponent with its defender named; Hero of Bladehold's Soldiers "that are
  tapped and attacking" take the trigger's own defender as a practice seat's
  default while a human controller still chooses; "Other Goblin creatures
  you control attack each combat if able" is a static the declaration
  compels; "it gets +1/+0 until end of turn for each other attacking Goblin"
  and "… that shares a creature type with it" are one attacking-count pump
  counted on resolution; Legion Warboss's token "gains haste until end of
  turn and attacks this combat if able"; battle cry and mentor join the
  keyword table (mentor's target chosen at announcement against effective
  power, never the source); Reconnaissance removes an attacking creature
  from combat and untaps it. Adeline, Resplendent Cathar, Hero of Bladehold,
  Goblin Rabblemaster, Legion Warboss, Shared Animosity, Reconnaissance.
- **The symmetric mass reanimation (cluster 64):** Living Death is one
  applier — every seat's creature cards leave its graveyard for exile, every
  creature on the battlefield is sacrificed as one simultaneous batch
  (tokens cease to exist; the look-back lets a creature see the others die
  beside it), and the exiled cards return under their owners as new objects;
  "each player returns all creature cards from their graveyard" is every
  live seat's own pile under its own control (Twilight's Call; Balthor the
  Defiled's colour pair behind an "Exile Balthor" cost); Rally the
  Ancestors' X cap records one delayed exile per returned object at the
  caster's next upkeep, and an object that left and came back is not the one
  the record names; Thrilling Encore takes only the creature cards that
  reached a graveyard from the battlefield this turn.
- **The conditional spells (cluster 65):** Flare of Fortitude's "your life
  total can't change" for the turn lapses at the cleanup step and grants no
  protection from everything; Tragic Slip's morbid and Unbreakable
  Formation's addendum fold onto the clause before them across the card's
  clauses, the addendum read off a fact every cast now records (whether it
  happened in its controller's main phase); Culling Ritual's "destroy each
  nonland permanent with mana value 2 or less" adds a colour choice per
  casualty the table asks; All Is Dust sacrifices every coloured permanent
  at the table; Approach of the Second Sun counts the seat's casts by name
  this game — the second cast from hand wins, any other tucks the card
  seventh from the top and gains 7 life.
- **Model seats (fifth and sixth faceoff passes):** a reply that comes back
  with no content and a content-filter finish reason is the model's own
  refusal, named as such in the health panel and the capture and never
  retried for more room; an Anthropic model's first attempt gets 8,192
  output tokens so its thinking does not eat the answer; the rules
  checklist is asked for as a summary for the table rather than private
  reasoning. Sign in Blood's "target player draws two cards and loses 2
  life" is a player-target spell whose rung honours the seat the caster
  named; a permanent spell cast with the target its entry trigger wants
  keeps that id as an entry hint instead of fizzling; Angel of Finality's
  graveyard exile joins the Bojuka Bog template, and the practice policy
  aims a graveyard exile where the cards are.

## Validation and remaining work

10,830 tests pass plus one expected failure across 576 files. Every cluster
includes engine, capture/Resume and complete four-player Practice-game
checks. The final pod passed in 133 seconds on turn 14 with zero stalls or
validator refusals and a 136-line log with no unresolved-effect lines. Lint
and production builds pass with standing warnings; included precons retain
zero classified gaps across 353 unique cards.

The fixed top-1,000 audit now reports 930 executable card buckets and
1,690/1,834 served ability/access rows, with 115 cards retaining gaps (from
921, 1,682/1,836 and 125 at 0.18.0; two cards now compile as one ability
rather than two). Preset and supplied-corpus comparisons show no
regressions. **Full arbitrary Commander-deck support remains in progress.**
Coverage credit does not establish complete behavior for every interaction;
the card-selection spells (Gitaxian Probe's look, Expressive Iteration,
Valakut Awakening, Sea Gate Restoration), the self-copy riders (Sevinne's
Reclamation, Chain of Vapor), Mox Diamond's entry replacement and the other
listed gaps remain future work. A thinking model's retry can take up to
three minutes; the "Response windows" table setting can hand a slow seat's
response windows to the practice actor.

Linux AppImage, Debian, and Windows installers are included. Installer
integrity, update-manifest hashes/sizes, packaged-source privacy and desktop
smoke checks pass.
