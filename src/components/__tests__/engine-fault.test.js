// 0.101 — what the table and the crash screen say about a program error, and
// where they are wired in. No DOM runner here: the screens are drawn to
// static markup and the wiring is read; scripts/drive-recovery.mjs breaks
// the running app.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ErrorBoundary from '../ErrorBoundary';
import EngineFaultDialog from '../EngineFaultDialog';
import { MatchCrashView } from '../MatchCrashScreen';
import { answersItself, faultChoices, faultText, itemToDoByHand, openByHand, ownAnswer } from '../engineFaultModel';
import { isProgramError, playerCanGoOn } from '../useMatchRecovery';
import { answerFault, faultItemOf, stepKeyOf } from '../../engine/recovery';
import { fourSeatState, murder, spellItem, triggerItem, bear, twoSeatState } from '../../engine/__tests__/deckd.fixture';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const fault = (over = {}) => ({ id: 'f1', item: null, seat: 'ai', step: 'main1', tries: 1, often: false, exhausted: false, logAt: 0, ...over });
const spell = { id: 's1', name: '"Murder"', isCard: true, exiles: false };
const at = (over, state = twoSeatState()) => ({ ...state, engineFault: fault(over) });
const ids = (state, options) => faultChoices(state, options).map(choice => choice.id);

describe('the ways on', () => {
  it('from a failed item: take it off, step back, try once more', () => {
    expect(ids(at({ item: spell }), { canStepBack: true })).toEqual(['drop', 'back', 'carry']);
    expect(ids(at({ item: spell }))).toEqual(['drop', 'carry']);
    expect(ids(at({ item: spell, tries: 2 }), { canStepBack: true })).toEqual(['drop', 'back']);
  });
  it('from a failed step: carry on, skip, step back', () => {
    expect(ids(at({}), { canStepBack: true })).toEqual(['carry', 'skip', 'back']);
    expect(ids(at({ tries: 2 }))).toEqual(['skip']);
  });
  it('when it keeps happening the turn can be ended', () => {
    expect(ids(at({ tries: 2, often: true }))).toEqual(['skip', 'turn']);
    expect(ids(at({ item: spell, tries: 2, often: true }))).toEqual(['drop', 'turn']);
    expect(ids(at({ step: 'mulligan', often: true }))).not.toContain('turn');
  });
  it('a skip says what it skips', () => {
    const label = (state) => faultChoices(state).find(choice => choice.id === 'skip').label;
    expect(label(at({}))).toBe('Skip the rest of this step');
    expect(label(at({}, twoSeatState({ stack: [triggerItem(bear('ai'), {}, 'ai')] })))).toBe('Clear the top of the stack');
    expect(label(at({}, twoSeatState({ pendingCardPick: { who: 'ai' } })))).toBe('Close the open choice');
    expect(label(at({ step: 'mulligan' }))).toBe('Start the first turn');
  });
  it('there is always one, and none without a fault', () => {
    for (const over of [{ item: spell, tries: 9 }, { tries: 9 }, { step: 'mulligan', tries: 9 }]) expect(ids(at(over)).length).toBeGreaterThan(0);
    expect(faultChoices(twoSeatState())).toEqual([]);
  });
  it('an AI-only table answers by itself, never with an undo, and ends a turn that keeps failing', () => {
    const pod = (over) => at(over, fourSeatState());
    expect(answersItself(pod({}))).toBe(true);
    expect(answersItself(at({}))).toBe(false);
    const own = (over) => { const state = pod(over); return ownAnswer(faultChoices(state, { canStepBack: true }), state.engineFault); };
    expect(own({ item: spell })).toBe('drop');
    expect(own({})).toBe('carry');
    expect(own({ tries: 2 })).toBe('skip');
    expect(own({ tries: 2, often: true, exhausted: true })).toBe('turn');
    expect(own({ item: spell, often: true, exhausted: true })).toBe('turn');
    expect(own({ step: 'mulligan', tries: 2, often: true, exhausted: true })).toBe('skip');
  });
});

