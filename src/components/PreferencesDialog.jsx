import { useEffect, useRef, useState } from 'react';
import { X, Upload, Download, ImagePlus } from 'lucide-react';
import { THEMES, applyTheme, normalizePlayerProfile } from '../services/preferences';
import { characterCardFromPng, personaFromCharacterCard } from '../services/personas';
import defaultPortrait from '../assets/khan_chuckling.jpg';
import { updatesSupported } from '../services/updates';
import './PreferencesDialog.css';

const portraitFromFile = async (file) => {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG, or WebP portrait.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose an image smaller than 10 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally { bitmap.close(); }
};

export default function PreferencesDialog({ preferences, onSave, onClose }) {
  const [draft, setDraft] = useState(preferences);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const imageInput = useRef(null);
  const importInput = useRef(null);
  const profile = draft.playerProfile;
  const field = (key, value) => setDraft(d=>({...d,playerProfile:{...d.playerProfile,[key]:value}}));
  useEffect(() => {
    const el=dialog.current;
    el.showModal();
    return () => el.close();
  }, []);

  const pickImage = async (file) => {
    if(!file) return;
    setError('');setBusy(true);
    try { field('portrait',await portraitFromFile(file)); }
    catch(err) { setError(err.message || 'Could not read that image.'); }
    finally { setBusy(false); }
  };
  const importProfile = async (file) => {
    if(!file) return;
    setError('');setBusy(true);
    try {
      if(file.size>10*1024*1024) throw new Error('Choose a profile smaller than 10 MB.');
      const png=/\.png$/i.test(file.name);
      const raw=png?characterCardFromPng(await file.arrayBuffer()):JSON.parse(await file.text());
      if(!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('No valid profile or character card was found.');
      const imported=raw.playerProfile||raw;
      const character=personaFromCharacterCard(imported);
      const data=raw.playerProfile || (!raw.spec && !raw.data && ('title' in raw || 'portrait' in raw) ? raw : {
        name:character?.name,title:character?.style,description:character?.description
      });
      if(!data?.name?.trim()) throw new Error('That profile needs a name.');
      const normalized=normalizePlayerProfile({...data,portrait:png?await portraitFromFile(file):(data.portrait||profile.portrait)});
      setDraft(d=>({...d,playerProfile:normalized}));
    } catch(err) { setError(err.message || 'Could not read that profile.'); }
    finally { setBusy(false); }
  };
  const exportProfile = () => {
    const url=URL.createObjectURL(new Blob([JSON.stringify({app:'ChuckleMagic',playerProfile:normalizePlayerProfile(profile)},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='planeswalker-profile.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };

  return <dialog ref={dialog} className="preferences-dialog" aria-labelledby="preferences-title" onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();onClose();}}>
    <form onSubmit={async e=>{e.preventDefault();setError('');try { await onSave(draft); } catch(err) { setError(err.message||'Could not save your preferences.'); }}}>
      <header className="preferences-heading">
        <div><p className="preferences-eyebrow">MAKE YOURSELF AT HOME</p><h2 id="preferences-title">Your table. Your planeswalker.</h2></div>
        <button type="button" className="btn-icon" aria-label="Close preferences" onClick={onClose}><X size={20}/></button>
      </header>
      <div className="preferences-content">
        <fieldset className="theme-picker"><legend>Color theme</legend>
          <div className="theme-options">{THEMES.map(theme=><label className="theme-option" key={theme.id} data-selected={draft.theme===theme.id}>
            <input type="radio" name="theme" value={theme.id} checked={draft.theme===theme.id} onChange={()=>{setDraft(d=>({...d,theme:theme.id}));applyTheme(theme.id);}}/>
            <span className="theme-swatches" aria-hidden="true">{theme.colors.map(color=><span key={color} style={{background:color}}/>)}</span>
            <strong>{theme.name}</strong><span>{theme.description}</span>
          </label>)}</div>
        </fieldset>
        <section aria-labelledby="profile-title" className="profile-editor">
          <div className="profile-heading"><div><h3 id="profile-title">Your planeswalker</h3><p>A face and a story for your seat at the table.</p></div>
            <div className="profile-import-actions">
              <button type="button" className="btn-secondary" disabled={busy} onClick={()=>importInput.current.click()}><Upload size={14}/> Import profile</button>
              <button type="button" className="btn-secondary" onClick={exportProfile} disabled={busy||!profile.name.trim()}><Download size={14}/> Export</button>
            </div>
          </div>
          <div className="profile-fields">
            <div className="profile-portrait">
              <img src={profile.portrait||defaultPortrait} alt={profile.name ? `${profile.name}'s portrait` : 'Your planeswalker portrait'}/>
              <button type="button" className="btn-secondary" disabled={busy} onClick={()=>imageInput.current.click()}><ImagePlus size={14}/> Choose portrait</button>
              {profile.portrait && <button type="button" className="profile-reset" disabled={busy} onClick={()=>field('portrait',null)}>Use default portrait</button>}
            </div>
            <div className="profile-text">
              <label>Name<input name="profileName" maxLength={60} placeholder="Your planeswalker name" value={profile.name} onChange={e=>field('name',e.target.value)}/></label>
              <label>Title <span>(optional)</span><input name="profileTitle" maxLength={100} placeholder="e.g. Keeper of Questionable Combos" value={profile.title} onChange={e=>field('title',e.target.value)}/></label>
              <label>About your planeswalker <span>(optional)</span><textarea name="profileDescription" maxLength={4000} rows={5} placeholder="Your personality, backstory, pronouns, and how you like to be addressed…" value={profile.description} onChange={e=>field('description',e.target.value)} aria-describedby="profile-description-help"/></label>
              <p id="profile-description-help">AI opponents receive this text as roleplay background. It never changes the rules. Your portrait stays on this device.</p>
            </div>
          </div>
          <p className="profile-format-hint">Import a saved profile or a SillyTavern character card (JSON or PNG).</p>
          <input ref={imageInput} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={e=>{pickImage(e.target.files?.[0]);e.target.value='';}}/>
          <input ref={importInput} type="file" hidden accept=".json,.png" onChange={e=>{importProfile(e.target.files?.[0]);e.target.value='';}}/>
        </section>
        {updatesSupported() && <fieldset className="updates-preference"><legend>Updates</legend>
          <label><input id="pref-check-updates" type="checkbox" checked={draft.checkForUpdates!==false} onChange={e=>setDraft(d=>({...d,checkForUpdates:e.target.checked}))}/>
            Check for a new version when ChuckleMagic starts</label>
          <p>Only the release list on gitgud.io is read; nothing is downloaded until you choose to update. Click the version number on the home screen to check now.</p>
        </fieldset>}
        {error && <p className="preferences-error" role="alert">{error}</p>}
      </div>
      <footer className="preferences-footer"><span>{busy?'Reading your file…':'Saved on this device · available in every match'}</span><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn-premium" disabled={busy}>Save preferences</button></footer>
    </form>
  </dialog>;
}
