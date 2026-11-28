// 0.96.0 — the rules of Brew Night's shell that only the source can show
// (there is no DOM runner, so what a click handler does and what a
// stylesheet promises are pinned as text).
//
// What is pinned:
//   - the app still boots to the home screen: the room is a lazy chunk that
//     nothing imports eagerly, its switch starts false, and every road into
//     a match clears it;
//   - the home screen gained one button and one prop — and takes, once, the
//     Background a deck was handed over with;
//   - the keyboard's focus does not fall off the page when the button that
//     was pressed is removed, and Space turns a pack card only from the
//     pack's own part of the screen;
//   - a table is made in ONE place, the callback that enters a room — never
//     while rendering and never in an effect — and the screen lets go of it
//     in an effect's cleanup and never saves it by hand;
//   - the development hooks exist only in development;
//   - the frame is three rows (52 / rest / 24) and two geometries, the
//     header cannot grow, and High Contrast has no lantern;
//   - the shell's stylesheets use no backdrop-filter and never remove a focus
//     ring, its components style nothing inline but custom properties, and
//     nothing in it asks through a browser dialog or talks about buying.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

// The source with its comments taken out: a rule quoted in a comment is not the rule broken.
const code = (text) => text
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n').filter(line => !line.trim().startsWith('//')).join('\n');

const APP = code(read('../../../App.jsx'));
const HOME = code(read('../../HomeScreen.jsx'));
const BOUNDARY = code(read('../../ErrorBoundary.jsx'));
const SCREEN = code(read('../HangoutScreen.jsx'));
const SCREEN_CSS = code(read('../HangoutScreen.css'));

const COMPONENTS = ['HangoutScreen.jsx', 'Lobby.jsx', 'BriefBar.jsx', 'BriefDeal.jsx'];
const MODELS = ['lobbyModel.js', 'briefModel.js'];
const SHEETS = ['HangoutScreen.css', 'Lobby.css', 'BriefBar.css', 'BriefDeal.css'];

const count = (text, needle) => text.split(needle).length - 1;

