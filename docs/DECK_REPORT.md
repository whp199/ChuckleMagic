# Deck diagnostics — pointing the roadmap at real decks

The engine's test corpora come from the preset decks and the ~56-card local
database. Real playtest decks are where the bugs and feature requests actually
come from, so these tools answer questions about any deck.

**There are two reports, and the difference between them matters.**

| | Question | Command |
|---|---|---|
| `deck-report` | What can the compiler **read**? | `npm run deck-report -- deck.txt` |
| `coverage-report` | What does the engine **execute**? | `npm run coverage-report -- deck.txt` |

> ### Readable ≠ executable
>
> These were the same question until 0.3.2 proved they were not.
> `resolution.js` had no branch for compiled **spell** text, so every instant
> and sorcery the compiler read perfectly still went to the LLM — and did
> nothing whatsoever in Practice Mode. `deck-report` called those cards
> readable. They were. They also did not work.
>
> **Scope releases from `coverage-report`.** Use `deck-report` to find which
> *phrasings* to teach next; use `coverage-report` to decide whether teaching
> them actually changed the game. A template that parses but emits nothing the
> applier can run has moved the first number and not the second.

---

## `deck-report` — what the compiler reads

```bash
npm run deck-report -- my-deck.txt another-deck.txt
npm run deck-report -- my-deck.txt --md report.md
```

## Getting a decklist

**Use the decklist text.** On Moxfield: **⋯ → Export → Copy to clipboard** (or
Download), and save it as a `.txt`. Any `1 Card Name` per line format works —
Moxfield, Archidekt, MTGGoldfish, or hand-typed. Set codes, `1x` prefixes, `*F*`
foil markers and category headers are all tolerated.

**Moxfield URLs are also accepted** (`node scripts/deck-report.mjs https://moxfield.com/decks/...`),
but note: Moxfield's public API now sits behind Cloudflare bot protection and
returns **HTTP 403 to scripted requests**. The tool reports this clearly and
tells you to export the text instead. This does not necessarily affect the
desktop app's own import, which fetches through Electron's Chromium network
stack rather than Node's — but if in-app Moxfield import has started failing,
this is the likely cause and it needs re-testing.

## What the report tells you

**1 — Coverage.** Every ability on every card, split three ways:

| Bucket | Meaning |
|---|---|
| **fully readable** | compiled to mutations; resolves deterministically, no LLM |
| **cost only** | `confidence: 'partial'` — the cost is charged correctly, the effect goes to the enactor |
| **unreadable** | falls through to the enactor entirely |

Statics are excluded (they belong to `statics.js`), and so are bare keyword lines
like `Deathtouch, lifelink` — those are keyword abilities, not clauses to compile.

**2 — Registry-covered cards.** Cards with an exact entry in `effects.js` or
`triggers.js` already work. They're listed separately so the roadmap doesn't aim
at cards that are fine.

**3 — Silent cards.** No registry entry *and* nothing compiled. These are fully
enactor-dependent, which means **they do nothing at all in Practice Mode** and
are nondeterministic with a connected LLM. This is the list that matters most.

**4 — Top unreadable phrasings**, grouped by shape and ranked by frequency. Each
row is roughly one template away from working, so this is the direct input to the
next milestone's scope.

**5 — Unmodelled mechanics present in the deck** — replacement effects, copy
effects, owner/controller, priority-dependent cards, CR 613 layer changes, and so
on. This is the input to the *version* roadmap rather than the next milestone.

## Reading it honestly

- A high "fully readable" percentage is not the same as "the deck plays
  correctly". It means the clauses parsed — it does not prove the mutations are
  right. Confirm behaviour by playing the deck.
- The mechanic flags are text patterns, so they over-report slightly (any card
  saying "instead" trips the replacement-effect flag). Treat them as a list to
  look at, not a count to trust.
- The tool reads oracle text from Scryfall, which is the same source the game
  uses at import — so what it sees is what the engine sees.

## Example

A 40-card probe of staple Commander cards scored **69% fully readable, 11%
cost-only, 20% unreadable**, with 14 cards covered by registry entries and 9
fully enactor-dependent (Doubling Season, Vorinclex, Wurmcoil Engine, Hero of
Bladehold, Solemn Simulacrum, Sylvan Library, Eternal Witness, Craterhoof
Behemoth, Atraxa). The top phrasing gaps were the Rhystic "unless that player
pays" shape and replacement effects ("…instead").

---

## `coverage-report` — what the engine executes

```bash
npm run coverage-report -- deck-a.txt deck-b.txt
npm run coverage-report -- my-deck.txt --md coverage.md --json coverage.json
npm run coverage-report -- --presets            # the decks shipped in this repo
npm run coverage-report -- --top 200            # the most-played Commander cards
```

It asks each card one question:

> **Is there a rung that will produce a deterministic result for this card,
> with no language model involved?**

A card is **executable** if one of these claims it *and actually emits*:

