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

### Saying which seat (a pod)

Four verbs take an OPTIONAL seat. **Every old call means exactly what it always
meant** — the two-seat behaviour is the default, and the seat argument is only
ever needed where a third seat makes the question ambiguous.

```js
d.attack('Grizzly Bears', 'Serra Angel');   // declare both, at the one opponent
d.attack('Grizzly Bears', 'ai2');           // ...at ai2 instead (CR 508.1b)
d.mark('Grizzly Bears');                    // the Swords button: opens the
                                            //   modal when there is a choice
d.mark('Grizzly Bears', 'ai2');             // ...answers it without the modal
d.block('Wall of Omens', 'Etali');          // both cards by name: the blocker
                                            //   on YOUR board, the attacker on
                                            //   any other seat's
d.board();                                  // your battlefield
d.board('ai2');                             // any seat's; an attacking creature
                                            //   reads "(attacking → AI3)" only
                                            //   when there is more than one
                                            //   seat it could be attacking
d.target('Deathrite Shaman', 'ai2');        // 'ai' by default, as before
```

- `attack(...names, defender?)` — the trailing argument is read as a seat only
  when it is a seat at this table (`player`, `ai`, `ai2`, …), so it can never
  swallow a card called something else. Every named creature is declared at
  that seat; without it, whom each attacks is resolved as CR 508.1b says (its
  own mark, its walker, or the sole opponent).
- `mark(name, defender?)` is the Swords button, so with more than one thing to
  attack and no `defender` it OPENS the attack modal and waits — which a
  driver cannot click through. Pass the seat, or use `attack`.
- `block(blocker, attacker)` resolves the blocker on your own board **and only
  there** — a name you do not have raises `No "…" in playerBattlefield`, the
  error this verb has always raised — and the attacker on any OTHER seat's,
  preferring one that is actually attacking. A mirror match holds a same-named
  creature on both sides, and the pair has to be two different seats or there
  is no block to make. It is refused, with the reason in the log and a toast,
  when that attacker is not attacking the blocker's seat (CR 509.1a) or when
  an earlier seat's block window is still open (CR 101.4b).
- `board(side)` and `target(name, side)` take any seat id; an id that is not
  at this table falls back to the seat it always did (`player` and `player`).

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

### The pod scenarios

Three pod fixtures live here, written in step 1C of the four-seat series
(0.8.5) and driven by every wave since. Their `note` fields still end "Loads
today; a full turn needs waves 2-3" (`pod-four-seats`: "a full round"; the
combat fixture: "the per-defender blocks need waves 2-4") — that was true
when they were written and is not any more: a four-seat practice pod has
played headless to GAME OVER through `scripts/drive-aivai.mjs --seats 4`
since 0.9.1, and at the table since 0.9.2 (`docs/PROJECT_STATE.md` §6 has
the recipe). The notes are kept as written; the fixtures themselves are what
the gates load.

| fixture | what it is | what it pins |
|---|---|---|
| `pod-three-seats.json` | the smallest pod — `player`, `ai`, `ai2` — mid main phase 1, a creature and lands on every board, one card in each hand | the first scenario a third seat's zones are reachable from; the full round of step 3A (every seat a practice AI, the trace showing `loop for ai2`, `ai2`'s pass and `ai2`'s own turn) |
| `pod-three-seats-combat.json` | the player's declare-attackers step at a three-seat table with the declaration made — Grizzly Bears attacks `ai2`, Yavimaya Elder attacks `ai` (`attacking` names the defender, CR 508.1b), an untapped potential blocker on each attacked board | per-defender blocks (each attacked seat in its own window, APNAP order; the human's seat blocks only what is aimed at it — CR 509.1a); step 4A's DOM-driven E2E (Swords → modal row → Confirm; a block of an attacker aimed at `ai2` refused with the toast); 4B's walk tests; 5A's three-lane screenshot |
| `pod-four-seats.json` | a full pod in `ai`'s main phase 1 with `ai3` already out of the game — `eliminated` on its seat record, its zones empty, its life 0, exactly what CR 800.4a leaves behind — and three live seats each with a creature and lands | every "an eliminated seat is invisible to every read but the standings" check: never `loop for ai3`, never an `ai3` audience, `opponentsOf` without it, the standings with it |

They are NOT in `scripts/drive-scenario.list`, on purpose: that list is the
seven two-player scenarios whose logs and DOM captures are diffed for
BYTE-IDENTITY against the previous release at Table Speed `normal`, and a
pod fixture's trace is not pinned. To drive one, name it explicitly — the
driver seats both chairs as practice AIs, loads the spec over the running
match, and a pod spec brings its own `seats` and `turnOrder` with it:

```bash
APP_URL="http://localhost:<P>/" CDP_PORT=<C> \
  node scripts/drive-scenario.mjs scenarios/pod-three-seats.json --out <dir> --speed instant
```

Every scenario-boot test loads all three through `loadScenario` and
round-trips them through `toScenario`, so a change to the loader's pod
shape fails the suite before it reaches a drive.

## Capturing one

`window.__chuckle.do.save('my-name', 'what this is')` returns a spec for the
board currently on screen, ready to paste into a file here. It is deliberately
lossy: names and a few modifiers, never whole card objects.