describe('the app still boots to the home screen', () => {
  it('loads the room lazily, and imports nothing of it eagerly', () => {
    expect(APP).toContain("const HangoutScreen = lazy(() => import('./components/hangout/HangoutScreen'));");
    expect(APP).toMatch(/<Suspense fallback=\{/);
    expect(APP).not.toMatch(/^import .*hangout/m);
    // Nor does the home screen reach into the room.
    expect(HOME).not.toMatch(/hangout\//);
  });

  it('starts on the home screen, and every road into a match leaves the room behind', () => {
    expect(APP).toContain('const [hangout, setHangout] = useState(false);');
    const intoMatch = count(APP, 'setInGame(true);');
    expect(intoMatch).toBe(3);   // the scenario boot, a resumed match, a started match
    expect(APP.match(/setHangout\(false\);\s*setInGame\(true\);/g).length).toBe(intoMatch);
  });

  it('draws the match first, then the room, then home — the room in its own keyed boundary', () => {
    const match = APP.indexOf('if (inGame && (setupData || resumedGameState))');
    const room = APP.indexOf('if (hangout) {');
    const home = APP.indexOf('<HomeScreen');
    expect(match).toBeGreaterThan(-1);
    expect(room).toBeGreaterThan(match);
    expect(home).toBeGreaterThan(room);
    const branch = APP.slice(room, home);
    expect(branch).toContain('<ErrorBoundary key="hangout" variant="hangout" onExit={() => setHangout(false)}>');
    // Each screen mounts its own toasts, preferences and setup wizard.
    for (const shared of ['{preferencesDialog}', '<ToastHost />', '{setupWizard}']) {
      expect(branch).toContain(shared);
      expect(APP.slice(home)).toContain(shared);
    }
    expect(count(APP, '<SetupWizard')).toBe(1);
  });

  it('returns home when the room is left, and says where the deck went after "Play it now"', () => {
    const leaving = APP.slice(APP.indexOf('const handleExitHangout'), APP.indexOf('const setupWizard'));
    expect(leaving).toContain('setHangout(false);');
    expect(leaving).toMatch(/if \(result\?\.played\)/);
    expect(leaving).toContain('toast(');
  });

  it('has a development boot hook, and only in development', () => {
    const hook = APP.indexOf('window.__chuckleHangoutBoot =');
    expect(hook).toBeGreaterThan(-1);
    const effect = APP.lastIndexOf('useEffect(() => {', hook);
    expect(APP.slice(effect, hook)).toContain('if (!import.meta.env.DEV) return undefined;');
    expect(APP).toContain('delete window.__chuckleHangoutBoot;');
    expect(APP.slice(hook)).toContain('window.__chuckleHangoutEnter(spec)');
  });
});

describe('the home screen gained one button', () => {
  it('one accented button, first in the header’s right cluster, and one prop', () => {
    expect(count(HOME, 'data-cm-open-hangout')).toBe(1);
    expect(count(HOME, 'onOpenHangout')).toBe(2);   // the prop, and the click
    expect(HOME).toContain('title="Open packs and build a deck with planeswalkers"');
    const cluster = HOME.indexOf("marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '9px'");
    const button = HOME.indexOf('data-cm-open-hangout');
    const pill = HOME.indexOf('{describeProvider(aiConfig)}');
    expect(cluster).toBeGreaterThan(-1);
    expect(button).toBeGreaterThan(cluster);
    expect(button).toBeLessThan(pill);
    expect(HOME.slice(cluster, pill)).toContain('<Lamp size={12} />');
    expect(HOME.slice(cluster, pill)).toContain('Brew Night');
  });

  it('stands a handed-over Background beside the commander, once, and only where the pairing is legal', () => {
    // A deck built with a Background was seated with "No second commander" and the Background shuffled into the library.
    expect(HOME).toContain("const HANDED_BACKGROUND_KEY = 'last_player_background_v2';");
    // EDHREC cluster 550 — or the second commander the list itself names, at any seat.
    expect(HOME).toContain("backgroundName: (side === 'player' ? takeHandedBackground(result.deck, commanderName) : '') || seatedSecondName(result),");
    const take = HOME.slice(HOME.indexOf('const takeHandedBackground'), HOME.indexOf('const freshSide'));
    // Taken, not read: it is about one hand-off and must not follow the player to the next deck.
    expect(take).toContain('localStorage.removeItem(HANDED_BACKGROUND_KEY)');
    // EDHREC cluster 550 — a Background or a partner (commandPair holds both).
    expect(take).toContain('commandPair(commander, beside)');
    // Read when a deck resolves — never while rendering.
    expect(count(HOME, 'takeHandedBackground(')).toBe(1);
  });
});

describe('the keyboard keeps its place', () => {
  const STAGE = code(read('../PackStage.jsx'));

  it('gives the focus to the part of the screen it was in, when what had it has left the page', () => {
    for (const region of ['top', 'couch', 'table', 'bench']) expect(SCREEN).toContain(`data-cm-brew-region="${region}" tabIndex={-1}`);
    expect(SCREEN).toContain("focusWas.current = { at, region: at.closest('[data-cm-brew-region]') };");
    expect(SCREEN).toMatch(/if \(!was \|\| was\.at\.isConnected\) return;/);
    // Not while something else has taken it, nor under an open dialog.
    expect(SCREEN).toContain("if ((now && now !== document.body) || document.querySelector('dialog[open]')) return;");
    expect(SCREEN).toContain('region?.focus({ preventScroll: true });');
  });

  it('turns a pack card with Space only from the pack’s own part of the screen, or from nowhere', () => {
    expect(STAGE).toContain('if (!nowhere && !here && !landing) return;');
    const handler = STAGE.slice(STAGE.indexOf("if (event.key !== ' '"), STAGE.indexOf('controller.reveal(packId, turned + 1);'));
    expect(handler.indexOf('if (!nowhere && !here && !landing) return;')).toBeLessThan(handler.indexOf('event.preventDefault();'));
  });
});

describe('the room’s crash fallback erases nothing', () => {
  it('touches no storage, and only reloads or leaves', () => {
    const start = BOUNDARY.indexOf("this.props.variant === 'hangout'");
    const end = BOUNDARY.indexOf('if (this.state.hasError) {', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const fallback = BOUNDARY.slice(start, end);
    expect(fallback).not.toMatch(/localStorage|handleReset|handleFullReset|handleCopy/);
    expect(fallback.match(/onClick=\{this\.(\w+)\}/g)).toEqual(['onClick={this.handleReload}', 'onClick={this.handleExit}']);
    const handlers = BOUNDARY.slice(BOUNDARY.indexOf('handleReload = '), BOUNDARY.indexOf('handleCopy = '));
    expect(handlers).not.toMatch(/localStorage/);
  });
});

describe('a table is made once, in the event that enters the room', () => {
  it('createBrewTable is called in one place: the enter callback', () => {
    expect(count(SCREEN, 'createBrewTable(')).toBe(1);
    const enter = SCREEN.indexOf('const enter = useCallback(');
    const leave = SCREEN.indexOf('const leave = ');
    const made = SCREEN.indexOf('createBrewTable(');
    expect(enter).toBeGreaterThan(-1);
    expect(made).toBeGreaterThan(enter);
    expect(made).toBeLessThan(leave);
    const body = SCREEN.slice(enter, leave);
    expect(body).not.toMatch(/useEffect|useState|useMemo/);
    // The night's first calls are asked right there.
    expect(body).toContain('controller.sit();');
    expect(body).toMatch(/if \(entry === 'brief'\) \{\s*controller\.dealBrief\(\)/);
    expect(body).toMatch(/if \(entry === 'list'\) \{\s*controller\.show\('build'\);\s*controller\.importList\(listText\)/);
    // And the lobby is handed that callback — and told when a room it should list has been saved.
    expect(SCREEN).toContain('<Lobby onEnter={enter} shelved={shelved} />');
    // Leaving RETIRES the table — one last save, and then nothing still in the air may write the room again.
    expect(SCREEN).toMatch(/retire\(\)\.then\(\(done\) => \{[^}]*\}?[^}]*setShelved\(n => n \+ 1\);/);
    expect(SCREEN).toContain('useEffect(() => () => { seated.current?.table.retire(); }, []);');
  });

  it('the room holds the table and lets go of it in a cleanup, and never saves by hand', () => {
    expect(SCREEN).toMatch(/useEffect\(\(\) => \{\s*table\.hold\(\);\s*return \(\) => \{ table\.release\(\); \};\s*\}, \[table\]\);/);
    // One reading of the table, and the one fact the screen adds to it for the columns.
    expect(SCREEN).toContain('const reading = useHangoutRoom(table);');
    expect(SCREEN).toContain('const brew = useMemo(() => ({ ...reading, dealing }), [reading, dealing]);');
    expect(SCREEN).toContain('key={seat.roomId}');
    // The table saves itself; the one thing the screen adds is "now", when the page is going away.
    expect(SCREEN).not.toMatch(/\.persist\(|saveRoom\(/);
    expect(SCREEN.match(/saveNow\(/g)).toHaveLength(2);
    expect(SCREEN).toContain("window.addEventListener('pagehide', flush);");
  });

  it('hands every column the one object and composes the real ones', () => {
    for (const name of ['Couch', 'Stage', 'DeckBench', 'FinishDialog']) {
      expect(SCREEN).toContain(`import ${name} from './${name}';`);
    }
    expect(SCREEN).toContain('<Couch brew={brew} />');
    expect(SCREEN).toContain('{onTheTable ? <BriefDeal brew={brew} /> : <Stage brew={brew} />}');
    expect(SCREEN).toContain('<DeckBench brew={brew} onFinish={() => setFinishing(true)} />');
    expect(SCREEN).toMatch(/<FinishDialog brew=\{brew\} open=\{finishing\} onClose=\{\(\) => setFinishing\(false\)\} onPlayed=\{\(\) => onLeave\('home', \{ played: true \}\)\} \/>/);
    expect(SCREEN).toContain('<BriefBar brew={brew} />');
    // One zoom, and it is the root's last child.
    expect(count(SCREEN, '<CardZoom')).toBe(1);
    expect(SCREEN).toMatch(/<CardZoom [^\n]*\/>\s*<\/div>\s*\);\s*\}/);
    expect(count(SCREEN, '<HoverPreviewContext value={setHovered}>')).toBe(1);
  });

  it('its development hooks exist only in development, and are taken down again', () => {
    for (const hook of ['window.__chuckleHangout = {', 'window.__chuckleHangoutEnter = (spec) =>']) {
      const at = SCREEN.indexOf(hook);
      expect(at, hook).toBeGreaterThan(-1);
      const effect = SCREEN.lastIndexOf('useEffect(() => {', at);
      expect(SCREEN.slice(effect, at), hook).toContain('if (!import.meta.env.DEV) return undefined;');
    }
    expect(SCREEN).toContain('delete window.__chuckleHangout;');
    expect(SCREEN).toContain('delete window.__chuckleHangoutEnter;');
  });

  it('sets the lantern’s warmth from the deck’s Fresh share, and nothing when it is not known', () => {
    expect(SCREEN).toMatch(/const warmth = fresh && fresh\.counted > 0 && Number\.isFinite\(fresh\.share\) \? [^:]+ : 0;/);
    expect(SCREEN).toContain("style={{ '--brew-warmth': warmth }}");
  });
});

describe('the frame', () => {
  it('is three rows that do not scroll, and two geometries', () => {
    expect(SCREEN_CSS).toMatch(/\.cm-brew-screen \{[^}]*grid-template-rows: 52px minmax\(0, 1fr\) 24px;[^}]*height: 100vh;[^}]*overflow: hidden;/);
    expect(SCREEN_CSS).toMatch(/\.cm-brew-room \{[^}]*grid-template-columns: 332px minmax\(0, 1fr\) 84px;[^}]*transition: grid-template-columns 0\.3s/);
    expect(SCREEN_CSS).toContain('.cm-brew-screen[data-cm-brew-view="build"] .cm-brew-room { grid-template-columns: 332px minmax(0, 1fr) 348px; }');
  });

  it('has a header that cannot grow: one line, whose middle scrolls sideways', () => {
    expect(SCREEN_CSS).toMatch(/\.cm-brew-top \{[^}]*grid-template-columns: auto minmax\(0, 1fr\) auto;[^}]*height: 52px;/);
    const bar = code(read('../BriefBar.css'));
    expect(bar).toMatch(/\.cm-brew-brief__strip \{[^}]*overflow-x: auto;/);
    expect(bar).toMatch(/\.cm-brew-brief__strip > \* \{ flex: none; \}/);
    expect(bar).not.toMatch(/flex-wrap: wrap;[^}]*\}[^{]*\.cm-brew-brief__strip/);
    // The popovers hang in the window, not in the strip that would clip them.
    expect(bar).toMatch(/\.cm-brew-rulepop \{[^}]*position: fixed;/);
  });

  it('checks a rule’s number itself: a browser’s own step arithmetic would refuse a $75 budget', () => {
    // <input type="number" min="1" step="5"> only accepts 1, 6, 11… and blocks
    // the submit for anything else, so the range lives in the model instead.
    const bar = code(read('../BriefBar.jsx'));
    expect(bar).toContain('<form className="cm-brew-rulepop__edit" noValidate onSubmit={apply}>');
    const input = bar.slice(bar.indexOf('type="number"'), bar.indexOf('aria-invalid'));
    expect(input).not.toMatch(/\bmin=|\bmax=/);
    expect(bar).toContain('const rule = ruleWith(chip, typed);');
  });

  it('has a lantern behind the couch that follows the warmth, and none in High Contrast', () => {
    expect(SCREEN_CSS).toMatch(/\.cm-brew-room__couch::before \{[^}]*z-index: -1;[^}]*var\(--brew-lantern\)[^}]*var\(--brew-warmth, 0\)/);
    expect(SCREEN_CSS).toContain(':root[data-theme="high-contrast"] .cm-brew-room__couch::before { display: none; }');
    expect(code(read('../Lobby.css'))).toContain(':root[data-theme="high-contrast"] .cm-brew-lobby::before { display: none; }');
  });
});

