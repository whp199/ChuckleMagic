// The mode of a trigger (Tectonic Giant, Felidar Retreat) was asked with cards
// that carry the mode where a name stands, so only its first dozen letters
// could be read. It is a list of whole sentences now, the one a modal spell
// asks with. A mode without a legal target, or already chosen this turn, stays
// on the list and says why it cannot be taken (CR 700.2a, 603.3c).
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ModalChoiceModal from '../ModalChoiceModal';

const modes = ['Create a 2/2 white Cat Beast creature token.', 'Put a +1/+1 counter on each creature you control. Those creatures gain vigilance until end of turn.', 'Exile target artifact.'];
const drawn = props => renderToStaticMarkup(createElement(ModalChoiceModal, { isOpen: true, sourceCardName: 'Felidar Retreat', modes, onComplete: () => {}, ...props }));
const row = (html, text) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map(m => m[0]).find(b => b.includes(text));

describe('the window for a trigger’s mode', () => {
  it('shows every mode whole', () => {
    const html = drawn({});
    for (const text of modes) { expect(html).toContain(text); expect(row(html, text)).not.toMatch(/ellipsis|disabled=""/); }
  });
  it('says why a mode cannot be taken', () => {
    const html = drawn({ unavailable: [0, 2], taken: [0] });
    expect(row(html, modes[0])).toMatch(/disabled="".*\(already chosen this turn\)/);
    expect(row(html, modes[2])).toMatch(/disabled="".*\(no legal target\)/);
    expect(row(html, modes[1])).not.toContain('disabled=""');
  });
  it('the table asks with it, and with cards only for cards', () => {
    const src = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
    expect(src).toMatch(/spec\.zone==='modes' && <ModalChoiceModal isOpen[\s\S]{0,900}onComplete=\{\(\{selectedIndices\}\)=>handleZoneTargetChosen\(\[`mode_\$\{selectedIndices\[0\]\}`\]\)\}/);
    expect(src).toContain("!['damageDivision','modes'].includes(zoneTargetPrompt().spec.zone) && <CostChoiceModal");
  });
});
