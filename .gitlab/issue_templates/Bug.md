<!-- Thanks for reporting. The one thing that turns a bug report into a fix is
     the JSON debug log — please read the first section before deleting it. -->

## 1. Attach the JSON debug log

**Please attach a debug log.** Almost every rules bug in this app is decided by
something that leaves no trace on the board — a trigger that never went on the
stack, a priority window that opened and closed, the exact JSON the AI sent
back. A screenshot cannot show any of that. A log can, and it usually turns a
"cannot reproduce" into a one-line fix.

How to produce one:

1. Open **Judge & Rules Office** (the button with the scales icon, in the
   sidebar).
2. Turn on **Debug capture**.
3. **Reproduce the problem.** Capture only records from the moment you switch it
   on, so this step has to come after it. (One exception in your favour: the
   human-readable game log is backfilled from the start of the game, so if you
   flip capture on right after something goes wrong, you still get the whole
   game's log text — just not the structured detail from before the toggle.)
4. Click **Save Debug Log** — the button appears in the same panel once capture
   is on.
5. The game log prints the full path. Drag that file into this issue.

Where the file lands:

| | |
|---|---|
| **Linux** | `~/.config/chucklemagic/debug/debug-<timestamp>.json` (plus `latest.json`, always the most recent) |
| **Windows** | `%APPDATA%\chucklemagic\debug\` |
| **In a browser** | your Downloads folder, as `chucklemagic-debug-<number>.json` |

Logs run about 1–4 MB. **Zip or gzip it before attaching** — they compress by
roughly 90%.

<details>
<summary>What is in the log, so you know what you are uploading</summary>

Recorded: the game state at every transition, priority decisions, the
human-readable game log, **both decklists by card name**, and **the full text of
every prompt sent to the AI and every response it sent back** — plus your
provider and model name, your app version, and your browser/OS user-agent
string.

Not recorded: your API key. Also, checked against a real 1.7 MB capture: no
file paths, no username, no server address or port.

The decklists and the AI prompts are the parts to be aware of. If either is
something you would rather not post in public, say so in the issue and it can be
handled another way.

</details>

---

## 2. What happened

<!-- One or two sentences. What did the game do? -->

## 3. What you expected instead

<!-- Including the rule, if you know it — "CR 302.6, summoning sickness" is
     enormously helpful, but a plain "this creature should not have been able to
     attack" is fine too. -->

## 4. Where in the game

- **Cards involved:**
- **Turn / phase:**
- **Whose turn:**
- **Did it happen more than once?**

## 5. Setup

- **ChuckleMagic version:** <!-- title bar, or the `version` field in the log -->
- **Installed as:** AppImage / .deb / .exe / ran from source
- **OS:**
- **AI opponent:** Practice Mode / LM Studio / Ollama / Gemini / other — and the
  model name

<!-- If the AI simply stopped playing, that is a bug too, and the log is the only
     thing that can tell a stalled model from a stalled game. -->

/label ~bug
