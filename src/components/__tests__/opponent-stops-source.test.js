// 0.51.0 — stops on opponents' turns, and a header that always fits: source
// pins on Tabletop.jsx and PhaseTracker.jsx (the components have no DOM
// runner; the behaviour gate is scripts/drive-opponent-stops.mjs, the policy
// is engine/__tests__/opponent-step-stops.test.js).
//
// The shipped bug these pins hold shut: the passive upkeep/draw walk and an
// AI seat's end-step walk ended their steps on a timer WITHOUT asking the
// stop policy, so a stop the priority loop had just announced was walked
// over a beat later (the 0.50 opponent end-step stop lasted one second), and
// the empty-combat auto-advance asked only once the human already held
// priority, so at 'instant' it walked an opponent's beginning of combat
// before priority reached the human at all.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const stripComments = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const SRC = stripComments(read('../Tabletop.jsx'));
const RIBBON_RAW = read('../PhaseTracker.jsx');
const RIBBON = stripComments(RIBBON_RAW);
const CSS = read('../../index.css');
const slice = (text, from, to) => {
  const a = text.indexOf(from);
  expect(a, `anchor "${from}"`).toBeGreaterThan(-1);
  const b = text.indexOf(to, a);
  expect(b, `anchor "${to}" after "${from}"`).toBeGreaterThan(a);
  return text.slice(a, b);
};

describe('0.51.0 — every step-walking timer asks the stop policy first', () => {
  it('the human seat\'s pending stop is one helper over engine/stops.js stepStopPending', () => {
    const fn = slice(SRC, 'const humanStepStopPending = (s) =>', '\n  };\n');
    expect(fn).toContain('const human = humanSeat(s);');
    expect(fn).toContain('return !!human && stepStopPending(s, human, stopSettings);');
    expect(SRC).toMatch(/import \{[^}]*\bstepStopPending\b[^}]*\} from '\.\.\/engine\/stops'/);
    expect(SRC).toContain("const why = 'step walk held — player stop pending';");
  });
  it('the passive upkeep/draw walk and the AI end-step walk are held before arming and re-checked inside the timer', () => {
    const passive = slice(SRC, "const passivePhases = ['untap', 'upkeep', 'draw'];", 'const seatState = turnSeat ?');
    expect((passive.match(/if \(humanStepStopPending\(gameState\)\) \{ noteWalkHeld\(gameState\); return; \}/g) || []).length).toBe(2);
    expect(passive).toContain('if (humanStepStopPending(live)) return;');
    expect(passive).toContain('if (humanStepStopPending(gameStateRef.current || gameState)) return;');
    // the rule-11 advances are untouched (tabletop-seats-source pins three)
    expect((passive.match(/stepStillArmed\(prev, armed\) \? advanceStepFrom\(prev\) : prev/g) || []).length).toBe(2);
  });
  it('a stop toggled mid-step re-arms the passive effect with a fresh closure', () => {
    const effect = slice(SRC, "const passivePhases = ['untap', 'upkeep', 'draw'];", 'const anyAttackers = (state) =>');
    expect(effect).toMatch(/gameState\?\.pendingCardPick, stopSettings\]\);/);
  });
  it('the empty-combat auto-advance holds for a stop still ahead of the human, as well as for one it holds', () => {
    const combat = slice(SRC, 'const playerStoppedIn = (s) =>', "if (!gameState?.mulliganPhase) return;");
    expect(combat).toContain('if (playerStoppedIn(gameState) || humanStepStopPending(gameState)) return;');
    expect(combat).toContain('if (playerStoppedIn(live) || humanStepStopPending(live)) return;');
  });
});

