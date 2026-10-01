// 0.51.0 — how the game log draws a stored line (logFormat.js). Display only:
// the stored strings, which the AI prompts read, are never rewritten.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { formatLogLine } from '../logFormat';

const names = { PLAYER: 'You', AI: 'Jace', AI2: 'Liliana' };

describe('formatLogLine — readable step dividers and persona names', () => {
  it('a step change is a divider in the step\'s ribbon label, the seat named', () => {
    expect(formatLogLine('AI entering DECLAREATTACKERS Phase.', names)).toEqual({ kind: 'divider', text: 'Jace · Declare Attackers' });
    expect(formatLogLine('PLAYER entering MAIN1 Phase.', names)).toEqual({ kind: 'divider', text: 'You · Main 1' });
    expect(formatLogLine('AI2 entering ENDCOMBAT Phase.', names)).toEqual({ kind: 'divider', text: 'Liliana · End of Combat' });
    expect(formatLogLine('PLAYER entering END Phase (additional).', names)).toEqual({ kind: 'divider', text: 'You · End (additional)' });
    // without names the stored label is kept
    expect(formatLogLine('AI3 entering UPKEEP Phase.')).toEqual({ kind: 'divider', text: 'AI3 · Upkeep' });
  });

  it('an AI seat\'s line opens with its persona; a PLAYER line keeps its label', () => {
    expect(formatLogLine('AI2 casts "Chaos Warp"', names)).toEqual({ kind: 'line', text: 'Liliana casts "Chaos Warp"' });
    expect(formatLogLine('AI plays Forest', names)).toEqual({ kind: 'line', text: 'Jace plays Forest' });
    expect(formatLogLine('PLAYER casts "Sol Ring"', names)).toEqual({ kind: 'line', text: 'PLAYER casts "Sol Ring"' });
    // a seat the names do not cover, and bracketed system lines, are left alone
    expect(formatLogLine('AI3 passes priority.', names).text).toBe('AI3 passes priority.');
    expect(formatLogLine('[AI OFFLINE] The model did not answer.', names).text).toBe('[AI OFFLINE] The model did not answer.');
  });

  it('turn breaks stay turn breaks, with the seat named', () => {
    expect(formatLogLine("--- Turn 7: AI's Turn ---", names)).toEqual({ kind: 'turn', text: "--- Turn 7: Jace's Turn ---" });
    expect(formatLogLine("--- Turn 8: PLAYER's Turn ---", names)).toEqual({ kind: 'turn', text: '--- Turn 8: Your Turn ---' });
    expect(formatLogLine('--- Turn 9 (extra turn): AI2\'s Turn ("Time Warp") ---', names).text).toBe('--- Turn 9 (extra turn): Liliana\'s Turn ("Time Warp") ---');
    expect(formatLogLine('--- Additional combat phase ---', names)).toEqual({ kind: 'turn', text: '--- Additional combat phase ---' });
  });

  it('an unknown step word falls back to a plain line', () => {
    expect(formatLogLine('AI entering SOMEWHERE Phase.', names)).toEqual({ kind: 'line', text: 'Jace entering SOMEWHERE Phase.' });
    expect(formatLogLine('System: Applied Judge ruling.', names)).toEqual({ kind: 'line', text: 'System: Applied Judge ruling.' });
  });

  it('GameLog draws through it, follows the newest line only at the bottom, and never writes the history', () => {
    const src = readFileSync(fileURLToPath(new URL('../GameLog.jsx', import.meta.url)), 'utf8');
    expect(src).toContain("import { formatLogLine } from './logFormat';");
    expect(src).toContain('formatLogLine(log, names)');
    expect(src).toContain('if (stuckRef.current || grew < 0) {');
    expect(src).toContain('data-cm-log-new={unseen}');
    expect(src).not.toMatch(/logHistory\s*=|logHistory\.(push|splice)/);
    const tabletop = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
    expect(tabletop).toContain('<GameLog logHistory={logHistory} accents={logAccents} names={logNames} />');
  });
});
