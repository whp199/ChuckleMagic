import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import SetupWizard from './components/SetupWizard';
import HomeScreen from './components/HomeScreen';
import { loadPersonaLibrary } from './services/personas';
import Tabletop from './components/Tabletop';
import ErrorBoundary from './components/ErrorBoundary';
import { getAiConfig } from './services/aiConfig';
import { readMatch, clearMatch } from './services/matchPersistence';
import { keepFinding, mayStartMatch, savedMatchProblem } from './services/savedMatch';
import { storageAdvice } from './services/savedData';
import { matchRecovery } from './services/matchRecovery';
import { loadScenario } from './services/scenario';
import { canRestorePendingRequests } from './services/captureEligibility';
import { ToastHost, toast } from './components/Toast';
import PreferencesDialog from './components/PreferencesDialog';
import { loadPreferences, savePreferences, applyTheme } from './services/preferences';

// 0.96.0 — Brew Night is its own chunk, fetched the first time its button is
// pressed: the home screen boots exactly as light as it did before the room
// existed, and the room's cards, packs and planeswalkers cost nothing until
// somebody sits down with them.
const HangoutScreen = lazy(() => import('./components/hangout/HangoutScreen'));

export default function App() {
  const [preferences, setPreferences] = useState(loadPreferences);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  useEffect(() => { applyTheme(preferences.theme); }, [preferences.theme]);
  const closePreferences = () => { applyTheme(preferences.theme); setPreferencesOpen(false); };
  const preferencesDialog = preferencesOpen ? <PreferencesDialog preferences={preferences}
    onClose={closePreferences} onSave={draft=>{const saved=savePreferences(draft);setPreferences(saved);applyTheme(saved.theme);setPreferencesOpen(false);}}/> : null;
  const [aiConfig, setAiConfigState] = useState(() => getAiConfig());
  // null | 'first-run' | 'settings'. The first-run wizard opens by itself when
  // nothing has been configured yet; the same component reopens as a plain
  // settings dialog from the home screen's "AI setup" button.
  const [wizardMode, setWizardMode] = useState(() => (getAiConfig() ? null : 'first-run'));
  // { playerDeck, aiDeck, playerCommander, aiCommander, startingLife, opponentId, seats }
  // plus, for a pod of three or four — seated through HomeScreen's seat cards
  // (four-seat series, 5B) or its DEV-only programmatic entry (3F), both
  // through the one builder in services/podSetup.js — `pod: { seats: [...],
  // firstSeat }`, passed through untouched for Tabletop's
  // `initializeGameFromSeats` branch (3A).
  const [setupData, setSetupData] = useState(null);
  // 0.4.1 X2 — a saved match to resume into. `undefined` while still
  // checking, `null` once the slot has been emptied, else what `readMatch`
  // found there: a match, or (0.101.0) one that cannot be opened. The match is
  // mutually exclusive with `setupData` in Tabletop's props.
  const [saved, setSaved] = useState(undefined);
  const savedMatch = saved?.status === 'ready' ? saved.gameState : null;
  const lookForMatch = () => readMatch().then(now => setSaved(before => keepFinding(before, now)));
  const [resumedGameState, setResumedGameState] = useState(null);
  const [inGame, setInGame] = useState(false);
  // 0.101 — a new table for each time the crash screen puts the match back.
  const [tableRun, setTableRun] = useState(0);
  // 0.96.0 — the third screen: Brew Night. Always false at boot (the app
  // opens on the home screen, and every browser drive waits for "Start
  // match"); a match starting or resuming, by any road, clears it, so
  // leaving that match lands on the home screen and not back in the room.
  const [hangout, setHangout] = useState(false);
  const [sandboxMode, setSandboxMode] = useState(localStorage.getItem('sandbox_mode') === 'true');
  const bootLoadRequestRef = useRef(0);

  const apiKey = aiConfig?.apiKey || '';

  useEffect(() => {
    lookForMatch();
    // 0.8.0 S3 — custom personas must be registered before a resumed match
    // renders, because the tabletop resolves its opponent synchronously.
    loadPersonaLibrary().catch(() => {});
  }, []);

  // Dev-only scenario boot (0.4.2 Y2b). `__chuckle.do.load` lives inside
  // Tabletop and is therefore unreachable until a game is already running —
  // which left the harness clicking through deck import and the mulligan
  // just to reach the thing designed to eliminate clicking. This mounts
  // straight into a scenario from the landing screen, reusing the
  // `initialGameState` prop 0.4.1 X2 already added for resume.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__chuckleBoot = async (spec) => {
      const loadRequest = ++bootLoadRequestRef.current;
      // If a game is ALREADY running, delegate to the in-game loader. It
      // clears every open prompt; this path does not, and a stale `targeting`
      // left over from a previous cast silently wedges the priority loop —
      // the trace just repeats "flag" forever and the board looks frozen.
      if (window.__chuckle?.do?.load) return window.__chuckle.do.load(spec);

      let result;
      try { result = await loadScenario(spec); }
      catch (error) {
        if (bootLoadRequestRef.current !== loadRequest) return { ok: false, superseded: true };
        throw error;
      }
      if (bootLoadRequestRef.current !== loadRequest) return { ok: false, superseded: true };
      const { state, warnings, exactCapture } = result;
      if (exactCapture && !canRestorePendingRequests(state)) {
        throw new Error('This capture contains an unfinished choice that cannot be restored yet.');
      }
      setResumedGameState(state);
      setHangout(false);
      setInGame(true);
      // Resolve only once Tabletop has mounted and published its state mirror,
      // so `await __chuckleBoot(...)` is immediately followed by usable
      // `__chuckle.do` calls rather than a race.
      // setTimeout, not rAF — rAF is paused in a hidden tab and the harness
      // frequently drives one that is off screen.
      await new Promise(resolve => {
        let tries = 0;
        const check = () => {
          if (window.__chuckle?.state || tries++ > 120) return resolve();
          setTimeout(check, 16);
        };
        check();
      });
      return warnings.length > 0 ? { ok: true, warnings } : { ok: true };
    };
  }, []);

  // Dev-only Brew Night boot (0.96.0): switch to the room's screen, wait for
  // it to arrive (it is a lazy chunk) and enter a room exactly as its lobby
  // would — `spec` is `{ guests, seed?, entry?, listText?, room? }`. Resolves
  // once the room has published `window.__chuckleHangout`, so a drive's next
  // line can use it. setTimeout, not rAF, for the reason given above.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const until = (ready) => new Promise(resolve => {
      let tries = 0;
      const check = () => {
        if (ready()) return resolve(true);
        if (tries++ > 600) return resolve(false);
        setTimeout(check, 16);
      };
      check();
    });
    window.__chuckleHangoutBoot = async (spec) => {
      setHangout(true);
      if (!await until(() => typeof window.__chuckleHangoutEnter === 'function')) {
        // Not left set: leaving the match that is in the way must land on the home screen.
        setHangout(false);
        return { ok: false, error: 'The Brew Night screen did not open — is a match running?' };
      }
      // A room already on screen is replaced; wait for the NEW one's hook.
      const before = window.__chuckleHangout?.table || null;
      const entered = window.__chuckleHangoutEnter(spec);
      if (!entered?.ok) return entered || { ok: false, error: 'The room could not be entered.' };
      await until(() => window.__chuckleHangout && window.__chuckleHangout.table !== before);
      return entered;
    };
    return () => { delete window.__chuckleHangoutBoot; };
  }, []);

  const handleResumeMatch = () => {
    setResumedGameState(savedMatch);
    setHangout(false);
    setInGame(true);
  };

  const handleDiscardMatch = async () => {
    if (!window.confirm('Discard the saved match in progress? This cannot be undone.')) return;
    const cleared = await clearMatch();
    if (cleared.ok) {
      matchRecovery.close();
      setSaved(null);
    } else toast(`The saved match was not discarded. ${storageAdvice(cleared.error)}`, 'warn');
  };

  // 0.101.0 — asked by the home screen BEFORE it remembers anything about the
  // new match, so that saying no leaves the screen and the save as they were.
  const confirmStartMatch = async () => {
    const answer = await mayStartMatch({ before: saved, readMatch, ask: question => window.confirm(question) });
    setSaved(answer.saved);
    return answer.start;
  };

  const handleToggleSandbox = () => {
    setSandboxMode(prev => {
      const next = !prev;
      localStorage.setItem('sandbox_mode', String(next));
      return next;
    });
  };

  const handleStartMatch = (data) => {
    // Starting a new match replaces any saved one; the autosave slot holds a
    // single match, so leaving the old row on screen would be a lie. Whoever
    // was at the screen has said yes to that (`confirmStartMatch`; the DEV-only
    // seat entry has nobody to ask). If the old save will not go now, the new
    // match's first save replaces it. The recorder forgets the old match too:
    // a new one that cannot be set up must not be offered its board.
    clearMatch();
    matchRecovery.close();
    setSaved(null);
    setSetupData(data);
    setHangout(false);
    setInGame(true);
  };

  const handleExitGame = () => {
    setInGame(false);
    setSetupData(null);
    setResumedGameState(null);
    // Autosave ran continuously during play, so re-check rather than assume:
    // an unfinished match reappears as "Resume match" next time. Until that is
    // read, what was found before this match was played on is not offered.
    setSaved(undefined);
    lookForMatch();
  };

  // 0.101 — the crash screen's other two answers (MatchCrashScreen; "Home
  // screen" is `handleExitGame`): the match goes on from an earlier point on
  // a fresh table, or it is discarded. Nothing but the match is ever erased.
  const handleGoBack = useCallback((point) => { setResumedGameState(point); setTableRun(run => run + 1); }, []);
  const handleDiscardCrashed = async () => {
    if (!window.confirm('Discard this match? This cannot be undone. Your decks and settings are kept.')) return;
    const cleared = await clearMatch();
    if (cleared.ok) matchRecovery.close();
    // Leave either way: a save that could not be deleted shows on the home
    // screen, which offers to discard it again. That is also where the toast
    // can be seen, a moment later: this screen has no host for one.
    handleExitGame();
    if (!cleared.ok) setTimeout(() => toast(`The match was not discarded. ${storageAdvice(cleared.error)}`, 'warn'), 400);
  };

  // 0.96.0 — back from Brew Night. After "Play it now" the room has written
  // the home screen's own remembered keys (the built deck in your seat, the
  // guests in the opponents' chairs); the home screen reads them when it
  // MOUNTS, and it was unmounted for as long as the room was up, so simply
  // returning shows them. The toast waits a moment for the home screen's
  // own toast host to be listening.
  const handleExitHangout = (result) => {
    setHangout(false);
    if (result?.played) {
      setTimeout(() => toast('Your Brew Night deck is in your seat, and your guests have taken the other chairs. Press Start match when you are ready.', 'success'), 400);
    }
  };

  // The setup wizard, shared by the home screen and Brew Night (hoisted like
  // `preferencesDialog`, so both screens open the same one).
  const setupWizard = wizardMode ? (
    <SetupWizard
      isOpen
      firstRun={wizardMode === 'first-run'}
      onClose={() => setWizardMode(null)}
      onSave={setAiConfigState}
    />
  ) : null;

  if (inGame && (setupData || resumedGameState)) {
    return (
      <ErrorBoundary key={`table-${tableRun}`} variant="match" onExit={handleExitGame} onGoBack={handleGoBack} onDiscard={handleDiscardCrashed}>
        <Tabletop
          setupData={resumedGameState ? null : setupData}
          initialGameState={resumedGameState}
          apiKey={apiKey}
          onExitGame={handleExitGame}
          sandboxMode={sandboxMode}
          onToggleSandbox={handleToggleSandbox}
          playerProfile={preferences.playerProfile}
          onOpenPreferences={()=>setPreferencesOpen(true)}
        />
        {preferencesDialog}
        <ToastHost />
      </ErrorBoundary>
    );
  }

  if (hangout) {
    return (
      // Keyed: it must never be the table's boundary instance reused, carrying that screen's caught error.
      <ErrorBoundary key="hangout" variant="hangout" onExit={() => setHangout(false)}>
        <Suspense fallback={<div role="status" style={{ height: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Setting the table…</div>}>
          <HangoutScreen
            aiConfig={aiConfig}
            playerProfile={preferences.playerProfile}
            onExit={handleExitHangout}
            onOpenPreferences={()=>setPreferencesOpen(true)}
            onOpenSetup={() => setWizardMode('settings')}
          />
        </Suspense>
        {preferencesDialog}
        <ToastHost />
        {setupWizard}
      </ErrorBoundary>
    );
  }

  return (
    <>
      <HomeScreen
        aiConfig={aiConfig}
        // "AI setup" opens the wizard on the EXISTING config so it can be
        // adjusted. It used to clear the saved key first, which destroyed it
        // just for looking — wiping configuration is not what "change" means.
        onOpenSetup={() => setWizardMode('settings')}
        onStart={handleStartMatch}
        confirmStart={confirmStartMatch}
        savedMatch={savedMatch}
        savedMatchProblem={savedMatchProblem(saved)}
        onRetrySavedMatch={lookForMatch}
        onResumeMatch={handleResumeMatch}
        onDiscardMatch={handleDiscardMatch}
        sandboxMode={sandboxMode}
        onToggleSandbox={handleToggleSandbox}
        playerProfile={preferences.playerProfile}
        onOpenPreferences={()=>setPreferencesOpen(true)}
        onOpenHangout={() => setHangout(true)}
        updateCheckOnStart={preferences.checkForUpdates}
      />
      {preferencesDialog}

      <ToastHost />

      {setupWizard}
    </>
  );
}
