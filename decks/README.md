# Test decks

Decklists built to make a specific thing happen, so a live game can prove a fix
rather than hoping the right card shows up. Committed on purpose — the point of
a fixture is that the next session gets the same board.

These root-level fixtures are **not** legal Commander decks and are not meant to be. They are small
(30–40 cards), colour-greedy, and stacked so the card under test arrives in the
opening hand or shortly after. A 100-card deck that mulligans into nothing tests
nothing; that is exactly why the 0.7.12 and 0.7.13 fixes went two releases
without ever meeting a card.

For full 100-card lists, see the [LMG model showcase pod](showcase-lmg/README.md):
Nekusar for Gemma-chan, Selvala for Capybara, Adrix and Nev for the Glimmer
twins, and Osgir for a suggested Nemotron seat. Its support audit and playtest
limitations are documented separately from these small test fixtures.

## Using one

The app reads its two decklists from `localStorage`, so a harness can load a
pair without touching the setup UI. With `npm run dev` running:

```js
// in the page console, or via the browser tool
const p = await (await fetch('/decks/<player>.txt')).text();
const a = await (await fetch('/decks/<ai>.txt')).text();
localStorage.setItem('last_player_deck_v2', p);
localStorage.setItem('last_ai_deck_v2', a);
// then reload and press Start match
```

The commander is picked from the dropdown on the home screen; any legendary
creature or planeswalker in the list is eligible, and colour identity is NOT
enforced, which is what lets these decks mix colours freely.

To drive the game itself, `window.__chuckle.do` is the dev API — `playLand`,
`cast`, `pass`, `until`, `board`, `log`. `window.__chuckle.state` is the live
state. Both are DEV-only.

## What each deck is for

| File | Proves |
|---|---|
| `validation-player.txt` / `validation-ai.txt` | The 0.7.12–0.7.14 sweep: Arixmethes' slumber counters, Damn's overload prompt, Creeping Tar Pit and Celestial Colonnade, token stacking, and Mind's Eye seeing the opponent's draw. Used for the 0.7.14 validation run. |
| `davros-player.txt` / `davros-ai.txt` | The villainous choice from the AI's side. Davros is the player's commander, so the AI is the one facing the choice and 0.7.13's `villainousCostToFacing` scorer runs. Needs the AI to have lost 3+ life that turn, so the player's side is built to attack early. Cleansing Nova and Rip Apart sit in the AI deck for the mode veto. |

## Adding one

Verify every name resolves before committing — the importer is strict and 0.3.1
S2 records it once silently dropping 23 of 200 cards:

```bash
curl -s https://api.scryfall.com/cards/collection -H 'Content-Type: application/json' \
  -d '{"identifiers":[{"name":"Card Name"}, ...]}' | jq '.not_found'
```
