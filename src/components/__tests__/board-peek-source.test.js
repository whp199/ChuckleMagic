// 0.51.0 — "View battlefield" from any choice. Every choice overlay renders
// through ChoiceOverlay (so one mechanism hides them all), Tabletop mounts the
// one BoardPeek, and the answer surfaces that ARE the board (targeting, the
// choose-player banner, the judge panel) are left alone. Source pins in the
// house style; the store and the markup have their own tests.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const TABLETOP = read('Tabletop.jsx');
const PEEK = read('BoardPeek.jsx');
const OVERLAY = read('ChoiceOverlay.jsx');
const count = (src, s) => src.split(s).length - 1;

const CHOICE_MODALS = ['CostChoiceModal', 'BrainstormModal', 'LibrarySearchModal', 'ZoneBrowserModal', 'ModalChoiceModal',
  'ScrySurveilModal', 'LandChoiceModal', 'AttackTargetModal', 'AbilityPickerModal', 'AdditionalCastCostModal',
  'CardNameChoiceModal', 'DamageDivisionModal', 'DamageOrderModal', 'ManaAllocationModal', 'ManaPaymentModal',
  'SplitFaceModal', 'CommanderZoneModal'];
// *Modal.jsx files that are not a choice overlay, each with its reason.
const NOT_A_CHOICE = {
  JudgeModal: 'a rules consultation, not a game choice; shows no cards',
  DeckBoxModal: 'the home screen, before any table',
  FixNamesModal: 'the home screen, before any table',
  TokenCreatorModal: 'a sandbox tool, not a question',
  ResolutionChoiceModal: 'delegates to the wrapped modals',
  AuraAttachmentModal: 'delegates to CostChoiceModal'
};

