import { useState, useEffect, useRef } from 'react';
import { Sparkles, Key, Bot, Wrench, ArrowLeft, ArrowRight, Check, ExternalLink, Loader, AlertTriangle, X, Library, Swords, Play } from 'lucide-react';
import { setAiConfig, getSavedAiConfig, checkedBaseUrl, serverOf, OPENROUTER_BASE_URL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENROUTER_MODEL } from '../services/aiConfig';
import { listedModels, testAiConnection } from '../services/aiConnection';
import { findModel, GEMINI_SHORTLIST, modelNotice, offered, OPENROUTER_SHORTLIST } from '../services/aiModelList';

const PROVIDER_CARDS = [
  {
    id: 'gemini',
    icon: Sparkles,
    title: 'Google Gemini',
    badge: 'Recommended',
    blurb: 'Free API tier that covers a one-on-one game; a pod with three AI seats needs the paid tier, or Gemini through OpenRouter. Needs a Google account and ~3 minutes of setup.'
  },
  {
    id: 'openrouter',
    icon: Key,
    title: 'OpenRouter',
    badge: 'Most models',
    blurb: 'One key for hundreds of models (Claude, GPT, Gemini…). Pay as you go, or a free option with a daily limit.'
  },
  {
    id: 'practice',
    icon: Bot,
    title: 'Practice Mode',
    badge: 'No account',
    blurb: 'Play instantly against a built-in scripted opponent. No API key, no internet AI — great for learning the app.'
  },
  {
    id: 'custom',
    icon: Wrench,
    title: 'Advanced / Local',
    badge: 'Ollama, LM Studio',
    blurb: 'Point at any OpenAI-compatible endpoint, including local models via Ollama or LM Studio.'
  }
];

const GUIDES = {
  gemini: {
    title: 'Get your free Gemini API key',
    steps: [
      { text: 'Open Google AI Studio and sign in with any Google account.', link: 'https://aistudio.google.com/apikey', linkText: 'aistudio.google.com/apikey' },
      { text: 'Click "Create API key" (pick any project if asked).' },
      { text: 'Copy the whole key and paste it below.' }
    ],
    keyPlaceholder: 'Paste your Gemini API key'
  },
  openrouter: {
    title: 'Get your OpenRouter API key',
    steps: [
      { text: 'Create an OpenRouter account (Google/GitHub sign-in works).', link: 'https://openrouter.ai/keys', linkText: 'openrouter.ai/keys' },
      { text: 'Click "Create Key", give it any name, and copy it.' },
      { text: 'Optional: add a few dollars of credit, or choose "openrouter/free" below. With less than $10 of credit bought, free models stop at 50 requests a day, which is a short game.' }
    ],
    keyPlaceholder: 'sk-or-v1-…'
  },
  custom: {
    title: 'Connect a custom OpenAI-compatible endpoint',
    steps: [
      { text: 'Ollama: run "ollama serve" and use http://localhost:11434/v1 (set OLLAMA_ORIGINS=* if the connection is blocked).' },
      { text: 'Ollama gives a model only 4,096 tokens of context by default on a graphics card with less than 24 GB. A game needs more, and Ollama cuts the rest without saying so. Raise the context length to 32,000 or more in the Ollama app\'s settings, or start it with "OLLAMA_CONTEXT_LENGTH=32000 ollama serve".' },
      { text: 'LM Studio: start the local server (default http://localhost:1234/v1), enable CORS in its server settings, and load the model with a context length of 32,000 or more.' },
      { text: 'Enter the base URL and model name below. An API key is only needed if your endpoint requires one.' }
    ],
    keyPlaceholder: 'API key (optional for local servers)'
  }
};

// The model in use is always on the list, so a saved one is never hidden or
// replaced by looking at the setup.
const withChosen = (list, model) => (!model || findModel(list, model) ? list : [...list, { id: model, note: 'Your current model' }]);

