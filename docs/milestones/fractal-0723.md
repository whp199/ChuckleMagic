# 0.7.23 — "Fractal"

**Tagged 2026-09-01.** One live report from the owner's own commander deck —
four observations, all real — and nothing else. Prefixes ZO–ZR.

## ZO — Esix, Fractal Bloom

"The first time you would create one or more tokens during each of your
turns, you may instead choose a creature other than Esix and create that many
tokens that are copies of that creature." Deep Forest Hermit's four Squirrels
arrived with no offer to make them four Hermits.

A CR 614 replacement with a choice. The layer cannot ask, so `replaceMutation`
hands the applier an `ESIX_REPLACE` carrying the original token mutation. The
applier stamps Esix used for the turn (the first time has happened whichever
way the choice goes), asks the player through the card-pick channel — both
battlefields, since "a creature other than Esix" is anyone's, and picks may
span zones now — or copies the AI's biggest creature. Declining creates the
printed tokens. Driving it exposed a second gap: a token copy entered without
what its text says it enters with, so the Hermit copies had no time counters
and would never have vanished. Created tokens go through the same
enter-counter seeder a cast permanent does.

## ZP — Elemental Bond drew for every Squirrel

The etb observer's noun capture was capped at 28 characters, so "a creature
you control with power 3 or greater" never matched; with an empty noun the
type gate was skipped and the listener fired for every entering permanent.
The qualifier is read from the whole clause with a closed vocabulary (power,
toughness, mana value comparisons; a bare keyword); anything else refuses.

## ZQ — one upkeep, two time counters

The registry's preScan removed one and the vanishing REMINDER TEXT matched the
upkeep scan, stacking a second trigger the enactor resolved. Catalog patterns
match the text with reminder text removed (CR 207.2).

## ZR — the token stack fans out

Clicking the xN badge fans a stack of identical permanents into its members,
each a full card with its own buttons and drag; ▲ collapses it.

| | 0.7.22 | 0.7.23 |
|---|---|---|
| merged playtest (cards · abilities) | 260/310 · 455/579 | **261/310 · 456/579** |
| presets (cards) | 419/553 | 419/553 |
| top 1000 (cards · abilities) | 707/1000 · 1256/1790 | 707/1000 · 1256/1790 |

## The rules this release adds

1. **A replacement that cannot ask hands the applier a request, never a
   guess.** Esix's choice rides the card-pick channel like every other
   decision; the printed tokens are the decline.
2. **A qualifier nobody can check refuses.** The etb observer's "with …"
   is a closed vocabulary now, and a clause it cannot read does not fire.
3. **Reminder text never reaches a pattern.** Stripped at the catalog's
   front door.
4. **A created token enters with what its text says.** Same seeder as a cast
   permanent.
5. **Never match your own command line.** `pkill -f` and `pgrep -f` with a
   pattern present in the running shell's command kill the shell (exit 144) —
   twice this session. Kill by pid from `ss -ltnp`.