describe('every choice modal renders through ChoiceOverlay', () => {
  it('its root (and only its root) changed: the fixed full-screen div is a ChoiceOverlay', () => {
    for (const name of CHOICE_MODALS) {
      const src = read(`${name}.jsx`);
      expect(src, name).toContain("import ChoiceOverlay from './ChoiceOverlay';");
      expect(count(src, '<ChoiceOverlay'), name).toBe(name === 'LibrarySearchModal' ? 2 : 1);
      expect(count(src, '</ChoiceOverlay>'), name).toBe(count(src, '<ChoiceOverlay'));
      expect(src, name).toMatch(/<ChoiceOverlay[\s\S]{0,1200}?position:\s*'fixed'/);
      expect(src, name).not.toMatch(/<div[^>]*style=\{\{\s*position:\s*'fixed'/);
    }
  });
  it('a new *Modal.jsx must decide: wrapped, or listed with its reason', () => {
    const modals = readdirSync(dir).filter(f => /Modal\.jsx$/.test(f)).map(f => f.replace('.jsx', ''));
    for (const name of modals) {
      if (NOT_A_CHOICE[name]) continue;
      expect(CHOICE_MODALS, `${name}.jsx — wrap its root in ChoiceOverlay, or list it in NOT_A_CHOICE`).toContain(name);
    }
    for (const name of ['ResolutionChoiceModal', 'AuraAttachmentModal']) expect(read(`${name}.jsx`)).not.toMatch(/position:\s*'fixed'/);
  });
});

describe('Tabletop', () => {
  it('mounts the one BoardPeek after the preview, and adds no hook for it', () => {
    expect(TABLETOP).toContain("import BoardPeek from './BoardPeek';");
    expect(TABLETOP).toContain("import ChoiceOverlay from './ChoiceOverlay';");
    expect(count(TABLETOP, '<BoardPeek')).toBe(1);
    expect(TABLETOP.indexOf('<BoardPeek />')).toBeGreaterThan(TABLETOP.indexOf('<CardPreview'));
    expect(TABLETOP).not.toMatch(/useSyncExternalStore/);
  });
  // EDHREC cluster 283 — and the once-each-turn {0} question (As Foretold).
  // EDHREC cluster 552 — and teamwork's, asked before the modes.
  // And Bolas's Citadel's: life or the mana cost for the card on top of the library.
  it('wraps its thirteen inline choice overlays, and only those', () => {
    const openers = ['{xLifeChoice && (', '{overloadChoice && (', '{giftChoice && (', "{evokeChoice?.keyword === 'buyback' && (",
      "{evokeChoice?.keyword === 'onceFree' && (", "{evokeChoice?.keyword === 'topLife' && (", "{evokeChoice?.keyword === 'teamwork' && (", "{evokeChoice && !['buyback', 'onceFree', 'topLife', 'teamwork'].includes(evokeChoice.keyword) && (",
      '{manaColorChoice && (', '{squadPrompt && (', '{multikickerPrompt && (',
      '{kickerPrompt.isOpen && (', "{gameState?.mulliganPhase && gameState.mulliganPhase !== 'opening' && ("];
    for (const opener of openers) {
      const at = TABLETOP.indexOf(opener);
      expect(at, opener).toBeGreaterThan(0);
      expect(TABLETOP.slice(at + opener.length).trimStart().startsWith('<ChoiceOverlay'), opener).toBe(true);
    }
    expect(count(TABLETOP, '<ChoiceOverlay')).toBe(13);
    expect(count(TABLETOP, '</ChoiceOverlay>')).toBe(13);
    // the board IS the answer surface for these: no peek, no hiding
    for (const opener of ['{targeting && (', '{judgePanelOpen && (', '{playerPrompt && (']) {
      const at = TABLETOP.indexOf(opener);
      expect(at, opener).toBeGreaterThan(0);
      expect(TABLETOP.slice(at + opener.length).trimStart().startsWith('<div'), opener).toBe(true);
    }
  });
  it('the overload prompt\'s Cancel Cast closes the overload prompt (it closed evoke\'s)', () => {
    const block = TABLETOP.slice(TABLETOP.indexOf('{overloadChoice && ('), TABLETOP.indexOf('{giftChoice && ('));
    expect(block).toContain('onClick={() => setOverloadChoice(null)}>Cancel Cast');
    expect(block).not.toContain('setEvokeChoice(null)');
  });
  it('the mulligan header row spells justifyContent (React dropped the lowercase key)', () => {
    expect(TABLETOP).not.toContain('justifycontent');
  });
});

describe('BoardPeek', () => {
  it('shields clicks and handles keys at the window capture phase', () => {
    for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'dragstart']) {
      expect(PEEK).toContain(`'${type}'`);
    }
    expect(PEEK).toContain('window.addEventListener(type, swallow, true)');
    expect(PEEK).toContain("window.addEventListener('keydown', onKeyDown, true)");
    expect(PEEK).toContain("window.addEventListener('keyup', onKeyUp, true)");
    expect(PEEK).toContain('e.stopImmediatePropagation();');
    // its own bar stays clickable; typing stays typing
    expect(PEEK).toContain("t?.closest?.('[data-cm-board-peek]')");
    expect(PEEK).toMatch(/editable\(e\.target\)/);
  });
  // 0.51.0 — Space inside a choice was always the peek: its
  // checkboxes had no keyboard path, and CostChoiceModal's own Space toggle
  // never ran.
  it('a control reached by Tab or the arrows keeps Space; anything else still peeks', () => {
    expect(PEEK).toMatch(/const NAV_KEY = \/\^\(Tab\|Arrow/);
    for (const sel of ['[role="button"]', 'input[type="checkbox"]', 'input[type="radio"]', 'summary']) expect(PEEK).toContain(sel);
    // The tabbed-to control, shown as keyboard-focused, and never the pull-tab.
    expect(PEEK).toContain("const keepsSpace = (t, navigated) => !!t && t === navigated && !ownUi(t) && !!t.closest?.(KEEPS_SPACE) && focusVisible(t);");
    expect(PEEK).toContain("t.matches(':focus-visible')");
    // Asked after the text-field check and before the peek takes the key.
    const branch = PEEK.slice(PEEK.indexOf('if (!isSpace(e) || e.isComposing'), PEEK.indexOf('const onKeyUp'));
    const keep = branch.indexOf('if (keepsSpace(e.target, navFocus.current)) return;');
    expect(keep).toBeGreaterThan(-1);
    expect(keep).toBeLessThan(branch.indexOf('e.preventDefault();'));
    expect(keep).toBeLessThan(branch.indexOf('beginPeek('));
    // Keyboard navigation is what marks a control; a press clears the mark.
    expect(PEEK).toContain("window.addEventListener('focusin', onFocusIn, true);");
    expect(PEEK).toContain("window.addEventListener('pointerdown', onPointerDown, true);");
    expect(PEEK).toContain('if (navKey) navFocus.current = e.target;');
    // The pull-tab says so.
    expect(PEEK).toMatch(/title="[^"]*except on a control you tabbed to, which Space presses/);
  });
  it('a question that opened mid-peek keeps the focus: the old dialog\'s element is not restored over it', () => {
    const effect = PEEK.slice(PEEK.indexOf('if (peek.peeking === shown.current) return;'), PEEK.indexOf('useEffect(() => {\n    if (!peek.open) return undefined;'));
    expect(effect).toContain('const top = peek.interrupted ? topChoiceRoot(peek.topZ) : null;');
    expect(effect).toContain('if (!top) restoreFocus(el);');
    expect(effect).toContain('else if (!top.contains(document.activeElement))');
    expect(effect).toMatch(/\}, \[peek\.peeking, peek\.interrupted, peek\.topZ, setHovered\]\);/);
  });
  it('is UI only: no engine, no services, no game state', () => {
    expect(PEEK).not.toMatch(/from '\.\.\/(engine|services)\//);
    expect(PEEK).not.toMatch(/setGameState/);
    expect(read('boardPeekStore.js')).not.toMatch(/^import /m);
  });
  it('every layer it draws sits below the hovered-card preview', () => {
    const previewZ = Number(/^const Z_INDEX = (\d+);/m.exec(read('CardPreview.jsx'))?.[1]);
    const cap = Number(/const HANDLE_Z_CAP = (\d+);/.exec(PEEK)?.[1]);
    expect(cap).toBeLessThan(previewZ);
    for (const m of PEEK.matchAll(/zIndex:\s*(\d+)/g)) expect(Number(m[1])).toBeLessThan(previewZ);
  });
});

describe('ChoiceOverlay', () => {
  it('hides with visibility (state, scroll and animations kept), never display:none or an unmount', () => {
    expect(OVERLAY).toContain("visibility: 'hidden', pointerEvents: 'none'");
    expect(OVERLAY).not.toMatch(/display:\s*'none'/);
    expect(OVERLAY).toMatch(/>\s*\{children\}\s*</);
    expect(OVERLAY).toContain("data-cm-choice-overlay={peeking ? 'peeking' : 'open'}");
    expect(OVERLAY).toContain('inert={peeking || undefined}');
  });
  it('hides only once it is registered, so a question mounted mid-peek is focusable on its first commit (0.51.0)', () => {
    expect(OVERLAY).toContain('const peeking = snap.peeking && snap.tokens.includes(token);');
  });
  it('its subtree drops transitions while hidden, so nothing lingers over the board', () => {
    expect(read('../index.css')).toMatch(/\[data-cm-choice-overlay="peeking"\] \* \{\s*transition: none !important;/);
  });
});