| Rung | Owns |
|---|---|
| `registry` | a named entry in `effects.js` / `triggers.js` — it has a `resolve()` |
| `mana` | a mana source read by `rules.js` `getManaProduction` |
| `keywords` | a card whose whole text is keyword lines, read by `hasKeyword` |
| `landEntry` | special-land behavior owned by `landEntry.js` |
| `statics` | an anthem / grant / cost modifier owned by `statics.js` |
| `abilityExecutes` | a compiled activated or triggered ability that emits mutations |
| `spellExecutes` | compiled instant/sorcery text that emits mutations (0.3.2 T3) |

Everything else is enactor-dependent — fine with a model configured, **dead in
Practice Mode**:

| Bucket | Meaning |
|---|---|
| `abilityCostOnly` | the cost is charged correctly, the effect goes to the enactor |
| `spellParsedNoEmit` | the text parses but produces nothing the applier can run |
| `spellRefused` | the compiler declined the text outright |
| `silent` | no rung claims it at all |

### Why the mana and keyword rungs are in that list

Because the **first run of this script** reported Sol Ring, Command Tower and
every basic land as "nothing at all", and listed `Flying` as a blocking
phrasing. Both wrong, and both the same trap the project has now hit five
times: **a report over-counts whenever it doesn't know which rung owns a
clause.** A diagnostic that errs in this direction is worse than none, because
it aims the roadmap at cards that already work. Before adding a bucket, check
what already claims the thing.

### On targets

A targeted effect emits nothing until a target is chosen, and choosing is a UI
step rather than a compiler step — so mutations are probed with a placeholder
target id. The question being scored is *"would this emit once targeted"*.

### Baseline (2026-08-10, v0.3.2)

Personal playtest decks (gitignored, local only):

| | deck A | deck B |
|---|---|---|
| executable | 70/87 (80.5%) | 74/100 (74.0%) |
| **instants & sorceries executing** | **0 of 9** | **0 of 8** |
| no rung at all | 6 | 15 |

Shipped preset decks (`--presets`, what CI measures):

| | Elvish Empire | Reap the Tides |
|---|---|---|
| executable | 64/78 (82.1%) | 53/78 (67.9%) |
| instants & sorceries executing | 4 of 6 | 1 of 11 |

**The rung works — it just doesn't reach the cards in the playtest decks.**
The presets resolve 5 spells between them off compiled text alone, which is
the end-to-end proof that 0.3.2's rung is wired up correctly. The playtest
decks run harder spells, and closing that gap is the whole of 0.3.3
(`docs/milestones/spells-033.md`).

### CI

Runs weekly alongside the oracle-drift check and uploads `coverage.json` as an
artifact. It scores `--presets`, because the personal lists are gitignored and
CI cannot see them. Like oracle-drift it is network-dependent and does **not**
gate a merge — a Scryfall outage must not block work.

---

## `--top N` — the play-rate corpus

```bash
npm run coverage-report -- --top 200
```

Scores the **N most-played Commander cards**, most-played first, instead of a
deck. This is the release-scoping instrument; the decks are the regression
floor.

**Why it exists.** Through 0.3.3 the project scoped from four decks — two of
them playtest lists rather than precons. That sample is idiosyncratic, and it under-reported what
was worth building next: 0.3.3's target of "10 of 17 instants/sorceries" was
set against a card list whose remainder needed *machinery* rather than
templates, and that only became visible at the end of the release.

**Where the ranking comes from.** Scryfall carries EDHREC's play rank on every
card (`order=edhrec`), so this needs no scraping of edhrec.com — same API, same
User-Agent rules, no bot protection, and it stays current on its own.

### Read the non-land number, not the headline

EDHREC rank counts how many decks include a card, so the top of the list is
overwhelmingly **lands and mana rocks** — 89 of the top 200. Those are the
easiest things the engine does, and they drag the headline percentage up:

```
EXECUTABLE      145/200 (72.5%)     ← flattering
NON-LAND ONLY    68/111 (61.3%)     ← steer by this
```

The report prints both, plus a breakdown **by rank band**, which answers the
question a single number cannot — *are the failures at the popular end?*

```
rank    1– 50   44/50  (88.0%)
rank   51–100   40/50  (80.0%)
rank  101–200   61/100 (61.0%)
```

A clean gradient like that means the most-played cards are in good shape and
coverage thins out with popularity, which is the expected and healthy pattern.
A dip in the 1–50 band would be an emergency.

### The failure list is the roadmap

The report ends with every non-executable card **in play order**, which is
worth more than the percentage. Clusters visible at 0.3.3:

| cluster | cards in the top 200 |
|---|---|
| **tutors / search** | Demonic Tutor, Enlightened Tutor, Mystical Tutor, Worldly Tutor, Farseek, Wayfarer's Bauble |
| free-cast "pitch" spells | Fierce Guardianship, Force of Will, Flawless Maneuver, Deflecting Swat |
| counters with riders | Swan Song, Mana Drain, An Offer You Can't Refuse |
| ritual mana | Dark Ritual, Jeska's Will |
| modal / overload | Cyclonic Rift, Farewell, Boros Charm, Akroma's Will |

Runs weekly in CI beside `--presets`, uploading `coverage-top200.json`.
