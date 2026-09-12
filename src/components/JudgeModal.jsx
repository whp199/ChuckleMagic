import { useState } from 'react';
import { Scale, RotateCcw, X, MessageSquare, AlertTriangle, Sparkles, BookOpen } from 'lucide-react';
import { queryAiJudge } from '../services/gemini';

export default function JudgeModal({ isOpen, onClose, gameState, apiKey, onApplyCorrection }) {
  const [playerQuestion, setPlayerQuestion] = useState('');
  const [isAuditing, setIsAuditing] = useState(false);
  const [rulingResult, setRulingResult] = useState(null);
  const [error, setError] = useState(null);

  if (!isOpen || !gameState) return null;

  const recentLogs = gameState.logHistory || [];
  const logsToAudit = recentLogs.slice(-10);

  const quickQueries = [
    { text: "Can a tapped creature block?", label: "Blocking Rules" },
    { text: "Did the AI declare combat attackers/blockers legally?", label: "Combat Check" },
    { text: "The AI cast a spell or played a land illegally, check rules.", label: "Illegal Play Check" },
    { text: "Explain how summoning sickness affects the current battlefield.", label: "Summoning Sickness" },
    { text: "Can I undo my last action? I misplayed a card or tapped wrong land.", label: "Request Rollback" },
  ];

  const handleCallJudge = async (questionText) => {
    const queryText = questionText || playerQuestion;
    if (!queryText.trim()) return;

    setIsAuditing(true);
    setError(null);
    setRulingResult(null);

    try {
      const response = await queryAiJudge(apiKey, gameState, recentLogs, queryText);
      setRulingResult(response);
    } catch (err) {
      console.error(err);
      setError(err.message || "The Judge was unable to connect to the rules library. Please check your API key.");
    } finally {
      setIsAuditing(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(5, 2, 10, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '20px',
      boxSizing: 'border-box'
    }}>
      {/* Modal Card */}
      <div className="glass-panel" style={{
        width: '100%',
        maxWidth: '750px',
        maxHeight: '90vh',
        backgroundColor: 'rgba(18, 12, 28, 0.95)',
        border: '1px solid rgba(245, 158, 11, 0.3)',
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 30px rgba(245, 158, 11, 0.1)',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        animation: 'fadeIn 0.3s ease-out'
      }}>
        
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid rgba(245, 158, 11, 0.15)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'linear-gradient(90deg, rgba(245, 158, 11, 0.1) 0%, rgba(0,0,0,0) 100%)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              backgroundColor: 'rgba(245, 158, 11, 0.15)',
              padding: '8px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              boxShadow: '0 0 10px rgba(245, 158, 11, 0.2)'
            }}>
              <Scale size={20} style={{ color: '#fbbf24' }} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#fbbf24', letterSpacing: '0.03em' }}>
                AI COURT: L3 TOURNAMENT JUDGE
              </h3>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Neutral Rules Arbitrator & Action Auditor
              </span>
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '6px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'white'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94a3b8'; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{
          padding: '20px',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}>
          
          {/* Audit Logs Board */}
          <div style={{
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            borderRadius: '8px',
            padding: '12px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
              <BookOpen size={13} style={{ color: '#a78bfa' }} />
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#a78bfa', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Recent Tabletop Actions (Audited Log)
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '100px', overflowY: 'auto', paddingRight: '4px' }}>
              {logsToAudit.map((log, i) => (
                <div key={i} style={{ 
                  fontSize: '0.68rem', 
                  fontFamily: 'monospace', 
                  color: log.startsWith('System:') ? '#fbbf24' : log.startsWith('Combat:') ? '#f87171' : 'var(--text-soft)',
                  opacity: 0.85
                }}>
                  {log}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Click Questions */}
          <div>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#fbbf24', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', marginBottom: '8px' }}>
              Quick Rules Consultation Topics
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {quickQueries.map((q, idx) => (
                <button
                  key={idx}
                  disabled={isAuditing}
                  onClick={() => {
                    setPlayerQuestion(q.text);
                    handleCallJudge(q.text);
                  }}
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.05)',
                    border: '1px solid rgba(245, 158, 11, 0.15)',
                    color: '#fef08a',
                    fontSize: '0.68rem',
                    padding: '6px 12px',
                    borderRadius: '20px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    fontWeight: 600
                  }}
                  onMouseEnter={(e) => {
                    if (!isAuditing) {
                      e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.15)';
                      e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.4)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isAuditing) {
                      e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.05)';
                      e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.15)';
                    }
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Question Area */}
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
              <MessageSquare size={13} style={{ color: '#fbbf24' }} />
              Custom Inquiry to the AI Judge
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <textarea
                value={playerQuestion}
                onChange={(e) => setPlayerQuestion(e.target.value)}
                placeholder="Ask the Judge about any MTG mechanics, check card interactions, or describe an illegal move to request a rollback..."
                disabled={isAuditing}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(0,0,0,0.5)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  color: 'white',
                  fontSize: '0.75rem',
                  height: '60px',
                  resize: 'none',
                  outline: 'none',
                  fontFamily: 'inherit'
                }}
              />
              <button
                onClick={() => handleCallJudge()}
                disabled={isAuditing || !playerQuestion.trim()}
                style={{
                  backgroundColor: isAuditing || !playerQuestion.trim() ? 'rgba(245, 158, 11, 0.15)' : '#fbbf24',
                  color: isAuditing || !playerQuestion.trim() ? 'var(--text-secondary)' : '#0c0812',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0 16px',
                  cursor: isAuditing || !playerQuestion.trim() ? 'not-allowed' : 'pointer',
                  fontWeight: 800,
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                  boxShadow: isAuditing || !playerQuestion.trim() ? 'none' : '0 4px 12px rgba(245, 158, 11, 0.25)'
                }}
              >
                {isAuditing ? (
                  <>Auditing...</>
                ) : (
                  <>
                    <Scale size={14} />
                    Call Judge
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Loading Audit State */}
          {isAuditing && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '30px 10px',
              gap: '12px'
            }}>
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <Scale size={42} style={{ color: '#fbbf24', animation: 'pulse 1.5s infinite ease-in-out' }} />
                <Sparkles size={16} style={{ color: '#a78bfa', position: 'absolute', top: -5, right: -5, animation: 'spin 4s linear infinite' }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: 'white', letterSpacing: '0.02em' }}>
                  Auditing Match History & Game State...
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Consulting Comprehensive Rules (CR) and Magic Tournament Rules (MTR)...
                </div>
              </div>
              {/* Progress bar animation */}
              <div style={{
                width: '200px',
                height: '4px',
                backgroundColor: 'rgba(255,255,255,0.05)',
                borderRadius: '2px',
                overflow: 'hidden',
                marginTop: '6px'
              }}>
                <div style={{
                  height: '100%',
                  width: '50%',
                  backgroundColor: '#fbbf24',
                  borderRadius: '2px',
                  animation: 'loading-bar 1.5s infinite ease-in-out'
                }} />
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}>
              <AlertTriangle size={16} style={{ color: '#f87171', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <h4 style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: '#f87171' }}>Judge Consultation Error</h4>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.7rem', color: 'var(--text-soft)', lineHeight: '1.4' }}>{error}</p>
              </div>
            </div>
          )}

          {/* Ruling Result Output */}
          {rulingResult && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              animation: 'slideUp 0.3s ease-out'
            }}>
              
              {/* Judge Announcement Speech Bubble */}
              <div style={{
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                borderLeft: '4px solid #fbbf24',
                borderRadius: '4px 8px 8px 4px',
                padding: '12px',
                fontStyle: 'italic',
                fontSize: '0.75rem',
                color: '#fef08a',
                lineHeight: '1.4',
                position: 'relative'
              }}>
                <span style={{
                  position: 'absolute',
                  top: '-8px',
                  left: '12px',
                  backgroundColor: '#fbbf24',
                  color: '#0c0812',
                  fontSize: '0.55rem',
                  fontWeight: 900,
                  padding: '1px 6px',
                  borderRadius: '3px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  fontStyle: 'normal'
                }}>
                  📢 Announcement
                </span>
                "{rulingResult.dialogue}"
              </div>

              {/* Rules Explanation Block */}
              <div style={{
                backgroundColor: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.05)',
                borderRadius: '8px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Scale size={14} style={{ color: '#fbbf24' }} />
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'white', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Official Ruling
                  </span>
                </div>
                <p style={{
                  margin: 0,
                  fontSize: '0.75rem',
                  color: 'var(--text-primary)',
                  lineHeight: '1.5',
                  whiteSpace: 'pre-wrap'
                }}>
                  {rulingResult.ruling}
                </p>
                {rulingResult.explanation && (
                  <div style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-secondary)',
                    borderTop: '1px solid rgba(255,255,255,0.05)',
                    paddingTop: '8px',
                    marginTop: '4px'
                  }}>
                    <strong style={{ color: 'var(--text-soft)' }}>Judge's Notes:</strong> {rulingResult.explanation}
                  </div>
                )}
              </div>

              {/* Correction Proposal */}
              {rulingResult.shouldCorrectionOccur && rulingResult.undoSteps > 0 && (
                <div style={{
                  backgroundColor: 'rgba(167, 139, 250, 0.08)',
                  border: '1px solid rgba(167, 139, 250, 0.25)',
                  borderRadius: '8px',
                  padding: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px'
                }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <div style={{
                      backgroundColor: 'rgba(167, 139, 250, 0.15)',
                      padding: '8px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <RotateCcw size={16} style={{ color: '#c084fc' }} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.75rem', fontWeight: 800, color: '#c084fc' }}>
                        Proposed Game State Rewind
                      </h4>
                      <p style={{ margin: '2px 0 0 0', fontSize: '0.68rem', color: 'var(--text-soft)' }}>
                        Rewind the match by <strong style={{ color: '#fbbf24' }}>{rulingResult.undoSteps} step{rulingResult.undoSteps > 1 ? 's' : ''}</strong> of history.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onApplyCorrection(rulingResult.undoSteps);
                      onClose();
                    }}
                    style={{
                      backgroundColor: '#a78bfa',
                      color: '#0c0812',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontWeight: 800,
                      fontSize: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'all 0.2s',
                      boxShadow: '0 4px 12px rgba(167, 139, 250, 0.2)'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#c084fc'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#a78bfa'; }}
                  >
                    Apply Ruling & Rewind
                  </button>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 20px',
          borderTop: '1px solid rgba(255,255,255,0.05)',
          backgroundColor: 'rgba(0, 0, 0, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            Antigravity Tabletop Rules Arbitrator Engine v1.0
          </span>
          <button 
            onClick={onClose}
            style={{
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              padding: '6px 12px',
              color: 'white',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'; }}
          >
            Close Court
          </button>
        </div>

      </div>
      
      {/* Styles for dynamic modal keyframes */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.97); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes loading-bar {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}
