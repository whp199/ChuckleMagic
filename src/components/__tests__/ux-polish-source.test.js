// 0.51.0 — the lane and board polish, pinned in the source (the components
// have no DOM runner; scripts/drive-lane-polish.mjs drives them for real).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const code = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
const LANE = code(read('SeatLane.jsx'));
const TABLETOP = read('Tabletop.jsx');
const STACK = TABLETOP.slice(TABLETOP.indexOf('Interactive Stack Visualizer'), TABLETOP.indexOf('SLEEK GLASSMORPHIC COMBAT CONTROL DASHBOARD'));

describe('the column lane — the board fits, tapped cards get room, manual tools are guarded', () => {
  it('measures its battlefield and draws the DENSITY level that fits, above the early returns', () => {
    expect(LANE).toContain("import { DENSITY, POD_DENSITY, POD_METRICS, BOARD_LAYOUT_EVENT, LANE_SETTLE_MS, chipScale, laneDensity, sameFieldBox, settler, tapPad } from './laneDensity';");
    // 0.51.0 — a column lane re-measures at once; a pod lane once its box has settled
    expect(LANE).toContain('const ro = new ResizeObserver(settle || measure);');
    expect(LANE).toContain("const settle = layout === 'lane' ? settler(measure, LANE_SETTLE_MS) : null;");
    // 0.51.0 (fix pass) — a pod lane ('lane') is measured and fitted too, on its own ladder and metrics
    expect(LANE).toContain("if ((layout !== 'column' && layout !== 'lane') || !fieldRef.current) return undefined;");
    // 0.51.0 — the ladder follows the focus the settled box was measured for
    expect(LANE).toContain("const ladder = layout === 'lane' ? POD_DENSITY[(fieldBox ? fieldBox.focused : focused) ? 'focused' : 'unfocused'] : DENSITY;");
    expect(LANE).toContain("ladder, metrics: layout === 'lane' ? POD_METRICS : undefined })];");
    expect(LANE).toContain('<div ref={fieldRef} data-cm-battlefield={seatId} style={{');
    expect(LANE).toContain("scrollbarGutter: 'stable',");
    expect(LANE).toMatch(/<div ref=\{fieldRef\} data-cm-battlefield=\{seatId\} style=\{\{ flex: 1, minHeight: 0, padding: '8px 10px'.*scrollbarGutter: 'stable'/);
    // the hooks sit before the first layout's early return
    expect(LANE.indexOf('const [fieldBox, setFieldBox] = useState(null);')).toBeLessThan(LANE.indexOf("if (layout === 'out') {"));
    expect(LANE.indexOf('window.dispatchEvent(new Event(BOARD_LAYOUT_EVENT));')).toBeLessThan(LANE.indexOf("if (layout === 'out') {"));
    // every lane's scales come from its level; no fixed podScale is left
    expect(LANE).toContain("const fit = lands ? density.land : density.nonland;");
    expect(LANE).not.toContain('podScale(');
    expect(LANE).not.toMatch(/transform: 'scale\(0\.(85|68)\)'/);
  });

  it('a tapped card gets tapPad more margin in every layout, and a tapped land stack turns its backs', () => {
    expect(LANE).toContain('const tp = card.tapped ? tapPad(fit.s) : 0;');
    expect((LANE.match(/margin: `\$\{fit\.my\}px \$\{fit\.mx \+ tp\}px`/g) || []).length).toBe(1);
    expect(LANE).toContain("${rep.tapped?' rotate(90deg) scale(0.92)':''}");
  });

  it('0.51.0 fix pass — each permanent carries its chip factor, and a tuck is placed on its host by the host\'s scale', () => {
    expect(LANE).toContain("'--cm-chip-k': chipScale(fit.s)");
    expect(LANE).toContain('hostFit={fit}');
    // the land group's count sits on the card, not under it
    expect(LANE).toContain("style={{position:'absolute',zIndex:4,left:'calc(50% - 4px)',bottom:0,transform:'translateX(-50%)'");
  });

  it('0.51.0 fix pass — the lane\'s row is clamped, and the nameplate is in the side column\'s flow', () => {
    expect(LANE).toContain("gridTemplateRows: 'minmax(0, 1fr)',");
    expect(LANE).toContain('<div data-cm-lane-side={seatId} style={{');
    expect(LANE).toContain("order: mine ? 1 : 0, flex: 'none', position: 'relative', zIndex: 30,");
    expect(LANE).not.toContain("position: 'absolute', bottom: '8px', left: '10px', zIndex: 30");
    // 0.51.0 — my full-size piles are two rows of two; a compact lane and an opponent's wrap in one row
    expect(LANE).toContain("? { display: 'grid', gridTemplateColumns: 'repeat(2, auto)', alignContent: 'safe center', justifyItems: 'center', gap: '12px 20px' }");
    expect(LANE).toContain(": { display: 'flex', flexWrap: 'wrap', alignContent: 'safe center', gap: compactPiles ? '8px' : '12px' }),");
    expect(LANE).toContain('<CommandZoneView zone={commandZone} mine={mine} compact={compactPiles} recoverable={commanderRecoverable} handlers={handlers} />');
    const css = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8');
    expect(css).toMatch(/\.player-nameplate \{[^}]*min-width: 0;\s*max-width: 100%;/);
  });

  it('my lane: two columns outside sandbox, Untap all only in sandbox, no Exit / Appearance buttons', () => {
    expect(LANE).toContain("gridTemplateColumns: mine && !sandbox ? '300px 1fr' : '300px 1fr 120px',");
    expect(LANE).toContain('Untap all (sandbox)');
    expect(LANE).not.toContain('Exit Arena');
    expect(LANE).not.toMatch(/handlers\.exitGame|handlers\.openPreferences/);
    // …while the stable handler bag keeps the names (the header's table menu calls the same handlers)
    expect(TABLETOP).toMatch(/'untapAll', 'exitGame', 'openPreferences',/);
    expect(LANE).toContain("opacity: targetCount === 0 ? 0.5 : (isActive ? 1.0 : 0.9),");
  });

  it('the library pile draws in sandbox only; with the rules on it opens the tools, whose first row is the manual draw', () => {
    expect(LANE).toContain('onClick={sandbox ? handlers.manualDraw : handlers.toggleLibraryTools}');
    expect(LANE).toContain("{sandbox ? 'Draw' : 'Library'}");
    expect(LANE).toContain('data-cm-library-draw="1"');
    expect(LANE).toContain('Draw 1 (manual)');
  });

  it('the zone piles keep clear of the nameplate band, and the empty rows say plain words', () => {
    // 0.51.0 (fix pass) — no 76px band padding (it overflowed a short lane): the plate has its own band
    expect(LANE).not.toContain("'76px' : '10px'");
    expect(LANE).toContain("const compactPiles = roomH < (mine ? 290 : 200);");
    expect(LANE).toContain('>No lands</div>');
    expect(LANE).toContain('>No permanents</div>');
    expect(LANE).not.toMatch(/No resource zones deployed|No active permanents/);
  });
});

describe('Tabletop — the stack panel, the guards, the copy', () => {
  it('the stack panel: spaced tiles on a short stack, source art and a kind chip, a calm hint, the escape hatch demoted and guarded', () => {
    expect(STACK).toContain("marginLeft: place === 0 ? 0 : (stackTiles.length > 6 ? '-24px' : '8px'),");
    expect(STACK).toContain('const art = card.imageUrl || card.originalCard?.imageUrl;');
    expect(STACK).toContain('data-cm-stack-kind={kindChip.toLowerCase()}');
    expect(STACK).toContain("flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative'");
    expect(TABLETOP).not.toContain('Priority open!');
    expect(STACK).not.toContain('pulse-glowing');
    expect(STACK).toContain("'Your priority: respond with an instant or ability, or pass.'");
    expect(STACK).toContain('Resolve manually…');
    expect(STACK).toContain("if (!sandboxMode && !window.confirm(`Take \"${top}\" off the stack and apply its effects yourself?`)) return;");
    expect(STACK).not.toMatch(/fontSize: '0\.4\d?rem'/);
    // the anchors the stack-target arrows measure are untouched
    expect(STACK).toContain('data-cm-stack-item={item.instanceId}');
    expect(STACK).toContain('stackTargetsOf(item, gameState)');
  });

  it('turning the rules off asks first; the panel is "Settings & Judge"', () => {
    expect(TABLETOP).toContain("if (!sandboxMode && !window.confirm('Turn rules enforcement off for this game?");
    expect(TABLETOP).toContain('Settings &amp; Judge');
    expect(TABLETOP).toContain('Undo, call a judge, table settings and manual tools.');
    expect(TABLETOP).not.toContain('Judge &amp; Rules Office');
  });

  it('a manual life change is logged, one line per run, from inside the updater', () => {
    const fn = TABLETOP.slice(TABLETOP.indexOf('const handleLifeChange = (seat, amt) => {'), TABLETOP.indexOf('// Ref to always track the latest game state'));
    expect(fn).toContain('setGameState(prev => {');
    expect(fn).toContain('`PLAYER manually changes ${who} life: ${from} → ${next}.`');
    expect(fn).not.toMatch(/addLog\(|toast\(/);
  });

  it('the pay gate reads its cost as a sentence, and the gates ask for an "option"', () => {
    expect(TABLETOP).toContain('`${payGatePrompt.costLabel.charAt(0).toUpperCase()}${payGatePrompt.costLabel.slice(1)}`,');
    expect(TABLETOP).not.toContain('`Pay: ${payGatePrompt.costLabel}`');
    const gates = TABLETOP.slice(TABLETOP.indexOf('{payGatePrompt && ('), TABLETOP.indexOf("{gameState?.mulliganPhase === 'opening'"));
    expect((gates.match(/choiceLabel="option"/g) || []).length).toBe(2);
  });

  it('the mulligan: one sentence of rule, a land / spell count, and what keeping costs now', () => {
    // 0.101.0 — the sentences moved to services/openingText.js (a two-player
    // game has its own rule); its test pins the wording.
    expect(TABLETOP).toContain('{mulliganRule(gameState)}');
    expect(TABLETOP).toContain('{keepCost(gameState, gameState.playerMulliganCount)}');
    expect(TABLETOP).toContain('data-cm-mulligan-count="1"');
    expect(TABLETOP).not.toContain('This mulligan is free (1st mulligan).');
  });

  it('an empty table talk gives the log the room', () => {
    expect(TABLETOP).toContain("flex: chatHistory.length ? '1.35 1 0' : '0.6 1 0'");
  });
});

describe('the small fixes', () => {
  it('the library search input is border-box; VALID TARGET only while the list also shows untakeable cards', () => {
    const search = read('LibrarySearchModal.jsx');
    expect(search).toContain("boxSizing: 'border-box',");
    expect(search).toContain('{selectable && !validOnly && (');
  });
  it('a single-choice option confirms on a double-click', () => {
    expect(read('ModalChoiceModal.jsx')).toContain('onDoubleClick={() => { if (hi === 1 && !barred) onComplete({ selectedIndices: [i] }); }}');
  });
  it('the command zone says Tax', () => {
    const zone = read('CommandZoneView.jsx');
    expect(zone).toContain('Tax +{taxCount*2}');
    expect(zone).not.toContain('Cmd +{taxCount*2}');
  });
  it('toasts sit above the modals and below the card preview (6000)', () => {
    const z = Number(/zIndex: (\d+), display: 'flex', flexDirection: 'column'/.exec(read('Toast.jsx'))?.[1]);
    expect(z).toBeGreaterThan(4000);
    expect(z).toBeLessThan(6000);
  });
  it('the life ± buttons reveal on the nameplate\'s hover or a keyboard focus', () => {
    const css = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8');
    expect(css).toMatch(/\.player-nameplate \.life-step-btn \{\s*opacity: 0;/);
    expect(css).toContain('.player-nameplate:hover .life-step-btn,');
    expect(css).toContain('.player-nameplate .life-step-btn:focus-visible {');
  });
});
