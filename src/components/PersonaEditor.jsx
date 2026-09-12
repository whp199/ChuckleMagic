import { useState, useRef } from 'react';
import { X, Upload, Save, Trash2, ImagePlus } from 'lucide-react';
import { characterCardFromPng, personaFromCharacterCard } from '../services/personas';
import { normalizePersona } from '../services/opponents';

// The persona editor (0.8.0 S3). A planeswalker the user adds is a character
// card: a portrait, a description the model plays from, a greeting, sample
// dialogue in its voice, and the canned lines Practice Mode falls back on.
// "Import card" reads a SillyTavern PNG (the JSON rides in a tEXt chunk) or
// a bare JSON card and fills every field; the PNG itself becomes the
// portrait. Portraits are downscaled on the way in so a library of a dozen
// cards stays a few megabytes, not a few hundred.

const PORTRAIT_MAX = 640;

const readFileAs = (file, how) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  if (how === 'buffer') r.readAsArrayBuffer(file); else r.readAsDataURL(file);
});

/** A data URL of the image at most PORTRAIT_MAX on its long side, as JPEG. */
const shrinkImage = (dataUrl) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, PORTRAIT_MAX / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    try { resolve(canvas.toDataURL('image/jpeg', 0.86)); } catch { resolve(dataUrl); }
  };
  img.onerror = () => resolve(dataUrl);
  img.src = dataUrl;
});

const field = {
  width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(148,163,184,0.2)', borderRadius: '8px', padding: '7px 9px',
  color: 'var(--text-primary)', fontSize: '0.8rem', outline: 'none', fontFamily: 'Outfit'
};
const label = {
  display: 'block', fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase',
  letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: '4px'
};

