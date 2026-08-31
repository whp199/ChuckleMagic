# 0.7.16 "Say When It Breaks" — the invisible AI outage

**Milestone prefixes `ZO`–`ZP`. Built 2026-08-31, against `v0.7.15`.**

One report: *"my appimage tried to connect to an instance of LM-Studio that was
not running. Rather than warn me, it simply did not play the game."*

That is two complaints, and the fix is two halves.

---

## 1. What the player saw

From `debug-2026-08-31T03-05-02`, game 1 (`provider: custom`, `model: gemma4`):
nine actor failures and one chat failure, every one `TypeError: Failed to fetch`,
~2002ms apart. The entire per-turn record was:

```
AI entering MAIN1 Phase.
AI passes priority.
```

`queryGeminiAi` caught everything and returned a **well-formed action list** —
PASS_PHASE plus an in-character line, *"My connection to the Aether seems to be
flickering... I shall pass my turn."* No caller could tell "the model chose to
pass" from "the backend is dead", so everything downstream was downstream of a
lie. That line went to Table Talk, which mutes with taunts and drops a repeat of
the previous line, so nine outages produced **at most one bubble** that read as
flavour.

It did not merely fail to warn. It supplied a plausible in-fiction reason for the
pass.

---

## 2. Measured, not assumed

Probed in the real Chromium the app runs in:

| Failure | Reaches the catch as | Distinguishable? |
|---|---|---|
| connection refused | `TypeError: Failed to fetch`, `cause` absent | **no** |
| bad DNS | `TypeError: Failed to fetch` | **no — identical** |
| TLS failure | `TypeError: Failed to fetch` | **no — identical** |
| CORS refusal | `TypeError: Failed to fetch` | **no — identical** |
| aborted / timeout | `AbortError`, or llmFetch's "timed out after 60s." | yes |
| 401 / 404 / 429 / 5xx | `…returned status N: <body>` | yes |

The opacity is mandated by the Fetch spec so pages cannot port-scan; it is not a
build quirk. So **UNREACHABLE is one class**, and the copy leans on the CONFIG —
which we do know. A local base URL gets *"the local server is probably not
running, or is not accepting requests from this app"*; a remote one is never told
that.

**That "or" is load-bearing.** `electron/main.cjs` uses `win.loadFile`, so the
packaged renderer's origin is `null` and **every** backend call is cross-origin.
LM Studio sends `ACAO: *` and works; a backend that does not fails identically to
"not running".

---

## 3. The two halves

**ZO — say so.** Three surfaces, because the failure has three durations: a toast
is the INTERRUPT (4.2s, `pointerEvents: none`), a red chip on the opponent's own
nameplate is the STATE and stays up, and the game log is the RECORD. Any one
alone reproduces the reported miss one layer up.

Once per **outage**, not once per failure — a pure reducer, because the suite
never loads Tabletop.jsx and there is no DOM runner, so anything decided inside a
React callback is untestable by construction. DOWN fires on the FIRST failure:
waiting keeps the first turn silent, and the first turn is what was reported.

**ZP — keep playing.** An announced corpse is still a corpse, and this user
playtests decks. Practice Mode is a real opponent already in the repo that needs
no backend, and every entry point reads `getAiConfig()` per call, so the switch
lands on the very next decision with no reload. **Offered, never imposed** — a
different opponent is a different playtest. The chip does not vanish on the
switch, it changes to `BUILT-IN OPPONENT`, because the one thing worse than a
silent outage is a silent substitution.

---

## 4. What the review caught, and one of them was backwards

An adversarial pass found the fix telling the player the **wrong** thing:

- **A server that ANSWERED is never "unreachable".** The network regexes ran
  before the status check, and a provider message carries up to 300 characters of
  BODY. Reproduced: a 502 whose body reads "Failed to fetch upstream" classified
  as UNREACHABLE and told the player their local server was probably not running.
  Steerable by text the provider controls. **Status is read first now.**
- **A timeout is not an outage on one strike.** A large local model on a cold
  start can exceed 60s once and be fine after — exactly this user's setup. A
  persistent "⚠ AI OFFLINE" against a working backend is the same defect pointing
  the other way. TIMEOUT needs two consecutive strikes; UNREACHABLE still fires
  on the first, because `llmFetch` already retried it 2s earlier.

Writing that turned up two more, both caught by the **tests** rather than by
reading: a success must reset the strike count (strikes are *consecutive*), and
the class-change check must compare against the last **announced** class, not the
last seen one — a two-strike class moves `kind` on its silent first strike and
swallowed the very change the second strike earns.

**And a failure more invisible than the reported one.** If the model replies with
actions and the schema gate drops every one as unknown, the list was silently
replaced with PASS_PHASE while the model's GENUINE dialogue was preserved — so it
read as a deliberate pass in the game *and* in the debug capture, with no error
object anywhere. It also counted as a SUCCESS, clearing the badge. It throws now.

---

## 5. The rules this release adds

**A FAILURE NOTICE MUST NOT BE IN THE VOICE OF A CHARACTER.** The old fallback
line was deleted, not reworded. Anything in the chat bubble is read as the
character regardless of wording, because that is what the bubble is styled as.

**A PREFERENCE FOR "SOMETHING IS WRONG" IS STILL A CONFIDENT ANSWER.** Four
network failures are indistinguishable, so the copy says what is true and lets
the config supply the likely cause. Naming one would be wrong three times in four.

**CLASSIFY ON WHAT THE SERVER SAID, NOT ON WHAT IT SENT.** A status line is ours;
the body after it is the provider's, and reading it first lets a remote party
choose the message shown to the player.

**A SESSION CHOICE MUST NOT BE WRITTEN THROUGH A PERSISTENT SETTING.** The
practice fallback is a module variable, never `setAiConfig` — persisting it would
make the next launch silently run Practice Mode and the home screen report it as
a deliberate choice: this same defect, relocated by one screen. That opened a
data-loss path (SetupWizard's hydration bails on `provider === 'practice'`, and
its own comment records that saving the resulting blank form overwrites the API
key with `''`), closed structurally with two readers — `getAiConfig()` for
gameplay, `getSavedAiConfig()` for the wizard.

**THE SUITE IS GREEN AGAINST A COMPLETELY BROKEN APP.** See §6.

---

## 6. The mistake I made and shipped

A commit in this milestone swept a build-mangled `index.html` into `git add -A`: the dev entry
point `<script src="/src/main.jsx">` was replaced by hashed build output, so
`npm run dev` served a page pointing at assets that do not exist in dev and the
app rendered **blank**.

`npm test`, `npm run lint` and `npm run build` were **all green** — none of them
loads `index.html`. It was found by driving the app.

Neither `npm run build` nor `electron-builder` reproduces it; both were re-run
against a restored file and the checksum does not move. A stray copy landed in
the root during the session and `git add -A` took it, because I did not read the
staged diff. **The tool did not do this.**
