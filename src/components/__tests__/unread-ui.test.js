// 0.101 — what the player sees about a card the engine cannot read: the
// question before it is paid for, the by-hand panel, the notice toast, and the
// places Tabletop asks (read from its source: it has no DOM runner here).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement as h } from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';

// The hook's two React calls, run by hand: an effect fires when its deps change.
const react = vi.hoisted(() => ({ slots: [], at: 0 }));
vi.mock('react', async (load) => {
  const real = await load();
  const slot = make => (react.slots[react.at] ||= make(), react.slots[react.at++]);
  return { ...real,
    useRef: value => (react.hand ? slot(() => ({ current: value })) : real.useRef(value)),
    useEffect: (run, deps) => {
      if (!react.hand) return real.useEffect(run, deps);
      const cell = slot(() => ({}));
      if (!cell.deps || deps.some((d, i) => !Object.is(d, cell.deps[i]))) { cell.deps = deps; run(); }
      return undefined;
    } };
});
const said = vi.hoisted(() => []);
vi.mock('../Toast', () => ({ toast: (text, kind) => said.push([kind, text]) }));

const { default: UnreadPrompt } = await import('../UnreadPrompt');
const { default: ByHandPanel } = await import('../ByHandPanel');
const { useUnreadNotices, byHandTask } = await import('../useUnreadNotices');
const { fourSeatState, twoSeatState } = await import('../../engine/__tests__/deckd.fixture');

/** One render of a component or hook with the hooks above, and the page it asks about. */
const byHand = (render, page) => {
  react.at = 0; react.hand = true;
  vi.stubGlobal('document', page);
  try { return render(); } finally { react.hand = false; vi.unstubAllGlobals(); }
};

const card = { instanceId: 'player_m', name: 'Vulcan Mind-Meld', typeLine: 'Sorcery', manaCost: '{U}', rulesText: 'Target opponent looks at the top card of your library.' };

