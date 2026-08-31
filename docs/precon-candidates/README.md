# Precon candidates — measured, not shipped

The ten official preconstructed decks that were scored for 0.6.1 F9 and **not**
selected. They are kept here so the next round of deck work starts from data
rather than from re-fetching, and so anyone can check the selection.

The five that *were* selected live in `src/services/presetDecks.js` and are
scored by `npm run coverage-report -- --presets`.

## Provenance

Every list here was transcribed from **MTGJSON** deck data
(`https://mtgjson.com/api/v5/decks/<Deck>_<SET>.json`), never typed from
memory and never reconstructed by hand — a 100-card decklist is exactly the
kind of thing a language model will produce confidently and wrongly.

Each file is `N Card Name` per line, commander first, then creatures →
spells → artifacts → enchantments → nonbasic lands → basics. All ten parse to
exactly 100 cards through the app's own `services/decklist.js`, carry exactly
one copy of everything except basic lands, and every name resolves on Scryfall.

To re-measure any of them:

```bash
node scripts/coverage-report.mjs docs/precon-candidates/*.txt
```

## What the numbers meant

Two numbers decided the 0.6.1 selection, and **the ranking flipped when the
second one was added**:

1. **Executable %** — what share of resolved cards has a rung that produces a
   deterministic result with no model involved.
2. **Does the COMMANDER execute** — the one card guaranteed to be cast every
   game. A silent commander (no rung at all) does nothing in Practice Mode and
   is enactor-dependent with a model, which is a worse deck to hand someone
   than a lower-scoring list whose commander works.

| Deck | Set | Commander | Colours | Executable | Silent | Commander rung |
|---|---|---|---|---|---|---|
| Animated Army | BLC | Bello, Bard of the Brambles | RG | **75.0%** | 17 | **silent** |
| Food and Fellowship | LTC | Frodo + Sam (**two** commanders) | WG | **73.6%** | 16 | **silent** |
| Blood Rites | LCC | Clavileño, First of the Blessed | WB | **71.6%** | 15 | **silent** |
| Built From Scratch | C14 | Daretti, Scrap Savant | R | 68.1% | **11** | `abilityCostOnly` |
| Veloci-RAMP-tor | LCC | Pantlaza, Sun-Favored | RGW | 67.8% | 21 | **silent** |
| Elven Empire | KHC | Lathril, Blade of the Elves | BG | 65.8% | 15 | `registry` ✅ |
| Explorers of the Deep | LCC | Hakbal of the Surging Soul | GU | 64.6% | 17 | **silent** |
| Mutant Menace | PIP | The Wise Mothman | UBG | 59.1% | **25** | `abilityExecutes` ✅ |
| Breed Lethality | C16 | Atraxa, Praetors' Voice | WUBG | 59.0% | 15 | **silent** |
| Exit from Exile | CLB | Faldorn, Dread Wolf Herald | RG | 57.0% | 15 | `abilityExecutes` ✅ |

For comparison, the five that shipped: Lorehold Legacies 68.3%, Draconic Rage
62.7%, Forces of the Imperium 57.8%, Mind Flayarrrs 57.3%, Planar Portal 52.0%
— every one with a commander that is not silent.

## Why each of these was passed over

- **Animated Army, Blood Rites, Veloci-RAMP-tor, Explorers of the Deep, Breed
  Lethality** — silent commander. The three highest-coverage decks in the whole
  field are in this group; that is the finding, not an oversight. Atraxa is the
  most famous precon ever printed and proliferate is the least-served mechanic
  in it.
- **Food and Fellowship** — silent commander *and* a two-commander partnership.
  The app seats exactly one commander, so half the deck's identity is
  unreachable before coverage is even considered.
- **Elven Empire** — genuinely fine at 65.8%, and rejected only because its
  commander is Lathril, who already leads the `elves` house deck at **84.6%**.
  Two shelf entries for one commander, one of them 19 points worse, is a worse
  deck box. **Ship this one only if the house Elves deck is retired.**
- **Built From Scratch** — the fewest silent cards of all fifteen (11) and a
  genuine near-miss. Two reasons it waited: Daretti only reaches
  `abilityCostOnly`, and he is a **planeswalker commander**, a path nothing in
  the suite exercises. Worth revisiting *after* someone drives a planeswalker
  commander through a real game.
- **Exit from Exile** — commander executes, but 16 of its spells do not, the
  worst spell figure in the field, and its impulse-exile theme is already
  represented by Planar Portal.
- **Mutant Menace** — commander executes, but 25 silent cards, the worst in the
  field. Fallout's rad counters are unmodelled; this deck is a good pass/fail
  for that mechanic, not a good deck to hand a player today.

## When to revisit

Re-run the command above after any milestone that moves the shapes named in
`docs/milestones/precon-gaps-062.md`. **Animated Army, Blood Rites and Veloci-RAMP-tor become
the obvious next three the moment their commanders stop being silent** — they
already have the best decks around them.