export default function PersonaEditor({ initial = null, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(() => ({
    id: initial?.id || '',
    name: initial?.name || '',
    short: initial?.short || '',
    style: initial?.style || '',
    tagline: initial?.tagline || '',
    accent: initial?.accent || '#c084fc',
    greeting: initial?.greeting || '',
    description: initial?.description || initial?.prompt || '',
    sampleDialogue: initial?.sampleDialogue || '',
    banter: (initial?.banter || []).join('\n'),
    portrait: initial?.portrait || null
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const cardInput = useRef(null);
  const imageInput = useRef(null);

  const set = (k) => (e) => setDraft(d => ({ ...d, [k]: e.target.value }));

  const importCard = async (file) => {
    if (!file) return;
    setError('');
    try {
      let card = null;
      let portrait = null;
      if (/\.json$/i.test(file.name)) {
        card = JSON.parse(await readFileAs(file, 'text'));
      } else {
        const buffer = await readFileAs(file, 'buffer');
        card = characterCardFromPng(buffer);
        if (!card) throw new Error('No character card found in that PNG (expected a SillyTavern "chara" chunk).');
        portrait = await shrinkImage(await readFileAs(file, 'dataUrl'));
      }
      const persona = personaFromCharacterCard(card, { portrait });
      if (!persona) throw new Error('That card has no name.');
      setDraft(d => ({
        ...d,
        name: persona.name, short: persona.short, style: persona.style, tagline: persona.tagline,
        greeting: persona.greeting, description: persona.description, sampleDialogue: persona.sampleDialogue,
        portrait: portrait || d.portrait
      }));
    } catch (err) {
      setError(err.message || 'Could not read that card.');
    }
  };

  const pickImage = async (file) => {
    if (!file) return;
    setError('');
    try {
      setDraft(d => ({ ...d, portrait: null }));
      const url = await shrinkImage(await readFileAs(file, 'dataUrl'));
      setDraft(d => ({ ...d, portrait: url }));
    } catch (err) {
      setError(err.message || 'Could not read that image.');
    }
  };

  const save = async () => {
    if (!draft.name.trim()) { setError('Give the persona a name.'); return; }
    setBusy(true);
    setError('');
    try {
      const persona = normalizePersona({
        ...draft,
        id: draft.id || undefined,
        banter: draft.banter.split('\n').map(l => l.trim()).filter(Boolean)
      });
      await onSave(persona);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!draft.id) return onClose();
    setBusy(true);
    try { await onDelete(draft.id); onClose(); } catch (err) { setError(err.message || 'Could not delete.'); setBusy(false); }
  };

  const accent = /^#[0-9a-f]{6}$/i.test(draft.accent) ? draft.accent : '#c084fc';

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(3, 2, 8, 0.78)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
    }}>
      <div className="glass-panel" style={{
        width: 'min(880px, 100%)', maxHeight: '92vh', overflowY: 'auto', borderRadius: '18px',
        background: 'rgba(13, 9, 21, 0.97)', border: `1px solid ${accent}44`, padding: '18px 20px',
        display: 'flex', flexDirection: 'column', gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit' }}>
            {draft.id ? 'Edit persona' : 'New persona'}
          </div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            a planeswalker the AI can play as — a character card
          </div>
          <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '16px' }}>
          {/* portrait */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{
              width: '200px', height: '267px', borderRadius: '12px', overflow: 'hidden',
              border: `1.5px solid ${accent}66`, background: 'rgba(0,0,0,0.5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {draft.portrait
                ? <img src={draft.portrait} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <ImagePlus size={28} style={{ color: 'var(--text-subtle)' }} />}
            </div>
            <button className="btn-secondary" onClick={() => imageInput.current?.click()} style={{ justifyContent: 'center', gap: '6px', fontSize: '0.72rem' }}>
              <ImagePlus size={12} /> Portrait image…
            </button>
            <input ref={imageInput} type="file" accept="image/*" hidden onChange={e => pickImage(e.target.files?.[0])} />
            <button className="btn-secondary" onClick={() => cardInput.current?.click()} style={{ justifyContent: 'center', gap: '6px', fontSize: '0.72rem' }}>
              <Upload size={12} /> Import character card…
            </button>
            <input ref={cardInput} type="file" accept=".png,.json,image/png,application/json" hidden onChange={e => importCard(e.target.files?.[0])} />
            <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              SillyTavern PNG or JSON cards import their description, greeting and sample dialogue; the PNG becomes the portrait.
            </div>
            <label style={label}>Accent
              <input type="color" value={accent} onChange={set('accent')} style={{ marginLeft: '8px', verticalAlign: 'middle', width: '36px', height: '22px', border: 'none', background: 'none', cursor: 'pointer' }} />
            </label>
          </div>

          {/* text */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '8px' }}>
              <div><span style={label}>Name</span><input style={field} value={draft.name} onChange={set('name')} placeholder="Chandra Nalaar" /></div>
              <div><span style={label}>Short name</span><input style={field} value={draft.short} onChange={set('short')} placeholder="Chandra" /></div>
              <div><span style={label}>Style</span><input style={field} value={draft.style} onChange={set('style')} placeholder="Aggro · burn" /></div>
            </div>
            <div><span style={label}>Tagline</span><input style={field} value={draft.tagline} onChange={set('tagline')} placeholder="One line for the roster tile" /></div>
            <div>
              <span style={label}>Description — who they are and how they play</span>
              <textarea style={{ ...field, minHeight: '96px', resize: 'vertical' }} value={draft.description} onChange={set('description')}
                placeholder="Personality, voice, how they approach a game of Magic. The model plays from this." />
            </div>
            <div><span style={label}>Greeting — their first line at the table</span><input style={field} value={draft.greeting} onChange={set('greeting')} placeholder="Finally! Let's light this up." /></div>
            <div>
              <span style={label}>Sample dialogue — examples of their voice</span>
              <textarea style={{ ...field, minHeight: '72px', resize: 'vertical' }} value={draft.sampleDialogue} onChange={set('sampleDialogue')}
                placeholder={'{{user}}: Nice play.\n{{char}}: Nice? That was ART.'} />
            </div>
            <div>
              <span style={label}>Practice-mode lines — one per line, used when no model is connected</span>
              <textarea style={{ ...field, minHeight: '56px', resize: 'vertical' }} value={draft.banter} onChange={set('banter')} />
            </div>
          </div>
        </div>

        {error && <div style={{ color: '#fda4af', fontSize: '0.74rem' }}>{error}</div>}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {draft.id && (
            <button className="btn-secondary" onClick={remove} disabled={busy} style={{ gap: '6px', fontSize: '0.72rem', color: '#fb7185' }}>
              <Trash2 size={12} /> Delete
            </button>
          )}
          <button className="btn-secondary" onClick={onClose} disabled={busy} style={{ marginLeft: 'auto', fontSize: '0.72rem' }}>Cancel</button>
          <button className="btn-premium" onClick={save} disabled={busy} style={{ gap: '6px', fontSize: '0.78rem', padding: '9px 18px' }}>
            <Save size={13} /> Save persona
          </button>
        </div>
      </div>
    </div>
  );
}