describe('0.51.0 — the two stop rows in the table', () => {
  it('updateStops merges both rows and the write is guarded', () => {
    const fn = slice(SRC, 'const updateStops = (patch) =>', '\n  };\n');
    expect(fn).toContain('steps: { ...prev.steps, ...(patch.steps || {}) },');
    expect(fn).toContain('opponentSteps: { ...prev.opponentSteps, ...(patch.opponentSteps || {}) }');
    expect(fn).toContain('persistStops(normalizeStops(');
    const persist = slice(SRC, 'const persistStops = (next) =>', '\n  };\n');
    expect(persist).toMatch(/try \{ localStorage\.setItem\('priority_stops', JSON\.stringify\(next\)\); \} catch/);
  });
  it('toggleStepStop flips one row from prev, never from the render closure', () => {
    const fn = slice(SRC, "const toggleStepStop = (step, row = 'mine') =>", '\n  };\n');
    expect(fn).toContain("const key = row === 'theirs' ? 'opponentSteps' : 'steps';");
    expect(fn).toContain('[step]: !prev[key]?.[step]');
    expect(fn).not.toMatch(/stopSettings\./);
  });
  it('the settings panel offers both rows over all ten stop steps', () => {
    const panel = slice(SRC, 'data-cm-stop-settings="1"', 'data-cm-table-settings="1"');
    expect(panel).toContain("{ row: 'mine', label: 'Your turn', values: stopSettings.steps,");
    expect(panel).toContain(`{ row: 'theirs', label: "Opponents' turns", values: stopSettings.opponentSteps,`);
    expect(panel).toContain('data-cm-stop-row={row}');
    expect(panel).toContain('{STOP_STEPS.map(step => (');
    expect(panel).toContain('data-cm-stop-step={step}');
    expect(panel).toContain('aria-pressed={!!values[step]}');
    expect(panel).toContain('onClick={() => toggleStepStop(step, row)}');
    expect(panel).not.toMatch(/\['main1', 'beginCombat'/);
  });
  it('the ribbon gets the rows (AUTO only), the toggle and the stopped-at value', () => {
    expect(SRC).toContain('stopRows={stopSettings.mode === STOP_MODES.AUTO ? { mine: stopSettings.steps, theirs: stopSettings.opponentSteps } : null}');
    expect(SRC).toContain('onToggleStop={toggleStepStop}');
    expect(SRC).toContain('stoppedAt={stoppedAt}');
    const stopped = slice(SRC, 'const humanNow = humanSeat(gameState);', '\n    : null;');
    expect(stopped).toContain('shouldStop(gameState, humanNow, stopSettings)');
    expect(stopped).toContain('hint: stopPlayHint(gameState, humanNow)');
  });
  it('the dev API reads and writes the stops through the table\'s own setters', () => {
    expect(SRC).toContain('stops: () => stopSettings,');
    expect(SRC).toContain('setStops: (patch) => updateStops(patch),');
    expect(SRC).toContain("toggleStop: (step, row = 'theirs') => toggleStepStop(step, row),");
  });
});

describe('0.51.0 — the ribbon shows and toggles the stops', () => {
  it('an opponent\'s-turn chip toggles that step for every opponent\'s turn; the combat chip opens the panel', () => {
    expect(RIBBON).toContain('const chipSteps = p.steps.filter(stepGrantsPriority);');
    expect(RIBBON).toContain('const toggleable = isAI && !!onToggleStop && !!stopRows && chipSteps.length > 0;');
    expect(RIBBON).toContain("(chipSteps.length > 1 ? openStops : () => onToggleStop(chipSteps[0], 'theirs'))");
    expect(RIBBON).toContain('data-cm-phase-chip={p.key}');
    expect(RIBBON).toContain('data-cm-stop-pip={p.key}');
  });
  it('the Stops button and panel hold both rows, all ten steps', () => {
    expect(RIBBON).toContain('data-cm-stops-button="1"');
    expect(RIBBON).toContain('data-cm-stops-panel="1"');
    expect(RIBBON).toContain('data-cm-stop-cell={`${row}:${step}`}');
    expect(RIBBON).toContain('onClick={() => onToggleStop(step, row)}');
    expect(RIBBON).toMatch(/import \{[^}]*\bSTOP_STEPS\b[^}]*\} from '\.\.\/engine\/phases'/);
  });
  it('the "Your stop" pill says why the table waits', () => {
    expect(RIBBON).toContain('data-cm-stopped-at={stoppedAt.step}');
    // the step's name is the optional half (header-peek-theme.test.js has
    // the pill on the turn line, so the header keeps its height)
    expect(RIBBON).toContain(": 'Your stop'}<span className=\"pt-optional-label\"> · {labelOf(stoppedAt.step)}</span>");
    expect(RIBBON).toContain("stoppedAt.reason === 'full control' ? 'Full control'");
  });
  it('the 0.4.0 deadlock guard is intact: whoever holds priority can always pass it', () => {
    expect(RIBBON).toContain('disabled={isAI && !playerHasPriority}');
    expect(RIBBON).toMatch(/\) : isAI \? \(\s*<>\s*Pass Priority/);
    expect(RIBBON).toContain("{waitingLabel || 'AI Deciding...'}");
    expect(RIBBON).toContain('Next Step');
  });
  it('no popover is a dialog (drivers and the hotkeys read [role=dialog] as an open prompt)', () => {
    // (an attribute; the selector a popover's Escape checks for names one)
    expect(RIBBON_RAW).not.toMatch(/\srole="dialog"/);
    expect(RIBBON_RAW).toContain('role="menu"');
  });
});