describe('taking an item off the stack', () => {
  const failed = (item, state = twoSeatState()) => at({ item: faultItemOf(item) }, { ...state, stack: [item] });
  const hint = (state) => faultChoices(state).find(choice => choice.id === 'drop').hint;
  it('the player\'s own is theirs to do by hand, and the answer says so', () => {
    const state = failed(spellItem(murder('player'), 'player'));
    const item = itemToDoByHand(state);
    expect(item).toBe(state.stack[0]);
    expect(hint(state)).toBe("It goes to its owner's graveyard and does nothing by itself. A panel then opens so you can do its effect by hand.");
    const next = openByHand(answerFault(state, 'drop'), item);
    expect(next.byHand).toMatchObject({ id: item.instanceId, name: item.card.name, text: item.card.rulesText });
    expect(next.stack).toEqual([]);
    expect(next.playerGraveyard.map(card => card.name)).toContain(item.card.name);
    expect(openByHand(next, item)).toBe(next);
  });
  it('nothing opens while the item is still there or the error unanswered', () => {
    const state = failed(spellItem(murder('player'), 'player'));
    expect(openByHand(state, state.stack[0])).toBe(state);
    const carried = answerFault(state, 'carry');
    expect(openByHand(carried, state.stack[0])).toBe(carried);
  });
  it('an AI player\'s item, or a table of AI players, asks nobody and promises nothing', () => {
    const theirs = failed(triggerItem(bear('ai'), {}, 'ai'));
    expect(itemToDoByHand(theirs)).toBeNull();
    expect(hint(theirs)).toBe('It does nothing.');
    const alone = failed(spellItem(murder('player'), 'player'), fourSeatState());
    expect(itemToDoByHand(alone)).toBeNull();
    expect(hint(alone)).toBe("It goes to its owner's graveyard and does nothing.");
  });
  it('the dialog\'s answer goes through the table, which opens the panel', () => {
    const table = read('../Tabletop.jsx');
    expect(table).toMatch(/const item = choice === 'drop' \? itemToDoByHand\(gameState\) : null;\n {4}recovery\.onChoose\(choice\);\n {4}if \(item\) setGameState\(prev => openByHand\(prev, item\)\);/);
    expect(table).toContain('{...recovery} onChoose={answerFaultDialog}');
  });
});

describe('the words', () => {
  it('name the item, or the step and whose it is', () => {
    expect(faultText(at({ item: spell })).title).toBe('"Murder" could not finish');
    expect(faultText(at({}), { possessiveOf: () => "Liliana's" }).title).toBe("Liliana's Main 1 step ran into an error");
    expect(faultText(at({}), { possessiveOf: () => 'Your' }).body).toContain('something in your Main 1 step');
  });
  it('the dialog draws each answer, and the way home only when it keeps happening', () => {
    const draw = (state) => renderToStaticMarkup(createElement(EngineFaultDialog, { text: faultText(state), choices: faultChoices(state), onChoose: () => {}, onLeave: () => {}, diagnostics: () => '' }));
    const first = draw(at({ item: spell }));
    expect(first).toContain('data-cm-fault-choice="drop"');
    expect(first).toContain('data-cm-fault-copy');
    expect(first).not.toContain('data-cm-fault-home');
    expect(draw(at({ item: spell, often: true }))).toContain('data-cm-fault-home');
  });
});

describe('the crash screen of a match', () => {
  const draw = (props) => renderToStaticMarkup(createElement(MatchCrashView, { looked: true, alone: false, onGoBack: () => {}, onHome: () => {}, onDiscard: () => {}, diagnostics: () => '', ...props }));
  it('offers the last good point, home, discarding this match and the diagnostics', () => {
    const html = draw({ point: at({}) });
    for (const mark of ['data-cm-crash-back', 'data-cm-crash-home', 'data-cm-crash-discard', 'data-cm-crash-copy']) expect(html).toContain(mark);
    expect(html).not.toMatch(/reset|erase|cache/i);
  });
  it('without a point it still has a way out', () => {
    const html = draw({ point: null });
    expect(html).not.toContain('data-cm-crash-back');
    expect(html).toContain('data-cm-crash-home');
    expect(html).toContain('data-cm-crash-discard');
  });
  it('is what the boundary draws for the table, and only for the table', () => {
    const drawn = (variant) => {
      const boundary = new ErrorBoundary({ variant, onExit: vi.fn() });
      boundary.state = { ...boundary.state, hasError: true, error: new Error('render') };
      return renderToStaticMarkup(boundary.render());
    };
    expect(drawn('match')).toContain('data-cm-match-crash');
    expect(drawn(undefined)).not.toContain('data-cm-match-crash');
    expect(drawn('hangout')).toContain('data-cm-brew-error');
  });
});

