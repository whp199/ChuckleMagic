import { STEPS, COMBAT_STEPS, labelOf } from '../engine/phases';

// 0.51.0 — how the game log DRAWS a line. Display only: `logHistory` itself
// is never rewritten (the AI prompts, the debug capture and the tests read
// its strings), so this is a pure function from one stored line and the
// table's seat names to what the panel shows.
//
// Three shapes:
//   'turn'    — a "--- Turn 7: AI's Turn ---" break, the seat named
//               ("--- Turn 7: Chandra's Turn ---"; "Your Turn" for the human)
//   'divider' — a step change, which the engine logs as
//               "AI entering DECLAREATTACKERS Phase." (gameEngine.js); drawn
//               as a quiet rule, "Chandra · Declare Attackers"
//   'line'    — everything else; a line that OPENS with an AI seat label
//               ("AI2 casts …") opens with that seat's persona instead.
//               PLAYER lines keep their label: "You casts" is not English,
//               and the cyan tint already says whose line it is.
//
// `names` maps a seat LABEL (labelFor: 'PLAYER', 'AI', 'AI2', …) to the name
// to draw; a label it does not name is drawn as it is stored.

const STEP_BY_KEY = Object.fromEntries([...STEPS, ...COMBAT_STEPS, 'cleanup'].map(step => [step.toUpperCase(), step]));
const DIVIDER_RE = /^(PLAYER|AI\d*) entering ([A-Z0-9]+) Phase( \(additional\))?\.$/;
const TURN_RE = /^(--- Turn \d+(?: \(extra turn\))?: )(PLAYER|AI\d*)'s Turn( .*)?$/;
const LEADING_AI_RE = /^(AI\d*)\b/;

export function formatLogLine(line, names = null) {
  const text = String(line ?? '');
  if (text.startsWith('---')) {
    const turn = TURN_RE.exec(text);
    if (turn) {
      const [, head, label, tail = ''] = turn;
      const who = label === 'PLAYER' ? 'Your' : names?.[label] ? `${names[label]}'s` : `${label}'s`;
      return { kind: 'turn', text: `${head}${who} Turn${tail}` };
    }
    return { kind: 'turn', text };
  }
  const divider = DIVIDER_RE.exec(text);
  if (divider && STEP_BY_KEY[divider[2]]) {
    const [, label, key, additional] = divider;
    return { kind: 'divider', text: `${names?.[label] || label} · ${labelOf(STEP_BY_KEY[key])}${additional ? ' (additional)' : ''}` };
  }
  const lead = LEADING_AI_RE.exec(text);
  if (lead && names?.[lead[1]]) {
    return { kind: 'line', text: names[lead[1]] + text.slice(lead[1].length) };
  }
  return { kind: 'line', text };
}