describe('0.51.0 — the header always fits', () => {
  it('the sidebar narrows with the window and both readers use the one width', () => {
    expect(SRC).toContain('const SIDEBAR_W = viewportWidth >= 1760 ? 420 : viewportWidth >= 1440 ? 360 : 320;');
    expect(SRC).toContain('const boardNarrow = viewportWidth - SIDEBAR_W - 24 <');
    expect(SRC).toContain('gridTemplateColumns: `minmax(0, 1fr) ${SIDEBAR_W}px`,');
    expect(SRC).not.toContain("gridTemplateColumns: '1fr 420px'");
  });
  it('the header and the ribbon slot are size containers; the chips give way, the turn controls never shrink', () => {
    expect(RIBBON).toContain('className="glass-panel phase-tracker"');
    expect(RIBBON).toContain("<div className=\"pt-ribbon-slot\" style={{ flex: '1 1 0', minWidth: 0, display: 'flex', justifyContent: 'center' }}>");
    expect(RIBBON).toContain('<div className="phase-ribbon" style={ribbonVars}>');
    expect(RIBBON).toMatch(/className="pt-identity" style=\{\{[^}]*flexShrink: 0/);
    expect(RIBBON).toMatch(/className="pt-controls" style=\{\{[^}]*flexShrink: 0, whiteSpace: 'nowrap'/);
    expect(RIBBON).toContain('<span className="pt-optional-label">End Step</span>');
    expect(CSS).toMatch(/\.phase-tracker \{\s*container: pt \/ inline-size;/);
    expect(CSS).toMatch(/\.pt-ribbon-slot \{\s*container: ribbon \/ inline-size;/);
    expect(CSS).toMatch(/@container pt \(max-width: \d+px\) \{\s*\.pt-optional-label \{\s*display: none;/);
    expect((CSS.match(/@container ribbon \(max-width: \d+px\)/g) || []).length).toBeGreaterThanOrEqual(3);
  });
  it('the ⋯ table menu holds the speed control, settings, appearance, leaving and conceding', () => {
    const menu = slice(RIBBON, 'data-cm-table-menu="1"', 'data-cm-stops-button="1"');
    expect(menu).toContain('data-cm-speed={tableSpeed || \'normal\'}');
    expect(menu).toContain('data-cm-speed-option={speed}');
    expect(menu).toContain('onOpenSettings();');
    // the sidebar button and the panel are "Settings & Judge" too
    expect(menu).toContain('Settings &amp; Judge…');
    // the exact text scripts/drive-orb-profile-themes.mjs clicks
    expect(menu).toContain('Appearance &amp; profile');
    expect(menu).toContain('onOpenPreferences();');
    expect(menu).toContain('Leave table (progress is saved)');
    expect(menu).toContain('onExitGame();');
    expect(menu).toContain('Concede (Scoop)');
    expect(menu).toContain('onScoop();');
    expect(RIBBON).toContain('data-cm-table-menu-button="1"');
    expect(RIBBON).toContain('aria-label="Table menu"');
    // nothing of the speed control or Scoop is left in the strip itself
    expect((RIBBON.match(/data-cm-speed-option/g) || []).length).toBe(1);
    expect(SRC).toContain('onOpenSettings={() => setJudgePanelOpen(true)}');
    expect(SRC).toContain('onOpenPreferences={onOpenPreferences}');
    expect(SRC).toContain('onExitGame={onExitGame}');
    // Tabletop's confirm still guards the concession
    expect(SRC).toContain('onScoop={handleScoop}');
    expect(slice(SRC, 'const handleScoop = () => {', '\n  };\n')).toContain('if (!window.confirm(');
  });
  it('the skip-to-end title is the one scripts/drive-conditional-148.mjs clicks', () => {
    expect(RIBBON).toContain('title="Skip ahead to your end step"');
  });
});
