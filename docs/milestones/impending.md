# Impending

Both Overlords in deck D cast for their impending cost now. Impending is an
alternative cost like evoke, filed the same way, and the three things it adds
are owned by the paths that already own their kind: the entry path seeds the
time counters from the cast-time fact (which rides the stack item and is
consumed at entry, never carried on the card), the statics scan reads "not a
creature while it has a time counter" off the counters (CR 702.177b), and the
end step's tier-1 countdown removes one at the controller's end step, the way
vanishing's upkeep countdown already worked (702.177c). The last removal is
when it becomes a creature again; a Proliferate keeps it waiting. The reminder
text no longer stacks a duplicate countdown for an enactor.

The human chooses through the cast modal that already offers evoke and
bestow: "Impending {1}{B}" or "Cast normally", offered only when the impending
cost solves. Practice seats cast normally; teaching the AI to weigh the cheaper
cast is future work, not a claim here.

The implementation follows [CR 702.177](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **8 new behavioral tests** cover the keyword's compile, the impending offer
  reader, entry with counters and without, the non-creature type line, the
  enters trigger still firing, the cast fact riding the stack item, the
  countdown at the controller's end step only, the last removal, a phased-out
  Overlord, and the two-seat Mistmoors countdown. The older impending-reminder
  test now pins the countdown instead of the fallback it replaced.
- The full suite passes **8,985 tests plus one expected failure across 466
  files**. Lint and the production build pass with their standing warnings.
- **Three human browser cases** (`scripts/drive-impending.mjs`) pass through the
  real cast modal: casting for impending (five counters, the enters trigger
  milling four, only {1}{B} paid), the end step removing one counter, and
  casting normally (no counters, the full cost paid).
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **116 seconds** with zero stalls or validator refusals; every game and
  chat-audit criterion passes. Neither Overlord was cast in that game. The
  log's five fallbacks are Brass's Tunnel-Grinder's end-step trigger (four
  times; transform is not implemented) and Halimar Depths' entry look-and-
  reorder, both already outside this checkpoint's scope.
- Impending is a cost property, so its rows leave the effect-row counts, as
  Convoke's and Miracle's did: deck D is **95/100 executable card buckets** and
  **163/175 served effect rows**, with 9 cards retaining unserved rows (from
  11); the merged corpus is **284/310** and **500/574**. The seven presets and
  the cached top 1,000 are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- Practice seats never cast for impending.
- The countdown runs as a tier-1 step, not a stacked trigger; nothing can
  respond to the counter's removal, which matches vanishing's existing shape.
