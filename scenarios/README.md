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
d.board('ai');                 // -> the AI's battlefield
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

## Capturing one

`window.__chuckle.do.save('my-name', 'what this is')` returns a spec for the
board currently on screen, ready to paste into a file here. It is deliberately
lossy: names and a few modifiers, never whole card objects.