describe('the question', () => {
  it('names the card, shows its text, says nothing was paid and offers both answers', () => {
    const html = renderToStaticMarkup(h(UnreadPrompt, { card, text: card.rulesText, onSkip() {}, onByHand() {} }));
    expect(html).toContain('Vulcan Mind-Meld');
    expect(html).toContain(card.rulesText);
    expect(html).toContain('You have not paid anything.');
    expect(html).toMatch(/id="btn-unread-skip"[\s\S]*Don&#x27;t play it[\s\S]*id="btn-unread-by-hand"[\s\S]*Play it and do the effect by hand/);
  });
  it('speaks of an ability as an ability', () => {
    const html = renderToStaticMarkup(h(UnreadPrompt, { card, ability: true, onSkip() {}, onByHand() {} }));
    expect(html).toContain('this ability of');
    expect(html).toContain('Don&#x27;t use it');
  });
  it('keeps Tab on its two answers, both ways, and Escape closes it', () => {
    react.slots = [];
    const page = { activeElement: null };
    const [skip, use] = ['skip', 'use'].map(name => ({ name, focus() { page.activeElement = this; } }));
    const onSkip = vi.fn();
    const dialog = byHand(() => UnreadPrompt({ card, onSkip, onByHand() {} }), page);
    dialog.props.ref.current = { querySelectorAll: () => [skip, use] };
    const press = (key, shiftKey = false) => {
      const event = { key, shiftKey, preventDefault: vi.fn(), stopPropagation: vi.fn() };
      vi.stubGlobal('document', page);
      try { dialog.props.onKeyDown(event); } finally { vi.unstubAllGlobals(); }
      return event;
    };
    page.activeElement = skip;
    expect(press('Tab').preventDefault).toHaveBeenCalled();
    expect(page.activeElement).toBe(use);
    press('Tab');
    expect(page.activeElement).toBe(skip);
    press('Tab', true);
    expect(page.activeElement).toBe(use);
    expect(press('a').preventDefault).not.toHaveBeenCalled();
    press('Escape');
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});

describe('the by-hand panel', () => {
  it('shows the text to work out, the tools and Done', () => {
    const html = renderToStaticMarkup(h(ByHandPanel, { task: { id: 's', name: card.name, text: card.rulesText } }));
    expect(html).toContain('Do it by hand: Vulcan Mind-Meld');
    expect(html).toContain(card.rulesText);
    ['done', 'draw', 'library', 'shuffle', 'token', 'graveyard', 'exile'].forEach(id => expect(html).toContain(`id="btn-by-hand-${id}"`));
  });
  it('takes the keyboard as it opens, once per effect, but not from a line being typed', () => {
    react.slots = [];
    const focus = vi.fn();
    const draw = (id, typing) => byHand(() => { react.slots[0] ||= { current: { focus } }; ByHandPanel({ task: { id, name: card.name } }); }, { activeElement: { closest: () => (typing ? {} : null) } });
    draw('a', false);
    draw('a', false);
    expect(focus).toHaveBeenCalledTimes(1);
    draw('b', true);
    expect(focus).toHaveBeenCalledTimes(1);
    draw('c', false);
    expect(focus).toHaveBeenCalledTimes(2);
  });
  it('the table waits for it only while someone can press Done', () => {
    const task = { id: 's', name: card.name, text: '' };
    expect(byHandTask(twoSeatState({ byHand: task }))).toBe(task);
    expect(byHandTask(twoSeatState())).toBeNull();
    expect(byHandTask(null)).toBeNull();
    expect(byHandTask(twoSeatState({ byHand: task, gameOver: { winner: 'ai' } }))).toBeNull();
    const pod = fourSeatState({ byHand: task });
    expect(byHandTask(pod)).toBeNull();
    const seated = { ...pod, seats: { ...pod.seats, player: { ...pod.seats.player, kind: 'human' } } };
    expect(byHandTask(seated)).toBe(task);
    expect(byHandTask({ ...seated, seats: { ...seated.seats, player: { ...seated.seats.player, eliminated: { reason: 'life', turn: 5 } } } })).toBeNull();
  });
});

describe('the notice toast', () => {
  const notice = (id, turn = 5) => ({ id, key: String(id), text: `notice ${id}`, turn });
  const render = state => {
    react.at = 0; react.hand = true;
    try { useUnreadNotices(state); /* eslint-disable-line react-hooks/rules-of-hooks -- run by hand, see the mock above */ } finally { react.hand = false; }
  };
  beforeEach(() => { react.slots = []; said.length = 0; });
  it('says the first notice of a game that began with no state yet', () => {
    render(null);
    render({ turnNumber: 5 });
    render({ turnNumber: 5, unreadNotices: [notice(1)] });
    render({ turnNumber: 5, unreadNotices: [notice(1)], other: 1 });
    expect(said).toEqual([['warn', 'notice 1']]);
  });
  it('a game opened from a save does not repeat what it already said', () => {
    render(null);
    render({ turnNumber: 5, unreadNotices: [notice(1), notice(2)] });
    expect(said).toEqual([]);
    render({ turnNumber: 5, unreadNotices: [notice(1), notice(2), notice(3)] });
    expect(said).toEqual([['warn', 'notice 3']]);
  });
});

describe('where Tabletop asks', () => {
  const source = readFileSync(new URL('../Tabletop.jsx', import.meta.url), 'utf8');
  const between = (from, to) => { const i = source.indexOf(from); expect(i, from).toBeGreaterThan(-1); const j = source.indexOf(to, i); expect(j, to).toBeGreaterThan(i); return source.slice(i, j); };
  it('a cast and an activation ask before the table changes', () => {
    expect(between('const castWithPayment = ', 'recordHistory();')).toMatch(/!card\.byHand && askIfUnread\(spellItem\(card, /);
    expect(between('const finalizeAbilityActivation = ', 'costPaid: paid.paid')).toMatch(/!byHand && askIfUnread\(abilityItem\([\s\S]*?\)\) return;\n\s*recordHistory\(\);/);
  });
  it('asks only with no AI connected, and never in sandbox', () => {
    expect(between('const askIfUnread = ', 'setUnreadPrompt({')).toMatch(/sandboxMode \|\| !isPracticeTable\(\)/);
  });
  it('the engine has its say before an item is settled by hand or without an AI', () => {
    const body = between('const resolveTopStackItem = async', 'queryAiEnactor(');
    expect(body.indexOf('const probe = resolveScriptedItem(gameStateRef.current')).toBeLessThan(body.indexOf('const settleWithoutAi'));
    expect(body).toMatch(/if \(noEnactor\) \{ settleWithoutAi\(\); return; \}/);
  });
  it('the whole table waits for by-hand work, asked of the state and not of the last render', () => {
    expect(source).toContain('const pendingDecisionOf = (s) => !!(s && (hasPendingSlot(s) || s.engineFault || byHandTask(s)))');
    expect(source).toContain('const [byHandPanel, setByHandPanel] = [byHandTask(gameState), () => setGameState(finishByHand)];');
    expect(between('const armQueueResume = () => {', 'const parkQueueFor = ')).toMatch(/if \(byHandTask\(gameStateRef\.current\)\) \{ armQueueResume\(\); return; \}/);
  });
  it('an AI player\'s answer to a window that by-hand work has closed is dropped', () => {
    const asked = between(': await queryAiResponse(', 'executeAiActionList(actions, { isResponse: true');
    expect(asked).toContain('if (responseWindowKey(gameStateRef.current, seat) !== windowKey) { standDown(); return; }');
  });
  it('"Resolve manually…" starts a new round of passes, waits for nobody at an AI table, and is one Undo step', () => {
    const body = between('const handleResolveManually = ', 'const askIfUnread = ');
    expect(body).toMatch(/if \(!item \|\| byHandTask\(live\)\) return;/);
    expect(body).toMatch(/endUndoGroup\(\);\n\s*recordHistory\(\);/);
    expect(body).toContain('const settled = grantPriority(popped, activeForPriority(popped));');
    expect(body).toContain('sandboxMode || !byHandTask(settled) ? finishByHand(settled) : settled');
  });
  it('every by-hand tool is one Undo step, on an AI player\'s turn as well', () => {
    expect(between('const recordHistory = ', 'recordHistoryRaw(customState, auto);')).toContain('if (undoGroupActive.current && !byHandTask(live) && !live?.stack?.at(-1)?.byHand) return;');
    for (const tool of ['manualMill', 'handleManualLookChoice', 'handleManualDraw', 'handleManualShuffle', 'handleManualUntapAll', 'handleCreateTokens', 'handleCardAddCounter', 'handleCardRemoveCounter', 'handleMoveToZone', 'handleZoneReturn', 'handleLifeChange']) {
      expect(between(`const ${tool} = `, 'setGameState(prev'), tool).toContain('recordHistory();');
    }
  });
  it('the pile browser moves cards for by-hand work, not only in sandbox', () => {
    expect(source).toContain("if (!zoneBrowser || !(sandboxMode || byHandPanel) || zoneBrowser.side !== 'player') return;");
  });
  it('tapping an opponent\'s permanent by hand makes no mana for them', () => {
    expect(between('const handleCardTapToggle = ', 'newFloatingFrom = null;')).toContain("const production = isNowTapped && (sandboxMode || side === 'player') ? getManaProduction(card, tapCtx) : null;");
  });
  it('a match is saved with the panel open: the work done so far is in the state', () => {
    expect(source).toContain("const blocksSaving = spec => spec.state!=='byHandPanel' && (");
  });
});
