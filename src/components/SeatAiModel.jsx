import { useEffect, useRef, useState } from 'react';
import { Cpu, X } from 'lucide-react';
import { aiModelLabel, normalizeSeatAiOverride, resolveSeatAiConfig, serverOf, OPENROUTER_BASE_URL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENROUTER_MODEL } from '../services/aiConfig';
import { discoverAiModels, testAiConnection } from '../services/aiConnection';
import { modelNotice } from '../services/aiModelList';
import './SeatAiModel.css';

const SEAT_LABELS = { player: 'YOUR SEAT', ai: 'OPPONENT 1', ai2: 'OPPONENT 2', ai3: 'OPPONENT 3' };

export function SeatAiModelButton({ seat, name, config, override, onClick }) {
  return <button type="button" className="seat-ai-model" data-cm-model-seat={seat} onClick={onClick} aria-label={`Choose AI model for ${name}`}>
    <Cpu size={16} aria-hidden="true" />
    <span><span className="seat-ai-model-caption">{override ? 'Seat model' : 'Default model'}</span>
      <strong title={aiModelLabel(config)}>{aiModelLabel(config)}</strong></span>
    <span className="seat-ai-model-change">Change</span>
  </button>;
}

export default function SeatAiModelDialog({ seat, name, defaults, override, onSave, onClose }) {
  const dialogRef = useRef(null);
  const requestRef = useRef(null);
  const [mode, setMode] = useState(override?.mode || 'default');
  const [model, setModel] = useState(override?.model || defaults?.model || '');
  const [connection, setConnection] = useState(() => override?.config || (defaults?.provider && defaults.provider !== 'practice' ? { ...defaults } : {
    provider: 'custom', baseUrl: 'http://localhost:11434/v1', apiKey: '', model: ''
  }));
  // The server the key was typed for or has been sent to. A key goes to no other.
  const keyServerRef = useRef(serverOf(connection.baseUrl));
  const [models, setModels] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [showKey, setShowKey] = useState(false);
  useEffect(() => {
    dialogRef.current.showModal();
    return () => { requestRef.current?.abort(); };
  }, []);

  const canInheritModel = defaults && defaults.provider !== 'practice';
  const draft = () => {
    if (mode === 'model' && !canInheritModel) throw new Error('Connect a default provider in AI setup, or choose a separate connection.');
    return normalizeSeatAiOverride(mode === 'connection' ? { mode, config: connection } : { mode, model });
  };
  const changed = (callback) => {
    requestRef.current?.abort(); requestRef.current = null;
    setBusy(false); setStatus(''); setError(''); setModels([]);
    callback();
  };
  const field = (key, value) => changed(() => setConnection(prev => ({ ...prev, [key]: value })));
  const changeAddress = baseUrl => changed(() => {
    const otherServer = keyServerRef.current && serverOf(baseUrl) !== keyServerRef.current;
    if (otherServer) keyServerRef.current = null;
    setConnection(prev => ({ ...prev, baseUrl, ...(otherServer ? { apiKey: '' } : {}) }));
  });
  const changeKey = apiKey => {
    keyServerRef.current = apiKey ? serverOf(connection.baseUrl) : null;
    field('apiKey', apiKey);
  };
  const chooseProvider = provider => changed(() => {
    keyServerRef.current = null;
    setConnection({
      provider, apiKey: '',
      baseUrl: provider === 'openrouter' ? OPENROUTER_BASE_URL : provider === 'custom' ? 'http://localhost:11434/v1' : '',
      model: provider === 'gemini' ? DEFAULT_GEMINI_MODEL : provider === 'openrouter' ? DEFAULT_OPENROUTER_MODEL : ''
    });
  });
  const request = async kind => {
    const controller = new AbortController();
    requestRef.current?.abort(); requestRef.current = controller;
    // Only the list needs a limit here. The test keeps the game's own, which
    // gives a local model three minutes: at 60 seconds a slow one failed the
    // test and then played.
    const timeout = kind === 'models' ? setTimeout(() => controller.abort(new Error('The connection timed out. Check that the server is running.')), 60_000) : null;
    setBusy(true); setStatus(''); setError('');
    try {
      // Discovery works before a model has been selected.
      const selection = kind === 'models'
        ? normalizeSeatAiOverride(mode === 'connection' ? { mode, config: { ...connection, model: connection.model || 'discovery' } } : { mode, model: model || 'discovery' })
        : draft();
      const config = resolveSeatAiConfig(defaults, selection);
      if (!config || config.provider === 'practice') throw new Error('Choose a connected provider first.');
      if (mode === 'connection' && config.apiKey) keyServerRef.current = serverOf(config.baseUrl);
      if (kind === 'models') {
        const list = await discoverAiModels(config, controller.signal);
        if (controller.signal.aborted) return;
        setModels(list);
        const notice = modelNotice({ provider: config.provider, model: (mode === 'connection' ? connection.model : model).trim(), models: list.map(id => ({ id, expires: null })) });
        setStatus(`${list.length ? `${list.length} models available. Type or choose a model ID below.` : 'No models listed. You can enter a model ID manually.'}${list.length && notice ? ` ${notice.text}` : ''}`);
      } else {
        const message = await testAiConnection(config, controller.signal);
        if (!controller.signal.aborted) setStatus(message);
      }
    } catch (err) {
      if (requestRef.current === controller) setError(controller.signal.aborted ? 'Connection test cancelled or timed out.' : err.message);
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === controller) setBusy(false);
    }
  };
  const effectiveProvider = mode === 'connection' ? connection.provider : defaults?.provider;
  const save = e => {
    e.preventDefault();
    try { onSave(draft()); onClose(); } catch (err) { setError(err.message); }
  };

  return <dialog ref={dialogRef} className="seat-ai-dialog" aria-labelledby="seat-ai-title" onCancel={onClose}>
    <form onSubmit={save}>
      <header><div><p>AI OPPONENT · {SEAT_LABELS[seat]}</p><h2 id="seat-ai-title">Model for {name}</h2></div>
        <button type="button" className="btn-secondary" onClick={onClose} aria-label="Close AI model settings"><X size={18} /></button></header>
      <div className="seat-ai-fields">
        <p>Give each planeswalker its own model for decisions and table talk.</p>
        <label>Connection
          <select value={mode} onChange={e => changed(() => setMode(e.target.value))} aria-label="Seat AI connection">
            <option value="default">Use table default — {aiModelLabel(defaults)}</option>
            <option value="model" disabled={!canInheritModel}>Different model, same connection</option>
            <option value="connection">Separate connection</option>
            <option value="practice">Practice AI — built in</option>
          </select>
        </label>
        {mode === 'default' && <p>This seat follows the model and connection in AI setup.</p>}
        {mode === 'practice' && <p>This seat uses the built-in opponent. Other seats keep their chosen models.</p>}
        {mode === 'connection' && <>
          <label>Provider<select value={connection.provider} onChange={e => chooseProvider(e.target.value)}>
            <option value="custom">Local / OpenAI-compatible</option><option value="openrouter">OpenRouter</option><option value="gemini">Google Gemini</option>
          </select></label>
          {connection.provider === 'custom' && <>
            <label>Base URL<input type="url" required value={connection.baseUrl} onChange={e => changeAddress(e.target.value)} placeholder="http://localhost:11434/v1" /></label>
            <div className="seat-ai-actions">
              <button type="button" className="btn-secondary" onClick={() => changeAddress('http://localhost:11434/v1')}>Ollama</button>
              <button type="button" className="btn-secondary" onClick={() => changeAddress('http://localhost:1234/v1')}>LM Studio</button>
            </div>
          </>}
          <label>API key {connection.provider === 'custom' && '(optional for local servers)'}
            <span className="seat-ai-key"><input autoComplete="off" type={showKey ? 'text' : 'password'} value={connection.apiKey || ''} onChange={e => changeKey(e.target.value)} required={connection.provider !== 'custom'} />
              <button type="button" className="btn-secondary" onClick={() => setShowKey(v => !v)}>{showKey ? 'Hide' : 'Show'}</button></span>
          </label>
        </>}
        {(mode === 'model' || mode === 'connection') && <>
          <label>Model ID<input required list="seat-ai-models" value={mode === 'connection' ? connection.model : model} onChange={e => {
            // Keep the discovered list while filtering it by typing.
            requestRef.current?.abort(); requestRef.current = null; setBusy(false); setStatus(''); setError('');
            if (mode === 'connection') setConnection(prev => ({ ...prev, model: e.target.value })); else setModel(e.target.value);
          }} placeholder="Exact model ID from your provider or local server" /></label>
          <datalist id="seat-ai-models">{models.map(id => <option key={id} value={id} />)}</datalist>
          <div className="seat-ai-actions">
            {effectiveProvider !== 'gemini' && <button type="button" className="btn-secondary" disabled={busy} onClick={() => request('models')}>Load available models</button>}
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => request('test')}>{busy ? 'Connecting…' : 'Test connection'}</button>
          </div>
          <p>Use the exact ID your server exposes for Gemma, Qwen or any other model. Testing sends a small request; saving does not require a test.</p>
        </>}
        {status && <p role="status">{status}</p>}
        {error && <p role="alert" className="seat-ai-error">{error}</p>}
      </div>
      <footer><p>Saved on this computer. AI setup also supplies the rules judge and smart card resolution.</p>
        <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn-premium" disabled={busy}>Save seat model</button></footer>
    </form>
  </dialog>;
}
