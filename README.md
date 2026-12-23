# ChuckleMagic

Playtest a Magic: The Gathering Commander deck against up to three AI opponents.
Paste a decklist, pick one of seven included decks, or build a new one in **Brew Night**.

**[Download the latest release](https://github.com/whp199/ChuckleMagic/releases/latest)**

- **Windows** — Run the `.exe` installer.
- **Linux** — Make the `.AppImage` executable and open it, or install the `.deb` on Debian or Ubuntu.

Click the version on the home screen to check for updates. Windows and AppImage
builds can install them in place. The Debian package opens the download page.

## ChuckleMagic in action

| Combat | Brew Night |
| :---: | :---: |
| ![Two blue arrows show Reclamation Sage and Wood Elves blocking Avenger of Zendikar.](docs/media/blocking.png) | ![The Brew Night lobby with Nissa, Liliana and Jace invited to build a deck.](docs/media/brew-night.png) |

<details>
<summary>Watch two Elves block a 5/5 (18 seconds)</summary>

![The player assigns two blockers to the 5/5, confirms the blocks and takes two damage from the unblocked attacker.](docs/media/blocking.webp)

[Download the combat video (MP4)](docs/media/blocking.mp4?raw=true)
</details>

<details>
<summary>Watch the group choose a $50 deck challenge (20 seconds)</summary>

![The player invites three guests, deals a $50 token deck challenge and redraws the twist to exclude the 1,000 most played cards.](docs/media/brew-night.webp)

[Download the Brew Night video (MP4)](docs/media/brew-night.mp4?raw=true)
</details>

Both demos use Practice Mode. The combat demo shows the text view that
appears when card images are unavailable.

## Play your first game

Choose **Practice Mode** to play without an account or API key. Pick a deck
for each seat, confirm your commander, and start. Double-click a card to play
it or click once to see its available actions.

You can also connect Gemini, OpenRouter, or a local OpenAI-compatible model.
Some cards still need the AI judge. In Practice Mode the game warns you before
you pay for one and lets you do the effect by hand.
See the [player guide](docs/PLAYING.md) and [card support notes](docs/COMMANDER_SUPPORT.md).

## Report a bug

Open **Settings & Judge** from **⋯ → Settings & Judge…**, turn on **Debug capture**,
reproduce the problem, and select **Save Debug Log**. Review it before attaching
it to a [GitHub issue](https://github.com/whp199/ChuckleMagic/issues/new/choose).
Logs can contain decklists and AI conversations.

## Run from source

With Node.js 24 and npm, run `npm ci` and then `npm run dev` for the browser
or `npm run dev:app` for Electron on Linux. See the [build and release guide](docs/RELEASING.md)
for tests and desktop installers.

## Card data and artwork

**ChuckleMagic ships without official Magic card images.** It looks up cards
through the [Scryfall API](https://scryfall.com/docs/api) and loads images
from Scryfall as needed. It caches results locally and includes a small offline
database of card text. The opponent portraits were created for this project.

ChuckleMagic is unofficial and unaffiliated with Wizards of the Coast or Scryfall.
The project’s code is [AGPL-3.0-or-later](LICENSE). See [NOTICE](NOTICE) for
Magic content and third-party licenses.
