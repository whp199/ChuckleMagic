// The Escape key in two windows that did not answer to it.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

describe('Escape', () => {
  it('takes back the attack in the window that asks what is attacked', () => {
    expect(read('AttackTargetModal.jsx')).toMatch(/<ChoiceOverlay label=\{`\$\{attackerName\} attacks`\} onCancel=\{onCancel\}/);
  });
  // The first mode may be barred, and a click beside the modes takes the focus out of the window.
  it('takes back a spell in the window for its modes, wherever the focus is', () => {
    const modes = read('ModalChoiceModal.jsx');
    expect(modes).toContain('<ChoiceOverlay label={sourceCardName} onCancel={onCancel} style={{');
    expect(modes).toContain("dialog.current?.querySelector('input,button:not(:disabled)')?.focus();");
  });
  it('closes the deck box, but only ends a renaming and throws no pasted list away', () => {
    const box = read('DeckBoxModal.jsx');
    expect(box).toContain("if (e.key === 'Escape' && !e.defaultPrevented && !pasted) onClose();");
    expect(box).toContain("if (e.key === 'Escape') { e.preventDefault(); setRenaming(null); }");
    // A list that was saved is no longer in the way.
    expect(box).toContain("if (failed(kept, 'Not saved.')) return;\n    setDraft(''); setDraftName('');");
  });
});
