import { useState, useEffect } from 'react';
import { Sparkles, Key, Bot, Wrench, ArrowLeft, ArrowRight, Check, ExternalLink, Loader, AlertTriangle, X, Library, Swords, Play } from 'lucide-react';
import { setAiConfig, getSavedAiConfig, OPENROUTER_BASE_URL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENROUTER_MODEL } from '../services/aiConfig';

// A short curated list shown before "show all models"
// Verified against the live OpenRouter model list — every id here resolves.
const OPENROUTER_SHORTLIST = [
  { id: 'google/gemini-3.8-flash', note: 'Fast, capable, the default' },
  { id: 'google/gemini-3.7-flash', note: 'The previous default, half the price' },
  { id: 'moonshotai/kimi-k3', note: 'Strong reasoning' },
  { id: 'deepseek/deepseek-v4-flash', note: 'Fast and inexpensive' },
  { id: 'anthropic/claude-sonnet-5', note: 'Excellent strategist' },
  { id: 'openai/gpt-5.2-mini', note: 'Solid all-rounder' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', note: 'Free tier' }
];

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
    blurb: 'One key for hundreds of models (Claude, GPT, Gemini, free Llama…). Pay-as-you-go with some free options.'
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
      { text: 'Copy the key that starts with "AIzaSy…" and paste it below.' }
    ],
    keyPlaceholder: 'AIzaSy…'
  },
  openrouter: {
    title: 'Get your OpenRouter API key',
    steps: [
      { text: 'Create an OpenRouter account (Google/GitHub sign-in works).', link: 'https://openrouter.ai/keys', linkText: 'openrouter.ai/keys' },
      { text: 'Click "Create Key", give it any name, and copy it.' },
      { text: 'Optional: add a few dollars of credit, or stick to the ":free" models below.' }
    ],
    keyPlaceholder: 'sk-or-v1-…'
  },
  custom: {
    title: 'Connect a custom OpenAI-compatible endpoint',
    steps: [
      { text: 'Ollama: run "ollama serve" and use http://localhost:11434/v1 (set OLLAMA_ORIGINS=* if the connection is blocked).' },
      { text: 'LM Studio: start the local server (default http://localhost:1234/v1) and enable CORS in its server settings.' },
      { text: 'Enter the base URL and model name below. An API key is only needed if your endpoint requires one.' }
    ],
    keyPlaceholder: 'API key (optional for local servers)'
  }
};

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
  const [modelList, setModelList] = useState(null);
  const [showAllModels, setShowAllModels] = useState(false);
  const [testState, setTestState] = useState({ status: 'idle', message: '' }); // idle | testing | ok | fail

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
      setModel(saved.model || '');
      setStep('connect');
      // A previously validated config shows as connected, so Save is reachable
      // without forcing another round-trip just to change the model.
      setTestState(saved.validatedAt
        ? { status: 'ok', message: 'Using your saved connection. Re-test if you change the key or model.' }
        : { status: 'idle', message: '' });
    }, 0);
    return () => clearTimeout(id);
  }, [isOpen]);

  // Load the OpenRouter public model list once the provider is picked
  useEffect(() => {
    if (provider === 'openrouter' && modelList === null) {
      fetch(`${OPENROUTER_BASE_URL}/models`)
        .then(r => r.json())
        .then(data => setModelList((data?.data || []).map(m => m.id).sort()))
        .catch(() => setModelList([]));
    }
  }, [provider, modelList]);

  if (!isOpen) return null;

  const choose = (id) => {
    if (id === 'practice') {
      const config = setAiConfig({ provider: 'practice', apiKey: '', baseUrl: '', model: '', validatedAt: new Date().toISOString() });
      onSave(config);
      if (firstRun) { setProvider('practice'); setStep('done'); return; }
      onClose();
      return;
    }
    setProvider(id);
    setModel(id === 'gemini' ? DEFAULT_GEMINI_MODEL : id === 'openrouter' ? DEFAULT_OPENROUTER_MODEL : '');
    setBaseUrl(id === 'openrouter' ? OPENROUTER_BASE_URL : '');
    setApiKey('');
    setTestState({ status: 'idle', message: '' });
    setStep('connect');
  };

  const runTest = async () => {
    setTestState({ status: 'testing', message: 'Contacting the model…' });
    try {
      let reply = '';
      if (provider === 'gemini') {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model || DEFAULT_GEMINI_MODEL}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with exactly: READY' }] }] })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
        const data = await response.json();
        reply = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else {
        // Match the headers gameplay actually sends, so the test exercises the
        // real request rather than a simplified one.
        const headers = { 'Content-Type': 'application/json' };
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        headers['HTTP-Referer'] = 'https://chucklemagic.com';
        headers['X-Title'] = 'ChuckleMagic';
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers,
          // NO max_tokens. This used to cap at 20, which a REASONING model
          // spends entirely on reasoning tokens before emitting any content —
          // the reply came back HTTP 200 with `content: null` and
          // finish_reason "length". The test then failed, and because Save is
          // gated on a passing test, the key could never be saved either.
          // Both reported symptoms, one cause.
          body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with exactly: READY' }] })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
        const data = await response.json();
        const choice = data.choices?.[0];
        if (!choice) {
          throw new Error(`The provider returned no choices: ${JSON.stringify(data).slice(0, 200)}`);
        }
        reply = choice.message?.content || '';
        // A reasoning model may put everything in `reasoning` and leave
        // content empty. Credentials and model access are still proven, which
        // is what this test is actually for.
        if (!reply && choice.message?.reasoning) {
          setTestState({
            status: 'ok',
            message: `Connected! (${model} replied with reasoning only — that is normal for a reasoning model.)`
          });
          return;
        }
      }
      if (!reply) throw new Error('The model returned an empty response.');
      setTestState({ status: 'ok', message: `Connected! The model replied: "${reply.trim().slice(0, 60)}"` });
    } catch (err) {
      setTestState({ status: 'fail', message: err.message });
    }
  };

  const handleSave = () => {
    const config = setAiConfig({
      provider,
      apiKey,
      baseUrl: provider === 'gemini' ? '' : (baseUrl || OPENROUTER_BASE_URL),
      model,
      validatedAt: new Date().toISOString()
    });
    onSave(config);
    if (firstRun) { setStep('done'); return; }
    onClose();
  };

  const guide = GUIDES[provider];
  const canTest = provider === 'gemini'
    ? apiKey.length > 10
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
                  <input style={inputStyle} value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="http://localhost:11434/v1" />
                  <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                    <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.65rem' }} onClick={() => { setBaseUrl('http://localhost:11434/v1'); setModel('llama3.2'); }}>Ollama preset</button>
                    <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '0.65rem' }} onClick={() => { setBaseUrl('http://localhost:1234/v1'); setModel(''); }}>LM Studio preset</button>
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
                    onChange={e => { setApiKey(e.target.value.trim()); setTestState({ status: 'idle', message: '' }); }}
                    placeholder={guide.keyPlaceholder}
                  />
                  <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.7rem' }} onClick={() => setShowKey(v => !v)}>
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {provider === 'openrouter' && (
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MODEL</label>
                  {!showAllModels ? (
                    <>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {OPENROUTER_SHORTLIST.map(m => (
                          <button
                            key={m.id}
                            onClick={() => { setModel(m.id); setTestState({ status: 'idle', message: '' }); }}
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
                      <button
                        onClick={() => setShowAllModels(true)}
                        style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.7rem', cursor: 'pointer', marginTop: '6px', textDecoration: 'underline' }}
                      >
                        Show all models {modelList ? `(${modelList.length})` : ''}
                      </button>
                    </>
                  ) : (
                    <select
                      style={{ ...inputStyle, fontFamily: 'monospace' }}
                      value={model}
                      onChange={e => { setModel(e.target.value); setTestState({ status: 'idle', message: '' }); }}
                    >
                      {(modelList || []).map(id => <option key={id} value={id}>{id}</option>)}
                    </select>
                  )}
                </div>
              )}

              {provider === 'custom' && (
                <div>
                  <label style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>MODEL NAME</label>
                  <input style={inputStyle} value={model} onChange={e => setModel(e.target.value)} placeholder="e.g. llama3.2 or qwen2.5:14b" />
                </div>
              )}

              {/* Test + result */}
              {testState.status !== 'idle' && (
                <div style={{
                  padding: '10px 12px', borderRadius: '8px', fontSize: '0.75rem',
                  backgroundColor: testState.status === 'ok' ? 'rgba(52, 211, 153, 0.08)' : testState.status === 'fail' ? 'rgba(244, 63, 94, 0.08)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${testState.status === 'ok' ? 'rgba(52, 211, 153, 0.3)' : testState.status === 'fail' ? 'rgba(244, 63, 94, 0.3)' : 'rgba(255,255,255,0.1)'}`,
                  color: testState.status === 'ok' ? '#34d399' : testState.status === 'fail' ? '#fda4af' : 'var(--text-soft)',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                  {testState.status === 'testing' ? <Loader size={13} className="spin" /> : testState.status === 'ok' ? <Check size={13} /> : <AlertTriangle size={13} />}
                  <span style={{ wordBreak: 'break-word' }}>{testState.message}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '4px' }}>
                <button
                  onClick={runTest}
                  disabled={!canTest || testState.status === 'testing'}
                  className="btn-secondary"
                  style={{ padding: '10px 18px', fontSize: '0.8rem', opacity: canTest ? 1 : 0.4, cursor: canTest ? 'pointer' : 'not-allowed' }}
                >
                  Test Connection
                </button>
                <button
                  onClick={handleSave}
                  disabled={testState.status !== 'ok'}
                  className="btn-premium"
                  title={testState.status !== 'ok' ? 'Run a successful connection test first' : ''}
                  style={{
                    padding: '10px 20px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px',
                    opacity: testState.status === 'ok' ? 1 : 0.4, cursor: testState.status === 'ok' ? 'pointer' : 'not-allowed'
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
