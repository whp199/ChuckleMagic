// 0.51.0 — the combat bar and the table's keys, pinned on the source (the
// components have no DOM runner; the behaviour is pinned on the pure model in
// combat-bar-model.test.js and through the real table by
// scripts/drive-combat-bar.mjs).
//
//   · Tabletop draws <CombatBar> where the two-column combat dashboard was,
//     and none of the dashboard's decorative copy survives.
//   · "AI Declare Blockers" pressed outside its seat's window is refused in
//     the handler itself, whoever calls it — the early press stamped the
//     AI's blocks as declared before any attacker existed.
//   · Both confirm paths build the declaration with the one entries builder,
//     so "Next Step" keeps a mark's band.
//   · Sandbox's "Clear AI Attackers" edits the seat it names.
//   · The keyboard lives in TableHotkeys, nowhere else; the bar's <kbd> hint
//     sits outside its button (the drivers read innerText exactly).
//   · 0.51.0 — Space acts only for the live human seat, runs only
//     the action the table drew, and is held for a moment after that action
//     changes; "Attack with all" keeps a band.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (name) => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');
const code = (src) => src.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const TABLETOP = code(read('Tabletop.jsx'));
const BAR = code(read('CombatBar.jsx'));
const KEYS = code(read('TableHotkeys.jsx'));

/** From `const NAME = ` to the next top-level `\n  };` (a handler's end). */
const handler = (name) => {
  const at = TABLETOP.indexOf(`const ${name} = `);
  expect(at, `Tabletop.jsx declares ${name}`).toBeGreaterThan(-1);
  return TABLETOP.slice(at, TABLETOP.indexOf('\n  };', at));
};