describe('the shell keeps the room’s ground rules', () => {
  it('no stylesheet blurs a backdrop or takes a focus ring away', () => {
    for (const sheet of SHEETS) {
      const css = code(read(`../${sheet}`));
      expect(css, sheet).not.toMatch(/backdrop-filter/);
      expect(css, sheet).not.toMatch(/outline:\s*(none|0)\b/);
    }
  });

  it('every stylesheet with a shadow or a glow answers for it in High Contrast', () => {
    for (const sheet of SHEETS.filter(name => /box-shadow: (?!none)/.test(code(read(`../${name}`))))) {
      expect(code(read(`../${sheet}`)), sheet).toMatch(/:root\[data-theme="high-contrast"\][^{]*\{[^}]*box-shadow: none/);
    }
  });

  it('no component styles anything inline but a custom property', () => {
    // Every `style={…}` in a file, read to its matching brace.
    const stylesIn = (src) => {
      const found = [];
      for (let at = src.indexOf('style={'); at !== -1; at = src.indexOf('style={', at + 1)) {
        let depth = 0;
        let end = at + 'style='.length;
        do {
          if (src[end] === '{') depth += 1;
          if (src[end] === '}') depth -= 1;
          end += 1;
        } while (depth > 0 && end < src.length);
        found.push(src.slice(at, end));
      }
      return found;
    };
    const PROPERTY = "'--[\\w-]+': [^,]+?";
    const ONLY_PROPERTIES = new RegExp(`^style=\\{(?:\\w+ \\? )?\\{ ${PROPERTY}(?:, ${PROPERTY})* \\}(?: : undefined)?\\}$`);
    let seen = 0;
    for (const file of COMPONENTS) {
      for (const style of stylesIn(code(read(`../${file}`)))) {
        seen += 1;
        expect(style, `${file}: ${style}`).toMatch(ONLY_PROPERTIES);
      }
    }
    // The check has something to check: the warmth, a popover's place, a meter's fill, a guest's accent.
    expect(seen).toBeGreaterThanOrEqual(6);
    // And it would catch one: a colour set inline is not a custom property.
    expect("style={{ color: 'red' }}").not.toMatch(ONLY_PROPERTIES);
    expect("style={{ '--fill': 0.4, color: 'red' }}").not.toMatch(ONLY_PROPERTIES);
  });

  it('nothing asks through a browser dialog, and nothing talks about buying', () => {
    for (const file of [...COMPONENTS, ...MODELS]) {
      const src = code(read(`../${file}`));
      expect(src, file).not.toMatch(/\b(?:window|globalThis)\.(?:prompt|confirm|alert)\s*\(/);
      expect(src, file).not.toMatch(/\b(buy|purchase|booster)\b/i);
    }
  });

  it('time and dice are read in handlers at module level or in callbacks, never in a model', () => {
    for (const file of MODELS) {
      const src = code(read(`../${file}`));
      expect(src, file).not.toMatch(/Date\.now\(\)|Math\.random\(\)|localStorage|fetch\(/);
    }
  });
});

describe('Rule 0 is the player’s switch, and the shell keeps it that way (0.97.0)', () => {
  const BAR = code(read('../BriefBar.jsx'));
  const LOBBY = code(read('../Lobby.jsx'));

  it('the menu’s switch and the tag’s way off call the controller, and nothing else sets it', () => {
    expect(BAR).toContain('onClick={() => brew.controller.setRuleZero(!on)}');
    // The tag goes when the switch does, so focus is sent to the "+ rule" button, which stays.
    expect(BAR).toContain('brew.controller.setRuleZero(false).then(() => onClose(\'menu\'));');
    expect(count(BAR, 'setRuleZero(')).toBe(2);
    // It is not a rule of the brief: no setRule, no preset hook, no rule hook on it.
    const section = BAR.slice(BAR.indexOf('export function RuleZeroSwitch'), BAR.indexOf('export function RuleZeroPop'));
    expect(section).not.toMatch(/setRule\(|data-cm-brew-rule-preset|data-cm-brew-rule=/);
    // Opened only while it is on: switched off, the tag and its popover are gone together.
    expect(BAR).toContain("{open?.what === 'rule0' && rule0.on ? (");
  });

  it('never drops keyboard focus on the page when the chip a popover hung from is gone', () => {
    // Removing a rule and switching Rule 0 off both take their own trigger off the page.
    expect(BAR).toContain('(chip && chip.isConnected ? chip : adder.current)?.focus();');
    expect(BAR).toContain("const chip = back === 'menu' ? null : trigger.current;");
    expect(BAR).toContain('ref={adder}');
    expect(BAR).toContain("onClick={() => { controller.removeRule(chip.kind); onClose('menu'); }}");
  });

  it('says how many cards will step out before EITHER way of switching it off', () => {
    const section = BAR.slice(BAR.indexOf('export function RuleZeroSwitch'), BAR.indexOf('export function RuleZeroPop'));
    expect(section).toContain("const offLine = on ? ruleZeroView(brew.rule0).offLine : '';");
    expect(section).toContain('data-cm-brew-rule0-warning=""');
    const panel = BAR.slice(BAR.indexOf('export function RuleZeroPop'), BAR.indexOf('export default function BriefBar'));
    expect(panel).toContain('{view.offLine ? <p className="cm-brew-quiet">{view.offLine}</p> : null}');
  });

  it('copies through one helper that fails soft, and asks nothing through a browser dialog', () => {
    expect(BAR).toContain('copyText(ask).then(landed => setDone({ ask, landed }));');
    // "Copied" is about ONE ask: a deck that changes under the open panel does not keep saying it.
    expect(BAR).toContain('const copied = done && done.ask === view.ask ? (done.landed ? \'yes\' : \'no\') : null;');
    // No clipboard to reach: the text is shown, to be copied by hand.
    expect(BAR).toContain('{copied === \'no\' ? <pre className="cm-brew-rulepop__ask" data-cm-brew-rule0-ask-text="">{view.ask}</pre> : null}');
    expect(BAR).not.toMatch(/navigator\.clipboard/);
    const model = code(read('../briefModel.js'));
    expect(model).toContain('export const copyText = (text, clipboard = globalThis.navigator?.clipboard) =>');
  });

  it('the screen watches the switch with the rules, so switching it off is told', () => {
    expect(SCREEN).toContain('const { constraints, rule0 } = room.brief;');
    expect(SCREEN).toContain('const standing = useMemo(() => ({ deck, maybe, brief: { constraints, rule0 } }), [deck, maybe, constraints, rule0]);');
  });

  it('the list door opens the room with the switch the player chose, and the lobby rolls no dice in a render', () => {
    expect(LOBBY).toContain('const newRoom = (guests, rule0 = false) => mintRoom({ guests, now: Date.now(), roll: Math.random(), rule0 });');
    expect(LOBBY).toContain("onBring(text, { rule0 })");
    expect(LOBBY).toContain("onEnter({ room: newRoom(guests, rule0 === true), entry: 'list', listText: text });");
    // The other doors open as they always did: Rule 0 off.
    expect(LOBBY).toContain("onEnter({ room: newRoom(guests), entry, listText: '' });");
    expect(LOBBY).toContain('roomCardOf(summary, { now: saved.at, rule0: room?.brief?.rule0 === true })');
    expect(LOBBY).toContain('data-cm-brew-saved-rule0=""');
  });
});