// `firstRun` turns this from a settings dialog into the first-run wizard:
// a welcome panel in front and a short "here's the home screen" panel after
// the connection is saved. Same provider steps either way — there is only one
// setup flow to maintain, and the first-run path is the one most people see
// exactly once.
export default function SetupWizard({ isOpen, onClose, onSave, firstRun = false }) {
  const [step, setStep] = useState(firstRun ? 'welcome' : 'choose'); // welcome | choose | connect | done
  const [provider, setProvider] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState(OPENROUTER_BASE_URL);
  const [model, setModel] = useState('');
  // What the provider lists: [{ id, expires }], or null while it is not known.
  const [modelList, setModelList] = useState(null);
  const [showAllModels, setShowAllModels] = useState(false);
  const [testState, setTestState] = useState({ status: 'idle', message: '' }); // idle | testing | ok | fail
  const testRef = useRef(null);
  // The server the key was typed for or has been sent to. A key goes to no other.
  const keyServerRef = useRef(null);
  const [savedCheck, setSavedCheck] = useState(null);

  // Hydrate from the saved config whenever the wizard opens.
  //
  // Without this every field started blank, so a configured user reopening the
  // wizard saw an empty API key and concluded it had not been saved — it had,
  // in localStorage under `ai_config`. Worse, saving from that blank form
  // would have overwritten the real key with ''.
  useEffect(() => {
    if (!isOpen) return;
    // 0.7.16 — the SAVED config, not the gameplay one. A session practice
    // fallback makes `getAiConfig()` report 'practice', which this line returns
    // early on — leaving a blank form whose Save would overwrite the real API
    // key with '', exactly as the comment above warns.
    const saved = getSavedAiConfig();
    if (!saved || !saved.provider || saved.provider === 'practice') return;
    // Deferred a tick: setting state synchronously inside an effect cascades
    // renders, and eslint's react-hooks rule flags it.
    const id = setTimeout(() => {
      setProvider(saved.provider);
      setApiKey(saved.apiKey || '');
      setBaseUrl(saved.baseUrl || (saved.provider === 'openrouter' ? OPENROUTER_BASE_URL : ''));
      keyServerRef.current = serverOf(saved.baseUrl);
      setModel(saved.model || '');
      setStep('connect');
      // A previously validated config shows as connected, so Save is reachable
      // without forcing another round-trip just to change the model.
      setTestState(saved.validatedAt
        ? { status: 'ok', saved: true, message: 'Using your saved connection. Re-test if you change the key or model.' }
        : { status: 'idle', message: '' });
    }, 0);
    return () => clearTimeout(id);
  }, [isOpen]);

  // OpenRouter's public model list, once the provider is picked. No key goes with it.
  useEffect(() => {
    if (!isOpen || provider !== 'openrouter') return;
    const controller = new AbortController();
    listedModels({ provider: 'openrouter' }, controller.signal).then(models => { if (!controller.signal.aborted) setModelList(models); });
    return () => controller.abort();
  }, [isOpen, provider]);

  // 0.101: whether Google or a custom endpoint still has the SAVED model.
  // Asked of the saved connection only, never of a half-typed one.
  useEffect(() => {
    const saved = isOpen ? getSavedAiConfig() : null;
    if (!['gemini', 'custom'].includes(saved?.provider) || !saved.model) return;
    const controller = new AbortController();
    listedModels(saved, controller.signal).then(models => { if (!controller.signal.aborted) setSavedCheck({ provider: saved.provider, baseUrl: saved.baseUrl, model: saved.model, models }); });
    return () => controller.abort();
  }, [isOpen]);

  // A test speaks for the fields it was started with, so it ends with the wizard.
  useEffect(() => () => {
    testRef.current?.abort();
    setTestState(prev => (prev.status === 'testing' ? { status: 'idle', message: '' } : prev));
  }, [isOpen]);

  if (!isOpen) return null;

  const savedIsShown = savedCheck?.provider === provider && savedCheck.model === model && (provider !== 'custom' || savedCheck.baseUrl === baseUrl);
  const notice = modelNotice({ provider, model, models: provider === 'openrouter' ? modelList : savedIsShown ? savedCheck.models : null });
  // A connection that passed a test once is not connected to a model that has gone.
  const test = testState.saved && notice?.gone ? { status: 'idle', message: '' } : testState;

  // Every change to a field ends the test that was about the old value.
  const edit = (change) => {
    testRef.current?.abort();
    setTestState({ status: 'idle', message: '' });
    change();
  };

  const changeAddress = (address) => {
    setBaseUrl(address);
    if (keyServerRef.current && serverOf(address) !== keyServerRef.current) { setApiKey(''); keyServerRef.current = null; }
  };
  const changeKey = (key) => {
    setApiKey(key);
    keyServerRef.current = key ? serverOf(baseUrl) : null;
  };

  const choose = (id) => {
    if (id === 'practice') {
      const config = setAiConfig({ provider: 'practice', apiKey: '', baseUrl: '', model: '', validatedAt: new Date().toISOString() });
      onSave(config);
      if (firstRun) { setProvider('practice'); setStep('done'); return; }
      onClose();
      return;
    }
    testRef.current?.abort();
    setProvider(id);
    setModel(id === 'gemini' ? DEFAULT_GEMINI_MODEL : id === 'openrouter' ? DEFAULT_OPENROUTER_MODEL : '');
    setBaseUrl(id === 'openrouter' ? OPENROUTER_BASE_URL : '');
    changeKey('');
    setTestState({ status: 'idle', message: '' });
    setStep('connect');
  };

  const runTest = async () => {
    testRef.current?.abort();
    const controller = new AbortController();
    testRef.current = controller;
    setTestState({ status: 'testing', message: 'Contacting the model…' });
    const finish = (state) => { if (!controller.signal.aborted) setTestState(state); };
    try {
      const address = provider === 'gemini' ? '' : provider === 'custom' ? checkedBaseUrl(baseUrl) : baseUrl;
      if (apiKey) keyServerRef.current = serverOf(address);
      finish({ status: 'ok', message: await testAiConnection({ provider, apiKey, baseUrl: address, model }, controller.signal) });
    } catch (err) {
      finish({ status: 'fail', message: err.message });
    }
  };

  const handleSave = () => {
    let address = provider === 'gemini' ? '' : (baseUrl || OPENROUTER_BASE_URL);
    // A connection saved by an older version may hold an address that is refused now.
    try { if (provider === 'custom') address = checkedBaseUrl(address); } catch (err) { setTestState({ status: 'fail', message: err.message }); return; }
    const config = setAiConfig({
      provider,
      apiKey,
      baseUrl: address,
      model,
      validatedAt: new Date().toISOString()
    });
    onSave(config);
    if (firstRun) { setStep('done'); return; }
    onClose();
  };

  const guide = GUIDES[provider];
  const shortlist = provider === 'openrouter' ? withChosen(offered(OPENROUTER_SHORTLIST, modelList), model)
    : provider === 'gemini' ? withChosen(GEMINI_SHORTLIST, model) : null;
  const canTest = provider === 'gemini'
    ? Boolean(model && apiKey.length > 10)
    : Boolean(model && (provider !== 'openrouter' || apiKey) && (provider !== 'custom' || baseUrl));

  const inputStyle = {
    width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '10px',
    border: '1px solid rgba(139, 92, 246, 0.35)', backgroundColor: 'rgba(0,0,0,0.45)',
    color: 'white', fontSize: '0.85rem', outline: 'none'
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 500,
      backgroundColor: 'rgba(7, 5, 12, 0.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
    }}>
      <div className="glass-panel" style={{
        width: 'min(680px, 94vw)', maxHeight: '90vh', overflowY: 'auto',
        padding: '30px', borderRadius: '16px', border: '1px solid rgba(139, 92, 246, 0.35)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '10px' }}>
            {step === 'connect' && (
              <button onClick={() => setStep('choose')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex' }}>
                <ArrowLeft size={18} />
              </button>
            )}
            {step === 'welcome'
              ? 'Welcome to ChuckleMagic'
              : step === 'done'
                ? "You're ready to play"
                : step === 'choose'
                  ? 'Choose your AI opponent'
                  : PROVIDER_CARDS.find(p => p.id === provider)?.title}
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        {step === 'welcome' && (
          <>
            <p style={{ color: 'var(--text-soft)', fontSize: '0.9rem', lineHeight: 1.6, margin: '10px 0 18px 0' }}>
              Playtest your deck against an AI opponent that plays lands, casts spells, attacks,
              blocks and talks back. Two minutes of setup and you&apos;re testing.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
              {[
                { icon: Key, title: 'Connect an AI', body: 'The opponent is powered by a model you choose. Google Gemini has a free tier that covers a one-on-one game (a pod with three AI seats needs the paid tier or OpenRouter), or use the built-in Practice opponent with no account at all.' },
                { icon: Library, title: 'Pick your deck', body: 'Paste any decklist — one card per line — or start from a built-in deck. Everything you play lands in your deck box for next time.' },
                { icon: Swords, title: 'Pick your opponent', body: 'Choose the planeswalker you want to face. Each one plays and talks differently. Then hit Start match.' }
              ].map(({ icon: Icon, title, body }, i) => (
                <div key={title} style={{
                  display: 'flex', gap: '12px', alignItems: 'flex-start',
                  padding: '12px 14px', borderRadius: '12px',
                  background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.16)'
                }}>
                  <span style={{
                    width: '26px', height: '26px', borderRadius: '50%', flexShrink: 0,
                    background: 'rgba(139, 92, 246, 0.18)', color: '#c084fc',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: 'Outfit', fontWeight: 900, fontSize: '0.75rem'
                  }}>
                    {i + 1}
                  </span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-heading)' }}>
                      <Icon size={14} style={{ color: '#c084fc' }} />
                      {title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: '3px' }}>{body}</div>
                  </div>
                </div>
              ))}
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.72rem', lineHeight: 1.5, margin: '0 0 16px 0' }}>
              ChuckleMagic assumes you already know the rules — it enforces them,
              it doesn&apos;t teach them. Your API key is stored only on this computer and is sent
              only to the provider you pick.
            </p>

            <button onClick={() => setStep('choose')} className="btn-premium" style={{ width: '100%', padding: '12px', fontSize: '0.88rem', justifyContent: 'center', gap: '8px' }}>
              <ArrowRight size={16} />
              Set up my AI opponent
            </button>
          </>
        )}

        {step === 'done' && (
          <>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px', margin: '14px 0 16px 0',
              padding: '12px 14px', borderRadius: '12px',
              background: 'rgba(52, 211, 153, 0.08)', border: '1px solid rgba(52, 211, 153, 0.28)'
            }}>
              <Check size={16} style={{ color: '#34d399', flexShrink: 0 }} />
              <span style={{ fontSize: '0.82rem', color: '#a7f3d0' }}>
                Connected — {PROVIDER_CARDS.find(p => p.id === provider)?.title || 'your AI opponent'} is
                ready. You can change this any time from <strong>AI setup</strong> in the top-right corner.
              </span>
            </div>

            <p style={{ color: 'var(--text-soft)', fontSize: '0.85rem', margin: '0 0 12px 0', fontWeight: 600 }}>
              What you&apos;ll see next:
            </p>
            <ul style={{ margin: '0 0 18px 0', paddingLeft: '18px', color: 'var(--text-secondary)', fontSize: '0.79rem', lineHeight: 1.75 }}>
              <li><strong style={{ color: 'var(--text-primary)' }}>Your deck</strong>, on the left — open the deck box to paste a list or pick a saved one, then choose your commander right there.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Your opponent</strong>, on the right — pick a planeswalker, and give them a deck the same way.</li>
              <li><strong style={{ color: 'var(--text-primary)' }}>Start match</strong>, bottom right, once both decks are loaded.</li>
              <li>In game: double-click a card in hand to play it, use the phase ribbon to move through your turn, and talk to your opponent in <strong style={{ color: 'var(--text-primary)' }}>Table Talk</strong>.</li>
            </ul>

            <button onClick={onClose} className="btn-premium" style={{ width: '100%', padding: '12px', fontSize: '0.88rem', justifyContent: 'center', gap: '8px' }}>
              <Play size={16} />
              Let&apos;s play
            </button>
          </>
        )}

        {step === 'choose' && (
          <>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '0 0 20px 0' }}>
              ChuckleMagic's opponent is powered by an AI model. Pick how you'd like to connect —
              you can change this any time.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {PROVIDER_CARDS.map(card => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    onClick={() => choose(card.id)}
                    style={{
                      textAlign: 'left', padding: '16px', borderRadius: '12px', cursor: 'pointer',
                      border: '1px solid rgba(139, 92, 246, 0.25)',
                      background: 'rgba(139, 92, 246, 0.06)',
                      color: 'white', display: 'flex', flexDirection: 'column', gap: '8px'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.95rem' }}>
                      <Icon size={16} style={{ color: '#c084fc' }} />
                      {card.title}
                      <span style={{
                        marginLeft: 'auto', fontSize: '0.58rem', fontWeight: 700,
                        color: '#34d399', border: '1px solid rgba(52, 211, 153, 0.35)',
                        padding: '2px 6px', borderRadius: '20px', whiteSpace: 'nowrap'
                      }}>
                        {card.badge}
                      </span>
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>{card.blurb}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 'connect' && guide && (
          <>
            {/* Guided key acquisition */}
            <div style={{
              backgroundColor: 'rgba(139, 92, 246, 0.07)', border: '1px solid rgba(139, 92, 246, 0.2)',
              borderRadius: '12px', padding: '14px 16px', margin: '14px 0 18px 0'
            }}>
              <div style={{ fontWeight: 800, color: '#c084fc', fontSize: '0.8rem', marginBottom: '8px' }}>{guide.title}</div>
              <ol style={{ margin: 0, paddingLeft: '18px', color: 'var(--text-soft)', fontSize: '0.78rem', lineHeight: 1.7 }}>
                {guide.steps.map((s, i) => (
                  <li key={i}>
                    {s.text}{' '}
                    {s.link && (
                      <a href={s.link} target="_blank" rel="noreferrer" style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        {s.linkText} <ExternalLink size={10} />
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            </div>

            {/* Connection fields */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {provider === 'custom' && (
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>BASE URL</label>
                  <input style={inputStyle} value={baseUrl} onChange={e => edit(() => changeAddress(e.target.value))} placeholder="http://localhost:11434/v1" />
                  <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                    <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.65rem' }} onClick={() => edit(() => { changeAddress('http://localhost:11434/v1'); setModel('llama3.2'); })}>Ollama preset</button>
                    <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.65rem' }} onClick={() => edit(() => { changeAddress('http://localhost:1234/v1'); setModel(''); })}>LM Studio preset</button>
                  </div>
                </div>
              )}

              <div>
                <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>API KEY</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    style={{ ...inputStyle, flex: 1 }}
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={e => edit(() => changeKey(e.target.value.trim()))}
                    placeholder={guide.keyPlaceholder}
                  />
                  <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.7rem' }} onClick={() => setShowKey(v => !v)}>
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {shortlist && (
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MODEL</label>
                  {provider === 'gemini' || !showAllModels ? (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {shortlist.map(m => (
                          <button
                            key={m.id}
                            onClick={() => edit(() => setModel(m.id))}
                            style={{
                              textAlign: 'left', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer',
                              border: model === m.id ? '1.5px solid #a78bfa' : '1px solid rgba(255,255,255,0.1)',
                              background: model === m.id ? 'rgba(139, 92, 246, 0.22)' : 'rgba(255,255,255,0.03)',
                              color: 'white', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between'
                            }}
                          >
                            <span style={{ fontFamily: 'monospace' }}>{m.id}</span>
                            <span style={{ color: 'var(--text-muted)' }}>{m.note}</span>
                          </button>
                        ))}
                      </div>
                      {provider === 'openrouter' && <button
                        onClick={() => setShowAllModels(true)}
                        style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.7rem', cursor: 'pointer', marginTop: '6px', textDecoration: 'underline' }}
                      >
                        Show all models {modelList ? `(${modelList.length})` : ''}
                      </button>}
                    </>
                  ) : (
                    <select
                      style={{ ...inputStyle, fontFamily: 'monospace' }}
                      value={model}
                      onChange={e => edit(() => setModel(e.target.value))}
                    >
                      {/* Without its own option the select would show the first model as if it were chosen. */}
                      {!(modelList || []).some(m => m.id === model) && <option value={model}>{notice?.gone ? `${model} (no longer available)` : model}</option>}
                      {(modelList || []).map(({ id }) => <option key={id} value={id}>{id}</option>)}
                    </select>
                  )}
                </div>
              )}

              {provider === 'custom' && (
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MODEL NAME</label>
                  <input style={inputStyle} value={model} onChange={e => edit(() => setModel(e.target.value))} placeholder="e.g. llama3.2 or qwen2.5:14b" />
                </div>
              )}

              {notice && (
                <div role="note" style={{
                  padding: '10px 12px', borderRadius: '8px', fontSize: '0.75rem',
                  backgroundColor: 'rgba(251, 191, 36, 0.08)', border: '1px solid rgba(251, 191, 36, 0.3)', color: '#fcd34d',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                  <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                  <span style={{ wordBreak: 'break-word' }}>{notice.text}</span>
                </div>
              )}

              {/* Test + result */}
              {test.status !== 'idle' && (
                <div style={{
                  padding: '10px 12px', borderRadius: '8px', fontSize: '0.75rem',
                  backgroundColor: test.status === 'ok' ? 'rgba(52, 211, 153, 0.08)' : test.status === 'fail' ? 'rgba(244, 63, 94, 0.08)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${test.status === 'ok' ? 'rgba(52, 211, 153, 0.3)' : test.status === 'fail' ? 'rgba(244, 63, 94, 0.3)' : 'rgba(255,255,255,0.1)'}`,
                  color: test.status === 'ok' ? '#34d399' : test.status === 'fail' ? '#fda4af' : 'var(--text-soft)',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                  {test.status === 'testing' ? <Loader size={13} className="spin" /> : test.status === 'ok' ? <Check size={13} /> : <AlertTriangle size={13} />}
                  <span style={{ wordBreak: 'break-word' }}>{test.message}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
                <button
                  onClick={runTest}
                  disabled={!canTest || test.status === 'testing'}
                  className="btn-secondary"
                  style={{ padding: '10px 18px', fontSize: '0.8rem', opacity: canTest ? 1 : 0.4, cursor: canTest ? 'pointer' : 'not-allowed' }}
                >
                  Test Connection
                </button>
                <button
                  onClick={handleSave}
                  disabled={test.status !== 'ok'}
                  className="btn-premium"
                  title={test.status !== 'ok' ? 'Run a successful connection test first' : ''}
                  style={{
                    padding: '10px 20px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px',
                    opacity: test.status === 'ok' ? 1 : 0.4, cursor: test.status === 'ok' ? 'pointer' : 'not-allowed'
                  }}
                >
                  <ArrowRight size={14} />
                  Save & Enter Arena
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
