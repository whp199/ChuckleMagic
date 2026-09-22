import { useState, useEffect, useRef } from 'react';
import SetupWizard from './components/SetupWizard';
import HomeScreen from './components/HomeScreen';
import { loadPersonaLibrary } from './services/personas';
import Tabletop from './components/Tabletop';
import ErrorBoundary from './components/ErrorBoundary';
import { getAiConfig } from './services/aiConfig';
import { loadMatch, clearMatch } from './services/matchPersistence';
import { loadScenario } from './services/scenario';
import { canRestorePendingRequests } from './services/captureEligibility';
import { ToastHost } from './components/Toast';
import PreferencesDialog from './components/PreferencesDialog';
import { loadPreferences, savePreferences, applyTheme } from './services/preferences';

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
  // checking, `null` once confirmed there isn't one, else the saved
  // gameState. Mutually exclusive with `setupData` in Tabletop's props.
  const [savedMatch, setSavedMatch] = useState(undefined);
  const [resumedGameState, setResumedGameState] = useState(null);
  const [inGame, setInGame] = useState(false);
  const [sandboxMode, setSandboxMode] = useState(localStorage.getItem('sandbox_mode') === 'true');
  const bootLoadRequestRef = useRef(0);

  const apiKey = aiConfig?.apiKey || '';

  useEffect(() => {
    loadMatch().then(setSavedMatch);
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

  const handleResumeMatch = () => {
    setResumedGameState(savedMatch);
    setInGame(true);
  };

  const handleDiscardMatch = () => {
    if (!window.confirm('Discard the saved match in progress? This cannot be undone.')) return;
    clearMatch();
    setSavedMatch(null);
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
    // single match, so leaving the old row on screen would be a lie.
    clearMatch();
    setSavedMatch(null);
    setSetupData(data);
    setInGame(true);
  };

  const handleExitGame = () => {
    setInGame(false);
    setSetupData(null);
    setResumedGameState(null);
    // Autosave ran continuously during play, so re-check rather than assume:
    // an unfinished match reappears as "Resume match" next time.
    loadMatch().then(setSavedMatch);
  };

  if (inGame && (setupData || resumedGameState)) {
    return (
      <ErrorBoundary>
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

  return (
    <>
      <HomeScreen
        aiConfig={aiConfig}
        // "AI setup" opens the wizard on the EXISTING config so it can be
        // adjusted. It used to clear the saved key first, which destroyed it
        // just for looking — wiping configuration is not what "change" means.
        onOpenSetup={() => setWizardMode('settings')}
        onStart={handleStartMatch}
        savedMatch={savedMatch || null}
        onResumeMatch={handleResumeMatch}
        onDiscardMatch={handleDiscardMatch}
        sandboxMode={sandboxMode}
        onToggleSandbox={handleToggleSandbox}
        playerProfile={preferences.playerProfile}
        onOpenPreferences={()=>setPreferencesOpen(true)}
        updateCheckOnStart={preferences.checkForUpdates}
      />
      {preferencesDialog}

      <ToastHost />

      {wizardMode && (
        <SetupWizard
          isOpen
          firstRun={wizardMode === 'first-run'}
          onClose={() => setWizardMode(null)}
          onSave={setAiConfigState}
        />
      )}
    </>
  );
}
