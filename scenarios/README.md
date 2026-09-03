# Scenarios

Board states you can load in one call, for reproducing a bug or exercising a
rule without playing six turns to reach it. Added in 0.4.2 Y2.

`docs/PROJECT_STATE.md` §6 says it plainly: unit tests are necessary but have
repeatedly missed shipped bugs, and **every milestone since R2 has surfaced at
least one bug that no unit test caught** — always by driving a real game. Until
now that driving was artisanal and thrown away after each session. These files
are the durable version: each one is a bug this project found the hard way,
frozen at the board state where it happened.

## Loading one

The dev build exposes two entry points (both stripped from production):

```js
// from the landing screen — mounts straight into the scenario
await window.__chuckleBoot(spec)

// once a game is running — replaces the board and clears open prompts
await window.__chuckle.do.load(spec)
```

`spec` is the parsed contents of a file here. From a browser console:

```js
await window.__chuckleBoot(await (await fetch('/scenarios/village-rites-cost.json')).json())
```

## Playing one without clicking

`window.__chuckle.do` addresses cards by **name**:

```js
const d = window.__chuckle.do;
d.cast('Village Rites');       // -> opens the sacrifice picker
d.payCost('Grizzly Bears');    // -> pays it
d.passUntilResolved();         // -> resolves the stack
d.log();                       // -> the last dozen game-log lines
d.prompt();                    // -> which prompt is blocking, if any
d.board('ai');                 // -> the AI's battlefield (any seat id: 'ai2')
```

Every one of those calls the handler the UI calls. It is a remote control, not
a second implementation — a parallel path would verify code no player runs, and
0.4.2 Y1b found a bug that lived *only* in the real cast flow.

## The format

Everything is optional except `name`. Cards are named, never described — the
loader resolves each name through the real Scryfall/`cardDatabase` path, so a
scenario cannot carry stale or wrong oracle text. Instance ids are minted by
the loader; any you write are ignored.

```json
{
  "name": "kebab-case-name",
  "note": "why this scenario exists — cite the bug",
  "turn": 6,
  "phase": "declareBlockers",
  "activePlayer": "ai",
  "priority": "player",
  "passedInSuccession": 0,
  "player": {
    "life": 40,
    "commander": "Lathril, Blade of the Elves",
    "mana": { "G": 2 },
    "hand": ["Swords to Plowshares"],
    "battlefield": [
      "Grizzly Bears",
      { "name": "Llanowar Elves", "tapped": true },
      { "name": "Serra Angel", "attacking": true, "counters": 2 }
    ],
    "graveyard": [], "exile": [], "library": ["Forest"]
  },
  "ai": { "...": "same shape" },
  "stack": [
    { "card": "Counterspell", "controller": "ai", "target": "Grizzly Bears" }
  ]
}
```

`phase` is any step in `engine/phases.js` `STEPS`. `priority` may be `null`,
which is meaningful — untap grants priority to nobody (CR 117.5) — so an
absent key defaults to the active player rather than to null. Scenarios never
load into the mulligan phase, which from outside looks exactly like a hang.

## A pod — more than two seats

A scenario with a `seats` list describes a table of three or four. The two
default seats, `player` and `ai`, are always present; `seats` adds the extra
ones (`ai2`, `ai3`) and may say something about any seat:

```json
{
  "name": "pod-example",
  "seats": [
    { "id": "ai2", "personaId": "liliana", "life": 35 },
    { "id": "ai3", "personaId": "chandra", "eliminated": { "reason": "life", "turn": 31, "sweep": 1, "by": null } }
  ],
  "firstSeat": "ai2",
  "activePlayer": "ai2",
  "player": { "battlefield": [{ "name": "Grizzly Bears", "attacking": "ai2", "tapped": true }] },
  "ai":     { "battlefield": ["Wall of Omens"] },
  "ai2":    { "battlefield": ["Deathrite Shaman"] },
  "stack":  [{ "card": "Counterspell", "controller": "ai2", "target": "Grizzly Bears" }]
}
```

- `seats[*]` is `{ id, kind?, personaId?, life?, eliminated? }`. `id` is a seat
  id (`player`, `ai`, `ai2`, `ai3`, …). Only the `player` seat may be human —
  it is human unless its entry says `"kind": "ai"` (an AI in the human's chair,
  the 0.8.0 harness); every other seat is an AI. `eliminated` is copied onto
  the seat record as the engine would write it (CR 800.4a) — its zones should
  be empty and its life 0. `life` is the starting life of a seat that has no
  section of its own.
- One section per seat, `"ai2": { … }`, in exactly the `player`/`ai` shape.
  A seat with no section has empty zones and 40 life.
- `firstSeat` is the seat that took the first turn (default `player`); turn
  order is the seats in the order above, rotated so that seat leads. A
  capture writes `turnOrder` outright instead (every seat exactly once), and
  the loader honours it as written.
- `activePlayer`, `priority` and a stack item's `controller` may name any seat
  of the spec.
- The card mod `attacking` is `true` or **a seat id** — the defending player
  that creature attacks (CR 508.1b). In a pod every attacker should name one;
  a bare `true` is read as attacking the first live opponent in turn order,
  with a loader warning. In a two-seat scenario `true` is all there is to
  say, and nothing extra is stamped: the sole opponent is the defender.
- A spec with no `seats` list is the two-seat game exactly as before — no
  `turnOrder`, no seat records — and `save` captures it exactly as before.
  A pod captures with `seats`, `turnOrder`, one section per seat, and
  `attacking: "<seat>"` on every stamped attacker.

Three pod fixtures live here: `pod-three-seats.json` (the smallest pod, mid
main phase), `pod-three-seats-combat.json` (the player's declared attack at a
three-seat table, one creature aimed at each opponent, a potential blocker on
each) and `pod-four-seats.json` (four seats, `ai3` already eliminated). They
load today; playing them to a full turn arrives with the later waves of the
four-seat series.

## Capturing one

`window.__chuckle.do.save('my-name', 'what this is')` returns a spec for the
board currently on screen, ready to paste into a file here. It is deliberately
lossy: names and a few modifiers, never whole card objects.
