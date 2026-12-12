# ChuckleMagic

Playtest a Magic: The Gathering Commander deck against up to three AI opponents.
Paste a decklist, pick one of seven included decks, or build a new one in **Brew Night**.

**[Download the latest release](https://github.com/whp199/ChuckleMagic/releases/latest)**

- **Windows** — Run the `.exe` installer.
- **Linux** — Make the `.AppImage` executable and open it, or install the `.deb` on Debian or Ubuntu.

Click the version on the home screen to check for updates. Windows and AppImage
builds can install them in place. The Debian package opens the download page.

## Play your first game

Choose **Practice Mode** to play without an account or API key. Pick a deck
for each seat, confirm your commander, and start. Double-click a card to play
it or click once to see its available actions.

You can also connect Gemini, OpenRouter, or a local OpenAI-compatible model.
Some cards still need the AI judge and may do nothing in Practice Mode.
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

ChuckleMagic is unofficial and unaffiliated with Wizards of the Coast.
The project’s code is [AGPL-3.0-or-later](LICENSE). See [NOTICE](NOTICE) for
Magic content and third-party licenses.
