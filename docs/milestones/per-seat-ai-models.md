# Working checkpoint — a model for each opponent

2026-09-12. Development changes after 0.14.0, alongside the
[Orb/Meathook and personal settings checkpoint](playtest-orb-profile-themes.md).
The published release remains 0.14.0.

Each seat now has a **Change** control beneath its persona. The human chair
gets the same control when **Let an AI play my seat** is enabled. It supports:

- Following the model and connection in **AI setup**.
- Choosing a different model ID on that connection, inheriting its key and URL.
- Using a separate local/OpenAI-compatible, OpenRouter or Gemini connection.
- Running just that seat as the built-in Practice AI.

For a Gemma-versus-Qwen table, enable AI in your chair and select one model
for each seat. **Load available models** discovers IDs from a compatible
server; the field also accepts manually entered IDs. Separate connections
support multiple local servers and keyless endpoints. **Test connection** is
optional and sends a small request. Saving and cancelling never overwrite the
table default.

Local model discovery uses the documented OpenAI-compatible model endpoints
from [Ollama](https://docs.ollama.com/api/openai-compatibility) and
[LM Studio](https://lmstudio.ai/docs/developer/openai-compat/models). The UI
does not assume a particular Gemma or Qwen model ID or install weights.

## Routing and persistence

Turn decisions, priority responses, replies and taunts use the actual seat's
configuration, including the AI in the human chair and transposed pod views.
Requests capture one configuration before dispatch, so retries cannot pick up
another seat's endpoint or credentials. Debug requests identify the actual
seat, provider and model. Connection health is also tracked per seat; one
model recovering cannot clear another model's outage.

The rules judge and smart card resolution continue to use **AI setup** as the
table's shared rules backend. Explicit response-window settings still win;
**auto** asks the selected model for seats with a custom model assignment,
while preserving the existing heuristic default for other pod seats.

Choices persist in `ai_seat_configs_v1` in local settings. They follow their
opponent when chairs reorder or a removed chair compacts the remaining IDs.
New and resumed matches use the current local seat choices; saved games and
deck exports do not embed credentials or carry those connection settings to
another computer. Model labels appear on the battlefield and scoreboard.
The explicitly accepted session fallback changes all seats to Practice and
now says so in the button and game log; saved choices remain intact.

## Validation

- **9,280 passing tests, one expected failure, 490 files.** New coverage checks
  default inheritance, separate/keyless connections, all four transposed seats,
  concurrent requests, retries, Gemini dispatch, chat, priority responses,
  default rules routing, isolated outages, persistence and discovery.
- Lint: zero errors, two existing Tabletop hook warnings. Production build
  passes with the existing bundle-size warning.
- `scripts/drive-seat-models.mjs` drives the real controls against two isolated
  HTTP servers. Four AI seats produce requests for four distinct model IDs,
  using the expected endpoints and credentials. An addressed chat reply comes
  from the selected seat's server. Settings survive reload and match resume.
- Browser checks also cover local model discovery, connection testing, Practice
  on one seat, default reset, Cancel, Escape, AI in the human chair, two/four-seat
  setup, drag reorder, middle-chair removal, and a 390px settings dialog.
  Screenshots and results are in `tmp/seat-models/`.

The HTTP backends in this regression return deterministic JSON. This verifies
the app's routing and controls, not the playing strength or JSON reliability
of real Gemma/Qwen weights. No paid model calls were made.
