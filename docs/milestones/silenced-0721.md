# 0.7.21 — "Silenced"

**Tagged 2026-09-01.** Scoped from one live game's report — four observations,
of which two were engine bugs, one was a UI gap, and one was the log settling a
suspicion — then two clusters from the play-rate roadmap. Prefixes ZH–ZL.

---

## Part 1 — the report

### ZH · Dr. Eggman kept his end-step trigger as a land

Imprisoned in the Moon: "Enchanted permanent is a colorless land with '{T}: Add
{C}' and loses all other card types and abilities." The statics layer only ever
ADDED — types, keywords, P/T. Nothing could say a permanent had LOST an
ability, so the trigger fired every end step from a land with no text.

One record now, filled by a closed reader (`attachedTransformOf`):
`losesAbilities`, `typeLineOverride` (the line is SET whole, CR 613 layer 4),
base P/T (7b — counters still on top), granted keywords, a mana grant. Every
consumer was a seam that already existed: `effectiveTypeLine`, `getStats`,
`hasKeywordWithStatics` (printed keywords gone, granted kept),
`getManaProduction` (the granted tap and nothing else), the SBA's creature
test, both activation gates, and the event bus — a silenced permanent neither
triggers nor observes, on all four listener walks. Six printings read:
Imprisoned in the Moon, Darksteel Mutation, Song of the Dryads (CR 305.7
inferred), Kenrith's Transformation, Witness Protection, Lignify. A type
ADDITION and a plain grant refuse.

The one structural find: both clause splitters refused any line containing a
colon as an activated ability — including a colon inside a quoted grant. That
had hidden Imprisoned in the Moon's sentence AND Chromatic Lantern's.

### ZI · "nothing indicated it was attached"

Two causes. The host lane looked only at its OWN battlefield for attachments,
and an Aura you put on the opponent's permanent sits on YOUR battlefield per
the rules — so it was drawn nowhere. And the compact stack was a 42% sliver
with no affordance. `AttachmentFan` reads both boards; the ✦ badge (red when an
opponent's Aura is on the permanent) or the stack fans the attachments out at a
readable size with names and an "opponent's" mark — the Arena shape. Driven.

### ZJ · Emry's window was prose

The AI activated Emry, Lurker of the Loch twice, the LLM narrated "you may cast
that card this turn", and the AI's cast was rejected: no permission existed
anywhere but in the narration. "Choose target artifact card in your graveyard"
is a graveyard pick now (a resolution-time pick, CR 115.10c, like every
non-battlefield target here), paired with the play-window atom into one
activated shape. The player gets the graveyard picker; the AI takes its most
expensive candidate; `GRANT_CAST_WINDOW` stamps the card castable until the
turn ends. The permission travels on the card (the E12a rule) and names its
zone, and `castableFromExile` — the one permission answer — reads the graveyard
piles for it, so the ghost hand, the validator, the executor and the player's
removal gate all agree.

### Answered from the log, no change

The commander cast tapped **six** sources for six mana; the Treasure was never
part of the plan (the solver sacrifices one only when the cost is otherwise
unpayable). Dreamroot Cascade is a Crimson Vow slow land — "unless you control
two or more other lands" — and entered untapped correctly with four out.

---

## Part 2 — two roadmap clusters

| | what it really was |
|---|---|
| ZK cause-keyed doublers | Panharmonicon, Teysa Karlov, Wulfgar, Felix Five-Boots, Yarok. The 0.5.1 funnel knew only the Throne, which keys on the LISTENER; these key on the EVENT, so `extraTriggerTimes` receives the event at every emission site. |
| ZL mana seams | Everflowing Chalice's counter-sized tap fell into the permanent-counting branch and made nothing; Chromatic Lantern's board-wide grant is stamped on each land and read off the solver context every payment carries. |

| | 0.7.20 | 0.7.21 |
|---|---|---|
| merged playtest (cards · abilities) | 257/310 · 450/579 | **260/310 · 455/579** |
| presets (cards) | 416/553 | **418/553** |
| top 1000 (cards · abilities) | 701/1000 · 1246/1790 | **703/1000 · 1251/1790** |

Every moved row is a gain: Emry, Felix Five-Boots, Imprisoned in the Moon,
Kenrith's Transformation, Witness Protection, Sign in Blood, Wulfgar, Darksteel
Mutation, Chromatic Lantern. None lost, no routing changed.

## The rules this release adds

1. **A layer that only adds is a layer that cannot say "no longer".** The
   losesAbilities record is the first subtraction the statics layer can make;
   read it wherever an ability is looked up.
2. **A colon inside quotes is not a cost colon.** Both splitters mask quoted
   text before they test.
3. **A permission granted in prose is no permission.** If a rung narrates "you
   may cast", the stamp must exist on the card or the next validator will
   refuse the cast the narration promised.
4. **Never `pkill -f` a pattern that appears in your own command line.** It
   killed the shell mid-commit; the tree was intact, the commits were not.

## Deferred, with reasons

- Wild Growth's "whenever enchanted land is tapped for mana, adds an
  additional {G}" — a mana trigger; the seam is the same `manaGrant` record
  but the trigger fires on the TAP, which the solver does not emit.
- Bloom Tender ("for each color among permanents you control") — a colour
  count the vocabulary does not have.
- Granted quoted TRIGGERS on Auras (Bear Umbra, Combat Research): the bus has
  the shape for one wording; the general form needs a pseudo-listener per host.
