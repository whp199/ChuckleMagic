# Playing ChuckleMagic

## Choose an opponent

**Practice Mode** uses a built-in opponent. For model-driven play and the AI
judge, choose Gemini, OpenRouter, or an OpenAI-compatible endpoint such as
Ollama or LM Studio in setup. A hosted provider receives game prompts and
may charge for requests. Each additional AI seat can make its own requests.

## Start a match

Pick a deck from the deck box or paste a plain-text list with one card per
line. Check the commander for each deck. Choose two to four seats and set
starting life totals. **Let an AI play my seat** lets you watch a whole pod.
In a two-player game, **Roll for first** picks the starting player at random.
Whoever starts skips their first draw.

The rules engine handles many abilities automatically. The home screen shows
how many cards in each deck it does not fully support, and lists them. A
connected model can help resolve those cards. In Practice Mode the game tells
you before you pay for one: keep the card, or play it and do the effect by
hand. In **Sandbox mode** you can adjust the board freely.

The same list names the few cards with a known fault and says what they do
differently. If the game can't tell when an ability triggers, it says so once
at the table. When the ability should trigger, choose **Do its trigger by
hand** in the card's menu.

If your commander would go to your hand or library, the game asks whether you
want it in the command zone instead.

## At the table

- Hover to read a card. Click to see actions and their costs. Double-click a
  card in hand to play it.
- Use the phase ribbon to set stops on your turn or an opponent’s. Press
  **Space** to pass priority or take the combat bar’s main action.
- Double-click to mark an attacker. To block, double-click your blocker and
  click the attacking creature. Confirm your blocks on the combat bar.
- During a choice, press **Space** to see the battlefield without losing
  your selections. Press it again to return.
- Open **⋯ → Settings & Judge…** to change response windows, adjust table
  talk, or capture a debug log. **Undo** rolls back an action and its choices.

## Saved matches

Your match is saved as you play. Choose **Resume match** on the home screen to
continue it. Starting another match replaces it, and the game asks you first.
The desktop app also keeps a backup of your match, decks and planeswalkers and
goes back to it if a file is damaged.

If a card causes a program error, the table returns to just before it and asks
what to do next.

## Brew Night

Invite up to three guests to help build a Commander deck. Start with a brief,
a theme, or an existing list. Search for cards, open simulated packs, and
accept or pass on suggestions. Use **Rule 0** to allow exceptions that your
table agrees to. **Finish…** lets you save the deck, play it, or export text
for a deck site or shop.

## Updates

Click the home-screen version to check GitHub Releases. You can disable
startup checks under **Appearance & profile → Updates**. Choose **Download
and install** on Windows or AppImage, then **Restart to update** or quit.
On Debian or Ubuntu, download the new package and install it manually.

Versions through 0.100.1 check GitGud. Install 0.100.2 there once, or get the
[current build on GitHub](https://github.com/whp199/ChuckleMagic/releases/latest).
Later versions check GitHub directly.
