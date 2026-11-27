// 2026-09-20 — reported from the packaged app: "I could not manually tap
// non-basic lands, the button did nothing." The multi-colour choice was a
// `window.prompt`, which Electron does not implement (it throws "prompt() is
// and will not be supported"), so every dual land's tap died in the click
// handler while the same tap worked in the dev browser. The choice now goes
// through the mana-colour modal. The components have no DOM runner; what a
// test can pin is the text.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const TABLETOP = read('Tabletop.jsx');
// Every component, subfolders included: `hangout/` (0.96.0) is the first
// component subfolder, and it ships in the same Electron window. A name is
// the path under components/; test folders are not components.
const jsxUnder = (sub = '') => readdirSync(`${dir}/${sub}`, { withFileTypes: true }).flatMap(entry => (
  entry.isDirectory()
    ? (entry.name === '__tests__' ? [] : jsxUnder(`${sub}${entry.name}/`))
    : (entry.name.endsWith('.jsx') ? [`${sub}${entry.name}`] : [])
));

describe('the manual tap of a multi-colour land', () => {
  it('no component calls window.prompt — Electron does not implement it (alert and confirm it does)', () => {
    const offenders = jsxUnder().flatMap(name =>
      read(name).split('\n').map((line, i) => ({ name, line: i + 1, text: line }))
        .filter(({ text }) => /\b(?:window|globalThis)\.prompt\s*\(/.test(text)));
    expect(offenders).toEqual([]);
  });

  it('asks through the mana-colour modal and comes back with the colour', () => {
    const handler = TABLETOP.slice(TABLETOP.indexOf('const handleCardTapToggle = '), TABLETOP.indexOf('const handleCardAddCounter = '));
    expect(handler).toMatch(/\(cardId, side, \{ color = null \} = \{\}\)/);
    expect(handler).toMatch(/setManaColorChoice\(\{\s*kind: 'tap'/);
    expect(handler).toMatch(/if \(color && producible\.includes\(String\(color\)\.toUpperCase\(\)\)\)/);
    // Every path that answers the modal routes a tap answer back to the tap.
    const answers = TABLETOP.match(/if \(c\.kind === 'tap'\)[^\n]*handleCardTapToggle\(c\.cardId, c\.side, \{ color: [^}]+\}\)/g) || [];
    expect(answers.length).toBeGreaterThanOrEqual(3);
  });
});