describe('Tabletop draws the combat bar', () => {
  it('in place of the dashboard, whose copy and 1fr/280px grid are gone', () => {
    expect(TABLETOP).toContain('<CombatBar model={combatBar} onAction={handleCombatBarAction} />');
    for (const gone of ['Active Combat Arena', 'Combat Operations', 'Damage reduces life', "gridTemplateColumns: '1fr 280px'", 'combatBannerText', 'blockWaitSeat']) {
      expect(TABLETOP).not.toContain(gone);
    }
  });

  it('the bar is built from the rendered state with the seat names, and every key maps to a handler', () => {
    expect(TABLETOP).toMatch(/const combatBar = isCombatStep\(currentPhase\) \? combatBarModel\(gameState, \{/);
    const map = handler('handleCombatBarAction');
    for (const key of ['confirmAttackers', 'attackAll', 'aiAttackAll', 'band', 'clearMarks', 'aiClearAttackers', 'retarget', 'confirmBlocks', 'pass', 'passToDamage', 'resolveDamage', 'aiBlocks']) {
      expect(map).toContain(`case '${key}':`);
    }
    // Every pass with the rules on is the ribbon's own Next Step.
    expect(map).toMatch(/case 'pass': case 'passToDamage': return handleProgressPhase\(\);/);
  });

  it('keeps the pinned reads the ribbon and the fallback seat depend on', () => {
    expect(TABLETOP).toContain('const classicAiBlockerSeat = classicBlockerSeat(gameState);');
    expect(TABLETOP).toContain(': classicAiBlockerSeat;');
    expect(TABLETOP).toContain("waitingLabel={blockConfirmSeat ? 'Waiting for your blocks' : null}");
  });
});

describe('the handlers behind the bar', () => {
  it('handleAiDeclareBlockers refuses outside its seat\'s window (rules on) before anything is recorded', () => {
    const body = handler('handleAiDeclareBlockers');
    const guard = body.indexOf("normalizeStep(live?.currentPhase) !== 'declareBlockers'");
    expect(guard).toBeGreaterThan(-1);
    expect(body).toContain('blockWindowOf(live).pendingSeat !== seat)) return false;');
    expect(body.indexOf('!sandboxMode')).toBeLessThan(guard);
    expect(guard).toBeLessThan(body.indexOf('recordHistory()'));
    expect(guard).toBeLessThan(body.indexOf('beginChosenBlocks'));
  });

  it('both confirm paths build the declaration with proposedDeclarationEntries', () => {
    expect(handler('handleProgressPhase')).toContain("commitAttackers('player', proposedDeclarationEntries(live, 'player'))");
    expect(handler('handleConfirmAttackers')).toContain('commitAttackers(side, proposedDeclarationEntries(live, side))');
  });

  // 0.51.0 — "Attack with all" dropped a band formed with "Band (n)".
  it('"Attack with all" builds its entries with attackAllEntries, which keeps each mark\'s band', () => {
    const all = handler('handleDeclareAllAttackers');
    expect(all).toContain('const entries = attackAllEntries(live, side, viable);');
    expect(all).not.toMatch(/viable\.map\(c => \(\{/);
  });

  it('sandbox\'s clear edits the named seat\'s battlefield', () => {
    expect(handler('handleClearAttackers')).toContain("const fieldKey = zoneKey(side, 'Battlefield');");
  });

  it('the AI-attack log line names "Confirm Blocks" with the rules on', () => {
    const at = TABLETOP.indexOf('System: AI attackers are declared!');
    const note = TABLETOP.slice(at - 200, at + 600);
    expect(note).toContain('sandboxMode');
    expect(note).toMatch(/then press "Confirm Blocks"/);
  });

  it('the dev verbs press the bar without matching text', () => {
    for (const verb of ['confirmBlocks: () =>', 'aiBlocks: (seat) =>', 'combat: () =>']) expect(TABLETOP).toContain(verb);
  });
});

describe('the keyboard', () => {
  it('TableHotkeys is rendered once and is the only window keydown listener for Space', () => {
    expect(TABLETOP.match(/<TableHotkeys /g)).toHaveLength(1);
    expect(TABLETOP).toContain('<TableHotkeys blocked={tableKeysBlocked} onSpace={handleTableSpace} onEscape={handleTableEscape} spaceKey={tableSpaceKey} />');
    expect(BAR).not.toMatch(/addEventListener|keydown/);
    expect(TABLETOP).not.toMatch(/code === 'Space'/);
  });

  it('TableHotkeys: one bubble-phase listener; repeats, modifiers, typing and claimed overlays are ignored', () => {
    expect(KEYS).toContain("window.addEventListener('keydown', onKey);");
    expect(KEYS).not.toContain("addEventListener('keydown', onKey, true)");
    expect(KEYS).toMatch(/e\.repeat/);
    expect(KEYS).toMatch(/e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey/);
    expect(KEYS).toContain("'input, textarea, select, [contenteditable=\"\"], [contenteditable=\"true\"]'");
    expect(KEYS).toContain('[data-cm-choice-overlay]');
    expect(KEYS).toContain('[role="dialog"]');
    expect(KEYS).toContain("e.key !== 'Escape'");
    // The latest props through a ref written in an effect, never in render —
    // 0.51.0: a LAYOUT effect, so the handler and the screen change
    // in the same commit.
    expect(KEYS).toMatch(/useLayoutEffect\(\(\) => \{\s*live\.current = \{ blocked, onSpace, onEscape \};/);
    expect(KEYS).not.toContain('useEffect(() => { live.current = { blocked, onSpace, onEscape }; });');
  });

  // 0.51.0 — the review's Space findings.
  it('Space is only ever the live human seat\'s: tableSpaceOf decides, and no seat-blind fallback is left', () => {
    expect(TABLETOP).toContain('const tableSpace = tableSpaceOf(gameState, combatBar);');
    const space = handler('handleTableSpace');
    expect(space).toMatch(/^const handleTableSpace = \(!tableSpace \|\| /);
    expect(space).not.toMatch(/activePlayer === 'player' \|\| gameState\.priorityPlayer === 'player'/);
    expect(TABLETOP).not.toContain('combatPrimary');
  });

  it('a press runs only what was drawn: the live state must name the same action, else it is dropped', () => {
    const space = handler('handleTableSpace');
    const check = space.indexOf('if (tableSpaceOf(live, liveBar)?.key !== tableSpace.key) return;');
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(space.indexOf('handleCombatBarAction(tableSpace.action)'));
    expect(check).toBeLessThan(space.indexOf('handleProgressPhase()'));
    expect(TABLETOP).toContain('const tableSpaceKey = handleTableSpace ? tableSpace.key : null;');
  });

  it('TableHotkeys swallows a Space for SETTLE_MS after what it does changed', () => {
    expect(KEYS).toMatch(/export const SETTLE_MS = \d{3};/);
    // A change between two actions; no action at all in between is not one.
    expect(KEYS).toContain('if (spaceKey != null && settle.current.key !== spaceKey) settle.current = { key: spaceKey, at: performance.now() };');
    const prevent = KEYS.indexOf('e.preventDefault();\n      if (performance.now() - settle.current.at < SETTLE_MS) return;');
    expect(prevent).toBeGreaterThan(-1);
    expect(prevent).toBeLessThan(KEYS.indexOf('runSpace();'));
  });

  it('the bar is told when its step walks itself, from the timer\'s own questions', () => {
    expect(TABLETOP).toContain('walking: combatStepWalks(gameState),');
    const walks = TABLETOP.slice(TABLETOP.indexOf('const combatStepWalks = (s) =>'), TABLETOP.indexOf('const combatBar = isCombatStep'));
    for (const q of ['isAutoAdvanceStep(s.currentPhase, { hasAttackers: anyAttackers(s) })', '!playerStoppedIn(s)', '!humanStepStopPending(s)', '!pendingDecisionOf(s)']) {
      expect(walks).toContain(q);
    }
  });

  it('Escape: an armed blocker, then the zone browser, then the settings pop-out', () => {
    const esc = handler('handleTableEscape');
    const order = ['setActiveBlockingCreatureId(null)', 'setZoneBrowser(null)', 'setJudgePanelOpen(false)'].map(s => esc.indexOf(s));
    expect(order.every(i => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('CombatBar markup', () => {
  it('the primary carries the shortcut; the <kbd> sits outside every button', () => {
    expect(BAR).toContain("aria-keyshortcuts={a === primary ? 'Space' : undefined}");
    expect(BAR).toContain('<kbd className="combat-bar__kbd"');
    const btn = BAR.slice(BAR.indexOf('<button'), BAR.indexOf('</button>'));
    expect(btn).not.toContain('<kbd');
    expect(BAR).toContain('onMouseDown={(e) => e.preventDefault()}');
  });

  it('adds no layer of its own', () => {
    expect(BAR).not.toMatch(/zIndex:\s*\d/);
  });
});
