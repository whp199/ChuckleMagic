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
    expect(LANE).toContain("import { DENSITY, laneDensity, tapPad } from './laneDensity';");
    expect(LANE).toContain('const ro = new ResizeObserver(measure);');
    expect(LANE).toContain('return DENSITY[laneDensity({ width: fieldBox.w, height: fieldBox.h, nonland: items(nonlandGroups), lands: items(landGroups) })];');
    expect(LANE).toContain('<div ref={fieldRef} data-cm-battlefield={seatId} style={{');
    expect(LANE).toContain("scrollbarGutter: 'stable',");
    // the hooks sit before the first layout's early return
    expect(LANE.indexOf('const [fieldBox, setFieldBox] = useState(null);')).toBeLessThan(LANE.indexOf("if (layout === 'out') {"));
    // the column scales come from the level; the pod lanes keep podScale
    expect(LANE).toContain("const fit = lands ? density.land : density.nonland;");
    expect(LANE).toContain('const scaled = podLane ? podScale(lands) : null;');
    expect(LANE).not.toMatch(/transform: 'scale\(0\.(85|68)\)'/);
  });

  it('a tapped card gets tapPad more margin in every layout, and a tapped land stack turns its backs', () => {
    expect(LANE).toContain('const tp = card.tapped ? tapPad(scaled ? scaled.s : fit.s) : 0;');
    expect(LANE).toContain('margin: `${scaled.my}px ${scaled.mx + tp}px`');
    expect((LANE.match(/margin: `\$\{fit\.my\}px \$\{fit\.mx \+ tp\}px`/g) || []).length).toBe(2);
    expect(LANE).toContain("${rep.tapped?' rotate(90deg) scale(0.92)':''}");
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
    expect(LANE).toContain("paddingBottom: mine ? '76px' : '10px',");
    expect(LANE).toContain("paddingTop: mine ? '10px' : '76px',");
    expect(LANE).toContain('>No lands</div>');
    expect(LANE).toContain('>No permanents</div>');
    expect(LANE).not.toMatch(/No resource zones deployed|No active permanents/);
  });
});

describe('Tabletop — the stack panel, the guards, the copy', () => {
  it('the stack panel: spaced tiles on a short stack, source art and a kind chip, a calm hint, the escape hatch demoted and guarded', () => {
    expect(STACK).toContain("marginLeft: index === 0 ? 0 : (gameState.stack.length > 6 ? '-24px' : '8px'),");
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
    expect(TABLETOP).toContain('First mulligan is free; after that, draw seven and put one card on the bottom for each extra mulligan.');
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
    expect(read('ModalChoiceModal.jsx')).toContain('onDoubleClick={() => { if (hi === 1) onComplete({ selectedIndices: [i] }); }}');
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
