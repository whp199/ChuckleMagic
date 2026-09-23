# How much the table talks

Asked for: "sometimes the opponents can be VERY verbose, commenting on every
phase even if they really have nothing to say — let the models comment when
they actually have something to say."

Every decision a seat makes carries a `dialogue` line, and the table posted
every one of them: a seat passing priority through each step of its turn
narrated each step. The only control was the mute, all or nothing.

The Table Talk header's button is now a level, cycled by a click and
remembered (`table_talk_level`):

- **Chatty** — every remark, as before.
- **Only when it matters** (the default) — the model is asked to leave the
  line empty unless the decision is worth a remark (a spell or an attack that
  matters, an answer to a threat, a big swing, a line said to it), never to
  narrate passing priority, moving to the next step, tapping mana or playing a
  land; and the table posts a remark only when it rode a spell, an ability, an
  attack, a cycle or a suspend, at most two per seat per turn. The filter is
  the backstop for a model that talks anyway, and it applies to the practice
  seats' canned lines too.
- **Quiet** — no unprompted remarks (the old mute; a stored mute reads as
  quiet).

Someone who speaks to the table is still answered at every level, and the
per-persona mutes in a pod are unchanged. The rules live in
`services/tableTalk.js` (`talkLevelFrom`, `nextTalkLevel`,
`isNoteworthyDecision`, `playLineAllowed`), the prompt's wording in
`services/gemini.js` (`dialogueInstruction`, chosen per call from the level
the table passes), the filter in `Tabletop.jsx` (`sayPlayLine`).

Tests: `src/services/__tests__/table-talk-level.test.js` (the stored level and
its migration, the cycle, which decisions are worth a remark, the per-turn
cap, and the prompt's dialogue field per level). The four-seat Practice pod's
chat audit runs at the default level: each seat now posts at most two play
lines a round, where the previous pod posted four or five.
