# EDHREC gaps through shared statics

The first pass over the cached top 1,000's unserved rows, taking the shared
mechanisms rather than the cards: each reader below serves every printing of
its sentence, and the coverage claim is made per sentence.

- **Lands you control are every basic land type** (Dryad of the Ilysian Grove,
  Prismatic Omen): the five types stamped on the controller's own lands, read
  by the type line and by the mana rules, beside Urborg's board-wide grant.
- **Twice that many +1/+1 counters** (Branching Evolution, in its printed
  "put on that creature" wording): the counter doubler with a +1/+1-only type
  and a creature-only filter, ordered with the other counter replacements.
- **Untap all permanents you control during each other player's untap step**
  (Seedborn Muse, Murkfiend Liege's wording): at each other player's untap
  step the controller's whole board untaps, beside the single-permanent form
  the untap step already read.
- **Mass bounce** (Aetherize's attacking creatures; Evacuation's every
  creature): the existing bounce-all mutation gains an attacking filter, and
  the sentence reads through the same closed noun-phrase vocabulary as the
  mass-damage sweep. Tokens cease to exist; cards go to their owners' hands.
- **"Its controller gains N life"** (Nature's Claim): the its-controller
  clause retries a bare verb phrase with a subject, so the life atom is read
  and aimed at the target's controller, resolved before the target leaves.
- **Opponents' permanents enter tapped** (Authority of the Consuls, Urabrask
  the Hidden, Blind Obedience, Kismet): an opponent's static decides the
  arriving permanent's tapped state at entry, with the source named in the
  log. Lands are read but not applied — their entry has its own path — so a
  land clause is not claimed.
- **Your opponents can't cast spells during your turn** (Kutzil, Malamet
  Exemplar; Voice of Victory): the cast-timing check now takes the caster and
  refuses, with the reason, on the restricting permanent's controller's turn —
  the human's cast, Practice's plans and the AI validator all ask it. Grand
  Abolisher's two-part sentence is read for its spell half in play and is not
  claimed, because its activated-ability half is not served.

The implementation follows [CR 305.7, 502.3, 614.1c and 616](https://media.wizards.com/2026/downloads/MagicCompRules%2020260819.txt).

Validation:

- **10 new behavioral tests** cover each reader on a four-seat board with its
  claim, its negative cases (an opponent's lands, a -1/-1 counter, a token, a
  land, a phased-out source, the caster's own turn) and a two-seat regression.
- The full suite passes **8,995 tests plus one expected failure across 467 files**. Lint and the production build
  pass with their standing warnings.
- A fresh four-seat Practice pod with deck D in the player's chair completes
  in **87 seconds** with zero stalls or validator refusals, every game and
  chat-audit criterion, and no fallback in its 1,004-line log.
- The cached top 1,000 is **786/1000 executable card buckets** (from 783) and **1394/1775 served effect rows** (from 1384), 316 cards with unserved rows (from 324): Seedborn Muse, Aetherize, Dryad
  of the Ilysian Grove, Authority of the Consuls, Nature's Claim, Kutzil, Blind
  Obedience, Voice of Victory, Branching Evolution and The Earth Crystal gained rows. The merged
  corpus and the seven presets are unchanged; no card or ability regressed.

Known limitations, recorded rather than claimed:

- No human browser case: none of these adds a choice or payment path; the
  cast refusal is a reason line the existing rules panel already shows.
- Grand Abolisher's activated-ability half, Kismet's and Thalia's land
  clauses, and Prismatic Omen's mana for lands an opponent animates are not
  served.
