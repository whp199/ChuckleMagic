import React from 'react';
import { AlertOctagon, RotateCcw, Copy, Check, Lamp, Home } from 'lucide-react';
import MatchCrashScreen from './MatchCrashScreen';
import { matchRecovery } from '../services/matchRecovery';

// 0.96.0 — `variant="hangout"` is Brew Night's fallback. The default one
// below is the table's: its copy is about the tabletop, and its two reset
// buttons delete the card cache or the whole of localStorage. Neither
// belongs to a room whose night is saved as it goes — a crash there must
// never offer to erase anything — so the room's fallback says what is true
// ("your room is saved as of the last change") and offers only the two
// things that cannot lose it: reload, or go back to the home screen
// (`onExit`). The default variant is unchanged.
//
// 0.101 — `variant="match"` is the table's: MatchCrashScreen, whose way back
// into the match is `onGoBack(state)`. The caller gives the boundary a new
// key with that state, so the caught error goes with the old one.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    if (this.props.variant === 'match') matchRecovery.note(error, 'drawing the table');
  }

  handleReset = () => {
    // Clear the card cache (the most likely stale-data culprit) but preserve
    // API keys and provider settings so the user isn't forced to re-onboard.
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('scryfall_card')) localStorage.removeItem(key);
    });
    window.location.reload();
  };

  handleFullReset = () => {
    if (window.confirm('Full reset erases your saved API key and all settings. Continue?')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  handleExit = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (typeof this.props.onExit === 'function') this.props.onExit();
  };

  handleCopy = () => {
    const text = `${this.state.error?.toString()}\n\nStack Trace:\n${this.state.errorInfo?.componentStack}`;
    navigator.clipboard.writeText(text);
    this.setState({ copied: true });
    setTimeout(() => this.setState({ copied: false }), 2000);
  };

  render() {
    if (this.state.hasError && this.props.variant === 'match') {
      return <MatchCrashScreen error={this.state.error} errorInfo={this.state.errorInfo}
        onGoBack={this.props.onGoBack} onHome={this.handleExit} onDiscard={this.props.onDiscard} />;
    }

    if (this.state.hasError && this.props.variant === 'hangout') {
      return (
        <div data-cm-brew-error role="alert" style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--table-bg)',
          color: 'var(--text-soft)',
          fontFamily: 'Outfit, system-ui, sans-serif',
          padding: '20px',
          boxSizing: 'border-box'
        }}>
          <div style={{
            maxWidth: '520px',
            width: '100%',
            padding: '32px',
            borderRadius: '18px',
            border: '1px solid var(--ui-border-strong)',
            background: 'var(--panel-bg)',
            textAlign: 'center'
          }}>
            <div style={{
              display: 'inline-flex',
              padding: '12px',
              borderRadius: '50%',
              border: '1px solid var(--ui-border-strong)',
              color: 'var(--accent-amber)',
              marginBottom: '16px'
            }}>
              <Lamp size={30} aria-hidden="true" />
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.03em', margin: '0 0 10px', color: 'var(--text-heading)' }}>
              Brew Night hit a snag.
            </h1>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 8px' }}>
              Your room is saved as of the last change. Reload to pick it up from the lobby, or head back to the home screen — nothing of yours is erased either way.
            </p>
            {this.state.error ? (
              <p style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--text-muted)', margin: '0 0 20px', wordBreak: 'break-word', userSelect: 'text' }}>
                {this.state.error.toString()}
              </p>
            ) : null}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button onClick={this.handleReload} className="btn-premium" data-cm-brew-error-reload style={{ padding: '10px 20px', fontSize: '0.85rem', borderRadius: '10px' }}>
                <RotateCcw size={16} aria-hidden="true" />
                Reload
              </button>
              <button onClick={this.handleExit} className="btn-secondary" data-cm-brew-error-home style={{ padding: '10px 20px', fontSize: '0.85rem', borderRadius: '10px' }}>
                <Home size={16} aria-hidden="true" />
                Back to home
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--table-bg)',
          color: 'var(--text-soft)',
          fontFamily: 'Outfit, system-ui, sans-serif',
          padding: '20px',
          boxSizing: 'border-box'
        }}>
          <div className="glass-panel" style={{
            maxWidth: '700px',
            width: '100%',
            padding: '40px',
            borderRadius: '16px',
            border: '1.5px solid rgba(244, 63, 94, 0.3)',
            boxShadow: '0 24px 70px rgba(0, 0, 0, 0.8), 0 0 50px rgba(244, 63, 94, 0.05)',
            position: 'relative',
            zIndex: 1,
            textAlign: 'center'
          }}>
            <div style={{
              display: 'inline-flex',
              backgroundColor: 'rgba(244, 63, 94, 0.15)',
              border: '1.5px solid rgba(244, 63, 94, 0.3)',
              color: '#fb7185',
              padding: '12px',
              borderRadius: '50%',
              marginBottom: '20px',
            }}>
              <AlertOctagon size={36} />
            </div>

            <h1 style={{
              fontSize: '2rem',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              marginBottom: '12px',
              background: 'linear-gradient(to right, #ffffff, #fb7185)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginTop: 0
            }}>
              Spellcasting Interrupted (Runtime Error)
            </h1>

            <p style={{
              fontSize: '0.95rem',
              color: 'var(--text-secondary)',
              lineHeight: '1.6',
              marginBottom: '24px'
            }}>
              A severe anomaly occurred in the arena tabletop rendering stream. We caught this crash to prevent a blank screen.
            </p>

            <div style={{
              backgroundColor: 'rgba(5, 3, 8, 0.85)',
              border: '1.5px solid rgba(244, 63, 94, 0.15)',
              borderRadius: '12px',
              padding: '16px',
              marginBottom: '24px',
              textAlign: 'left',
              boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.7)'
            }}>
              <div style={{
                color: '#fb7185',
                fontWeight: 700,
                fontSize: '0.9rem',
                fontFamily: 'monospace',
                marginBottom: '8px',
                wordBreak: 'break-all'
              }}>
                {this.state.error && this.state.error.toString()}
              </div>
              <div style={{
                color: 'var(--text-muted)',
                fontSize: '0.72rem',
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                maxHeight: '200px',
                overflowY: 'auto'
              }}>
                {this.state.errorInfo && this.state.errorInfo.componentStack}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={this.handleReset}
                className="btn-premium"
                style={{
                  padding: '10px 20px',
                  fontSize: '0.85rem',
                  borderRadius: '10px',
                  backgroundColor: '#ef4444',
                  borderColor: 'rgba(239, 68, 68, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: 'white',
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={16} />
                Reset Cache & Reload
              </button>

              <button
                onClick={this.handleCopy}
                className="btn-secondary"
                style={{
                  padding: '10px 20px',
                  fontSize: '0.85rem',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer'
                }}
              >
                {this.state.copied ? <Check size={16} style={{ color: '#34d399' }} /> : <Copy size={16} />}
                {this.state.copied ? 'Copied Details' : 'Copy Diagnostics'}
              </button>
            </div>

            <button
              onClick={this.handleFullReset}
              style={{
                marginTop: '16px',
                background: 'none',
                border: 'none',
                color: 'var(--text-subtle)',
                fontSize: '0.7rem',
                textDecoration: 'underline',
                cursor: 'pointer'
              }}
            >
              Still broken? Full reset (erases saved settings)
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