describe('an error nothing caught', () => {
  it('is the program\'s, or a refused fetch, a stopped request, a blocked sound', () => {
    expect(isProgramError(new TypeError("Cannot read properties of undefined (reading 'name')"))).toBe(true);
    expect(isProgramError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isProgramError(new DOMException('The operation was aborted', 'AbortError'))).toBe(false);
    expect(isProgramError('a string')).toBe(false);
    expect(isProgramError(undefined)).toBe(false);
  });
  it('with priority in hand and nothing open the player is only told, once a step', () => {
    const mine = twoSeatState({ priorityPlayer: 'player' });
    expect(playerCanGoOn(mine, false)).toBe(true);
    expect(playerCanGoOn(mine, false, stepKeyOf(mine))).toBe(false);
    expect(playerCanGoOn({ ...mine, currentPhase: 'main2' }, false, stepKeyOf(mine))).toBe(true);
    expect(playerCanGoOn(mine, true)).toBe(false);
    expect(playerCanGoOn(twoSeatState(), false)).toBe(false);
    expect(playerCanGoOn(fourSeatState(), false)).toBe(false);
  });
});

describe('where it is wired in', () => {
  const table = read('../Tabletop.jsx'), app = read('../../App.jsx');
  it('every functional update and every effect of the table is guarded', () => {
    expect(table).toContain("import { useGuardedEffect as useEffect, useMatchRecovery } from './useMatchRecovery';");
    expect(table).not.toMatch(/import React, \{[^}]*\buseEffect\b/);
    expect(table).toContain('const safe = matchRecovery.guard(');
  });
  it('both ways a spell resolves say what they started from, and a failed one is heard', () => {
    expect(table.match(/matchRecovery\.begin\(/g)).toHaveLength(2);
    expect(table).toContain('resolveTopStackItemRef.current = options => matchRecovery.watch(resolveTopStackItem(options));');
  });
  it('a pass that fails is a fault at once, not a press to repeat', () => {
    expect(table).toMatch(/const passFromTable = \(\) => \{[\s\S]{0,500}?passPriorityFor\('player', \{ manual: true \}\);\n {4}\} catch \(error\) \{ matchRecovery\.report\(error\); \}/);
  });
  it('a fault freezes the table and is never saved', () => {
    expect(table).toContain('hasPendingSlot(s) || s.engineFault');
    expect(table).toContain('!gameState.gameOver && !gameState.engineFault');
  });
  it('the log no longer says that an AI player\'s response failed', () => {
    expect(table).not.toContain('could not finish its actions');
    expect(table).toContain('if (!isResponse) matchRecovery.report(error);');
  });
  it('the app draws the match under its own boundary and drops the points with the match', () => {
    expect(app).toContain('variant="match" onExit={handleExitGame} onGoBack={handleGoBack} onDiscard={handleDiscardCrashed}');
    expect(app.match(/matchRecovery\.close\(\)/g)).toHaveLength(3);
  });
  it('a new match does not start with the recorder of the one it replaces', () => {
    const start = app.slice(app.indexOf('const handleStartMatch = '), app.indexOf('const handleExitGame = '));
    expect(start).toMatch(/clearMatch\(\);\n {4}matchRecovery\.close\(\);/);
  });
  it('a match the crash screen could not discard keeps its points, and the home screen says why', () => {
    const discard = app.slice(app.indexOf('const handleDiscardCrashed = '), app.indexOf('const handleExitHangout = '));
    expect(discard).toContain('if (cleared.ok) matchRecovery.close();');
    // The crash screen has replaced the table's toast host; the home screen's is not there yet.
    expect(discard).toMatch(/handleExitGame\(\);\n {4}if \(!cleared\.ok\) setTimeout\(\(\) => toast\(`The match was not discarded\. .*, 400\);/);
  });
});
